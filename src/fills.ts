/** A filled-in value: the text of a blank or the state of a box. */
export type BookFill = string | boolean
export type BookFills = Record<string, BookFill>

export interface FillChange {
  /** `<page>.<n>`: the n-th blank or box of the page. */
  field: string
  value: BookFill
  /** False while the reader is still typing, true once the field is left or a box is ticked. */
  done: boolean
}

export const MAX_FILL_LENGTH = 200
const BLANK = /<(i|span) class="bk-(blank|ddd|cb)"><\/\1>/g
const FIELD = /^\d{1,4}\.\d{1,3}$/

/** For the host's server: a key and a value worth storing. */
export const isFieldKey = (key: unknown): key is string => typeof key === 'string' && FIELD.test(key)
export const isFill = (value: unknown): value is BookFill =>
  typeof value === 'boolean' || (typeof value === 'string' && value.length <= MAX_FILL_LENGTH)

/** The kind of each printed blank of a page, in order: blank (text), ddd (a short number) or cb (a box). */
export const fieldKinds = (html: string): string[] => [...html.matchAll(BLANK)].map((match) => match[2] ?? '')

/** The page's printed blanks (`<i class="bk-blank"></i>`) as inputs keyed `<page>.<n>`; `applyFills` sets their values. */
export const fillableHtml = (html: string, page: number): string => {
  let n = 0
  return html.replace(BLANK, (_match, _tag, kind: string) => {
    const key = `${page}.${n++}`
    if (kind === 'cb') return `<input type="checkbox" class="bk-cb" data-field="${key}">`
    const size = kind === 'ddd' ? 'inputmode="numeric" maxlength="3"' : `maxlength="${MAX_FILL_LENGTH}"`
    return `<input type="text" class="bk-${kind}" data-field="${key}" ${size}>`
  })
}

/** A text field is named by the printed label before it, a box by the words after it. */
const labelOf = (input: HTMLInputElement): string => {
  const near = input.type === 'checkbox' ? input.nextSibling : input.previousSibling
  // A row holding only a blank is the second line of the field above it.
  const row = input.closest('.bk-row, p, div')
  const text = near?.textContent || row?.textContent || row?.previousElementSibling?.textContent || ''
  return text.replace(/[:(]\s*$/, '').trim()
}

/** Put the saved values into the inputs under `root`. The field being typed in is left alone. */
export const applyFills = (root: ParentNode, fills: BookFills): void => {
  for (const input of root.querySelectorAll<HTMLInputElement>('input[data-field]')) {
    const value = fills[input.dataset.field ?? '']
    if (input.type === 'checkbox') input.checked = value === true
    else if (document.activeElement !== input) input.value = typeof value === 'string' ? value : ''
    if (!input.hasAttribute('aria-label')) input.setAttribute('aria-label', labelOf(input))
  }
}

/** The change an `input` or `change` event reports, or null when it did not come from a printed blank. */
export const readFill = (event: Event): FillChange | null => {
  const input = event.target as HTMLInputElement
  const field = input.dataset?.field
  if (!field) return null
  return { field, value: input.type === 'checkbox' ? input.checked : input.value, done: event.type === 'change' }
}
