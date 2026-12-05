import { useLayoutEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { formatPlaybackTime } from '../lib/playerControls'

interface PlayerProgressProps {
  currentTime: number
  duration: number
  canSeek: boolean
  advancing?: boolean
  onSeek: (seconds: number) => boolean
}

export default function PlayerProgress({ currentTime, duration, canSeek, advancing = false, onSeek }: PlayerProgressProps) {
  const [preview, setPreview] = useState<number | null>(null)
  const drag = useRef<{ pointerId: number; value: number } | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const trackRef = useRef<HTMLSpanElement>(null)
  const displayedTime = useRef<number | null>(null)
  const available = canSeek && Number.isFinite(duration) && duration > 0
  const value = available ? Math.max(0, Math.min(duration, preview ?? currentTime)) : 0
  const currentLabel = formatPlaybackTime(value)
  const durationLabel = duration > 0 ? formatPlaybackTime(duration) : '--:--'

  useLayoutEffect(() => {
    const input = inputRef.current
    const track = trackRef.current
    if (!input || !track) return

    const paint = (seconds: number) => {
      displayedTime.current = seconds
      track.style.setProperty('--playback-progress', (available ? seconds / duration * 100 : 0) + '%')
      const sliderValue = String(Math.min(duration, Math.round(seconds * 10) / 10))
      const nextInputValue = available ? sliderValue : '0'
      if (input.value !== nextInputValue) input.value = nextInputValue
      const label = formatPlaybackTime(seconds) + ' / ' + durationLabel
      if (input.getAttribute('aria-valuetext') !== label) input.setAttribute('aria-valuetext', label)
    }

    if (!available || !advancing || preview !== null) {
      paint(value)
      return
    }

    // Blend small clock corrections so each player poll does not snap the thumb.
    const difference = (displayedTime.current ?? value) - value
    const correction = Math.abs(difference) <= 0.25 ? difference : 0
    const startedAt = performance.now()
    paint(Math.max(0, Math.min(duration, value + correction)))
    let frame: number
    function tick(now: number) {
      const elapsed = Math.min((now - startedAt) / 1000, 1.25)
      const seconds = Math.max(0, Math.min(duration, value + elapsed + correction * Math.max(0, 1 - elapsed / 0.4)))
      paint(seconds)
      // If browser timers are throttled, wait for the next real sample.
      if (elapsed < 1.25 && seconds < duration) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [available, advancing, duration, durationLabel, preview, value])

  function cancel() {
    drag.current = null
    setPreview(null)
  }

  function commit(event: PointerEvent<HTMLInputElement>) {
    const pending = drag.current
    if (!pending || pending.pointerId !== event.pointerId) return
    if (available) onSeek(pending.value)
    cancel()
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
  }

  return <div className="music-player-progress" role="group" aria-label="播放进度">
    <input ref={inputRef} type="range" min="0" max={available ? duration : 1} step="0.1" defaultValue={value}
      aria-label="播放进度" aria-valuetext={currentLabel + ' / ' + durationLabel} disabled={!available}
      onPointerDown={event => {
        if (!available) return
        drag.current = { pointerId: event.pointerId, value: Number(event.currentTarget.value) }
        setPreview(Number(event.currentTarget.value))
        event.currentTarget.setPointerCapture(event.pointerId)
      }}
      onChange={event => {
        if (!available) {
          event.target.value = '0'
          return
        }
        const next = Number(event.target.value)
        if (drag.current) {
          drag.current.value = next
          setPreview(next)
        } else if (!onSeek(next)) event.target.value = String(displayedTime.current ?? value)
      }}
      onPointerUp={commit} onPointerCancel={cancel} onLostPointerCapture={cancel} onBlur={cancel}
      onKeyDown={event => { if (event.key === 'Escape') cancel() }}
    />
    <span ref={trackRef} className="music-player-progress-track" aria-hidden="true" />
  </div>
}
