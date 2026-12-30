# 0226: The playback bar under a finger

## Status

proposed

## Date

2026-12-30

## Context

On a phone or a tablet the playback bar's buttons were about 30 by 28 px, and its timeline told the app a new place at the
first touch, also where the finger only meant to scroll the page; a touch the system broke off left the new place standing.
MoonForge met this and wrote rules of its own. [0211](0211-rows-a-finger-can-press.md) gave a finger the outline's lines and
the menu's items and said that nothing else is changed; that sentence no longer holds. 0211 itself is not edited.

## Decision

- **Where the pointer is coarse**, the bar's buttons, speeds and timeline are at least 44 px tall and its buttons 36 px wide,
  and the timeline has a grip drawn for a finger. In a room too small for that, the buttons give way in width, never in height.
  A compact top bar gives the playback bar a row of its own.
- **A press with a finger tells nothing** until it goes along the timeline or lifts. Gone up or down first, it is a scroll. Broken
  off after places were told, the place from before is told as let go.
- The sizes go by the media (`pointer: coarse`) and the rule by the press (`pointerType: 'touch'`): sizes have to be there
  before anybody presses, and what a press means is that press's own, so a mouse on a tablet and a finger on a laptop are both
  served.
- The rule is pure (`src/core/fingerslide.ts`), for another slider to use. None does yet.

## Reasons

- Somebody who only scrolls past the bar must change nothing.
- An app's `seek` stays as it is; it hears fewer calls with a finger, and the same ones with anything else.

## Alternatives considered

- **Larger controls for every pointer.** A mouse needs none of it.
- **Waiting a moment before a touch counts.** A slow scroll would still move the place, and a quick drag would lag.
- **Each app with rules of its own**, as MoonForge did.

## Consequences

- Once a finger has had its part, what the browser still sends for it is not heard. A press or a key is heard at once, and a
  value that comes with neither, as from a screen reader, from half a second after the last finger has gone.
- The timeline is drawn by the kit, not the browser, where the pointer is coarse, but in forced colours.

## Where it lives

`src/core/fingerslide.ts`, `src/preact/fingerslide.ts`, `src/preact/transport.tsx`, `src/preact/fittransport.ts`,
`src/styles/touch.css`, `src/styles/parts.css` (`touch-action`); `test/fingerslide.test.ts`, `test/touch.test.ts`,
`test/transporttouch.mjs`.
