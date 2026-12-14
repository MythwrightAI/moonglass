# 0151: A loading screen, colours of one's own, and Mythwright's last small parts as options

## Status

accepted

## Date

2026-12-14

## Context

Gaps 146, 147, 148, 182, 205, 208, 226, 233 to 237 and 284 of Mythwright's client, left after 0.150.0. Mythwright wears a theme
somebody made of eight colours; shows a quiet screen before any script runs; adds a tab to a channel's tools from a
find box over grouped offers; heads a running page's drawer with an underlined row of tabs and no title; sizes the
window's tabs alike with a + after them; draws a linked row as a chip and a day in words; gives a column's menu lines of
its own; marks a comment public and says who is here; says under a card's path what its strokes mean; rules off a
group of mockups from the next; writes "+ New page" after a page's words; heads a month with its name at the left and
‹ Today › at the right; and sets an agent's line 30 px over its keys. moon glass wore only
the themes it ships, had no loading screen or offer picker, titled every peek, sized tabs by their words, drew ids and
the kept day, and gave a column's menu its own lines only.

## Decision

- **Colours of one's own** are worn by `wearOwnColours(colours)`: the eight worked out into every colour a look says
  (`ownColourList`, as Mythwright's `listOf`), put on the root over the look in use; colours that cannot be read are
  refused in a sentence.
- **A loading screen** is markup the app puts in its page (`.mg-booting`, with lines under its mark shown in turn by the
  sheet `bootingLinesSheet` works out) and `booted()` once the first view is drawn whole.
- **A find box over grouped offers** is `FindOffers`, in a `Popover` with `mg-find-offers-pop`.
- A route may be `untitled` in a peek, and **a drawer's row of tabs** is `ViewTabs look="drawer"`.
- **The dock's tabs** are sized by the tokens `tab-sizing` (`words` or `even`) and `tab-width`; a command the app
  registers as `tabs.new` stands as a + after the last tab; `app.tabLines` adds an app's lines to every tab's menu.
- A field's `kind: 'link'` draws the rows it names as chips by `linkTitle`, opened by `openLink`; `dayAs: 'words'` says
  a day as the reader's language does.
- `columnMenu.lines` is given the kit's lines and answers the lines drawn; `onMark` makes the head's mark a button; a menu
  line may say `said` at its end and be `quiet`, and a heading may be a `note`.
- A `Reply` may carry a `mark` after its time, and `Replies` takes `above` over its post box.
- A table's `underLead` is a row's own line where lines stand under it.
- `PathSteps legend` says under the path what its strokes mean; a gallery's `bands: 'rules'` draws a grouped view's
  bands as rules between groups; Prose's `newPageAt: 'end'` puts New page after everything, written "+ New page" in the
  button look; a calendar's `head: 'end'` with `said` lays its head as Mythwright's.

## Reasons

- Each is how Mythwright's client draws it, and the client is to look as it did.
- What is the app's stays the app's: its colours, its mark and lines, its offers, its menus' lines and what each opens.
  The kit holds no theme store, no list of who is here and no knowledge of what a column is for.
- Tab sizing and the + are tokens and a registered command, so every app keeps its tabs as they were until it says.

## Alternatives considered

- **An app's theme as a look of the kit's, registered by name.** A look is a whole set of sizes and colours; a theme of
  one's own changes colours alone and is worn over whatever look is in use, as Mythwright wears it.
- **A loading screen drawn by Preact.** It would come only once the script had run, which is what it is there to cover.
- **A + always after the tabs.** Most apps have no new tab to open; it stands only where the app registers one.

## Consequences

- A look of the kit's chosen row ground reads `--mg-own-row-chosen` first, so colours worn over it are not left orange.
- An app's `tabs.new` command is reached from the palette or its keys too, as every command is.

## Where it lives

`src/core/owncolours.ts`, `src/core/booting.ts`, `src/core/offers.ts`, `src/core/cells.ts`, `src/core/menu.ts`,
`src/core/places.ts`, `src/core/replies.ts`, `src/core/tokens.ts`, `src/core/app.ts`; `src/preact/looks.tsx`,
`booting.ts`, `findoffers.tsx`, `linked.tsx`, `peek.tsx`, `head.tsx`, `tabstrip.tsx`, `menu.tsx`, `views.tsx`,
`replies.tsx`, `table.tsx`; `src/styles/booting.css`, `findoffers.css`, `tabs.css`, `head.css`, `table.css`, `menu.css`,
`menulooks.css`, `replies.css`, `looks/mythwright.css`; the demo's Running page, Stones, window tabs, colours of one's
own and loading screen; `test/drawertabs.mjs`, `windowtabs.mjs`, `linkedcells.mjs`, `columnlines.mjs`, `owncolours.mjs`,
`booting.mjs`, `findoffers.mjs`, `needskey.mjs`, `cardcomments.mjs`.
