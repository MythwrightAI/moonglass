# 0175: A drawer slides from its edge, and a drawer over a view

## Status

accepted

## Date

2026-12-15

## Context

The owner, 2026-12-15, pressing a card of ArgoFab's plan: the drawer should slide out and not just appear, and that
should be moon glass's default (moonglass-145). The kit's own drawers and the side peek slid at the full tier, but only
faded at reduced, and one turned round on its way jumped to its place first. And there was no part for what ArgoFab
drew: one thing's details over a view, beside the rest of it. It drew an aside of its own, which only appeared.

## Decision

- **Presence has a kind of its own for it, `drawer`**, with the `edge` it stands at. All of it comes in from that edge
  and goes out to it, by its place alone: it is laid out once, as large from its first frame, and never faded.
- **At the reduced tier it slides still**, in that tier's shorter time, where every other kind is a fade (0009). With
  motion off or at flat it is there at once, as everything is.
- **Turned round on its way it goes back from where it is**, in its share of the time: how far it is out is worked out
  from the easing (`outAt`), so nothing is read from the page.
- **The drawers, the side peek and `ViewDrawer` are drawn by it.**
- **`ViewDrawer` is a drawer over any view**: a head, a body that scrolls and a foot, over its nearest positioned element
  and shifting nothing in it. `at` names what it shows. Another name fades in, in place; a press on what opened it
  closes it (0174). Its size is dragged by its edge or moved by the arrows there and told, and the app keeps it. In a
  narrow view it is a sheet from the bottom.

## Reasons

- A thing that comes from the edge it stands at says where it went when it goes; one that appears has to be found.
- A slide by its place costs no layout, so there is nothing to save by fading it at reduced.

## Alternatives considered

- **The four slide kinds, with the edge worked out by each part.** They fade as they move and, at reduced, only fade;
  toasts and banners still want that.
- **Reading the place from the page as it is turned round.** The hook has no element, and the read would force a layout.
- **`Drawer` drawn in a view.** It is the page's: fixed, modal by default, with a scrim and Tab kept inside.

## Consequences

- `slideOf` is gone from `src/core/drawer.ts`: a drawer's presence is its kind and its side.
- A link that opened the side peek shuts it when pressed again.

## Where it lives

`src/core/presence.ts`, `src/preact/presence.tsx`, `src/styles/presence.css`, `src/core/viewdrawer.ts`,
`src/preact/viewdrawer.tsx`; `test/presence.test.ts`, `test/viewdrawer.test.ts` and `test/edges.mjs`.
