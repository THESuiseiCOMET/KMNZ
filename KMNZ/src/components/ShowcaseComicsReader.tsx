import { Fragment, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { showcaseComics } from '../data/showcaseComics'
import type { ShowcaseComic } from '../data/showcaseComics'
import NavChalkRing from './NavChalkRing'
import arrow from '../assets/icons/arrow-up-right.svg'

const zoomQuery = '(hover: hover) and (pointer: fine) and (min-width: 761px)'

export default function ShowcaseComicsReader({ active, comicId, onSelect, onBack }: {
  active: boolean; comicId: string; onSelect: (id: string) => void; onBack: () => void
}) {
  const prefix = useId()
  const pageRef = useRef<HTMLElement>(null)
  const returnButton = useRef<HTMLButtonElement>(null)
  const lastScrollTop = useRef(0)
  const scrollAnchor = useRef(0)
  const scrollDirection = useRef<1 | -1 | 0>(0)
  const [returnVisible, setReturnVisible] = useState(true)
  const tabs = useRef<(HTMLButtonElement | null)[]>([])
  const tabId = (id: string) => prefix + '-tab-' + id
  const panelId = (id: string) => prefix + '-reader-' + id
  const selectedIndex = showcaseComics.findIndex(comic => comic.id === comicId)
  const [visited, setVisited] = useState(() => new Set([comicId]))
  if (!visited.has(comicId)) setVisited(new Set([...visited, comicId]))
  const [canZoom, setCanZoom] = useState(() => typeof window !== 'undefined' && window.matchMedia(zoomQuery).matches)

  useEffect(() => {
    const pointer = window.matchMedia(zoomQuery)
    const update = () => setCanZoom(pointer.matches)
    update()
    pointer.addEventListener('change', update)
    return () => pointer.removeEventListener('change', update)
  }, [])

  useLayoutEffect(() => {
    if (active) {
      tabs.current[selectedIndex]?.focus({ preventScroll: true })
      setReturnVisible(true)
      lastScrollTop.current = 0
      scrollAnchor.current = 0
      scrollDirection.current = 0
    } else {
      returnButton.current?.removeAttribute('data-near')
    }
  }, [active, selectedIndex])

  function handlePanelScroll(element: HTMLDivElement) {
    const top = Math.max(0, element.scrollTop)
    const maxScroll = Math.max(0, element.scrollHeight - element.clientHeight)
    const prev = lastScrollTop.current
    if (top <= 16 || (maxScroll > 0 && top >= maxScroll - 32)) {
      setReturnVisible(true)
      scrollAnchor.current = top
      scrollDirection.current = 0
    } else if (top > prev) {
      if (scrollDirection.current !== 1) {
        scrollDirection.current = 1
        scrollAnchor.current = prev
      }
      if (top - scrollAnchor.current > 24) setReturnVisible(false)
    } else if (top < prev) {
      if (scrollDirection.current !== -1) {
        scrollDirection.current = -1
        scrollAnchor.current = prev
      }
      if (scrollAnchor.current - top > 24) setReturnVisible(true)
    }
    lastScrollTop.current = top
  }

  function updateReturnNear(clientY: number) {
    const page = pageRef.current
    const button = returnButton.current
    if (!page || !button) return
    const bounds = page.getBoundingClientRect()
    const near = clientY >= bounds.bottom - 100 && clientY <= bounds.bottom
    button.toggleAttribute('data-near', near)
  }

  return <section
    ref={pageRef}
    id="showcase-comics"
    className="showcase-comics-page"
    aria-label="KMNZ 漫画"
    inert={!active}
    aria-hidden={!active || undefined}
    onPointerMove={event => {
      if (event.pointerType === 'mouse') updateReturnNear(event.clientY)
    }}
    onPointerLeave={event => {
      if (event.pointerType === 'mouse') returnButton.current?.removeAttribute('data-near')
    }}
    onKeyDown={event => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      if (!event.repeat) onBack()
    }}
  >
    <div className="showcase-comics-shell">
      <div className="showcase-comics-header">
        <div className="showcase-comics-tabs" role="tablist" aria-label="选择漫画">
          {showcaseComics.map((item, index) => <button
            key={item.id}
            ref={element => { tabs.current[index] = element }}
            id={tabId(item.id)}
            type="button"
            role="tab"
            className="showcase-comics-marker"
            aria-selected={item.id === comicId}
            aria-controls={panelId(item.id)}
            tabIndex={item.id === comicId ? 0 : -1}
            onClick={() => onSelect(item.id)}
            onKeyDown={event => {
              const offset = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0
              if (!offset || event.altKey || event.ctrlKey || event.metaKey) return
              event.preventDefault()
              const target = (index + offset + showcaseComics.length) % showcaseComics.length
              onSelect(showcaseComics[target].id)
            }}
          >
            <span className="showcase-comics-tab-label">
              {item.id === comicId && <NavChalkRing />}
              「{item.title}」
            </span>
          </button>)}
        </div>
      </div>
      {showcaseComics.map(comic => <ComicPanel key={comic.id} comic={comic} id={panelId(comic.id)}
        tabId={tabId(comic.id)} selected={comic.id === comicId} visited={visited.has(comic.id)} canZoom={canZoom}
        onScroll={handlePanelScroll} />)}
    </div>
    <button ref={returnButton} className="showcase-comics-back" type="button"
      data-visible={returnVisible || undefined}
      aria-label="MAINPAGE，返回 SHOWCASE" onClick={onBack}>
      <span className="showcase-comics-label">MAINPAGE<img src={arrow} alt="" aria-hidden="true" /></span>
    </button>
  </section>
}

