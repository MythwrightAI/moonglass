# Parts lifted from ArgoFab

The owner, 2026-12-13: "moonglass should essentially handle 99% of what needs to be done with the visual layer." What
ArgoFab built for itself and any editor would want is here, each with its pure part tested in `test/`, a browser
check, and a place in a demo. Decision 0023 records it.

## The glass composer

```tsx
<Composer look="glass" placeholder="Describe it" onSend={({ text, files }) => send(text, files)} />
```

- `look`: `plain` (the default: flush, its own fill) or `glass`: a pane of glass over what is behind it, a thin light
  edge and a sheen, what is behind it blurred at the full tier only (`--mg-composer-glass-filter`), the edge alone at
  flat. Its corners are `--mg-radius-glass` (14 px), the owner's one exception to square corners.
- Whole pixels: 17 px words on a 26 px line (`GLASS_SIZE`, `GLASS_LINE`), 6 px above and below, so one line's box is
  38 px at any device ratio; the + and Send are as tall as one line.
- The letters sit on the line's middle for the font the page has: `letterShift(ascent, descent, xHeight, line)` (pure)
  and `centreLetters()`, which sets `--mg-field-shift` on the root (whole pixels).
- Any composer's field is as tall as its words, rounded up (`Math.ceil(scrollHeight)`, and a pixel more where the
  browser's rounded measures still leave it short), and scrolls only once it is as tall as it grows (`rows` lines):
  then it is marked `data-full`, and only then shows a scrollbar.

`test/composer.test.ts`; `test/composer.mjs` (one line 38 px at ratios 1, 1.25 and 1.5, no scrollbar until full, 14 px
corners). In the bubbles demo (`/bubbles/`).

## The tooltip

```tsx
<button aria-label="Send" {...tooltip('Send', 'Enter')}>…</button>      // data-tip, data-tip-key, aria-keyshortcuts
<button {...tooltip('Views', null, 'right')}>…</button>                 // a side it would rather stand on
<Tips />                                                                 // one for the page; Workbench draws it
```

- Shown `TIP_WAIT_MS` (400 ms) after the pointer rests on, or the keyboard reaches, anything with `data-tip`; by
  presence (a fade); put away as the pointer or the keyboard leaves, on Esc, on a press, or as the page scrolls.
- A small pane, glass at the full tier and solid below, square corners: the label and the key as a chip.
- Where it stands is `tipPlace(thing, size, view, prefer = 'below', gap = 6, margin = 8)` (pure): the side it asks for
  where it fits, else the opposite, else one of the other two; centred on its thing and kept 8 px inside the window.
- Never the browser's own `title`: the kit's rail, tools, tabs, transport, composer, drawer, dialog, pills, props and
  the three templates name their things with `tooltip()`.

`test/tooltip.test.ts`; `test/kit.mjs`. On the demo's rail, tools and top bar.

## The gliding `Segmented`

```tsx
<Segmented label="Look" options={['moon', 'neutral', 'calm'] as const} value={look} onChange={setLook} names={{ moon: 'Moon' }} />
<div class="my-row"><Glide chosen='[aria-selected="true"]' class="my-mark" />…</div>   // any row of choices
```

- One mark under the chosen choice glides to the next (280 ms, `cubic-bezier(0.65, 0, 0.35, 1)`), as Mythwright's
  client slides its tabs' mark; ← → (and ↑ ↓) choose. At once on first paint, with calm or reduced motion, or at flat.
- `Glide` keeps a mark (its row `position: relative`) on whatever `chosen` finds among the row's children, told by the
  row changing, never looking. A glide under way whose segment changes size (a mark leaving it as it is chosen) goes
  on from where the mark is drawn, for what was left of it: never started again, never a jump. `glideTo(tab, row)`,
  `glides({ shown, other, still, moving })` and `glideLeft(elapsed)` are its pure part.
- An immediate panel's choices (`ui.choice`) glide the same way.

`test/glide.test.ts`; `test/kit.mjs`. In the demo's Help and settings, and its Charts/Tiles views.

## Dialogs: `app.dialogs`

```tsx
app.dialogs.add({ id: 'help', title: 'Help and settings', key: 'f1', size: 'large' });   // a command dialog.help, and F1
app.dialogs.addSection('help', { id: 'about', title: 'About', body: () => <About />, order: 90 });
app.dialogs.show('help', 'about');   app.dialogs.hide();   app.dialogs.toggle('help');

<Dialog open={open} onClose={(why) => setOpen(false)} label="Load project" size="small" footer={<Buttons />}>…</Dialog>
```

- Registered as drawers are: each dialog is given a command (`dialog.<id>`, "Open or close …") and its key in the
  built-in layer; `Workbench` draws the one open (`AppDialogs`). One at a time.
- Sections are registered into a dialog by name, by whoever has one (`order`, then as added; one of the same id takes
  its place), listed down its left; ↑ ↓, Home and End move along them; on a narrow screen they run across its top.
- A sheet over the middle of the page and a scrim, by presence; the keyboard taken in as it opens (to `data-autofocus`,
  else the chosen section, else its first control), kept inside (Tab goes round), and given back as it closes; Esc
  wherever the keyboard is, its key, its close button or a click on the scrim close it (`scrimCloses: false` keeps it).
- `Dialog` alone draws one for state the app keeps. Sizes `small`, `medium`, `large`.
- The pure parts: `Dialogs`, `sectionsInOrder`, `sectionStep`, and the drawer's `focusAfter` and `trapStep`.

`test/dialog.test.ts`; `test/kit.mjs`. The demo's Help and settings (F1, or the rail's ?).

## The slide stage and the slow motion

```tsx
<SlideStage at={at} onGo={setAt} label="Tour">{slides}</SlideStage>
```

- `--mg-motion-slow` (560 ms) and `--mg-motion-slow-ease` (`cubic-bezier(0.65, 0, 0.35, 1)`): the kit's slow motion.
- A stage of a fixed size (as its parent sizes it), every slide laid in it top-aligned, so the first line starts at the
  same height on every slide; one shown at a time, the others hidden from the keyboard and a screen reader. A slide
  taller than the stage scrolls inside it.
- Going to another is a crossfade and a short drift (`SLIDE_DRIFT`, 24 px) inside the stage alone, so nothing outside
  it is laid out again; a new go while one is under way turns from where it is; a far jump is one move (the slides
  between are never shown). ← →, Home and End go, where `onGo` is given. Instant with calm motion, or at flat.
- Each slide is kept by its child's own `key` (its place where it has none, `slideKeyOf`), so a slide put before the
  others leaves the one in view, and its state (a half-done edit), where they were. Give slides keys.
- While the slide in view is taller than the stage, the stage says `data-overflowing`, for an app to draw fades at
  its edges (`.mg-stage[data-overflowing] { mask-image: … }`).
- `slideLook(index, at, drift)`, `placeOf`, `slideKey` and `slideKeyOf` are its pure part.

`test/stage.test.ts`; `test/kit.mjs`. The Tour in the demo's Help and settings.

## Square corners

Every radius is a token (decision 0021): `--mg-radius` (2 px), `--mg-radius-small` (1 px), `--mg-radius-round` (circles
only), `--mg-radius-pill` (a switch's track only) and `--mg-radius-glass` (14 px, the glass composer only, decision
0023). `test/corners.test.ts` fails on any other.
