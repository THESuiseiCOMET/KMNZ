export interface ShowcaseComicPage {
  src: string
  alt: string
  width: number
  height: number
}

export interface ShowcaseComic {
  id: string
  title: string
  date: string | null
  era: 'classic' | 'new'
  chapters: { id: string; title?: string; pages: ShowcaseComicPage[] }[]
  credits?: {
    artist: { name: string; url: string }
    translation: string
    proofreading?: string
    lettering: string
    sourceUrl: string
  }
}

const ourDaysTitle = 'OUR DAYS ON THE KMNSTREET'
const ourDaysChapterStarts = [
  { page: 1, title: '第1話「来打个招呼吧」' },
  { page: 8, title: '第2話「Ollie」' },
  { page: 18, title: '第3話「KMNDay」' },
  { page: 28, title: '第4話「狂风呼啸般的Punchline」' },
  { page: 40, title: '第5話「赌上AJ1」' },
  { page: 54, title: '最終話「预感」' },
]
const ourDaysOtherSizes: Partial<Record<number, readonly [number, number]>> = {
  5: [1357, 1920],
  7: [1080, 1529],
  8: [848, 1200],
  9: [848, 1200],
  10: [848, 1200],
  11: [848, 1200],
  18: [650, 919],
  19: [1984, 2806],
  20: [1984, 2806],
  21: [1984, 2806],
  22: [1984, 2806],
  23: [1984, 2806],
  24: [1984, 2806],
  25: [1984, 2806],
  26: [1984, 2806],
  27: [1984, 2806],
  43: [4096, 2896],
  44: [1920, 1358],
  45: [1357, 1920],
  46: [1357, 1920],
  47: [1920, 1358],
  48: [1357, 1920],
  49: [1357, 1920],
}

const area111Title = 'The story to AREA111'
const area111PageSizes = [
  [866, 1199],
  [866, 1199],
  [2409, 4096],
  [704, 1200],
  [2402, 4096],
  [704, 1200],
  [2402, 4096],
  [704, 1200],
  [2402, 4096],
  [704, 1200],
  [1201, 2048],
  [704, 1200],
  [2402, 4096],
  [704, 1200],
  [2402, 4096],
  [704, 1200],
  [2402, 4096],
  [704, 1200],
  [2306, 3194],
] as const

export const showcaseComics: ShowcaseComic[] = [
  {
    id: 'our-days',
    title: ourDaysTitle,
    date: null,
    era: 'classic',
    chapters: ourDaysChapterStarts.map(({ page, title }, chapterIndex) => {
      const end = ourDaysChapterStarts[chapterIndex + 1]?.page ?? 64
      return {
        id: String(chapterIndex + 1),
        title,
        pages: Array.from({ length: end - page }, (_, index) => {
          const number = page + index
          const [width, height] = ourDaysOtherSizes[number] ?? [2480, 3508]
          return {
            src: './comics/our-days/' + number + (number <= 42 ? '.png' : '.jpg'),
            alt: ourDaysTitle + ' 第 ' + number + ' 页',
            width,
            height,
          }
        }),
      }
    }),
    credits: {
      artist: { name: '研そうげん', url: 'https://x.com/ken_sogen' },
      translation: 'HBK',
      lettering: 'HBK、moon3779',
      sourceUrl: 'https://www.bilibili.com/opus/849374424708677634',
    },
  },
  {
    id: 'rebirthday',
    title: 'KMNZREBIRTHDAY',
    date: null,
    era: 'new',
    chapters: [{
      id: '1',

      pages: Array.from({ length: 49 }, (_, index) => ({
        src: './comics/rebirthday/' + (index + 1) + '.png',
        alt: 'KMNZREBIRTHDAY 第 ' + (index + 1) + ' 页',
        width: 2740,
        height: 3803,
      })),
    }],
    credits: {
      artist: { name: '研そうげん', url: 'https://x.com/ken_sogen' },
      translation: '不爱看山茶花',
      proofreading: 'simizu1',
      lettering: '烧了个丙',
      sourceUrl: 'https://www.bilibili.com/opus/941097896836595714',
    },
  },
  {
    id: 'area111',
    title: area111Title,
    date: null,
    era: 'new',
    chapters: [{
      id: '1',
      pages: area111PageSizes.map(([width, height], index) => {
        const page = index + 1
        return {
          src: './comics/area111/' + page + (page === 5 ? '.png' : '.jpg'),
          alt: area111Title + ' 第 ' + page + ' 页',
          width,
          height,
        }
      }),
    }],
    credits: {
      artist: { name: '研そうげん', url: 'https://x.com/ken_sogen' },
      translation: '红叶天妇罗、六十夜咲夜、多樣体',
      lettering: '零崎玖识、烧了个丙',
      sourceUrl: 'https://www.bilibili.com/opus/1074807650215002121',
    },
  },
]
