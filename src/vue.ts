import {
  computed,
  defineComponent,
  h,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowReactive,
  watch,
  type PropType,
  type Ref,
  type SlotsType,
  type VNode
} from 'vue'
import { watchFeed, type Feed } from './feed.js'
import { applyFills, fillableHtml, readFill, type BookFills, type FillChange } from './fills.js'
import { FULL_BELOW, leaveFullscreen } from './fullscreen.js'
import { clampPage, pagesAround, spreadOf, tocTarget, tocWithColors, type BookMode, type TocItem } from './pages.js'

/** Resolves to the page's HTML. It is rendered as is: only pass markup you trust or have sanitised. */
export type LoadPage = (page: number, lang: string) => Promise<string>

/** Every word the reader shows or says, already in the reader's language. */
export interface ReaderLabels {
  back: string
  language: string
  mode: string
  pages: string
  feed: string
  contents: string
  prev: string
  next: string
  /** On the button that stands in for a page that did not load; pressing it tries again. */
  loadFailed: string
}

export interface ReaderLang {
  code: string
  label: string
}

const PageHtml = defineComponent({
  name: 'BookReaderPage',
  props: {
    page: { type: Number, required: true },
    lang: { type: String, required: true },
    load: { type: Function as PropType<LoadPage>, required: true },
    fills: { type: Object as PropType<BookFills>, default: undefined },
    failedLabel: { type: String, required: true }
  },
  setup(props) {
    const html = ref<string>()
    const failed = ref(false)
    const root = ref<HTMLElement>()

    const run = async () => {
      const { page, lang } = props
      failed.value = false
      try {
        const loaded = await props.load(page, lang)
        // A slower answer for the language left behind must not replace the current one.
        if (lang === props.lang && page === props.page) html.value = props.fills ? fillableHtml(loaded, page) : loaded
      } catch (error: unknown) {
        console.error(`book page ${page} did not load`, error)
        if (lang === props.lang && page === props.page) {
          html.value = undefined
          failed.value = true
        }
      }
    }
    onMounted(run)
    watch(() => [props.page, props.lang], run)
    watch([html, () => props.fills], () => root.value && props.fills && applyFills(root.value, props.fills), {
      deep: true,
      flush: 'post'
    })

    return () => {
      if (failed.value) return h('button', { type: 'button', class: 'br-btn br-failed', onClick: run }, props.failedLabel)
      return html.value === undefined ? null : h('div', { ref: root, class: 'br-page', innerHTML: html.value })
    }
  }
})

