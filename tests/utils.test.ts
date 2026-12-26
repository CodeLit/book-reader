import { describe, expect, it } from 'bun:test'
import {
  clampPage,
  fieldKinds,
  fillableHtml,
  isFieldKey,
  isFill,
  MAX_FILL_LENGTH,
  pagesAround,
  parseBookMode,
  spreadOf,
  tocTarget,
  tocWithColors
} from '../src/index'

const pages = [1, 2, 3, 4, 5, 6]

describe('pages', () => {
  it('pairs an even page with the odd one after it, the cover alone', () => {
    expect(spreadOf(1, pages)).toEqual([1])
    expect(spreadOf(2, pages)).toEqual([2, 3])
    expect(spreadOf(3, pages)).toEqual([2, 3])
    expect(spreadOf(6, pages)).toEqual([6])
  })

  it('steps to the pages around a spread', () => {
    expect(pagesAround([2, 3], pages)).toEqual({ prev: 1, next: 4 })
    expect(pagesAround([1], pages)).toEqual({ prev: null, next: 2 })
    expect(pagesAround([6], pages)).toEqual({ prev: 5, next: null })
  })

  it('falls back to the nearest page the book holds', () => {
    expect(clampPage('3', pages)).toBe(3)
    expect(clampPage('abc', pages)).toBe(1)
    expect(clampPage('99', pages)).toBe(6)
    expect(clampPage(0, pages, 2)).toBe(2)
  })

  it('reads a saved mode', () => {
    expect(parseBookMode('feed')).toBe('feed')
    expect(parseBookMode('scroll')).toBe('pages')
    expect(parseBookMode(null)).toBe('pages')
  })
})

describe('contents', () => {
  const book = { pages, printedOffset: 2 }

  it('follows the row link, else the printed number shifted to the real page', () => {
    expect(tocTarget('5', '9', book)).toBe(5)
    expect(tocTarget(undefined, ' 4 ', book)).toBe(6)
  })

  it('gives null for a page the book does not have, or a row with no number', () => {
    expect(tocTarget(undefined, '67', book)).toBeNull()
    expect(tocTarget(undefined, null, book)).toBeNull()
    expect(tocTarget(undefined, '', book)).toBeNull()
  })

  it('hands a part colour down to its entries', () => {
    const toc = tocWithColors([
      { page: 1, title: 'A', color: 'red' },
      { page: 2, title: 'a', level: 2 },
      { page: 3, title: 'B' }
    ])
    expect(toc.map((item) => item.color)).toEqual(['red', 'red', undefined])
  })
})

describe('fillable pages', () => {
  const HTML = 'Name: <i class="bk-blank"></i>(<span class="bk-ddd"></span>)<span class="bk-cb"></span> Yes'

  it('turns blanks into inputs keyed by page and position', () => {
    const html = fillableHtml(HTML, 7)
    expect(fieldKinds(HTML)).toEqual(['blank', 'ddd', 'cb'])
    expect(html).toContain('<input type="text" class="bk-blank" data-field="7.0"')
    expect(html).toContain('class="bk-ddd" data-field="7.1" inputmode="numeric"')
    expect(html).toContain('<input type="checkbox" class="bk-cb" data-field="7.2">')
    expect(fieldKinds(html)).toEqual([])
  })

  it('accepts only page.position keys and short texts or booleans', () => {
    expect(isFieldKey('7.12')).toBe(true)
    expect(isFieldKey('../7.1')).toBe(false)
    expect(isFill(true)).toBe(true)
    expect(isFill('x'.repeat(MAX_FILL_LENGTH + 1))).toBe(false)
    expect(isFill(3)).toBe(false)
  })
})
