export const BOOK_MODES = ['pages', 'feed'] as const
export type BookMode = (typeof BOOK_MODES)[number]

/** A stored reading mode back to a mode; anything unknown (or nothing stored) is page by page. */
export const parseBookMode = (saved: string | null | undefined): BookMode =>
  BOOK_MODES.find((mode) => mode === saved) ?? 'pages'

/** The wanted page, or the nearest one the book holds; `start` while nothing is asked for. */
export const clampPage = (value: number | string, pages: readonly number[], start = 1): number => {
  const wanted = Math.trunc(Number(value)) || start
  return pages.includes(wanted) ? wanted : (pages.find((p) => p >= wanted) ?? pages.at(-1) ?? 1)
}

/**
 * The pages shown side by side, as in an open booklet: the cover stands alone, then an even page is the left one of its
 * pair. A page the book does not hold is left out.
 */
export const spreadOf = (page: number, pages: readonly number[]): number[] => {
  if (page <= 1) return pages.filter((p) => p === 1)
  const left = page % 2 === 0 ? page : page - 1
  return [left, left + 1].filter((p) => pages.includes(p))
}

/** The page before and after a spread, or null at the ends. */
export const pagesAround = (spread: readonly number[], pages: readonly number[]) => {
  const first = spread[0] ?? 1
  const last = spread.at(-1) ?? first
  return {
    prev: pages.findLast((p) => p < first) ?? null,
    next: pages.find((p) => p > last) ?? null
  }
}

/**
 * The page a printed contents row points to: its link's page, else its printed number shifted by `printedOffset` (the
 * pages before printed page 1). Null when the book does not hold that page.
 */
export const tocTarget = (
  linked: string | undefined,
  printed: string | null | undefined,
  book: { pages: readonly number[]; printedOffset: number }
): number | null => {
  const page = linked ? Number(linked) : Number(printed?.trim() || NaN) + book.printedOffset
  return book.pages.includes(page) ? page : null
}

export interface TocItem {
  page: number
  title: string
  /** 1 is a part, 2 an entry under it. */
  level?: 1 | 2
  /** What to print at the end of the row, usually the printed page number. */
  label?: string | number
  /** A part's colour; the entries under it share it. */
  color?: string
}

/** The contents with each entry's part colour: a level-2 entry takes the colour of the part above it. */
export const tocWithColors = (toc: readonly TocItem[]): TocItem[] => {
  let color: string | undefined
  return toc.map((item) => {
    if (item.level !== 2) color = item.color
    return { ...item, color }
  })
}
