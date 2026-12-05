import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import ShowcaseComicsReader from './ShowcaseComicsReader'
import { showcaseComics } from '../data/showcaseComics'
import ShowcaseMusic from './ShowcaseMusic'
import ShowcaseMemberGallery, { stickerPeelDuration } from './ShowcaseMemberGallery'
import { showcaseMemberArt } from '../data/showcaseMemberArt'
import type { ShowcaseSticker } from '../data/showcaseMemberArt'
import { showcaseDuration, showcasePosterExitDuration, showcaseStickerMotionEnabled } from '../lib/showcase'
import type { ShowcasePhase } from '../lib/showcase'
import classic from '../assets/showcase/LITALIZ.jpg'
import modern from '../assets/images/kmnz2.avif'
import logo from '../assets/images/KMNZLOGOW.webp'
import stickerPlate from '../assets/showcase/logo-sticker.svg'
import paperTexture from '../assets/showcase/paper-texture.png'
import liz from '../assets/showcase/LIZ-stick.png'
import lita from '../assets/showcase/LITA-stick.png'
import nero from '../assets/showcase/NERO-stick.png'
import tina from '../assets/showcase/TINA-stick.png'
import arrow from '../assets/icons/arrow-up-right.svg'
import '../showcase.css'

export const showcaseArtwork = { classic, modern, logo, stickerPlate, paperTexture, stickers: { liz, lita, 'lita-new': lita, nero, tina } }

const stickerGroove = { liz: 'black', lita: 'yellow', 'lita-new': 'yellow', nero: 'black', tina: 'white' } as const
const classicEraStickers = ['lita', 'liz'] as const
const newEraStickers = ['lita-new', 'nero', 'tina'] as const

function MemberSticker({ name, peeled, reattaching, onPeel, onReattached }: {
  name: ShowcaseSticker
  peeled: boolean
  reattaching: boolean
  onPeel: (name: ShowcaseSticker, button: HTMLButtonElement) => void
  onReattached: () => void
}) {
  const { name: memberName, era } = showcaseMemberArt[name]
  return <span className={'showcase-sticker showcase-sticker-' + name} data-peeled={peeled || undefined} data-reattaching={reattaching || undefined}>
    <button
      type="button"
      className="showcase-sticker-button"
      aria-label={'撕开 ' + memberName + (era ? ' ' + era : '') + ' 贴纸查看图片'}
      aria-haspopup="dialog"
      onClick={event => onPeel(name, event.currentTarget)}
    >
      <span className="showcase-sticker-groove" aria-hidden="true" data-groove={showcaseStickerMotionEnabled ? stickerGroove[name] : undefined}
        onAnimationEnd={event => { if (event.animationName === 'showcase-member-reattach') onReattached() }}
      >
        <img src={showcaseArtwork.stickers[name]} alt="" draggable={false} />
      </span>
    </button>
  </span>
}

const leftTear = 'M777 -8 C781 26 774 48 780 78 L777 97 781 107 776 124 C774 156 766 178 766 206 L761 217 765 225 760 241 C756 271 754 296 748 323 L751 336 745 349 747 360 C740 395 736 421 729 449 L732 458 727 469 731 480 C728 508 719 526 721 553 L716 567 720 579 715 591 C710 622 704 645 703 671 L698 680 702 691 697 703 C695 731 685 750 687 776 L682 789 686 800 679 817 C677 850 677 877 672 903 L678 918 675 929 680 951'
const rightTear = 'M953 -8 C965 22 962 43 954 65 L957 79 949 91 952 103 C944 133 934 153 934 183 L929 197 933 210 927 222 C923 252 918 277 916 300 L920 312 912 326 915 340 C908 373 905 396 898 420 L902 434 895 444 899 457 C892 480 885 501 886 526 L882 538 888 552 884 564 C890 597 899 617 903 643 L900 655 908 666 906 679 C916 708 922 729 930 749 L927 762 936 774 934 786 C946 814 958 835 970 858 L968 871 980 883 978 894 C989 917 999 935 1010 951'
const seamShape = leftTear + ' L1010 951 C985 916 969 881 952 846 L948 826 936 805 935 786 929 766 930 749 C910 703 898 662 889 615 L884 586 886 564 882 538 886 526 C881 500 897 460 898 420 L907 386 915 340 912 326 916 300 C919 255 928 216 934 183 L940 143 952 103 949 91 954 65 C964 31 962 11 953 -8 Z'
const bottomTear = 'M-8 800 L31 807 61 804 91 811 126 808 159 813 194 811 231 817 266 813 302 817 338 812 375 817 414 815 451 820 488 816 527 823 565 821 604 828 641 826 677 833 715 829 752 835 789 833 827 839 865 836 904 842 944 840 981 848 1017 852 1054 866 1088 871 1120 886 1158 876 1194 880 1230 866 1266 866 1302 857 1338 861 1376 853 1413 857 1453 850 1491 846 1526 838 1564 836 1604 823 1640 820 1680 810 V951 H-8 Z'

