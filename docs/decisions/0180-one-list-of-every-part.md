# 0180: One list of every part, written from the code

## Status

accepted

## Date

2026-12-15

## Context

An agent that interviews a person sees a handful of editor templates and nothing smaller. What else the kit has is in
`docs/parts.md`, 2,600 lines, which no agent reads in an interview (moonglass-158). The owner wants a workspace usable in
minutes, made mostly of parts that are there already, so an agent has to find them, and to be told when there is none.

## Decision

- **`docs/parts.json` is one list of every part**, kept in the repository: its name, what it is for in a line, what it is
  given and what it tells the app, the few lines that use it, a picture, its file, and whether it is ready as a panel.
- **It is written from the code and never by hand.** `scripts/parts.mjs` reads the declarations the compiler writes: the
  line over a part's function, its options and what is said over each. The use is the first there is of `docs/parts.md`,
  the head of its file, and the shortest in the demo or the kit itself. Its picture is its own,
  taken from the demo by `scripts/partpictures.mjs`, which is told by the parts themselves where each is drawn.
- **A part is a component an entry exports.** `@panel` over it says that it stands as a whole panel once given its data.
- **`findParts` searches it in a person's words** and answers in two voices: the parts that do what was asked, and those
  near it, with the words they say nothing of. The rarer words count more, in a part's name, its line and its everyday
  words (`@also`), then its heading and its options. Words no part knows, as a trade's own, are left out of the count and
  said back. Where nothing is near, **no answer is one too**: the part is to be made.
- **`@not` over a part says what it might be taken to do and does not**; `@helper` is a piece found by its name alone.
- **A gate holds it**: the list is what the code says, and no exported part is without its line, a use and a picture.

## Reasons

- The line, the options and their words stood in the code already; a second copy by hand would go stale at once.
- The compiler's declarations keep every comment and have one regular shape, so half a second and a small reader do it,
  through `tsc` as it is run already and no interface of it that may change.
- A search with no answer is worth as much as one with: an agent told a near miss builds on the wrong part.

## Alternatives considered

- **The compiler's own interface for tools.** In this version it is marked unstable, and the declarations have it all.
- **A list kept by hand beside `docs/parts.md`.** It would be a third place for each option.
- **Embeddings.** A model to carry or a service to call, for 175 lines that words find.

## Consequences

- A new part is not done until its line says what it is for, in words a person would ask by.
- What agents ask is kept word for word with the parts that answer (`test/partsasked.ts`), and what the list misses is
  mended in the words over the part, not in a table of the search's own. The first score, 55 of 56, was of askings made up
  by whoever made the search, and said nothing: a fresh agent's first 21 all found nothing. So every set is asked by
  somebody else, and scored before anything is changed for it: the second found 43 of 56.
- A part is pictured where the demo draws it, so a new one is drawn there somewhere. The pictures are taken again by hand when
  a part's look changes: nothing holds them to the parts as they are now. What stands over a page (a dialog, a menu's
  picker) is opened by a few lines in the script.

## Where it lives

`scripts/parts.mjs`, `scripts/partpictures.mjs`, `docs/shots/parts/`, `src/core/parts.ts`, `docs/parts.json`, the `parts` gate in `check`; `test/partslist.test.ts` beside
`test/partsasked.ts`.