function ComicPanel({ comic, id, tabId, selected, visited, canZoom, onScroll }: {
  comic: ShowcaseComic; id: string; tabId: string; selected: boolean; visited: boolean; canZoom: boolean
  onScroll: (element: HTMLDivElement) => void
}) {
  const credits = comic.credits
  const [zoomedPages, setZoomedPages] = useState(() => new Set<string>())
  function toggleZoom(pageId: string) {
    setZoomedPages(current => {
      const next = new Set(current)
      if (next.has(pageId)) next.delete(pageId)
      else next.add(pageId)
      return next
    })
  }

  return <div id={id} className="showcase-comics-pages" role="tabpanel"
    aria-labelledby={tabId} tabIndex={0} hidden={!selected}
    onScroll={event => { if (selected) onScroll(event.currentTarget) }}>
    {visited && <div className="showcase-comics-content">
      {comic.chapters.map((chapter, chapterIndex) => <Fragment key={chapter.id}>
        {chapter.title && <h2 className="showcase-comics-chapter-title">{chapter.title}</h2>}
        {chapter.pages.map(({ src, alt, width, height }, index) => {
          const key = chapter.id + ':' + index
          const image = <img className="showcase-comic-image" src={src} alt={alt}
            width={width} height={height} loading={chapterIndex === 0 && index === 0 ? 'eager' : 'lazy'} decoding="async" />
          return canZoom ? <button key={key} type="button" className="showcase-comic-zoom"
            aria-label={'放大查看 ' + alt} aria-pressed={zoomedPages.has(key)}
            onClick={() => toggleZoom(key)}>{image}</button>
            : <div key={key} className="showcase-comic-sheet">{image}</div>
        })}
      </Fragment>)}
      {credits && <footer className="showcase-comics-credits" aria-label="作品署名">
        <dl>
          <div><dt>画师</dt><dd><a href={credits.artist.url} target="_blank" rel="noreferrer">{credits.artist.name}</a></dd></div>
          <div><dt>翻译</dt><dd>{credits.translation}</dd></div>
          {credits.proofreading && <div><dt>校对</dt><dd>{credits.proofreading}</dd></div>}
          <div><dt>嵌字</dt><dd>{credits.lettering}</dd></div>
        </dl>
        <a href={credits.sourceUrl} target="_blank" rel="noreferrer">B 站原文</a>
      </footer>}
    </div>}
  </div>
}
