/** Where the page is, calmed down. Fingers and keys scroll as ever; a mouse wheel's steps are smoothed. */
import { clamp, damp } from './maths'

export function createScroll(still: boolean) {
  let goal = window.scrollY
  let wheeling = false
  let at = window.scrollY
  let speed = 0
  const root = document.documentElement
  const most = () => root.scrollHeight - window.innerHeight

  const inside = (e: Event) =>
    (e.target as Element | null)?.closest?.('[data-own-scroll]') !== null && (e.target as Element | null) !== null
  if (!still)
    window.addEventListener(
      'wheel',
      (e) => {
        if (e.ctrlKey || e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY) || inside(e)) return
        e.preventDefault()
        const step = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaMode === 2 ? e.deltaY * window.innerHeight : e.deltaY
        if (!wheeling) goal = window.scrollY
        goal = clamp(goal + step, 0, most())
        wheeling = true
      },
      { passive: false },
    )
  // Anything else that moves the page takes over at once.
  const release = () => {
    wheeling = false
  }
  for (const type of ['touchstart', 'keydown', 'pointerdown'] as const)
    window.addEventListener(type, release, { passive: true })

  return {
    /** Once a frame. Returns the calmed position, in pixels. */
    step(seconds: number) {
      if (wheeling) {
        const next = damp(window.scrollY, goal, 11, seconds)
        if (Math.abs(goal - next) < 0.6) {
          window.scrollTo(0, goal)
          wheeling = false
        } else window.scrollTo(0, next)
      }
      const before = at
      at = still ? window.scrollY : damp(at, window.scrollY, 9, seconds)
      if (Math.abs(at - window.scrollY) < 0.05) at = window.scrollY
      speed = damp(speed, seconds > 0 ? (at - before) / seconds : 0, 8, seconds)
      return at
    },
    get speed() {
      return speed
    },
    /** To a place, gently. */
    to(y: number) {
      goal = clamp(y, 0, most())
      if (still) window.scrollTo(0, goal)
      else wheeling = true
    },
    /** To a place, at once. */
    jump(y: number) {
      wheeling = false
      window.scrollTo(0, y)
      at = window.scrollY
    },
  }
}
export type Scroll = ReturnType<typeof createScroll>