export default function Showcase({ phase, onEnter, enterRef, mediaActive = false, comicId, onComicSelect, onComicsClose }: {
  comicId?: string; onComicSelect: (id: string) => void; onComicsClose: () => void
  mediaActive?: boolean; phase: ShowcasePhase; onEnter: () => void; enterRef: RefObject<HTMLButtonElement | null>
}) {
  const stage = useRef<HTMLElement>(null)
  const galleryTrigger = useRef<HTMLButtonElement>(null)
  const comicsTrigger = useRef<HTMLButtonElement>(null)

  const [lastComic, setLastComic] = useState(comicId)
  if (comicId && comicId !== lastComic) setLastComic(comicId)
  const comicsOpen = phase === 'showcase' && Boolean(comicId)
  const [activeMember, setActiveMember] = useState<ShowcaseSticker | null>(null)
  const [reattachingMember, setReattachingMember] = useState<ShowcaseSticker | null>(null)
  const busy = phase !== 'showcase'
  const artworkBlocked = comicsOpen || activeMember !== null

  useLayoutEffect(() => {
    if (!busy && !comicsOpen && lastComic) comicsTrigger.current?.focus({ preventScroll: true })
  }, [busy, comicsOpen, lastComic])

  useEffect(() => {
    if (busy || comicsOpen) {
      galleryTrigger.current = null
      setActiveMember(null)
      setReattachingMember(null)
    }
  }, [busy, comicsOpen])

  function peelSticker(name: ShowcaseSticker, button: HTMLButtonElement) {
    if (busy || artworkBlocked) return
    galleryTrigger.current = button
    setReattachingMember(null)
    setActiveMember(name)
  }

  function closeGallery() {
    setActiveMember(null)
    if (!busy) {
      if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) setReattachingMember(activeMember)
      galleryTrigger.current?.focus({ preventScroll: true })
    }
    galleryTrigger.current = null
  }

  if (phase === 'console') return null
  const gallery = activeMember ? showcaseMemberArt[activeMember] : undefined
  return <section ref={stage} className="showcase" data-phase={phase} data-comics-open={comicsOpen || undefined}
    aria-label="KMNZ SHOWCASE" aria-busy={busy} inert={busy}
    style={{'--sticker-peel-duration':stickerPeelDuration+'ms','--showcase-time':showcaseDuration+'ms','--showcase-exit-time':showcasePosterExitDuration+'ms','--showcase-return-delay':(showcaseDuration-showcasePosterExitDuration)+'ms'} as React.CSSProperties}>
    <ShowcaseMusic phase={phase} mediaActive={mediaActive} rootRef={stage} />
    <div className="showcase-track">
      <div className="showcase-artwork" inert={comicsOpen} aria-hidden={comicsOpen || undefined}>
        <svg className="showcase-masks" width="0" height="0" aria-hidden="true" focusable="false"><defs>
          <clipPath id="showcase-classic-cut" clipPathUnits="objectBoundingBox"><path transform="scale(.0005980861 .0010626993)" d={'M-8 -8 H777 ' + leftTear.slice(leftTear.indexOf('C')) + ' H-8 Z'} /></clipPath>
          <clipPath id="showcase-new-cut" clipPathUnits="objectBoundingBox"><path transform="scale(.0005980861 .0010626993)" d={rightTear + ' H1680 V-8 Z'} /></clipPath>
          <clipPath id="showcase-classic-mobile-cut" clipPathUnits="objectBoundingBox"><path d="M0 0H1V.446C.88 .438 .82 .451 .74 .442L.71 .447 .69 .442C.58 .451 .51 .44 .43 .448L.4 .443 .37 .448C.25 .439 .15 .451 0 .444Z" /></clipPath>
          <clipPath id="showcase-new-mobile-cut" clipPathUnits="objectBoundingBox"><path d="M0 .557C.13 .564 .19 .551 .29 .559L.32 .554 .35 .56C.46 .552 .55 .566 .64 .557L.68 .562 .71 .556C.81 .563 .89 .552 1 .559V1H0Z" /></clipPath>
        </defs></svg>
        <div className="showcase-paper" aria-hidden="true" />
        <figure className="showcase-poster showcase-classic" style={{ clipPath: 'var(--showcase-classic-clip)' }}>
          <img src={classic} alt="LITA 与 LIZ，经典时期主视觉" fetchPriority="high" decoding="async" draggable={false} />
        </figure>
        <figure className="showcase-poster showcase-new" style={{ clipPath: 'var(--showcase-new-clip)' }}>
          <img src={modern} alt="LITA、NERO 与 TINA，新时期主视觉" fetchPriority="high" decoding="async" draggable={false} />
        </figure>
        <svg className="showcase-seam" viewBox="0 0 1672 941" preserveAspectRatio="none" aria-hidden="true" focusable="false">
          <defs>
            <clipPath id="showcase-paper-cut"><path d={seamShape} /></clipPath>
            <filter id="showcase-paper-fiber" x="-15%" y="-2%" width="130%" height="104%"><feTurbulence type="fractalNoise" baseFrequency=".12" numOctaves="2" seed="9" result="fiber" /><feDisplacementMap in="SourceGraphic" in2="fiber" scale="3" xChannelSelector="R" yChannelSelector="G" /></filter>
          </defs>
          <g className="showcase-paper-groove" data-groove="paper">
          <path d={seamShape} fill="#f1f0eb" />
          <image href={paperTexture} width="1672" height="941" clipPath="url(#showcase-paper-cut)" preserveAspectRatio="none" />
          <path className="showcase-paper-edge" d={leftTear} filter="url(#showcase-paper-fiber)" />
          <path className="showcase-paper-edge showcase-paper-edge-right" d={rightTear} filter="url(#showcase-paper-fiber)" />
          </g>
        </svg>
        <svg className="showcase-bottom" viewBox="0 780 1672 171" preserveAspectRatio="none" aria-hidden="true" focusable="false">
          <defs>
            <clipPath id="showcase-bottom-cut"><path d={bottomTear} /></clipPath>
            <clipPath id="showcase-bottom-hit" clipPathUnits="objectBoundingBox">
              <path transform="scale(.0005980861 .0058479532) translate(0 -780)" d={bottomTear} />
            </clipPath>
          </defs>
          <path className="showcase-bottom-shadow" d={bottomTear} fill="none" stroke="#171513" strokeWidth="9" />
          <path d={bottomTear} fill="#1b1b1c" />
          <image href={paperTexture} width="1672" height="941" preserveAspectRatio="none" clipPath="url(#showcase-bottom-cut)" />
          <path className="showcase-bottom-edge" d={bottomTear} fill="none" stroke="#fffdf5" strokeWidth="3" filter="url(#showcase-paper-fiber)" />
        </svg>
        <button ref={comicsTrigger} type="button" className="showcase-comics-trigger" disabled={busy}
          aria-label="打开漫画" aria-controls={lastComic ? 'showcase-comics' : undefined}
          onClick={() => {
            if (busy || artworkBlocked) return
            onComicSelect(lastComic ?? showcaseComics[0].id)
          }}>
          <span className="showcase-comics-label">COMICS<img src={arrow} alt="" aria-hidden="true" /></span>
        </button>
        <div className="showcase-center">
          <div className="showcase-logo-sticker"><div className="showcase-logo-groove" data-groove={showcaseStickerMotionEnabled ? 'logo' : undefined}>
            <img className="showcase-sticker-plate" src={stickerPlate} alt="" draggable={false} />
            <img className="showcase-logo" src={logo} alt="KMNZ" draggable={false} />
          </div></div>
          <button ref={enterRef} type="button" className="showcase-enter" onClick={onEnter} disabled={busy} aria-label="ENTER，进入 KMNZ 网站">
            <span>ENTER</span><img src={arrow} alt="" aria-hidden="true" />
          </button>
        </div>
        <div className="showcase-classic-stickers">
          {classicEraStickers.map(name => <MemberSticker key={name} name={name} peeled={activeMember === name} reattaching={reattachingMember === name} onPeel={peelSticker} onReattached={() => setReattachingMember(current => current === name ? null : current)} />)}
        </div>
        <div className="showcase-stickers">
          {newEraStickers.map(name => <MemberSticker key={name} name={name} peeled={activeMember === name} reattaching={reattachingMember === name} onPeel={peelSticker} onReattached={() => setReattachingMember(current => current === name ? null : current)} />)}
        </div>
      </div>
      {lastComic && <ShowcaseComicsReader active={comicsOpen} comicId={comicId ?? lastComic}
        onSelect={onComicSelect} onBack={onComicsClose} />}
    </div>
    {!busy && gallery && <ShowcaseMemberGallery gallery={gallery} onClose={closeGallery} />}
  </section>
}
