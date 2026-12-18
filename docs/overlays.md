# What opens over the page: presence and drawers

## Appearing and leaving

A modal, a drawer, a menu or a popover appears and leaves with one line: wrap the element in `<Presence>` and give it
whether it is shown. It stays in the page until it has left, however it was dismissed.

```tsx
import { Presence } from '../moonglass/src/preact/index.ts'; // where moon glass sits beside the app

<Presence show={open} kind="drawer" edge="right"><aside class="drawer">…</aside></Presence>
```

- `kind`: `pop` (the default: a small rise and grow, for a menu or a popover), `fade`, `scale` (a dialog), or
  `slide-left`, `slide-right`, `slide-up`, `slide-down`, the way it moves as it comes (a toast from below is
  `slide-up`), and `drawer`, all of it from its `edge` and back, at the reduced tier too (decision 0175).
- `origin`: where it grows from, as CSS's `transform-origin` (`top right` for a popover under a button at the right);
  `distance`: how far a slide goes (all of its width or height unless given); `duration`: milliseconds, over the
  tokens; `appear={false}`: no entrance when first drawn already shown; `onGone`: told once it has left.
- A modal is two that share `show`: the scrim fades and the dialog in it pops or scales.

  ```tsx
  <Presence show={open} kind="fade">
    <div class="mg-scrim" onPointerDown={(e) => e.target === e.currentTarget && close()} onMouseDown={keepFocus}>
      <Presence show={open} kind="scale"><div role="dialog">…</div></Presence>
    </div>
  </Presence>
  ```

- `usePresence(show, options)` gives `{ rendered, phase, class, style, inert }` for an element of one's own, with
  `presenceProps(shown, 'my-menu')` to put them on it.

The tier and the motion decide whether it moves, never the component: at *full* the kind plays, at *reduced* every
kind is a shorter fade, at *flat* or with reduced motion asked of the system it appears and leaves at once. The lengths
and easing are tokens (`--mg-motion-enter`, `--mg-motion-leave`, `--mg-motion-ease-enter`, `--mg-motion-ease-leave`).
Focus stays the component's to move (in as it appears, back as it is dismissed); a leaving element is inert. Draw an
overlay at the app's root: inside a panel, the panel's glass holds anything `position: fixed` to the panel.

## A side menu: drawers

A drawer comes in over the page from an edge, slides by presence (instant with reduced motion or at flat), and gives
the keyboard back to what opened it. Register it, and it has a command and a key:

```tsx
import { AppDrawer, drawerToggle } from '../moonglass/src/preact/index.ts';

app.drawers.add({ id: 'menu', title: 'Menu', key: 'alt+m', narrowSide: 'bottom' });

<button class="hamburger" aria-label="Menu" {...drawerToggle(app.drawers, 'menu')}>…</button>
<AppDrawer drawers={app.drawers} id="menu" header={<h2>My app</h2>} footer={<Settings />}>
  <button class="mg-drawer-item" onClick={() => (app.drawers.hide('menu'), newThing())}>New <kbd>Alt+N</kbd></button>
</AppDrawer>
```

- `app.drawers.add({ id, title, side, narrowSide, size, key, modal, scrimCloses })`: `side` is `left` (the default),
  `right` or `bottom`; `narrowSide` the side below 600 pixels wide; `size` its width (its height at the bottom);
  `modal: false` for one beside a page still in use; `scrimCloses: false` for one that must be answered.
  `app.drawers.show(id)`, `hide(id)`, `toggle(id)`, `isOpen(id)`, `listen(heard)`; the command `drawer.<id>`.
- `<AppDrawer drawers id header footer closer returnFocus>` draws a registered one; `<Drawer open onClose label side
  narrowSide size modal scrimCloses header footer closer returnFocus id>` one whose state the app keeps (`onClose` is
  told why: `escape`, `scrim`, `toggle`). `closer={false}` leaves out its close button; `returnFocus` names where the
  keyboard goes back to, where it should not be what had it as it opened. `data-autofocus` on an element inside
  takes the keyboard first as it opens; otherwise the body's first button does.
- `.mg-drawer-item` is a menu's row (its keys in a `kbd` at the end). Draw a drawer at the app's root.
