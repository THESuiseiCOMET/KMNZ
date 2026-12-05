export type ShowcasePhase = 'showcase' | 'entering' | 'console' | 'returning'
export const showcaseSessionKey = 'kmnzShowcaseEntered:v1'
export const showcaseDuration = 3000
export const showcasePosterExitDuration = 600
export const showcaseReducedDuration = 180
export const showcaseStickerMotionEnabled = false
export const showcaseMusicEnabled = false

export function initialShowcasePhase(page: string, storage?: Pick<Storage, 'getItem'>): ShowcasePhase {
  let saved: string | null = null
  try { saved = storage?.getItem(showcaseSessionKey) ?? null } catch { /* unavailable */ }
  if (saved === '0') return 'showcase'
  if (page === 'members') return 'showcase'
  if (page !== 'home') return 'console'
  if (saved === '1') return 'console'
  return 'showcase'
}

export function showcaseStep(phase: ShowcasePhase, action: 'enter' | 'return' | 'finish'): ShowcasePhase {
  if (action === 'enter' && phase === 'showcase') return 'entering'
  if (action === 'return' && phase === 'console') return 'returning'
  if (action === 'finish' && phase === 'entering') return 'console'
  if (action === 'finish' && phase === 'returning') return 'showcase'
  return phase
}
