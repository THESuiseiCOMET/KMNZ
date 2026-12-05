import { useEffect, useRef } from 'react'
import { showcaseArtLabels } from '../data/showcaseMemberArt'
import type { ShowcaseGallery } from '../data/showcaseMemberArt'

export const stickerPeelDuration = 180

export default function ShowcaseMemberGallery({ gallery, onClose }: {
  gallery: ShowcaseGallery
  onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const collection = useRef<Animation[] | null>(null)
  const { name, era, images } = gallery

  useEffect(() => {
    const element = dialog.current
    if (!element) return
    const delay = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : stickerPeelDuration
    let cancelled = false
    for (const image of element.querySelectorAll('img')) {
      void image.decode().then(() => {
        if (!cancelled && !collection.current) image.parentElement?.setAttribute('data-ready', '')
      }, () => {})
    }
    const timer = window.setTimeout(() => element.showModal(), delay)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
      collection.current?.forEach(animation => animation.cancel())
      collection.current = null
      if (element.open) element.close()
    }
  }, [])

  function collectCards() {
    const element = dialog.current
    if (!element?.open || collection.current) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      element.close()
      return
    }

    // Sample the current poses so closing halfway through the deal does not jump.
    const cards = [...element.querySelectorAll<HTMLElement>('.showcase-gallery-card[data-ready]')].reverse()
    const visibleCards = cards.map(card => ({ card, style: getComputedStyle(card) }))
      .filter(({ style }) => Number(style.opacity) > 0)
    const animations = visibleCards.map(({ card, style }, index) => card.animate([
      { transform: style.transform, opacity: style.opacity },
      { transform: style.getPropertyValue('--deal-start-transform').trim(), opacity: 0 },
    ], { duration: 230, delay: index * 80, easing: 'cubic-bezier(.55,.08,.76,.3)', fill: 'both' }))
    collection.current = animations
    void Promise.allSettled(animations.map(animation => animation.finished)).then(() => {
      if (collection.current === animations && element.open) element.close()
    })
  }

  return <dialog
    ref={dialog}
    className="showcase-member-gallery"
    aria-label={name + (era ? ' ' + era : '') + ' 图库'}
    onClose={onClose}
    onCancel={event => { event.preventDefault(); collectCards() }}
    onClick={event => {
      if (event.target instanceof Element && !event.target.closest('.showcase-gallery-card img')) collectCards()
    }}
  >
    <div className="showcase-gallery-deck">
      <div className="showcase-gallery-heading" aria-hidden="true">
        <span className="showcase-person-tag" data-member={name}>{name}</span>
      </div>
      <div className="showcase-gallery-hand" data-card-count={images.length}>
        {images.map(({ kind, src }, index) => <figure
          key={src}
          className="showcase-gallery-card"
          data-art={kind}
          style={{ animationDelay: index * 145 + 'ms' }}
        >
          <img src={src} alt={name + ' ' + showcaseArtLabels[kind]} fetchPriority="high" decoding="async" draggable={false} />
        </figure>)}
      </div>
    </div>
  </dialog>
}
