# book-reader

A book reader shell for Vue 3 and Nuxt. It handles full screen on a phone, turning pages, a continuous feed, the contents panel and
forms printed in the book. You supply the pages, the words, the icons and the colours. It stores nothing.

```sh
bun add book-reader
```

## Use

```vue
<script setup lang="ts">
import { BookReader } from 'book-reader/vue'
import 'book-reader/style.css'

const page = ref(1)
const mode = ref<'pages' | 'feed'>('pages')
const load = (page: number) => $fetch<string>(`/books/my-book/${page}.html`)
</script>

<template>
  <BookReader
    v-model:page="page"
    v-model:mode="mode"
    :pages="[1, 2, 3, 4]"
    :toc="[{ page: 3, title: 'Chapter one', label: 1 }]"
    :labels="labels"
    :load="load"
    back-href="/books"
    @back="navigateTo('/books')"
  >
    <template #icon-back><ArrowLeft /></template>
  </BookReader>
</template>
```

Below 820px the reader covers the site: back is top left, the switches and the contents are top right, previous and next sit in the
bottom corners. From 1280px two pages stand side by side with the contents open beside them.

**`load` returns HTML that is rendered as is.** Pass only markup you trust or have sanitised.

### Props

| Prop | |
| --- | --- |
| `pages` | The page numbers the book holds, in order. |
| `page`, `mode`, `lang` | Each works with `v-model`. `mode` is `pages` or `feed`. |
| `labels` | Every word on the controls: `back`, `language`, `mode`, `pages`, `feed`, `contents`, `prev`, `next`, `loadFailed`. |
| `backHref` | Where back leads. A plain click emits `back` instead, so your router can navigate. |
| `load` | `(page, lang) => Promise<string>`. Called for the pages on or near the screen, and again when `lang` changes. |
| `langs` | `{ code, label }[]`. The switch is hidden with fewer than two. |
| `toc` | `{ page, title, level?, label?, color? }[]`. Level 1 is a part, level 2 an entry under it. |
| `fills` | Saved values of the printed blanks. Passing it, even empty, turns the blanks into inputs. |
| `printedOffset` | How many pages come before printed page 1. |
| `fullBelow`, `wideFrom` | The two breakpoints in px: 820 and 1280. `:full-below="Infinity"` covers the site at any width. |

### Slots

- `icon-back`, `icon-pages`, `icon-feed`, `icon-contents`, `icon-prev`, `icon-next`, and `lang` (gets `{ code, label }`). A button without an icon shows its label.
- `page` gets `{ page }` and draws one page itself, for a PDF canvas. The feed mounts it near the screen and unmounts it far away.
- `body` replaces the reading area, for an EPUB engine that pages by itself. The mode switch is hidden then.
- `title` (wide layout only), `tools` (extra buttons beside the switches), `footer`.

### Colours

Map these to your tokens. Unset, they follow the browser's `color-scheme`.

```css
.br {
  --br-bg: var(--bg);
  --br-surface: var(--surface);
  --br-ink: var(--ink);
  --br-muted: var(--muted);
  --br-line: var(--line);
  --br-soft: var(--soft);
  --br-shadow: var(--shadow);
}
```

Also `--br-page-ratio` (an empty page, `1 / 1.414`), `--br-feed-width` (`44rem`) and `--br-z` (`30`).

### Hiding the browser's own bars

Browsers allow full screen only inside a tap, so ask for it where the book is opened. Leaving the reader releases it. An iPhone has no
full screen for pages; there the reader still covers the site.

```ts
import { enterFullscreen } from 'book-reader'
// <NuxtLink to="/books/my-book" @click="enterFullscreen()">
```

### Fillable pages

Mark the printed blanks in the page's HTML exactly like this:

```html
<i class="bk-blank"></i>    <!-- a line of text -->
<span class="bk-ddd"></span> <!-- a number of up to 3 digits -->
<span class="bk-cb"></span>  <!-- a box -->
```

Each gets the key `<page>.<n>`, its position on the page. `@fill` reports `{ field, value, done }`: `done` is false while the reader is
typing and true once they leave the field, so save on `done` or after a pause. `isFieldKey` and `isFill` check what reaches your server.

### Contents rows inside a page

An `<a data-page="9">` leads to page 9. In a `.bk-toc-row` or `.bk-toc-bar` the whole row is clickable, and without a link the number in
its `.bk-n` is read as a printed page number and shifted by `printedOffset`.

## Development

```sh
bun install
bun run demo   # http://127.0.0.1:5198
bun run test
bun run e2e
```

Releasing: bump `version` in `package.json` and add its entries to `CHANGELOG.md`. When `ci` is green on `main`, the `publish` workflow
tags the commit and publishes it to npm. The very first publish is manual, because npm's trusted publisher can only be set up once the
package exists.

## License

[MIT](LICENSE)