export const BookReader = defineComponent({
  name: 'BookReader',
  props: {
    /** The page numbers the book holds, in order. */
    pages: { type: Array as PropType<readonly number[]>, required: true },
    page: { type: Number, required: true },
    mode: { type: String as PropType<BookMode>, default: 'pages' },
    lang: { type: String, default: '' },
    /** The language switch; hidden with fewer than two. */
    langs: { type: Array as PropType<readonly ReaderLang[]>, default: () => [] },
    toc: { type: Array as PropType<readonly TocItem[]>, default: () => [] },
    labels: { type: Object as PropType<ReaderLabels>, required: true },
    /** Loads a page's HTML. Not needed when the `page` or `body` slot draws the pages. */
    load: { type: Function as PropType<LoadPage>, default: undefined },
    /** Saved values of the printed blanks. Passing it (even empty) turns the blanks into inputs. */
    fills: { type: Object as PropType<BookFills>, default: undefined },
    /** How many pages come before printed page 1, for the contents rows inside a page. */
    printedOffset: { type: Number, default: 0 },
    backHref: { type: String, required: true },
    /** Below this width (px) the book covers the site; `Infinity` covers it always. */
    fullBelow: { type: Number, default: FULL_BELOW },
    /** From this width (px) two pages stand side by side and the contents stay open. */
    wideFrom: { type: Number, default: 1280 }
  },
  emits: {
    'update:page': (_page: number) => true,
    'update:mode': (_mode: BookMode) => true,
    'update:lang': (_lang: string) => true,
    fill: (_change: FillChange) => true,
    /** A plain click on the back link; the host navigates. */
    back: () => true
  },
  slots: Object as SlotsType<{
    /** The title block of the wide layout. */
    title: {}
    /** One page, drawn by the host. */
    page: { page: number }
    /** The whole reading area, for a renderer that pages by itself (EPUB). */
    body: {}
    /** Extra buttons beside the language and mode switches. */
    tools: {}
    footer: {}
    /** A language's flag or short name; its code by default. */
    lang: ReaderLang
    /** Icons. A button without one shows its label as text. */
    'icon-back': {}
    'icon-pages': {}
    'icon-feed': {}
    'icon-contents': {}
    'icon-prev': {}
    'icon-next': {}
  }>,
  setup(props, { emit, slots }) {
    const root = ref<HTMLElement>()
    const paper = ref<HTMLElement>()
    const full = ref(false)
    const wide = ref(false)
    const tocOpen = ref(false)
    const near = shallowReactive(new Set<number>())

    const feed = computed(() => props.mode === 'feed' && !slots.body)
    const current = computed(() => clampPage(props.page, props.pages))
    const docked = computed(() => wide.value && !full.value)
    const spread = computed(() =>
      docked.value && !feed.value && !slots.body ? spreadOf(current.value, props.pages) : [current.value]
    )
    const around = computed(() => pagesAround(spread.value, props.pages))
    const toc = computed(() => tocWithColors(props.toc))

    const slotOf = (page: number) => paper.value?.querySelector<HTMLElement>(`[data-slot="${page}"]`)
    let watched: Feed | undefined
    /** Bring the page to the top of the screen. */
    const show = (page: number) => {
      if (feed.value) watched?.show(page)
      else if (full.value) root.value?.scrollTo({ top: 0 })
      else root.value?.scrollIntoView({ block: 'start' })
    }

    // The page the feed itself reported: the parent echoing it back must not scroll.
    let viewed: number | undefined
    const restart = async () => {
      watched?.stop()
      watched = undefined
      near.clear()
      const page = current.value
      await nextTick()
      if (!feed.value || !paper.value || watched) return
      watched = watchFeed(paper.value, {
        onNear: (page, isNear) => {
          if (isNear) return near.add(page)
          // An emptied slot keeps the shape its page had, so the pages below do not jump.
          const slot = slotOf(page)
          if (slot?.querySelector('.br-page')) slot.style.aspectRatio = `${slot.offsetWidth} / ${slot.offsetHeight}`
          near.delete(page)
        },
        onView: (page) => {
          viewed = page
          if (page !== props.page) emit('update:page', page)
        }
      })
      watched.show(page)
    }

    const go = (page: number | null) => {
      if (page === null) return
      if (!docked.value) tocOpen.value = false
      viewed = undefined
      if (page === props.page) show(page)
      else emit('update:page', page)
    }
    watch(current, async (page) => {
      if (page === viewed) return
      await nextTick()
      show(page)
    })

    const queries: (() => void)[] = []
    const watchWidth = (px: number, target: Ref<boolean>, below: boolean) => {
      const query = window.matchMedia(`(min-width: ${px}px)`)
      const update = () => (target.value = query.matches !== below)
      update()
      query.addEventListener('change', update)
      queries.push(() => query.removeEventListener('change', update))
    }
    onMounted(() => {
      // An infinite width makes the query invalid, which never matches: "always full" and "never wide".
      watchWidth(props.fullBelow, full, true)
      watchWidth(props.wideFrom, wide, false)
      watch(docked, (is) => (tocOpen.value = is), { immediate: true })
      // Compared by content: a host may build the array anew on every render.
      watch([feed, full, () => props.pages.join()], restart, { immediate: true })
    })
    onBeforeUnmount(() => {
      watched?.stop()
      for (const off of queries) off()
      leaveFullscreen()
    })

    const onBack = (event: MouseEvent) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      event.preventDefault()
      emit('back')
    }
    // The contents rows inside a page lead to other pages. The whole row counts: its number and dots carry no link of their own.
    const followLink = (event: MouseEvent) => {
      const target = event.target as HTMLElement
      const row = target.closest('.bk-toc-row, .bk-toc-bar')
      const link = row?.querySelector<HTMLElement>('a[data-page]') ?? target.closest<HTMLElement>('a[data-page]')
      if (!row && !link) return
      const page = tocTarget(link?.dataset.page, row?.querySelector('.bk-n')?.textContent, props)
      if (page === null) return
      event.preventDefault()
      go(page)
    }
    const onFill = (event: Event) => {
      const change = readFill(event)
      if (change) emit('fill', change)
    }

    const button = (label: string, onClick: () => void, icon: VNode[] | string | undefined,attrs: Record<string, unknown> = {}) =>
      h('button', { type: 'button', class: 'br-btn', 'aria-label': label, onClick, ...attrs }, icon ?? label)

    const pageOf = (page: number) =>
      slots.page
        ? h('div', { class: 'br-page' }, slots.page({ page }))
        : props.load &&
          h(PageHtml, {
            page,
            lang: props.lang,
            load: props.load,
            fills: props.fills,
            failedLabel: props.labels.loadFailed
          })

    const tools = () =>
      h('div', { class: 'br-tools' }, [
        props.langs.length > 1 &&
          h(
            'div',
            { class: 'br-seg', role: 'group', 'aria-label': props.labels.language },
            props.langs.map((lang) =>
              button(lang.label, () => emit('update:lang', lang.code), slots.lang?.(lang) ?? lang.code, {
                'aria-pressed': lang.code === props.lang
              })
            )
          ),
        !slots.body &&
          h('div', { class: 'br-seg', role: 'group', 'aria-label': props.labels.mode }, [
            button(props.labels.pages, () => emit('update:mode', 'pages'), slots['icon-pages']?.({}), {
              'aria-pressed': !feed.value
            }),
            button(props.labels.feed, () => emit('update:mode', 'feed'), slots['icon-feed']?.({}), {
              'aria-pressed': feed.value
            })
          ]),
        slots.tools?.({}),
        toc.value.length > 0 &&
          button(props.labels.contents, () => (tocOpen.value = !tocOpen.value), slots['icon-contents']?.({}), {
            'aria-expanded': tocOpen.value
          })
      ])

    const contents = () =>
      h('div', { class: 'br-toc' }, [
        h('nav', { 'aria-label': props.labels.contents }, [
          h(
            'ol',
            toc.value.map((item) =>
              h('li', { class: item.level === 2 ? 'br-sub' : 'br-part', style: item.color && { '--part': item.color } }, [
                h(
                  'button',
                  {
                    type: 'button',
                    'aria-current': spread.value.includes(item.page) ? 'page' : undefined,
                    onClick: () => go(item.page)
                  },
                  [h('span', item.title), item.label !== undefined && h('span', { class: 'br-label' }, item.label)]
                )
              ])
            )
          )
        ])
      ])

    const sheets = () =>
      feed.value
        ? props.pages.map((page) =>
            h('div', { key: page, class: 'br-slot', 'data-slot': page }, [near.has(page) && pageOf(page)])
          )
        : spread.value.map((page) =>
            // A right-hand page alone (the cover) stays on the right of the open book.
            h('div', { key: page, class: ['br-slot', page % 2 === 1 && 'br-right'] }, [pageOf(page)])
          )

    return () =>
      h(
        'div',
        {
          ref: root,
          class: ['br', { 'br-full': full.value, 'br-docked': docked.value && tocOpen.value }],
          onKeydown: (event: KeyboardEvent) => {
            if (event.key === 'Escape' && !docked.value) tocOpen.value = false
          }
        },
        [
          h('div', { class: 'br-bar' }, [
            h(
              'a',
              { class: 'br-btn br-back', href: props.backHref, 'aria-label': props.labels.back, onClick: onBack },
              slots['icon-back']?.({}) ?? props.labels.back
            ),
            h('div', { class: 'br-title' }, slots.title?.({})),
            tools(),
            h('div', { class: 'br-turn' }, [
              button(props.labels.prev, () => go(around.value.prev), slots['icon-prev']?.({}), {
                disabled: around.value.prev === null
              }),
              h('span', { class: 'br-count' }, `${current.value} / ${Math.max(...props.pages)}`),
              button(props.labels.next, () => go(around.value.next), slots['icon-next']?.({}), {
                disabled: around.value.next === null
              })
            ])
          ]),
          h('div', { class: 'br-main' }, [
            tocOpen.value && toc.value.length > 0 && contents(),
            slots.body
              ? h('div', { class: 'br-body' }, slots.body({}))
              : h(
                  'div',
                  {
                    ref: paper,
                    class: ['br-paper', feed.value ? 'br-feed' : docked.value && 'br-spread'],
                    lang: props.lang || undefined,
                    onClick: followLink,
                    onInput: onFill,
                    onChange: onFill
                  },
                  sheets()
                )
          ]),
          slots.footer && h('div', { class: 'br-footer' }, slots.footer({}))
        ]
      )
  }
})
