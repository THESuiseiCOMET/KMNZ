import { useCallback, useEffect, useRef, useState } from 'react'
import { getEmbedUrl } from '../data/music'
import type { MusicEntry } from '../data/music'
import { loadSpotifyApi, loadYouTubeApi } from '../lib/playerApi'
import type { PlayerObservation, PlaybackResume, PlayerCheckpoint } from '../types/playback'

interface PlayerAdapter {
  play(): void
  pause(): void
  select(entry: MusicEntry, requestId: number): void
  setVolume?(volume: number): void
  seekTo?(seconds: number): boolean
  destroy(): void
}

interface VolumeSettings { value: number; previous: number }
const volumeKey = 'kmnzPlayerVolume'

function readVolume(): VolumeSettings {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(volumeKey) ?? 'null')
    if (saved && typeof saved === 'object' && 'value' in saved && 'previous' in saved
      && typeof saved.value === 'number' && Number.isFinite(saved.value)
      && typeof saved.previous === 'number' && Number.isFinite(saved.previous)) {
      return {
        value: Math.max(0, Math.min(100, Math.round(saved.value))),
        previous: Math.max(1, Math.min(100, Math.round(saved.previous))),
      }
    }
  } catch { /* unavailable */ }
  return { value: 70, previous: 70 }
}

function createFrame(entry: MusicEntry, resume?: PlaybackResume): HTMLIFrameElement {
  const frame = document.createElement('iframe')
  const url = new URL(getEmbedUrl(entry))
  if (resume && (entry.platform === 'youtube' || !resume.autoplay)) url.searchParams.set('autoplay', '0')
  if (entry.platform === 'youtube') {
    url.searchParams.set('enablejsapi', '1')
    url.searchParams.set('origin', window.location.origin)
    url.searchParams.set('controls', '0')
  }
  frame.src = url.toString()
  frame.title = entry.title + ' · ' + entry.platform + ' 播放器'
  frame.allow = 'autoplay; encrypted-media; clipboard-write; fullscreen; picture-in-picture'
  frame.referrerPolicy = 'strict-origin-when-cross-origin'
  frame.allowFullscreen = true
  return frame
}

export interface OfficialPlayerOptions {
  requestId: number
  onEnded?: (requestId: number, sourceId: string) => void
  onObservation?: (observation: PlayerObservation) => void
  onCheckpoint?: (checkpoint: PlayerCheckpoint) => void
  resume?: PlaybackResume
}

