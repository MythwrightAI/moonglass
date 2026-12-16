# 0184: No words under twelve pixels, as an app comes

## Status

accepted

## Date

2026-12-15

## Context

The owner wants no words under 12 px in an app as it comes. The kit had 174 sizes under it in its styles, most of them 11, taken
from Mythwright's client and from dense editors. Each of two fresh writers hunted through the styles for them, and one put
every rule right by a script as its app opened.

## Decision

- **One token, `least-words` (`--mg-least`), is the smallest any words are drawn**: 12 as an app comes. A part keeps the size it has,
  and is drawn at that or at the least, the larger. Words written on a canvas ask for it by `leastWords`.
- **A dense app lowers it**, and 0 leaves each part its own size. The demo does, so that it stays measured as it was.

## Reasons

- What is readable is not to be found out by each app again.
- A size of each part's own is still wanted where an app is fitted to another (Mythwright's client), and by dense editors.

## Alternatives considered

- **Every small size made 12 in the styles.** The sizes measured from Mythwright's client would be gone, with no way back.
- **The size token (`size`) made larger.** It grows every word and every row, and the small ones are still small.

## Consequences

- An app that takes this version has its small words grow, and what stands round them with it. Where that is not wanted, it sets
  the token. Mythwright's client does, to measure as it did.
- The backdrop's targeting display keeps its 9 px: it is a picture of one, and no words to be read.
- A new size under 12 in the styles is written `max(var(--mg-least, 12px), …)`: a test holds it.

## Where it lives

`src/core/tokens.ts`, `src/preact/scale.ts` (`leastWords`), every sheet in `src/styles/` and `src/templates/`; `test/least.test.ts`,
`test/firstapp.mjs`.
