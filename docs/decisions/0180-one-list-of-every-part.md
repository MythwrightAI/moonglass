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
  the head of its file, and the shortest in the demo or the kit itself. The picture is one its section names.
- **A part is a component an entry exports.** `@panel` over it says that it stands as a whole panel once given its data.
- **`findParts` searches it in a person's words**: the words that count, the rarer counting more, in its name and its line,
  then its heading, what else is said of it and its options. A part that has less than half of what was asked is not an
  answer, and **no answer is one too**: it says that the part is to be made.
- **A gate holds it**: the list is what the code says, and no exported part is without its line and a use.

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
- `test/partsasked.ts` holds what people ask and what should answer, with askings no part answers. Half set the search and
  half were kept to try it; two of those were looked at as its order was changed, so they are no longer quite unseen.
- Pictures are there for what `docs/parts.md` names a shot of: 72 parts so far.

## Where it lives

`scripts/parts.mjs`, `src/core/parts.ts`, `docs/parts.json`, the `parts` gate in `check`; `test/partslist.test.ts` beside
`test/partsasked.ts`.