export function useOfficialPlayer(entry: MusicEntry, loop: boolean, onNext: () => void, options?: OfficialPlayerOptions) {
  const hostRef = useRef<HTMLDivElement>(null)
  const adapterRef = useRef<PlayerAdapter | null>(null)
  const settings = useRef({ entry, loop, onNext, options })
  const initFailed = useRef(false)
  const [retryVersion, setRetryVersion] = useState(0)
  const [canChangeSource, setCanChangeSource] = useState(false)
  const [canRepeat, setCanRepeat] = useState(false)
  const [error, setError] = useState<string | undefined>()
  const [ready, setReady] = useState(false)
  const [paused, setPaused] = useState(true)
  const [timeline, setTimeline] = useState({ sourceId: entry.id, requestId: options?.requestId ?? 0, currentTime: 0, duration: 0, advancing: false })
  const [volumeSettings, setVolumeSettings] = useState(readVolume)
  const volumeRef = useRef(volumeSettings)
  const volumeChangedAt = useRef(0)

  const updateVolume = useCallback((value: number, apply = true) => {
    if (!Number.isFinite(value)) return
    const volume = Math.max(0, Math.min(100, Math.round(value)))
    const current = volumeRef.current
    if (apply) {
      volumeChangedAt.current = Date.now()
      adapterRef.current?.setVolume?.(volume)
    }
    const next = { value: volume, previous: volume > 0 ? volume : current.previous }
    if (next.value === current.value && next.previous === current.previous) return
    volumeRef.current = next
    setVolumeSettings(next)
  }, [])

  const setVolume = useCallback((value: number) => updateVolume(value), [updateVolume])
  const adjustVolume = useCallback((delta: number) => updateVolume(volumeRef.current.value + delta), [updateVolume])
  const toggleMute = useCallback(() => {
    const current = volumeRef.current
    updateVolume(current.value === 0 ? current.previous : 0)
  }, [updateVolume])

  useEffect(() => {
    try { localStorage.setItem(volumeKey, JSON.stringify(volumeSettings)) } catch { /* unavailable */ }
  }, [volumeSettings])

  settings.current = { entry, loop, onNext, options }

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    const platform = settings.current.entry.platform
    let cancelled = false
    let volumeTimer: number | undefined
    let readyTimeout: number | undefined
    let active = { entry: settings.current.entry, requestId: settings.current.options?.requestId ?? 0 }
    initFailed.current = false
    setReady(false)
    setPaused(true)
    setCanChangeSource(false)
    setCanRepeat(false)
    setError(undefined)
    function resetTimeline() {
      setTimeline({ sourceId: active.entry.id, requestId: active.requestId, currentTime: 0, duration: 0, advancing: false })
    }
    resetTimeline()
    function report(status: PlayerObservation['status'], extra: Partial<PlayerObservation> = {}) {
      if (!cancelled) settings.current.options?.onObservation?.({ requestId: active.requestId, sourceId: active.entry.id, status, ...extra })
    }
    function failure(message: string, initialization = false) {
      if (cancelled) return
      if (initialization) active = { entry: settings.current.entry, requestId: settings.current.options?.requestId ?? 0 }
      initFailed.current = initialization
      setError(message)
      setPaused(true)
      resetTimeline()
      report('error', { error: message, ...(initialization ? { canLoad: false } : {}) })
    }
    function resumeFor(next: MusicEntry, requestId: number) {
      const resume = settings.current.options?.resume
      return resume?.sourceId === next.id && resume.requestId === requestId && Number.isFinite(resume.seconds) && resume.seconds >= 0 ? resume : undefined
    }
    if (platform === 'youtube') {
      host.replaceChildren()
      void loadYouTubeApi().then(api => {
        if (cancelled) return
        active = { entry: settings.current.entry, requestId: settings.current.options?.requestId ?? 0 }
        // Attach the controller in the same task as the iframe, before it can start playing.
        const frame = createFrame(active.entry, resumeFor(active.entry, active.requestId))
        host.replaceChildren(frame)
        let initialized = false
        let armed = false
        let ended = false
        let lastRequest: string | undefined
        let pendingResume: PlaybackResume | undefined
        const matches = () => {
          try { return new URL(player.getVideoUrl()).searchParams.get('v') === active.entry.platformId } catch { return false }
        }
        function syncTimeline() {
          if (cancelled || !initialized || !matches()
            || active.entry.id !== settings.current.entry.id || active.requestId !== (settings.current.options?.requestId ?? 0)) return
          try {
            const state = player.getPlayerState()
            if (state === -1) return
            const duration = player.getDuration()
            const currentTime = player.getCurrentTime()
            if (!Number.isFinite(duration) || duration <= 0 || !Number.isFinite(currentTime)) { resetTimeline(); return }
            if (pendingResume && currentTime < Math.min(pendingResume.seconds, duration) - 1) return
            pendingResume = undefined
            const seconds = Math.max(0, Math.min(duration, currentTime))
            setTimeline({ sourceId: active.entry.id, requestId: active.requestId, currentTime: seconds, duration, advancing: state === 1 })
            settings.current.options?.onCheckpoint?.({ sourceId: active.entry.id, requestId: active.requestId, seconds, duration, paused: ![1,3].includes(state) })
          } catch { resetTimeline() }
        }
        function select(next: MusicEntry, requestId: number) {
          if (cancelled || !initialized || lastRequest === next.id + ':' + requestId) return
          active = { entry: next, requestId }
          resetTimeline()
          lastRequest = next.id + ':' + requestId
          armed = false
          ended = false
          setError(undefined)
          setPaused(true)
          report('loading', { canLoad: true })
          try {
            const resume = resumeFor(next, requestId)
            pendingResume = resume
            if (resume) {
              if (resume.autoplay) player.loadVideoById(next.platformId, resume.seconds)
              else player.cueVideoById(next.platformId, resume.seconds)
            } else if (!matches()) player.loadVideoById(next.platformId)
            else {
              const state = player.getPlayerState()
              if (state === 1) {
                armed = true
                setPaused(false)
                report('playing', { uri: player.getVideoUrl() })
              } else {
                if (state === 0) player.seekTo(0, true)
                player.playVideo()
              }
            }
          } catch { failure('YouTube 加载失败，可重新选择曲目重试') }
        }
        function initialize() {
          if (cancelled || initialized) return
          initialized = true
          initFailed.current = false
          window.clearTimeout(readyTimeout)
          setReady(true)
          setCanChangeSource(true)
          setCanRepeat(true)
          const volume = volumeRef.current.value
          try {
            player.setVolume(volume)
            if (volume === 0) player.mute()
            else player.unMute()
          } catch { /* Some commands are unavailable until the first state update. */ }
          volumeTimer = window.setInterval(() => {
            syncTimeline()
            if (!cancelled && Date.now() - volumeChangedAt.current >= 1000) {
              try { updateVolume(player.isMuted() ? 0 : player.getVolume(), false) }
              catch { /* Keep polling after a transient player API error. */ }
            }
          }, 1000)
          select(settings.current.entry, settings.current.options?.requestId ?? 0)
        }

        const player = new api.Player(frame, {
          events: {
            onReady: initialize,
            onStateChange: event => {
              if (cancelled || player.getPlayerState() !== event.data) return
              // Actual playback also confirms the controller when the ready event was missed.
              if (event.data === 1 && matches()) initialize()
              if (!initialized || !matches() || player.getPlayerState() !== event.data) return
              syncTimeline()
              if (event.data === 1) {
                armed = true
                ended = false
                setPaused(false)
                setError(undefined)
                report('playing', { canLoad: true, uri: player.getVideoUrl() })
              } else if (event.data === 2 || event.data === 5) {
                setPaused(true)
                report('paused', { uri: player.getVideoUrl() })
              } else if (event.data === 0 && armed && !ended) {
                ended = true
                armed = false
                setPaused(true)
                const callback = settings.current.options?.onEnded
                if (callback) callback(active.requestId, active.entry.id)
                else if (settings.current.loop) { player.seekTo(0, true); player.playVideo() }
                else settings.current.onNext()
              }
            },
            onError: event => { if (!cancelled && matches()) failure('YouTube 视频不可用（' + event.data + '），可重试或切换曲目') },
            onAutoplayBlocked: () => {
              if (!cancelled) { setPaused(true); report('paused') }
            },
          },
        })
        adapterRef.current = {
          select,
          play: () => player.playVideo(), pause: () => player.pauseVideo(),
          setVolume: volume => { player.setVolume(volume); if (volume === 0) player.mute(); else player.unMute() },
          seekTo: seconds => {
            if (cancelled || !initialized || !matches() || active.entry.id !== settings.current.entry.id
              || active.requestId !== (settings.current.options?.requestId ?? 0)) return false
            player.seekTo(seconds, true)
            pendingResume = undefined
            return true
          },
          destroy: () => player.destroy(),
        }
        readyTimeout = window.setTimeout(() => {
          if (!initialized) failure('YouTube 播放器连接超时，点击播放键重试', true)
        }, 12000)
      }).catch(() => { if (!cancelled) { setReady(false); failure('YouTube 控制接口不可用，请使用官方窗口或重新选择曲目', true) } })
    } else {
      const target = document.createElement('div')
      host.replaceChildren(target)
      void loadSpotifyApi().then(api => {
        if (cancelled) return
        const initial = settings.current.entry
        api.createController(target, { uri: 'spotify:' + initial.kind + ':' + initial.platformId, width: '100%', height: 80 }, controller => {
          if (cancelled) { controller.destroy(); return }
          let initialized = false
          let lastRequest: string | undefined
          let loadedUri = 'spotify:' + initial.kind + ':' + initial.platformId
          let confirmed = false
          const canLoad = typeof controller.loadEntity === 'function' || typeof controller.loadUri === 'function'
          const requestedUri = () => 'spotify:' + active.entry.kind + ':' + active.entry.platformId
          const accepted = (uri: string | undefined) => Boolean(uri && (uri === requestedUri()
            || active.entry.kind === 'album' && /^spotify:track:[A-Za-z0-9]{22}$/.test(uri)))
          function select(next: MusicEntry, requestId: number) {
            if (cancelled || !initialized || lastRequest === next.id + ':' + requestId) return
            active = { entry: next, requestId }
            lastRequest = next.id + ':' + requestId
            confirmed = false
            setPaused(true)
            setError(undefined)
            report('loading', { canLoad })
            const uri = requestedUri()
            if (uri !== loadedUri && !canLoad) { failure('Spotify 不支持远程切换，请使用官方播放条'); return }
            try {
              if (uri !== loadedUri) {
                if (controller.loadEntity) controller.loadEntity(uri)
                else controller.loadUri!(uri)
                loadedUri = uri
              }
              if (resumeFor(next, requestId)?.autoplay === false) controller.pause()
              else controller.play()
            } catch { failure('Spotify 播放请求失败，请使用官方播放条') }
          }
          adapterRef.current = { select, play: () => controller.play(), pause: () => controller.pause(), destroy: () => controller.destroy() }
          controller.addListener('ready', () => {
            if (cancelled || initialized) return
            initialized = true
            setReady(true)
            setCanChangeSource(canLoad)
            select(settings.current.entry, settings.current.options?.requestId ?? 0)
          })
          controller.addListener('playback_started', event => {
            if (cancelled || !accepted(event.data.playingURI)) return
            confirmed = true
            setPaused(false)
            setError(undefined)
            report('playing', { canLoad, uri: event.data.playingURI })
          })
          controller.addListener('playback_update', event => {
            if (cancelled) return
            const state = event.data
            if (!accepted(state.playingURI)) {
              if (confirmed && state.playingURI) {
                setError('Spotify 已切换到其他内容，请使用官方播放条')
                setPaused(state.isPaused)
                report('error', { uri: state.playingURI, error: 'Spotify 已切换到其他内容，请使用官方播放条' })
              }
              return
            }
            confirmed = true
            setError(undefined)
            const stopped = state.isPaused || !state.isBuffering && Number.isFinite(state.duration) && state.duration > 0
              && Number.isFinite(state.position) && state.position >= state.duration
            setPaused(stopped)
            if (Number.isFinite(state.position) && state.position >= 0 && Number.isFinite(state.duration) && state.duration > 0) {
              settings.current.options?.onCheckpoint?.({ sourceId: active.entry.id, requestId: active.requestId, seconds: Math.min(state.position, state.duration) / 1000, duration: state.duration / 1000, paused: stopped })
            }
            report(stopped ? 'paused' : state.isBuffering ? 'loading' : 'playing', { canLoad, uri: state.playingURI })
          })
        })
      }).catch(() => {
        if (cancelled) return
        host.replaceChildren(createFrame(settings.current.entry, resumeFor(settings.current.entry, settings.current.options?.requestId ?? 0)))
        setReady(false)
        failure('Spotify 控制接口不可用，请使用官方播放条或重新选择曲目', true)
      })
    }
    return () => {
      cancelled = true
      window.clearTimeout(readyTimeout)
      window.clearInterval(volumeTimer)
      adapterRef.current?.destroy()
      adapterRef.current = null
      host.replaceChildren()
    }
  }, [entry.platform, retryVersion])

  useEffect(() => {
    if (initFailed.current) { initFailed.current = false; setRetryVersion(value => value + 1) }
    else adapterRef.current?.select(entry, options?.requestId ?? 0)
  }, [entry.id, entry.platformId, options?.requestId])

  const canRetry = entry.platform === 'youtube' && !ready && initFailed.current

  function togglePlayback() {
    if (canRetry) {
      initFailed.current = false
      setRetryVersion(value => value + 1)
      return
    }
    if (!ready) return
    try { if (paused) adapterRef.current?.play(); else adapterRef.current?.pause() } catch { setError('播放控制失败，请使用官方窗口') }
  }

  const currentTimeline = entry.platform === 'youtube' && timeline.sourceId === entry.id && timeline.requestId === (options?.requestId ?? 0)
  const duration = currentTimeline ? timeline.duration : 0
  const currentTime = currentTimeline ? timeline.currentTime : 0
  const advancing = currentTimeline && timeline.advancing && !paused
  const canSeek = ready && duration > 0 && typeof adapterRef.current?.seekTo === 'function'

  function seekTo(seconds: number): boolean {
    if (!canSeek || !Number.isFinite(seconds) || timeline.sourceId !== settings.current.entry.id
      || timeline.requestId !== (settings.current.options?.requestId ?? 0)) return false
    const targetTime = Math.max(0, Math.min(duration, seconds))
    try {
      if (!adapterRef.current?.seekTo?.(targetTime)) return false
      setTimeline(current => current.sourceId === timeline.sourceId && current.requestId === timeline.requestId
        ? { ...current, currentTime: targetTime } : current)
      settings.current.options?.onCheckpoint?.({ sourceId: timeline.sourceId, requestId: timeline.requestId, seconds: targetTime, duration, paused })
      return true
    } catch {
      setError('进度跳转失败，请重试')
      return false
    }
  }

  return { hostRef, ready, canRetry, paused, togglePlayback, volume: volumeSettings.value, setVolume, adjustVolume, toggleMute, canChangeSource, canRepeat, error, currentTime, duration, advancing, canSeek, seekTo }
}
