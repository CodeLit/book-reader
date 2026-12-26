import { ArrowLeft, BookOpen, ChevronLeft, ChevronRight, List, ScrollText } from 'lucide-vue-next'
import { createApp,defineComponent, h, ref } from 'vue'
import { enterFullscreen, parseBookMode, type BookFills } from '../src/index'
import { BookReader } from '../src/vue'

const query = new URLSearchParams(location.search)
const pages = Array.from({ length: 40 }, (_, i) => i + 1)
// The tests read what was asked for and what came back.
const log = { loads: [] as string[], fills: [] as unknown[] }
Object.assign(window, { log })

let broken = query.has('broken')
const load = async (page: number, lang: string) => {
  log.loads.push(`${lang}:${page}`)
  if (broken && page === 1) {
    broken = false
    throw new Error('the demo breaks page 1 once')
  }
  if (page === 2)
    return `<h2>${lang} contents</h2><p class="bk-toc-row"><a data-page="9">Nine</a> <span class="bk-n">7</span></p>
      <p class="bk-toc-row">Printed ten <span class="bk-n">10</span></p>`
  return `<h2>${lang} page ${page}</h2><p>Name: <i class="bk-blank"></i></p><p><span class="bk-cb"></span> Done</p>`
}

const Demo = defineComponent(() => {
  const open = ref(!query.has('list'))
  const page = ref(Number(query.get('page') ?? 1))
  const mode = ref(parseBookMode(query.get('mode')))
  const lang = ref('en')
  const fills = ref<BookFills>({ '1.0': 'Saved' })
  return () =>
    !open.value
      ? h('button', { onClick: () => (enterFullscreen(), (open.value = true)) }, 'Open the book')
      : h(
          BookReader,
          {
            pages: [...pages],
            page: page.value,
            'onUpdate:page': (next: number) => (page.value = next),
            mode: mode.value,
            'onUpdate:mode': (next) => (mode.value = next),
            lang: lang.value,
            'onUpdate:lang': (next: string) => (lang.value = next),
            langs: [
              { code: 'en', label: 'English' },
              { code: 'pt', label: 'Português' }
            ],
            toc: [
              { page: 1, title: 'Cover', color: 'teal' },
              { page: 5, title: 'Chapter one', level: 2, label: 3 },
              { page: 20, title: 'Part two', color: 'crimson', label: 18 }
            ],
            labels: {
              back: 'All books',
              language: 'Language',
              mode: 'Reading mode',
              pages: 'Page by page',
              feed: 'Continuous',
              contents: 'Contents',
              prev: 'Previous page',
              next: 'Next page',
              loadFailed: 'The page did not load. Try again'
            },
            load,
            fills: fills.value,
            onFill: (change) => {
              log.fills.push(change)
              fills.value = { ...fills.value, [change.field]: change.value }
            },
            printedOffset: 2,
            backHref: '/books',
            onBack: () => (open.value = false)
          },
          {
            title: () => h('strong', 'A demo book'),
            'icon-back': () => h(ArrowLeft),
            'icon-pages': () => h(BookOpen),
            'icon-feed': () => h(ScrollText),
            'icon-contents': () => h(List),
            'icon-prev': () => h(ChevronLeft),
            'icon-next': () => h(ChevronRight)
          }
        )
})

createApp(Demo).mount('#app')
