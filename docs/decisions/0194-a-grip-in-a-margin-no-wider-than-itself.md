# 0194: A grip in a margin no wider than itself

## Status

proposed

## Date

2026-12-18

## Context

0154 gave a block's handle a narrow form, the grip alone, where the margin left of the words has no room for the `+` too.
It wanted the grip's 18 px, its 6 px before the words and a pixel over: 25 px. 0160 took away the form below that, the
grip against the words, since Mythwright's client was read as drawing none in a margin of 20 px (gap 293, moonglass-112).

The client built on the kit now asks for it back (moonglass-187): Mythwright's client of before draws a grip in about
18 px, so on an ordinary page the owner has a grip there and none in the new one. The two readings may have measured the
margin from different edges; the new one has not been measured yet.

## Decision

- **The grip alone is drawn from its own width up**, 18 px times the look's `tall` (`handleFit`). Under that, nothing.
- **Its room before the words is what is left over** (`handleClear`): 6 px from a margin of 24 px up, a pixel less for
  each pixel less, and none at 18.
- The grip never lies over the words and never leaves the margin. Its size, its keys, its drag and its menu are the same
  in every margin.
- This supersedes one point of 0160, "`handleFit` gives nothing below the grip's room before the words". The rest of 0160
  holds, and so does 0154's grip alone.

## Reasons

- Without a grip a block there can be neither carried nor given its menu by the pointer. A grip near the words is less
  trouble than none.
- The room shrinks by the pixel, so a page made a little narrower never makes the grip jump or go before it must.

## Alternatives considered

- **The app draws its own grip under 25 px.** Two grips, of two makers, on one page as its width changes.
- **A smaller grip in a narrow margin.** Harder to take hold of where there is already the least room.
- **The least room an option of the part.** Each app would have to choose a number the part can work out.

## Consequences

- An app that gave a margin of 18 to 24 px and had no grip there now has one.
- Once the client of before is measured, the grip's place in such a margin may be moved to agree with it.

## Where it lives

`src/core/writing.ts` (`handleFit`, `handleClear`; `test/writing.test.ts`), `src/preact/blockhandle.tsx`,
`src/styles/writing.css`, the demo's Tight margin (`demo/writer.tsx`), `test/pagewriting.mjs` with the shot `grip-tight`.
