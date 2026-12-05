import { useCallback, useEffect, useRef } from 'react'
import { flushSync } from 'react-dom'
import { prepareVisibleMusicCards, prepareVisibleMusicContent } from '../lib/musicCardTransition'
import type { Page } from '../types'
import type { MusicRoute } from '../lib/siteRoute'

export function usePageTransition() {
  const active = useRef<ViewTransition | null>(null)
  const grooveMotion = useRef<Animation | null>(null)
  const request = useRef(0)
  const cardCleanup = useRef<(() => void) | null>(null)

  useEffect(() => () => {
    request.current++
    active.current?.skipTransition()
    grooveMotion.current?.cancel()
    cardCleanup.current?.()
    cardCleanup.current = null
    delete document.documentElement.dataset.pageTransition
    delete document.documentElement.dataset.musicTransition
  }, [])

  return useCallback((from: Page, to: Page, update: () => void, music?: { from: MusicRoute; to: MusicRoute }) => {
    const id = ++request.current
    active.current?.skipTransition()
    active.current = null
    grooveMotion.current?.cancel()
    grooveMotion.current = null
    cardCleanup.current?.()
    cardCleanup.current = null
    const root = document.documentElement
    delete root.dataset.pageTransition
    delete root.dataset.musicTransition
    let committed = false
    let prepareCards: typeof prepareVisibleMusicCards | null = null
    const apply = () => {
      if (id !== request.current || committed) return
      committed = true
      flushSync(update)
      if (prepareCards) {
        cardCleanup.current?.()
        cardCleanup.current = prepareCards()
      }
    }
    const kind = from !== to ? 'page' : from === 'music' && music
      ? music.from.platform !== music.to.platform ? 'platform'
        : !music.from.releaseSourceId && !music.to.releaseSourceId && (music.to.platform === 'spotify'
          ? music.from.category !== music.to.category
          : music.from.youtubeCategory !== music.to.youtubeCategory || music.from.youtubeGroup !== music.to.youtubeGroup || music.from.youtubeMember !== music.to.youtubeMember) ? 'category' : null
      : null
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (from !== to && to === 'mv' && !reducedMotion) {
      const content = document.getElementById('main-content')
      const outgoing = content?.animate?.([{ opacity: 1 }, { opacity: 0 }], {
        duration: 140, easing: 'ease-out', fill: 'forwards',
      })
      if (!outgoing) {
        apply()
        return
      }

      // Fade the live page without keeping screenshots of cards or the player.
      grooveMotion.current = outgoing
      const enter = () => {
        if (id !== request.current) return
        apply()
        outgoing.cancel()
        grooveMotion.current = document.querySelector('.groove-standby-frame, .mv-visualizer')?.animate?.([
          { opacity: 0, transform: 'translateY(6px)' },
          { opacity: 1, transform: 'translateY(0)' },
        ], { duration: 260, easing: 'cubic-bezier(.22,1,.36,1)' }) ?? null
      }
      void outgoing.finished.then(enter, enter)
      return
    }
    if (to === 'mv' || !kind || !document.startViewTransition || reducedMotion) {
      apply()
      return
    }
    const selector = kind === 'page' ? '.navigation-links .nav-link[data-nav-page]'
      : kind === 'platform' ? '.music-platform-labels [data-segment-value]' : '.music-category-labels [data-segment-value]'
    const values = Array.from(document.querySelectorAll<HTMLButtonElement>(selector), button => kind === 'page' ? button.dataset.navPage : button.dataset.segmentValue)
    const section = (page: Page) => page.startsWith('member-') ? 'members' : page
    const categoryValue = (route: MusicRoute) => route.platform === 'spotify' ? route.category
      : route.youtubeGroup ?? route.youtubeMember ?? route.youtubeCategory
    const before = values.indexOf(kind === 'page' ? section(from) : kind === 'platform' ? music!.from.platform : categoryValue(music!.from))
    const after = values.indexOf(kind === 'page' ? section(to) : kind === 'platform' ? music!.to.platform : categoryValue(music!.to))
    const direction = before >= 0 && after >= 0 && after < before || kind === 'page' && from.startsWith('member-') && to === 'members' ? 'backward' : 'forward'
    if (kind === 'page') root.dataset.pageTransition = direction
    else root.dataset.musicTransition = `${kind}-${direction}`
    prepareCards = kind === 'category' ? prepareVisibleMusicCards : prepareVisibleMusicContent
    cardCleanup.current = prepareCards()
    const clear = () => {
      if (id !== request.current) return
      active.current = null
      cardCleanup.current?.()
      cardCleanup.current = null
      delete root.dataset.pageTransition
      delete root.dataset.musicTransition
    }
    try {
      const transition = document.startViewTransition(apply)
      active.current = transition
      void transition.ready.catch(() => {})
      void transition.finished.then(clear, () => { apply(); clear() })
    } catch {
      apply()
      clear()
    }
  }, [])
}
