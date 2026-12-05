import type { ShowcaseGallery } from '../data/showcaseMemberArt'

const galleryRequests = new Map<string, Promise<void>>()

function warmGalleryImage(src: string): Promise<void> {
  const existing = galleryRequests.get(src)
  if (existing) return existing
  const request = new Promise<void>(resolve => {
    const image = new Image()
    image.fetchPriority = 'low'
    image.onload = () => resolve()
    image.onerror = () => {
      galleryRequests.delete(src)
      resolve()
    }
    image.src = src
  })
  galleryRequests.set(src, request)
  return request
}

export function preloadShowcaseGalleries(posters: readonly HTMLImageElement[], galleries: readonly ShowcaseGallery[]) {
  const urls = new Set<string>()
  const cardCount = Math.max(0, ...galleries.map(gallery => gallery.images.length))
  // Load one card for each member before fetching their remaining cards.
  for (let index = 0; index < cardCount; index++) {
    for (const gallery of galleries) {
      const card = gallery.images[index]
      if (card) urls.add(card.src)
    }
  }

  const queue = urls.values()
  let cancelled = false
  async function preloadNext() {
    while (!cancelled) {
      const next = queue.next()
      if (next.done) return
      await warmGalleryImage(next.value)
    }
  }

  // Leave room for the page's visible images, including while the browser decodes its posters.
  void Promise.allSettled(posters.map(poster => poster.decode()))
    .then(() => Promise.all([preloadNext(), preloadNext()]))

  return () => { cancelled = true }
}
