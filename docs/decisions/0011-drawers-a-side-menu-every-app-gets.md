# 0011: Drawers: a side menu or sheet every app gets, sliding by presence, registered by name

## Status

accepted

## Date

2026-12-12

## Context

ArgoFab drew its own side menu (`argofab/ui/sidenav.tsx`): a panel that slides in from the left over the page by moon
glass's presence, frosted glass where the browser blurs, Esc or a click outside to close it, the keyboard in as it
opens and back to the menu button as it closes, and only after it was open (a reload had left a focus ring on the
button). The owner (2026-12-12) asked that it come from moon glass and animate by default: "it should be default when
pulling from moonglass".

Presence ([0009](0009-presence-one-primitive-for-appearing-and-leaving.md)) already decides whether a thing moves; the
tiers ([0008](0008-gpu-primitives-on-a-ladder-and-native-shaders.md)) decide its look.

## Decision

- **The rules are the core's** (`src/core/drawer.ts`), pure and tested: the side it slides from (`slideOf`: the
  presence kind towards the middle), the side it takes on a narrow screen (`sideFor`, below 600 pixels), where the
  keyboard goes (`focusAfter`: in as it opens; back as it closes only after it was open, and only from inside it or
  from nowhere), how Tab goes round while modal (`trapStep`), and what closes it (`closesOn`: Esc, its key, its close
  button always; a click on the scrim unless it must be answered).
- **Registered by name**: `app.drawers.add({ id, title, side, narrowSide, size, key, modal, scrimCloses })`. One is
  open at a time. Each is given a command `drawer.<id>` (open it, or close it if open) and its key in the built-in
  layer, as a tool is, so it is never unreachable and a person may rebind it.
- **The binding draws** (`src/preact/drawer.tsx`): `<Drawer open onClose label …>` for an app that keeps its own
  state, and `<AppDrawer drawers={app.drawers} id>` for a registered one, with a header slot, a close button, a body
  that scrolls on its own and a footer slot. `drawerToggle(drawers, id)` gives a button its `aria-expanded`,
  `aria-controls` and click.
- **Animated by default**: it comes and goes by presence, so at full it slides from its edge, at reduced it is a short
  fade, and at flat or with reduced motion it is instant. Its scrim fades with it.
- **Modal by default**: a scrim covers the page; a click on it lands on the scrim whole (closing it, where it may),
  never on what is beneath, even while the scrim fades out; Tab stays inside. A drawer that is not modal has no
  scrim and leaves the page usable beside it.
- **Its look is the tier's tokens** (`--mg-drawer-bg`, `-filter`, `-depth`, `-scrim` in `tiered.css`): the look's glass
  at full (frosted where the look has glass: the glow look), solid at reduced (no blur there, and what shows through
  unblurred is noise) and at flat. A look or an app sets `--look-drawer`, `--look-drawer-filter`, `--look-drawer-depth`
  and `--look-drawer-scrim` for its own.

## Reasons

- The owner's word: every app on moon glass gets the menu, animating, without writing it.
- The focus rules ArgoFab found by a fault (a ring on the button after a reload) are written once, as a pure function
  with cases, so no app finds them again.
- A registered drawer with a command and a key follows decision 0005 (keys for every app) for free.

## Alternatives considered

- **Leave it to each app, with presence as the only shared part.** Every app writes the scrim, the focus rules and
  the trap again, and ArgoFab's fixes stay in ArgoFab.
- **Close the scrim on pointerdown, as ArgoFab did.** The scrim leaves the page before the click lands, and the click
  falls through to whatever was beneath; closing on the click itself keeps it on the scrim.
- **A trap that pulls the keyboard back whenever it leaves.** It fights the palette and the shortcuts sheet, which
  open over a drawer by their keys; keeping Tab inside and covering the page with the scrim is enough.

## Consequences

- A drawer is drawn at the app's root: inside a panel whose glass or transform holds `position: fixed`, it would be
  held to the panel, as every overlay is (0009).
- Esc pressed inside a drawer is its own, and does not reach the app's keys.
- `test/drawer.test.ts` holds the rules; `test/drawer.mjs` holds the demo's and the starter's menus to them.

## Where it lives

- `src/core/drawer.ts`, `src/core/app.ts` (`drawers`, the commands and keys), `test/drawer.test.ts`.
- `src/preact/drawer.tsx`, `src/styles/drawer.css`, the tokens in `src/styles/tiered.css`.
- The demo's menu (`demo/menu.tsx`, Alt+G and the rail's Menu button), the starter's (Alt+M), `test/drawer.mjs`.
