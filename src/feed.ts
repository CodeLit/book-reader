// Pages load this far above and below the screen; the reading line is a 1% strip at 35% of the screen height.
const LOAD_MARGIN = '150% 0px'
const READING_LINE_MARGIN = '-35% 0px -64% 0px'

// A root margin grows only the observer's root. Inside a scrolling box the box still clips the pages, so nothing would load ahead
// with the viewport as the root: the root has to be the box itself.
const scrollerOf = (el: HTMLElement): HTMLElement | null => {
  for (let node: HTMLElement | null = el; node && node !== document.body; node = node.parentElement)
    if (/auto|scroll/.test(getComputedStyle(node).overflowY)) return node
  return null
}

export interface FeedHandlers {
  /** A page came near the screen (render it) or went far from it (it can be dropped). */
  onNear: (page: number, near: boolean) => void
  /** The page now under the reading line. */
  onView: (page: number) => void
}

export interface Feed {
  /** Jump to a page and keep it at the top while the pages around it load, until the reader scrolls. */
  show: (page: number) => void
  stop: () => void
}

// How long after the last layout change a jump counts as settled.
const SETTLED_MS = 3000
const READER_SCROLLS = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const

/** Watch the `[data-slot="<page>"]` elements inside `paper`. Observers, not a scroll listener: no work per scroll event. */
export const watchFeed = (paper: HTMLElement, { onNear, onView: report }: FeedHandlers): Feed => {
  const root = scrollerOf(paper)

  // Pages rarely match the shape of their empty slots. When several load at once the browser's scroll anchoring loses the target,
  // so the jump is repeated on every size change.
  let held: number | undefined
  let settle: ReturnType<typeof setTimeout> | undefined
  const release = () => {
    clearTimeout(settle)
    held = undefined
  }
  const align = () => {
    if (held === undefined) return
    paper.querySelector(`[data-slot="${held}"]`)?.scrollIntoView({ block: 'start' })
    clearTimeout(settle)
    settle = setTimeout(release, SETTLED_MS)
  }
  const show = (page: number) => {
    held = page
    align()
    report(page)
  }
  const onView = (page: number) => held === undefined && report(page)
  const resized = new ResizeObserver(align)
  for (const type of READER_SCROLLS) window.addEventListener(type, release, { capture: true, passive: true })

  const pageOf = (entry: IntersectionObserverEntry) => Number((entry.target as HTMLElement).dataset.slot)
  const loader = new IntersectionObserver(
    (entries) => entries.forEach((entry) => onNear(pageOf(entry), entry.isIntersecting)),
    { root, rootMargin: LOAD_MARGIN }
  )
  const line = new IntersectionObserver(
    (entries) => {
      const hit = entries.findLast((entry) => entry.isIntersecting)
      if (hit) onView(pageOf(hit))
    },
    { root, rootMargin: READING_LINE_MARGIN }
  )
  for (const slot of paper.querySelectorAll('[data-slot]')) {
    loader.observe(slot)
    line.observe(slot)
    resized.observe(slot)
  }
  return {
    show,
    stop: () => {
      release()
      for (const observer of [loader, line, resized]) observer.disconnect()
      for (const type of READER_SCROLLS) window.removeEventListener(type, release, { capture: true })
    }
  }
}
