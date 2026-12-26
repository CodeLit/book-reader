# book-reader

A public npm package: the reader shell shared by several sites. API: `README.md`. What was checked and when: `docs/test-ledger.md`.

- No book content and no personal data, in the code, the demo, the tests or the docs. `docs/brief.md` is local only (gitignored).
- The host supplies words, icons, colours and storage. No default text, no icon glyphs, no palette.
- `src/vue.ts` uses render functions, not an SFC, so the build is plain `tsc`.
- `src/style.css` is plain CSS, not Tailwind: a host's Tailwind does not scan `node_modules`.
- The feed observes against the element that scrolls. In full screen that is the reader itself, and with the viewport as the root nothing
  loads ahead of the screen.
- After a jump the feed holds its page in place until the reader scrolls. The browser's scroll anchoring alone lands on a neighbour when
  several pages turn out shorter than their empty slots.
- npm: `0.0.1` belonged to an earlier package of this name, unpublished in 2024, and can never be published again.
- bun for everything except `npm publish`, which carries the trusted publishing and provenance.
