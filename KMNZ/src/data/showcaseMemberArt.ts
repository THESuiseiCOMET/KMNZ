import oldLitaPortrait from '../assets/showcase/gallery/classic/lita-portrait.png'
import oldLitaDesign from '../assets/showcase/gallery/classic/lita-design.jpg'
import oldLitaDetail from '../assets/showcase/gallery/classic/lita-detail.png'
import lizPortrait from '../assets/showcase/gallery/classic/liz-portrait.png'
import lizDesign from '../assets/showcase/gallery/classic/liz-design.jpg'
import lizDetail from '../assets/showcase/gallery/classic/liz-detail.png'
import lizIllustration from '../assets/showcase/gallery/classic/liz-illustration.jpg'
import newLitaPortrait from '../assets/showcase/gallery/new/lita-portrait.png'
import newLitaDesign from '../assets/showcase/gallery/new/lita-design.jpg'
import newLitaIllustration from '../assets/showcase/gallery/new/lita-illustration.jpg'
import neroPortrait from '../assets/showcase/gallery/new/nero-portrait.png'
import neroDesign from '../assets/showcase/gallery/new/nero-design.jpg'
import neroIllustration from '../assets/showcase/gallery/new/nero-illustration.jpg'
import tinaPortrait from '../assets/showcase/gallery/new/tina-portrait.png'
import tinaDesign from '../assets/showcase/gallery/new/tina-design.jpg'
import tinaIllustration from '../assets/showcase/gallery/new/tina-illustration.jpg'

export type ShowcaseSticker = 'lita' | 'liz' | 'lita-new' | 'nero' | 'tina'

export const showcaseArtLabels = { portrait: '立绘', design: '设定图', detail: '初版服装设定', illustration: '插画' }
export type ShowcaseArtKind = keyof typeof showcaseArtLabels

export interface ShowcaseGallery {
  name: string
  era?: '旧时期' | '新时期'
  images: readonly { kind: ShowcaseArtKind; src: string }[]
}

export const showcaseMemberArt: Record<ShowcaseSticker, ShowcaseGallery> = {
  lita: {
    name: 'LITA', era: '旧时期',
    images: [
      { kind: 'portrait', src: oldLitaPortrait },
      { kind: 'design', src: oldLitaDesign },
      { kind: 'detail', src: oldLitaDetail },
    ],
  },
  liz: {
    name: 'LIZ',
    images: [
      { kind: 'portrait', src: lizPortrait },
      { kind: 'design', src: lizDesign },
      { kind: 'detail', src: lizDetail },
      { kind: 'illustration', src: lizIllustration },
    ],
  },
  'lita-new': {
    name: 'LITA', era: '新时期',
    images: [
      { kind: 'portrait', src: newLitaPortrait },
      { kind: 'design', src: newLitaDesign },
      { kind: 'illustration', src: newLitaIllustration },
    ],
  },
  nero: {
    name: 'NERO',
    images: [
      { kind: 'portrait', src: neroPortrait },
      { kind: 'design', src: neroDesign },
      { kind: 'illustration', src: neroIllustration },
    ],
  },
  tina: {
    name: 'TINA',
    images: [
      { kind: 'portrait', src: tinaPortrait },
      { kind: 'design', src: tinaDesign },
      { kind: 'illustration', src: tinaIllustration },
    ],
  },
}
