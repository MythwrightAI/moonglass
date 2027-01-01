# Parts lifted from ArgoFab

The owner, 2026-12-13: "moonglass should essentially handle 99% of what needs to be done with the visual layer." What
ArgoFab built for itself and any editor would want is here, each with its pure part tested in `test/`, a browser
check, and a place in a demo. Decision 0023 records it.

**Writing an app? Read [first-app.md](first-app.md), one page, and not this.** To find a part rather than read of one: `node scripts/parts.mjs --find "rows on a calendar"`, or `findParts` over
`docs/parts.json`, the list of all of them (decision 0180).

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
  presence (a fade); put away as the pointer or the keyboard leaves, on Esc, on a press, or as the page scrolls; never
  while a pointer button is held (a drag).
- A small pane, glass at the full tier and solid below, square corners: the label and the key as a chip.
- Open, it follows its thing (moonglass-241): change what you hand `tooltip()` and the tip says so at once, measured and placed again.
- Where it stands is `tipPlace(thing, size, view, prefer = 'below', gap = 6, margin = 8)` (pure): the side it asks for
  where it fits, else the opposite, else one of the other two; centred on its thing and kept 8 px inside the window.
- Never the browser's own `title`: the kit's rail, tools, tabs, transport, composer, drawer, dialog, pills, props and
  the three templates name their things with `tooltip()`. A native `title` an app has is moved to `data-tip` as the
  pointer or the keyboard comes (decision 0027), and again as the app writes another, so it is drawn by the kit's tooltip too and the
  browser's never shows.

`test/tooltip.test.ts`; `test/kit.mjs`. On the demo's rail, tools and top bar.

## The gliding `Segmented`

```tsx
<Segmented label="Look" options={['moon', 'neutral', 'calm'] as const} value={look} onChange={setLook} names={{ moon: 'Moon' }} />
<div class="my-row"><Glide chosen='[aria-selected="true"]' class="my-mark" />…</div>   // any row of choices
```

- One mark under the chosen choice glides to the next (180 ms, `cubic-bezier(0.2, 0, 0, 1)`), as Mythwright's
  client slides its tabs' mark; ← → (and ↑ ↓) choose. At once on first paint, with calm or reduced motion, or at flat.
- `Glide` keeps a mark (its row `position: relative`) on whatever `chosen` finds among the row's children, told by the
  row changing, never looking. A glide under way whose segment changes size (a mark leaving it as it is chosen) goes
  on from where the mark is drawn, for what was left of it: never started again, never a jump. `glideTo(tab, row)`,
  `glides({ shown, other, still, moving })` and `glideLeft(elapsed)` are its pure part.
- An immediate panel's choices (`ui.choice`) glide the same way.
- A menu item's `face` puts the app's someone at its start as an avatar, and `wrap` lets its label and hint wrap whole
  (gap 75); an `IconButton`'s `marked` puts a dot on it and says its words with its name, as a board column's `marked`
  does on its menu's button.
- `ChoiceCards` (gap 76): a few options as cards, each its name and sentence, one chosen; a radio group (Tab in on the
  chosen, the arrows, Home and End choosing along, Space), labelled by its `Field`; `lay="row"` side by side.
- `counts` puts a count beside an option's name in the faint ink, the chosen option then bold (gap 74): the demo's
  Run, `counts={{ all: 8, failed: 1 }}`.
- The token `segmented-height` (0, as tall as its words and room) sets each option's height, times `--mg-tall`, its
  words centred, the row 6 px taller for its padding and border (gap 84): Mythwright's options are 28 px.
- **Every tab and section list glides by default** (decision 0047): the dock's tab strip, a dialog's sections and the
  table views' tabs, as Mythwright's do: 180 ms, `cubic-bezier(0.2, 0, 0, 1)`, held to whole device pixels. `axis`
  says how the mark stands: `box` (all of the chosen one), `x` (a line along its foot) or `y` (a bar down its left).
  A part that draws its own row: `<Glide axis="x" class="my-mark" />` in it, or `useGlide(rowRef, 'my-mark', { axis })`.
  While a row has its mark, its chosen one draws no indicator of its own.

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
- `Dialog` alone draws one for state the app keeps. Sizes `small`, `medium`, `large`; or `width`, in pixels, where the app
  sets it (a registered dialog's `width` too): Mythwright's forms are 600 (gap 98). Within a narrow window it is the
  window less 32 px, as every size is.
- One opened inside another (moonglass-206) is drawn on the page's body, whole in the window, its scrim over the one it
  came from: the app's contexts reach it, and a style an app scopes to the outer dialog's class does not. Esc, or a press
  on its scrim, closes the one on top alone and gives the keyboard back to what opened it.
- The pure parts: `Dialogs`, `sectionsInOrder`, `sectionStep`, `openedOver`, `heightOver`, and the drawer's `focusAfter`
  and `trapStep`.

- A settings page (decision 0060): `addSettingsPage(app, { dialog: 'help', path: '/settings' })` registers a view and
  its routes that show a dialog's sections as a whole page, the list at the left as the dialog has it (the mark
  gliding, ↑ ↓ Home End), the chosen one beside it under its heading. Each section has an address under the page's
  (`/settings/keys`; the first is the page's own), a step of the tab's walk. Pure: `sectionChosen`, `sectionAddress`.
- A section's `group` lists it under that heading on the page, its `glyph` before its name, and its `action` (`{ label,
  run, glyph }`) at the right of its title (Secrets › Add a secret; gap 57, 0.57.0). Pure: `sectionGroups`, `sectionsListed`.

`test/dialog.test.ts`; `test/kit.mjs`; `test/settings.mjs`, with the shot `settings-page`. The demo's Help and settings
(F1, or the rail's ?), and as a page (Alt+Shift+S).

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

## Layout tokens: `app.tokens`

```ts
const { refused } = app.tokens.apply({ 'slide-ms': 400, 'content-width': 720 }); // at once, no reload
app.tokens.apply(readFromFile, { whole: true });   // a whole look: what it does not name goes back to its default
app.tokens.define({ id: 'app-rail', kind: 'px', says: "The app's own rail", init: 48, least: 32, most: 96, css: '--app-rail' });
app.tokens.listen((changed) => …);                 // get, set (the applied), values, reset
// Words (decision 0057): a line, lines, or one of a few names, through the same apply, refusal and last good value.
app.tokens.define({ id: 'front-line', kind: 'text', says: "The front screen's line", init: 'What shall we make?', most: 80 });
app.tokens.define({ id: 'front-examples', kind: 'list', says: 'Examples', init: ['A map editor'], least: 1, most: 40, longest: 80 });
app.tokens.define({ id: 'backdrop', kind: 'choice', says: 'What is behind', init: 'bubbles', choices: ['bubbles', 'flowers', 'none'] });
app.tokens.text('front-line'); app.tokens.lines('front-examples'); app.tokens.choice('backdrop'); app.tokens.number('slide-ms');
```

```tsx
<SlideStage at={at} onGo={setAt} label="Interview" column nav names={names} fit foot={<Composer … />}>
  <section key="q1"><FitText as="h2" class="mg-display">{question}</FitText><Clamped>{remark}</Clamped></section>
</SlideStage>
<Backdrop scene={bubbles()} tokens={app.tokens} />
```

- The kit's tokens (decision 0052), each with its default and range: `slide-ms` (560; `--mg-motion-slow`),
  `stage-first-gap` (0 px) and `stage-first-share` (0, in hundredths of the stage's height): the first line stands at
  the larger. Then `stage-field-gap` (8 px), `nav-gap` (14 px), `content-width` (1080 px), `fit-cramped` (0.86),
  `fit-lines` (3), `clamp-lines` (2), `display-max` (28 px), `display-min` (18 px), `display-base` (12 px), `display-vw` (1.2),
  `page-margin` (0 px), and `backdrop-density`, `backdrop-speed`, `backdrop-pops`.
- Each value is checked on its own: a refused one is said in a sentence (`"content-width" is a number of pixels from
  320 to 2400 or a length written in CSS (by default 1080); 9000 is outside that.`) and keeps its last good value.
- A size with `lengths` (decision 0091: `page-margin`, `content-width`, `peek-width`, and an app's own) also takes a
  length written in CSS, as `clamp(18px, 3vw, 40px)`: numbers with their units, `clamp`, `min`, `max` and `calc`, and
  `+ - * /`, its brackets closed, at most 120 characters (`cssLengthRefusal`). Nothing else reaches its variable.
- Tokens of words (decision 0057): `text` (one line by default, `lines` for more, never empty unless `blank`, at most
  `most` characters, 200 by default; with `css`, set as a CSS string), `list` (`least` to `most` lines, each one line,
  never empty, at most `longest` characters; copied and frozen as taken) and `choice` (one of `choices`, said exactly;
  one written another way is pointed to: `did you mean "bubbles"?`; with `css`, set as the name). A list the same as
  before changes nothing. Read with `text`, `lines`, `choice` and `number`; one read as another kind is said as the
  app's mistake. An app's own must start at a value it takes (`definedRefusal`).
- A framed `SlideStage` (`column`, `nav`, `foot`): the content column, the first-line inset, ‹ and › outside the column
  at the middle of the room below the first line (still on every slide, put away at an end, with their keys ← →), and
  the foot under the stage. With `fit`, a slide too tall has its `FitText` a step smaller, then cut short with "more";
  past that it scrolls. A token applied fits it afresh.
- Framed, it also takes (decision 0059): `firstLine: { share, gap, from }` (the first line at the lower of a share of
  the window and a gap under an element above, `from` a selector or a function; measured again as they change);
  `upper` (the upper part's height held, a CSS length, so the field in the foot never moves as what is under it comes
  and goes; the foot is no scroll box, so what opens upward from it, a menu over the field, stands whole and takes its
  presses, unless the app asks it to scroll with `footScroll`); `navAt: 'between'` (‹ and › midway between the first line and the foot's top); `footWidth: 'page'`. The
  `page-margin` token keeps a margin outside ‹ and ›. A press a slide's part answered (`defaultPrevented`) is never the
  stage's.
- `FitText` reads its own size at every level, so a slide arriving already fitted is a share of its own size.
- Words or parts placed into a slide after it was fitted fit it afresh, from the first level, as if there from the
  first; the "more" a fitted text shows does not.
- `Clamped`: a long text as `clamp-lines` lines, with more and less shown only where it was cut. `.mg-display`: the
  display type, from `display-min` to `display-max`, growing `display-vw` hundredths of the window's width on top of `display-base` (12 px).
- Pure: `KIT_TOKENS`, `checkTokens`, `tokenRefusal`, `definedRefusal`, `sameValue`, `cssString`, `cssValueOf`,
  `tokensCss`, `backdropOptions`; `fitNext`, `navOf`, `firstLineAt`,
  `stageHears`.

`test/tokens.test.ts`, `test/stage.test.ts`; `test/tokens.mjs`, with the shot `tokens-layout`; `test/framed.mjs`, with
the shot `framed-stage`; `test/words.mjs`, with
the shot `tokens-words`. The demo's Layout (Alt+T: its first slide's line, the examples under it and what stands behind
the stage are tokens of words), and the bubbles page's `moonglassBubbles.tokens` (`front-line`, `front-examples`,
`backdrop`).

## Menus: `app.menus`

```tsx
app.menus.add({
  id: 'row',
  title: 'Row',
  items: (id) => [
    { id: 'open', command: 'row.open' },                         // the command's name and key
    { id: 'pin', label: 'Pin', checked: pinned(id), run: () => pin(id) },
    { kind: 'separator' },
    { id: 'move', label: 'Move to', items: places.map((one) => ({ id: one.id, label: one.name, run: () => move(id, one) })) },
    { id: 'remove', label: 'Remove', danger: true, run: () => remove(id) },
  ],
});
<li data-menu="row" data-menu-context={row.id}>…</li>                 // Workbench draws the menu
app.menus.show('row', { x, y }, id);   app.menus.hide();
```

- Opened by a right-click at the pointer, Shift+F10 or the menu key beside what has the keyboard, or a long press;
  one at a time, on the page's body by presence, kept inside the window (`menuPlace`), a submenu beside its item
  (`submenuPlace`).
- The keyboard throughout: ↑ ↓ Home End skip lines and what is off (`menuStep`), letters jump (`typeahead`), → opens a
  submenu and ← closes it, Enter and Space choose, Esc and Tab close and give the keyboard back; no key reaches the
  app's keymaps while it is open. A submenu opens as the pointer rests on its item and stays open while the pointer
  heads for it (`headingFor`).
- Every dock's tab has a menu (`mg.tab`): close it, close the others, move it to another group.
- A quiet heading over items (`{ kind: 'heading', label }`), never chosen or typed to, and an item's `hint`, a small
  line of words under its label (decision 0083, gap 62).
- A line's small words, its `hint`, its `said` and its keys, are in an ink that can be read in every look, stronger on
  the lit line (moonglass-436). On a line that cannot be pressed they are as faint as the line.
- `toRead: true` opens a menu that only has words to read (a heading with `note`), such as why something was refused:
  `{ id: 'why', title: 'Why not', toRead: true, items: () => [{ kind: 'heading', note: true, label: why }] }` (moonglass-439).
  The keyboard is on the first words, so a screen reader reads out the title and them; they can be marked and copied. Esc, Enter, Space, Tab and a press on
  the button or elsewhere close it, and the arrows scroll it. Plain headings and lines that are `disabled` are no words to
  read, and with a line to choose it is a menu like any other. Without `toRead` a menu of words alone does not open.

`test/menu.test.ts`; `test/menus.mjs`. Right-click a tab in the demo.

## Ctrl+A on words to be read: `markOwnWords`

```tsx
<div tabIndex={0} onKeyDown={(event) => markOwnWords(event, event.currentTarget)}>…words to read…</div>
```

- Ctrl+A (Cmd+A on a Mac, with no Shift and no Alt: `marksWords`, pure) marks the words in the element given and not the
  whole page, the keyboard staying where it is (moonglass-443). No button's own words are copied, nor a code block's head;
  a button drawn as a link, and a line that opens what it names, are words. The comments under a document's words
  (`layout="under"`) are not copied with it; with the keyboard in one of them, that one is marked.
- It leaves a press already answered, so the innermost part wins; a box that is written in, a select, and a table or a
  list that chooses with it keep the press. With no element (`null`) nothing is marked, the page neither.
- The kit's own: a menu (all its words where it has only words, else its notes), a code block and a table in `Prose`,
  what a `CodeRun` printed and its errors, a text file in the `Viewer`, the page of `CommentedProse` and `CommentedText`,
  how a `MarkdownEditor` reads, a `Dialog` and the `Viewer` as a whole, and in the messaging template what is opened and
  the line at the top of a conversation read whole.
- What draws only the lines in sight (a log, a difference, code that is only read, a value's tree, a list of messages)
  marks as the browser does: a part of it would pass for the whole.
- An app that binds `mod+a` itself has it everywhere else; with the keyboard on one of the parts above, the part is first.

`test/ownwords.test.ts`; `test/ownwords.mjs`.

## StagePicks: picking on a stage of your own

`StagePicks` is laid over a stage the app draws (a canvas, an SVG, a `SceneView`), its child, and lets a person point at a
thing on it, choose it, carry it and make it larger or smaller by the pointer, a finger and the keys, also while the stage
plays. It draws only the outline, the handles and the guides (decision 0237).

```tsx
<StagePicks app={app} label="Plan" field={{ width: 800, height: 500 }} things={() => things} chosen={chosen}
  onChoose={setChosen} onShow={setShown} onChange={(changes, what) => keep(changes, what)}>
  <svg viewBox="0 0 800 500">…</svg>
</StagePicks>
```

- `field` is the stage's own width and height. It stands whole and in the middle of the room, as an SVG's `viewBox` and a
  scene's 1000 by 600 do. `step` is the smallest part of a unit a move goes by (1): a field of 1 by 1 says `step={0.01}`.
- `things()` says what is there now, from back to front: `{ id, name, box, angle?, locked?, even?, distance? }`. It is
  asked on a press, as the pointer moves, in the frames of a drag and for a few frames after the part is drawn anew, never
  at rest. `even` keeps its proportions as it is pulled. `distance(point)` answers for a thing its box says too much of (a
  ring, a thin line): how far the point is from it in the field's units, 0 on it.
- `onShow(changes)` is all that is to be drawn elsewhere than the app holds it, or null: draw it there. `onChange(changes,
  what)` comes once as it is let go (`Move`, `Resize`), and once for each key press (`Nudge`, `Resize`), answered with
  nothing (kept) or a sentence (refused), now or later. With no `onChange` things are only chosen.
- A `SceneView` under it gives its things by `onReady(places)`: `things={() => places.current()}`. Draw what is carried
  over a scene that plays with `glide={{ ms: 0 }}`, or it runs after the hand. Say `plays` while it plays, so that the
  outline goes along.
- A `SceneView` says its marks' places from the picture it has drawn, so an arrow pressed again before the next frame
  starts from where the thing was, or how large it was, not from what the first press made of it.
- Keys: Page Down and Page Up go through the things, the arrows move what is chosen a step (ten with Shift), Esc calls off
  a drag and then lets the choice go, Tab leaves. A press on the ground and what the part has no use for go on to what is
  round it, so it lies in a `ZoomArea` as any content does.
- With one thing chosen and an `onChange`, Ctrl (⌘) and → or ← make it a step wider or narrower, ↓ or ↑ taller or
  shorter, ten steps with Shift; the upper left corner stays, nothing snaps, and the new size is read out. An `even` thing
  grows as a whole. No side goes under 8 steps, or under what it had where that was less. A locked or a turned thing, one
  at its smallest and an `even` one with no width or height keep their size, and why is read out. Alt and an arrow go on
  to what is round the stage.

`test/stagepicks.test.ts`; `test/stagepicks.mjs`.

## TransportBar

Set `stepWord: 'minute'` on a `TransportModel` for “One minute back” and “One minute forward” on the buttons,
in their tips and in `transportCommands`. Without a word these stay “Step back” and “Step forward”.

Where the pointer is a finger (`pointer: coarse`) the buttons, the speeds and the timeline are 44 px tall and the
buttons 36 px wide, less in width where there is no room for that (decision 0226). A compact `TopBar` with
`foldPlayback` gives the bar a row of its own when it needs one.

With a mouse, a pen or the keys `timeline.seek(at, false)` is called as the value changes and `seek(at, true)` when it
is let go. With a finger on the timeline:

- a finger set down calls nothing, and what plays goes on;
- gone along, `seek(at, false)` as it goes and `seek(at, true)` once as it lifts; a tap calls `seek(at, true)` once;
- gone up or down, it is a scroll, and nothing is called;
- broken off by the system, nothing is called, or, where places were already told, `seek(before, true)` with the place
  from before the first of them, so that an app which pauses or holds something while scrubbing can let go of it.

## Toasts: `app.toasts`

Give `tip` for a shortened notice, as in `app.toasts.add('Line…', { tip: 'Line four' })`.
The full words are announced on arrival and shown on hover or Tab. Focus keeps the notice in place.

```ts
app.toasts.add('Station removed', { action: { label: 'Undo', run: undo } });   // 7 s, with an action
app.toasts.add('Saved');                                                         // 3.5 s
app.toasts.add('Could not save: the disk is full', { kind: 'error' });          // 7 s
app.toasts.wait('Waiting for the server…');   app.toasts.wait(null);
```

- Each stays long enough to be read: a third of a second for each word of its text (`TOAST_WORD_MS`), and at least the
  times above. So 18 words stay 6 s, and an error is longer than 7 s from 22 words on. The tip and the button's words are not
  counted. A time of your own wins: `{ ms: 1200 }`, or `{ ms: 0 }` for until it is dismissed.
- A stack in the bottom-right corner by presence, four at most (the oldest leaves), `role="status"`; held while the
  pointer or the keyboard is on it. `lifeOf(ask, text)`, `Toasts` (with a clock of its own, for tests) are the pure part.
- The line at the foot of a template (`kit.say`) stays by the same rule, 3.5 s at the least. It takes no time of its own.
- `wait(words)` dims the page with a word while it waits for its server, said as a status.

`test/toast.test.ts`; `test/menus.mjs`. In the demo, Remove a station (Alt+-) and its Undo; `server.wait` in the
palette.

## The graph

```tsx
const source: GraphSource = {
  nodes: () => things,            // { id, label, kind }
  links: () => links,             // { from, to }
  listen: (heard) => events.on('graph', heard),
};
<GraphCanvas app={app} source={source} label="Workspace" onOpen={open} colourOf={(kind) => KIND_COLOURS[kind]} />
```

- Laid out by forces in a worker made from the layout kit's own text, the page drawing the places it sends, fitted as
  it settles, then still: no frame is asked for until something changes. Where no worker can be had (or with
  `worker={false}`) the page lays out 8 ms of each frame, to the same places. `onSettled` is told the places;
  the surface says `data-layout` (`worker` or `page`) and `data-layout-why`.
- At 8,000 things a frame every 17 ms while it lays out (about 8 s); the same graph lays out the same way each time.
- A navigable surface: zoom, pan and fit by the keys and gestures every surface has. The arrows choose the thing
  nearest the middle, then go along its links to the nearest that lies their way; F frames it; a click chooses, a
  drag pans; Esc lets go; Enter or a double click opens (`onOpen`). Each choice is told (`onChoose`: a single press, the
  arrows moving, null on letting go), so an app may open a drawer on a press. Pointing at a thing lights it and its neighbours.
- Its kinds are toggles in their colours, beside a search and a count; labels never cover one another. Lines and
  words are in the look's ink (`--mg-text`), drawn again when the look changes.
- A kind's colour from `colourOf` may be a look's token, `var(--mg-record)` (with a fallback after a comma), read from
  the page as each frame is drawn, so the graph follows the look (`inkOf`). `--mg-record` is the look's ink for records,
  worn by every look: Mythwright's looks say their agents' ink, the others their third chart colour.
- Pure: `placesOf`, `layoutStep`, `strengthAt`, `neighboursOf`, `linkedToward`, `onScreen`, `hitAt`, `labelsPlaced`,
  `kept`, `inkOf`; the kit `graphLayoutKit` and `runLayout` (in a worker or on the page).

### Places the app gives, boxes, and lines

```tsx
const source: GraphSource = {
  nodes: () => [{ id: 'axle', label: 'Axle', second: 'Turned oak', at: { x: 0, y: 0 } }, …],
  links: () => [{ from: 'axle', to: 'drive', arrow: true }, { from: 'brake', to: 'drive', dashed: true }],
};
<GraphCanvas app={app} source={source} label="Parts" places="given" marks="boxes" chosen={chosen}
  onChoose={(node) => setChosen(node?.id ?? null)} onPressLink={(link) => show(link)} />
```

- `places="given"`: each thing stands at its `at`, one unit a pixel at a scale of 1, and is never moved; no forces and
  no worker (`data-layout` says `given`), `onSettled` told once for each change of the source. A thing with no finite
  place is not drawn or counted as shown. The view is fitted the first time there are things, then stays.
- `marks="boxes"`: a box holds the title over `second`, the kind's colour as a small round mark, at most 200 px wide,
  **one size on the screen at every zoom**. In the source's order each thing whose box covers none before it is a box,
  the rest dots until zoomed in; the chosen one is always a box. A search looks in `second` too. It is not
  `look="boxed"`, which is the stage's look and has nothing to do with the things' marks.
- A link's `dashed` and `arrow` (at `to`), with every mark. Lines are straight.
- `chosen` keeps the choice with the app: where the thing it sets is not whole in sight, the view glides there, the zoom
  as it is; `onChoose` tells each choice a person makes, to hand back. Given from the start, or before its thing is in
  the source, it is gone to as the thing comes.
- A stage too small for the marks fits their middles, and the graph is fitted again as the stage grows. Among boxes the
  fit leaves the line at the foot free. With `zoom="across"` the arrows go by where things are seen.
- `onPressLink`: a press on a line, or Shift and an arrow toward the thing at its other end from the chosen one.
- `titleLines={2}` or `{3}` (decision 0228; 1 where not given), for the whole graph: a title is broken at spaces into at
  most that many lines, a line break in it counting as a space; what does not fit is cut at the end of the last, and a
  word wider than the box where it stands. Each line more makes that box 17 px taller; `second` stays one line under
  the title. It may be changed while the graph is shown. Dots' titles stay on one line. An app that calls `boxSize`
  itself hands it the number, and reads the lines from `lines` where there is more than one.
- `next={(from, key) => …}` (decision 0228) gives the arrows the app's own order. It is asked at each plain arrow with a
  thing chosen, `key` being `'ArrowLeft'`, `'ArrowRight'`, `'ArrowUp'` or `'ArrowDown'`: an id chooses that thing, and
  the view goes there where it is not whole in sight; `null` does nothing; `undefined` goes along the links. An id that
  is not there or is filtered away does nothing. Shift and an arrow stays along the links; in three dimensions the
  choice is made and the view stays. In a graph handed over in part the next thing may not be there yet: then go there
  yourself and answer null. You are asked also while the chosen thing itself is not handed over, so answer from your own
  order and not from what is there.

  ```tsx
  next={(from, key) => {
    const to = world.after(from, key);             // your own order; null at its end
    if (!to || handed.has(to.id)) return to?.id ?? null;
    setChosen(to.id); seen.current!.show(to.box); return null;  // `show` of `onView`; it is handed over as it comes
  }}
  ```
- `node.beside={{ x, y }}` (decision 0230), with `marks="boxes"` on the flat stage: how far the box's middle stands from
  the thing's place, in pixels on the screen, right and down, the same at every zoom, up to 240 each way.

  ```tsx
  const felled = { id: 'felled', label: 'Oak felled', at: { x: 0, y: 0 }, beside: { x: 0, y: -120 } };   // above its point
  const raised = { id: 'raised', label: 'Wheel raised', at: { x: 200, y: 0 }, beside: { x: 0, y: 120 } }; // below it
  const flood = { id: 'flood', label: 'Flood', at: { x: 100, y: 0 }, beside: { x: 0, y: 230 }, picture: { steps, size: { width: 80, height: 48 } } };
  ```

  The place keeps a dot in the kind's colour with a stem to the box; where the box covers the place or nearly, there is
  neither. Dot and box are pressed and pointed at as one, and lines go from dot to dot. The fit, `chosen`, `next` and F
  hold box and dot in sight. **A box may cover another thing's dot**: say distances that keep them apart. A title may
  likewise be written over a neighbour's stem or dot. The arrows go by the places. A thing with no room to be a box is a
  dot at its place. **The dot is one size**, 5 px in radius, at every zoom and with any number of links. For a line to
  something out of sight, hand over that thing too.
- `rest="lit"` (decision 0227; `"quiet"` where not given), with every mark and in three dimensions: while one thing is
  chosen or pointed at, nothing else goes faint. The chosen thing keeps its edge or ring and its lines their stronger
  ink. It may be changed at any time, also while a thing is chosen.
- `zoom="across"` stretches the places sideways only. `limits={{ min, max }}` bounds the zoom and the fit; with given
  places and none said, both go out as far as the graph needs.
- With `dims={3}` a given place's `z` is taken (else 0); boxes, dashes and arrowheads are the flat stage's alone.
- Pure: `givenPlaces`, `fitView`; in `src/core/graphsight.ts`, `boxSeen`, `viewShowing`, `viewTeller`, `reaches`,
  `crosses`; in `src/core/graphboxes.ts`, `boxSize`, `boxesChosen`, `boxAt`, `lineBetween`,
  `nearLine`.

### A picture in a box (decision 0223)

```tsx
const mark = (x: number): Mark => ({ kind: 'circle', key: 'grain', x, y: 300, size: 120, tone: 'yellow', words: 'Grain' });
const stones = { id: 'stones', label: 'Stone pair', picture: { label: 'Grain goes across',
  steps: [{ marks: [mark(200)] }, { marks: [mark(800)], ms: 900, ease: 'in-out' }] } };
```

- With `marks="boxes"` a thing's `picture` stands over its title, 160 by 96 px, its shapes the scene's
  [marks](../src/core/scene.ts) in the same 1000 × 600 field. Squares and dots do not read it. No steps, or only empty
  ones, is no picture.
- `pictureSize={{ width, height }}` (decision 0227) is the size of every picture in the graph, up to 320 by 240 and
  down to 40 by 24. The boxes, which things have room to be one and the fit go by it, and the words of a picture wider
  than 200 use its width. The field is fitted in whole, in the middle: in another proportion than 5 to 3 the box's
  ground shows at two sides, and nothing is stretched or cut. It may be changed while the graph is shown; the view
  stays where it is. Change it in steps, as one size from far and one from near, and not at every frame of a zoom: each
  new size paints the pictures in sight anew, six a frame, and a box waits for its own.
- `picture.size={{ width, height }}` (decision 0230) is that picture's own size, within the same limits; a side not said
  is the graph's. The stills kept hold the pixels of 200 usual ones, whatever their sizes.
- The **last** step stands still in every box. The chosen thing plays its steps once: the first stands for its `rest`,
  then each glides in over its `ms` by its `ease` and stands for its `rest` (600 ms, `in-out` and 250 ms where not
  said; `ms: 0` is there at once). One step alone never plays.
- It plays a moment after a press or an arrow chooses the thing, or once the view has arrived at one the app chose; a
  press on the chosen one plays it again. Another chosen, or Esc, and it stands still at once; so does one out of sight
  or on a hidden page. With reduced motion, calm and the flat tier it never plays.
- `label` is said after the chosen thing's title and second line.
- Words in so small a picture stay at 12 px and soon cover the shapes: draw with shapes.
- A box with a picture is about 142 px tall, and the fit keeps the line at the foot free: give the stage **at least 200 px
  of height**, or it counts as too small for its marks. With a larger picture give it as much more: the picture's height
  and about 100 px (340 px for 240).

### A very large graph: only what is in sight (decision 0224)

```tsx
const source: GraphSource = {
  nodes: () => handed,             // what is in sight, and a little round it
  links: () => lines,              // both ends of each are among the nodes
  listen: (heard) => world.on('handed', heard),
  extent: () => ({ x: 0, y: 0, width: 92000, height: 22000 }),
};
<GraphCanvas app={app} source={source} label="Parts" places="given" marks="boxes"
  onView={(view) => world.handOver(view.box, view.scale)}
  onOpen={(node) => { const block = world.blockOf(node.id); if (block) seen.current!.show(block); }} />
```

- Every flat graph draws only what reaches the stage, or 160 px round it: a mark, a box or a title, and a line that
  crosses it, also with both its ends outside. In a graph of more than sixty things with titles under dots (or small
  squares zoomed out), the sixty named are the first sixty **of those on the stage**.
- `onView`, with `places="given"`: told the `box` in sight in the app's units, `scale` (and `down`), the stage's `size`
  in pixels, and `resting`; with `whole()` and `show(box)` to steer. Told as the view is first fitted (`resting`), then
  at most once a frame while it changes, and once more after it has stood 150 ms. Nothing at rest. Keep the last one to
  call `show` later (`seen.current = view`).
- The app answers by changing what `nodes()` and `links()` say and calling the source's listener, at once or later.
  Until it does, what there was stays drawn. Hand over what is **in the box and 400 px round it** (`400 / scale`
  units), so that titles and boxes at the edges are there, in the same order each time, and both ends of every line that
  crosses it. A dot's size goes by the links handed over.
- `show(box)` puts the box's edges at the stage's, so things that stand on them are half outside. For boxes, widen it
  first: a `width` of `width * size.width / (size.width - room)` about the same middle leaves room for one at each side,
  where `room` is the widest box and 16: 216, or the picture's width and 16 where that is wider than 200.
- **The kit's search, its kinds and its count go by what is handed over.** An app of which only a part is handed over
  searches the whole itself: `tools={false}`, a box of its own, and `show(box)` to what was found.
- `extent()`: the box round everything there is. The first fit, 0 and `whole()` go by it; without it, by what was
  handed over, so hand something over at the start.
- With `onView` or `extent`, what comes into sight neither fades nor glides (with `glide`, only a thing whose own `at`
  changed glides), boxes that were boxes stay boxes until the zoom, the words or the kinds change, and kinds keep the
  colour they were first given. Give `colourOf` where a kind's colour matters: else it goes by the order first met.
- `many` on a thing: it stands for that many, a round mark with the number in it, the same size at every zoom, in every
  kind of marks on the flat stage, with no box and no picture. Titles do not cover it. Opening it is `onOpen`, as for
  any thing. The kit works out no groups: the app hands them over, and goes nearer with `show(box)`.
- The chosen thing stays chosen while it is not handed over, and is lit again as it comes back; `onChoose` tells only
  what a person changes. Meanwhile nothing is quiet because of it, Enter and F do nothing, the status says nothing is
  chosen, and an arrow chooses the thing nearest the middle. A thing the app chooses that is far off never comes by
  itself: go there with `show(box)`, or hand it over at once.

### Drawn as Mythwright's graph (gap 65)

```tsx
<GraphCanvas app={app} source={source} label="Graph" tools={false} words={filter} hidden={kindsOff}
  look="boxed" marks="dots" titles="under" forces={{ spacing: 34, push: 520, centre: 0.01 }}
  dims={dims} deep={() => import('moonglass/three').then((m) => m.graphIn3d)} status={(node) => …} />
```

- Every option keeps the usual where it is not given. `tools={false}` hides the kit's row of tools for the app's own
  head, which keeps the filter's `words` and the kinds `hidden`.
- `look="boxed"`: the stage a box on the page's ground, `graph-stage-margin` (20 px) round it, with a status line at
  its foot: how it is moved, or the thing chosen; `status` gives its words, `graph-status-shape` its corners.
- `marks="dots"`: round dots sized by their links (`dotRadius`: 3.5 px to 16, times the square root of the scale);
  `titles="under"`: titles centred under their dots in the quieter ink, edged in the ground, else over them.
- `forces` tunes the layout (`spacing`, `pull`, `push`, `damping`, `most`, `centre`): a smaller spacing and push lay
  it out tighter. The usual forces lay out to the same places as before, to the last bit.
- `dims={3}` lays it out in three dimensions (each place's `z`) and draws it through `deep`, the three module's
  `graphIn3d`, loaded as first asked for: spheres of one mesh sized by their links, the links lines of one geometry,
  the titles of the most linked over it (under it with `titles="under"`). It is turned by a drag, the arrows go by
  where each thing is seen, and a press chooses. Without `deep`, a sentence says why there is nothing. As Mythwright's
  3D stage (gap 97): drawn on nothing, the stage's own ground showing through, and no rung or tier said in its corner
  (the badge kept, hidden, for a check: a scene's `badge: false`, `seeThrough`).
- `mark`: the app's small mark at the right of a boxed stage's foot, 12 px in, quiet, flat or deep (Mythwright's graph
  sign).
- The surface says `data-shown` (how many are shown) and `data-view` (its middle and scale) for a person's tools and
  the checks.

`test/graph.test.ts`; `test/graph.mjs`; `test/atlas.mjs` (the shot `graph-atlas`). The demo's Graph (Alt+L) and Atlas
(Alt+Shift+A).

## A table's views

```tsx
const views: View[] = [
  { id: 'all', name: 'All orders', shared: true },
  { id: 'coupes', name: 'Coupes', shared: true, filter: { join: 'all', rules: [{ field: 'model', op: 'is', value: 'Coupe GT' }] } },
  { id: 'mine', name: 'By state', shared: false, group: 'state', sorts: [{ field: 'due', dir: 'up' }], hidden: ['dealer'] },
];
<TableViews app={app} source={orders} label="Orders" views={views} onViews={keep} />
```
- Set `sortsMany` on TableViews to add sorts in priority order. Drag a handle or use Alt and ↑ or ↓.
  A string instead of true explains why the source takes only one sort. Omit the option for the single sort picker.
- Ticking choices keeps the first in `value` and the rest in `also`. A date can keep a relative `day` such as Past week.
  TableViews resolves both to groups of comparisons for the source, using `today` or the current UTC day.
  A typed filter applies after 400 ms, on Enter, on blur or when dismissed.

- A view: a filter (`{ join: 'all' | 'any', rules }`, rules `{ field, op, value }` or filters within; ops `is`, `is
  not`, `contains`, `does not contain`, `>`, `<`, `≥`, `≤`, `is empty`, `is not empty`), sorts, a group, hidden
  columns and their order, and whether it is shared.
- The views as tabs, each with its menu (rename, duplicate, share or keep, remove), + for a new one; a search; chips
  for the rules (+ Filter adds one, × takes it away, all or any), the sorts (a click turns one round) and the group.
- A condition the kit does not know stands among a filter's rules as `{ own, says, with }` (moonglass-234): said over the rows in the
  app's words, taken away as any other and never changed. `holds(row, rule)` on the source answers whether a row keeps to it; a
  source whose server shows views is handed it in the view.
- Filter and Sort begin with the column (moonglass-223): a list of them under a box to type in, each with its kind's mark or the one
  `columnMenu.mark` says, then the rule or which way; Esc goes back a step. "Add a filter group" opens a `FilterBuilder`, and a
  group is a chip that says it (`partSaid`) and opens it again.
- A filter and a colour by a rule ask each column only what its kind takes (moonglass-237). Where your server does the filtering, say what
  it takes of a column, `{ id: 'notes', name: 'Notes', ways: ['is', 'contains'] }`, and no other is offered; with `ways: []` the column is
  not among those to filter by. A filter that has another way already is said and left as it is.
- A view that is not `shared` has a lock after its name with `bar="icons"` (moonglass-238), and its menu says at its foot who sees it.
  `viewMenu={{ copyLink: (view) => …, settings: (view) => … }}` puts Copy link and Settings in that menu; `lines: (view, kit) => …` gives the
  lines drawn, each of the kit's by its id.
- With `bar="icons"`, + lists the kinds a view may be, each over a sentence that says what it is (moonglass-224): the kit's layouts have
  theirs, and an app's `bodies` each take one, `{ name: 'Form', says: 'Questions others answer to add a row.', draw }`.
- A column's head has a menu: sort, group by it or ungroup, filter by it, move it, hide it, show every column.
- A change to a shared view is a draft for you only, with a bar to Reset or Save for everyone (`changed`, `drafted`).
- Pure: `keeps`, `matchesFilter`, `searched`, `sortRows`, `viewedRows`, `viewedFields`, `ruleSaid`, and
  `viewedSource(source, view, words)`, a table source of the view (a band's heading a row of its own, a change sent to
  the source's own row), which `TableView` draws with `headMenu`.

### A table as the classic client draws it (moonglass-209)

```tsx
<TableViews … table={{ look: 'grid' }} columnMenu={{ look: 'column', insert: async (beside, side) => (await api.addColumn()).id }} />
{ id: 'stage', name: 'Stage', kind: 'choice', options: ['new', 'paid'], tones: { paid: 3 } }
<ChoiceTag option="paid" />
<TagSelect label="Stage" value={stage} options={[{ value: 'new' }, { value: 'paid', tone: 3 }]} onPick={setStage} />
```

- In the `grid` and `list` looks a `choice` is a tag 21 px tall, in the tone its name comes to or its field's `tones` say, and is
  chosen from a list of tags opened as the cell is begun: Enter and Tab take the one lit and go on, a press takes one and stays, Esc
  leaves it as it was. `tags: false` keeps words and the browser's own list. A record's properties draw a choice so too.
- Numbers there are in the words' letters from the left (`figures: 'words'`); `'apart'` is the code's letters at the right.
- A column whose field says no width is 420 px where it is a grid's first, 130 where not (`widths: { first, rest }`).
- A column pulled wider is a change of its view: `widths` on a `View`, `{ title: 620 }`, told through `onViews` or a draft of a shared
  view (moonglass-219). Two presses on the edge, or Usual width in the column's menu (`width` among `columnMenu.lines`' kit lines), put
  it back. `withWidth` makes the next widths of a view.
- Use `View.widths` for widths that travel with a view. They win over the field’s width. Use `TableViews.onWidths` for
  widths the app keeps itself. It receives every shown width by field id once on release or double press to reset.
- `columnMenu.insert` adds Insert left and Insert right. The app makes the column and answers its id, and the view shows it
  there; a shared view's is a draft, as a column moved is. Nothing answered, nothing moved: say why not yourself.

`test/ordertable.test.ts`; `test/ordertable.mjs`. The demo's Order table, from the palette.

### Its parts opened from outside its bar (gap 102)

```tsx
const editing = new ViewEditing();
<TableViews app={app} source={orders} label="Orders" views={views} editing={editing} onShown={setShown} />
editing.open('filter', settingsLine);   // 'properties', 'filter', 'sort' or 'group', under the element given
if (!editing.addRow()) openForm();      // an empty row in the table, the keyboard in it; false where the view has no rows to write in
```

- An app's own Settings opens a part of the view shown under its line, on the same view and its draft, so what is
  chosen there is a chip under the view at once: Property visibility (a switch for each property, the first kept),
  Filter and Sort (the columns first, moonglass-223) and Group (a menu, as wide as the line where one is given, the chosen checked
  at the right).
- `addRow()` is for a New of the app's own (moonglass-225): the row opens in sight under the rest, with or without a foot, and Esc leaves
  nothing. A `TableView` with no views takes the same handle as `editing`.
- `propertiesShown(fields, view)`, said by `shownSaid` ("3 of 5 shown"), counts every column but the first, as
  Mythwright's Settings do: a table's own columns an app gives as fields count as any ("0 of 4 shown" for a table of
  one field and its four stamps hidden).

`test/views.test.ts`, `test/viewparts.test.ts`, `test/viewpick.test.ts`; `test/views.mjs`, `test/viewpick.mjs`, `test/viewparts.mjs` (the shot `line-choices`). The
demo's Orders, and the Inspections' gear (Property visibility, Filter, Sort, Group).

## Motion: what the app says

```ts
app.setMotion('on');      // moves whatever the system asks; 'off' never moves; 'system' (the default) follows it
```

- One source for every part (decision 0048): presence, the glide, the slide stage, the backdrop and the style sheet's
  tokens. The root carries it as `data-motion-choice`; `data-motion` (`calm` or `eased`) says the result, and
  `applyTier` keeps to it. Pure: `calmOf(choice, systemReduced, rootCalm)`, `motionFrom`.

`test/presence.test.ts`; `test/motion.mjs`. The demo's palette: Motion.

## Addresses, a tab's walk, and each workspace's tabs

```tsx
app.places.routes.add({ id: 'dealers', path: '/dealers', title: () => 'Dealers', view: 'dealers' });    // a view's address
app.places.routes.add({
  id: 'order',
  path: '/dealers/:dealer/orders/:order',                                    // `:value`, or `*rest` for the rest
  title: (place) => place.params.order,
  make: (place) => ({ kind: 'custom', component: OrderPage }),               // a view for each address, its tab
  up: (place) => fillPath('/dealers/:dealer', place.params),                 // the crumb above it
});
app.places.workspaces.add({ id: 'paint', name: 'Paint shop', start: () => dock(group('main', ['dealers'])) });
hearAddress(app, { mode: 'tabs', addressIn: 'hash' });                       // the bar, Back, Forward, a reload
app.places.go('/dealers/oslo', 'here');                                      // or 'tab', or 'apart'

<a {...placeLink(app, '/dealers/oslo')}>Oslo</a>                             // in its tab's place; Ctrl or the middle button apart
const [open, setOpen] = useKept('history', false);                          // kept while the place is away
useUnsaved(draft !== saved, () => save(draft));                              // true, or a sentence why not
<div data-kept="list">…</div>                                                // a scroller kept with the place
```

- Every view has an address: its route's, or `/<id>`. A route's `view` shows a registered view; `make` makes one for
  each address (a made view has no `view.open` command), its tab id the address without its `#`.
- `go(address, how)`: `here` puts the place in the place of the tab showing (the tab the link is in, for
  `placeLink`), a step of its walk; `tab` opens it as a tab of its own (shown where it is open); `apart` asks the
  browser for a tab of its own. The default is `tab` in `tabs` and `here` in `in-place`, where `openView` of a view
  of the group places go in (`app.places.group`, `main`) goes there too. Nothing at the address is a sentence.
- A tab's walk: Alt+← and Alt+→ (not while typing in a box), and the browser's Back and Forward; Alt+↑ goes up the
  breadcrumb. How a thing is shown (`#at`) changed in place is no step.
- `ViewFrame` (drawn by `Workbench`) draws a breadcrumb in the tab where a place is under another (`up`) or was opened
  from one (`?from=`, `openedFrom`), its body scrolling under it.
- A place is shown again as it was left while its tab is open or among the 20 left last (`KEPT_BEHIND`): the view's
  scroll, its body's, anything marked `data-kept`, what `useKept` keeps, and (for made places) the shared selection.
  A panel folded or put away is not taken down (decision 0220); `useKept` is still what a closed tab, a place gone from
  and a reload need.
- Unsaved: going on in place, or closing a tab (`app.closeTab`, which the tab strip, its menu and `tabs.close` use),
  asks Stay, Discard them, or Save and go (shown only where it is drawn with a save; a refusal said under the
  question). Back, Forward, another tab and another workspace ask nothing; the page asks before it unloads.
- `restart(tab, address)` (decision 0232) shows an address as if the tab had just been opened: no step before it, nothing
  kept of the places walked. For a page nobody is signed in to any more.
- Workspaces: `switchTo(id)`, Alt+Shift+W (`workspace.next`), `workspace.<id>` in the palette; `saved()` and
  `restore()` to keep them across a reload.
- The pure part (`src/core/address.ts`): `readAddress`, `writeAddress`, `matchPath`, `fillPath`, `routeOf`,
  `particular`, `thingOf`, `walkOf`, `walked`, `stepped`, `canStep`, `parked`, `opensApart`, `trailOf`, `openedFrom`,
  `setsTo`, `leavingAsks`; `swap` in `dock.ts`.

`test/places.test.ts`; `test/places.mjs`. The demo's Dealers (Alt+R), its menu's Workspace, and `?inplace`.

## A tab's side peek

```tsx
<a {...peekLink(app, '/dealers/lyon')}>Peek</a>        // shown at the tab's right, the tab where it was
app.peeks.open('dealers', '/dealers/lyon');            // the same from code; step, close, of, shown, tabs, listen
app.peeks.resize(420); // shared by all tabs, read with app.peeks.resized(), reset with app.peeks.resize(null)
<a {...peekLink(app, '/tables/notes/settings', { width: 388 })}>Settings</a>  // this opening 388 px wide
```

- One thing more at a tab's right, beside what the tab shows (decision 0058). The tab's view narrows beside it
  (`--mg-peek-width`, by default `min(440px, 45%)`), and the address stays the tab's.
- Its own trail: a `placeLink` inside it is a step of the peek's trail, not the tab's; ‹ and › (Alt+← and Alt+→ while
  the keyboard is in it) go along it, keeping the last 20 (`PEEK_MOST`).
- Each tab has its own, kept while another tab is shown, and shut with its tab.
- What it shows is drawn as a tab would draw it: a route's `make`, or its view's body. `usePlace`, `useKept` and
  `useUnsaved` read the peek's address (`InPlace`).
- Open as a tab (Ctrl+Enter) and Close (Esc), commands of the `peek` context; the keyboard goes into it as it opens or
  walks (through `focusLater`) and back to the link that opened it as it shuts. It comes and goes by presence.
- An opening may say its width (gap 95): `peekLink`'s and `app.peeks.open`'s `width`, held to `peek-width`'s bounds
  (200 to 1,200) and at most 45% of the tab, kept with its address in the trail, so Back comes to it at that width; a
  step that says none is the token's. `app.peeks.width(tab)` reads it.
- `up` (gap 91): where Back goes from a peek's first opening, a way up to its list for a peek opened by its address
  alone (`peekLink(app, '/tables/notes/settings', { up: '/tables/notes' })`): the first step of its trail, so even a
  close-only head offers ‹ at once.
- Pure: `peekOpen`, `peekStep`, `canPeekStep`, `peekShown`, `peekWithout`, `peekWidth`, `peekWidthWithin`; `Peeks`. `ViewBody` draws a view's body.

`test/peek.test.ts`; `test/peek.mjs`, with the shot `peek-open`. The demo's Dealers (Alt+R): Peek beside each dealer.

## The side panel's outline, and a folded panel

```tsx
const pages: OutlineSource = {
  nodes: () => tree,                                                // { id, name, kind, children, values }
  columns: [{ id: 'shown', name: 'Shown', kind: 'toggle' }, { id: 'flag', name: 'Flag', kind: 'mark', marks: ['', '!'] }],
  move: (id, parent, index) => server.move(id, parent, index),     // yes, or a sentence
  set: (id, column, value) => server.set(id, column, value),
  listen: (heard) => events.on('pages', heard),
};
<Outline source={pages} label="Pages" pinned={pinned} onPinned={setPinned} onOpen={(node) => open(node.id)} fold="chevron" />
app.foldGroup('side');                                             // or Ctrl+\, "Fold or unfold the panel"
```

- Pinned and Recents above the tree; Expand all, Collapse all; `x` ticks the first toggle column, `m` turns the first
  mark; a line's buttons fade in as it is pointed at or has the keyboard.
- Alt and the arrows move a line up, down, in and out; a drag lands before, inside or after a line, Esc calls it off.
- With `several`, lines are chosen by Ctrl or Cmd and a press, Shift and a press, Shift and the arrows, Ctrl+Space and
  Ctrl+A; Ctrl and the arrows move keeping the choice, Esc lets it go. A plain arrow, Home or End ends a choice of
  several, the line gone to alone chosen (decision 0216). With `several.space`, Space alone chooses too and the plain
  arrows keep the choice.
- A folded group stands as a strip of its views' marks, sliding there and back; a mark unfolds it to that view.
- Pure: `placeOf` (offered as `outlinePlace`), `mayGo`, `moved`, `altMove`, `dropOn`, `dropPlace`, `branches`,
  `opened`, `nextMark`; `fold` in the dock.

`test/outline.test.ts`; `test/outline.mjs`. The demo's Pages (Alt+S).

## One outline for a side panel and a step rail

```tsx
<Outline source={workspace} label="Workspace" fold="box" guides icon={(node) => <MyIcon kind={node.kind} />}
  head={{ title: 'Workspace', tools: [{ id: 'collapse', label: 'Collapse all', run: 'collapse' }, { id: 'new', label: 'New page', glyph: 'plus', run: add }],
          search: { placeholder: 'Search the workspace', keys: 'Alt+Shift+J' } }} />
app.commands.add({ id: 'workspace.search', name: 'Search the workspace', run: () => void focusOutlineSearch('Workspace') });
<Outline source={steps} label="Steps" sideKeys="branches" branchClick="toggle" cursor={cursor} onCursor={setCursor} onAction={add} />
// a node: { state: ['done', 'in-view'], note: 'done', tag: 'new', strong: true, line: 'action' | 'section', keys: 'Ctrl+N' }
```

- As a side panel (decision 0073): `head` in place of the tools' words (a title, icon tools, a search box with its keys
  narrowing the lines, ↓ into them, Esc clearing it); `fold="box"` and `guides` (boxed folds and a tree's lines);
  `icon` in place of the kind's square; a node `strong` in bold, with a `tag` drawn after its name.
- As a step rail: several states a line (`state` a list); a `note` said and not drawn; `line: 'action'` with its `keys`,
  told to `onAction` and never opened, pinned or kept; `line: 'section'` a heading with its count at the right;
  `sideKeys="branches"` leaves ← and → on a leaf to the page; `cursor` and `onCursor`; the keyboard landing on
  `current`; `branchClick="toggle"`.
- Measured as the client's side panel (gap 43, 0.57.0): `tags="words"` draws a `tag` as faint words straight after the
  name; `cursorMark="focus"` marks the keyboard's line only while the outline has the keyboard; a node `small` is a
  lesser line (a channel's member). Tokens, each default today's: `outline-title-size` (13), `outline-title-weight`
  (600), `outline-tool` (22), `outline-height` (28), `outline-small-height` (26), `outline-small-size` (12.5) and
  `outline-keys-size` (10.5); the marks of the head's tools `outline-tool-icon` (15) and the room between them
  `outline-tool-gap` (2); a line's room at its left `outline-in` (6) and each level's `outline-step` (16), written in
  the stylesheet, so an app's own rule for it needs no `!important` (0.88.0).
- A look says two things of its lines (moonglass-200), as Mythwright's do: `--mg-outline-strong-ink`, a strong line's ink at
  rest, `--mg-outline-hover`, the ground of one pointed at, and `--mg-outline-ground-from: 1`, that ground and the shown line's
  beginning at the line's branch and not the panel's edge.
- As a rail drawn flat (ArgoFab's asks, 0.68.0, decision 0091): `marks="drawn"` draws a line's `mark` and leaves it
  unread, its `note` saying it; `indent="none"` puts every line on one left edge, the levels still said; `insideSaid`
  gives the words of the dot on a folded heading holding the current one; `cursorMark="ring"` leaves the keyboard's line
  unfilled, the focus ring alone; `tagInk="accent"` draws a tag in the accent.
- A column of words (gap 89): `kind: 'words'` with its `width` (72 by default), read only, faint, at the right in figures
  of one width (a file's size, when it changed). A boxed panel's title by the tokens `boxed-title-size` (15) and
  `boxed-title-weight` (650), for a place's crumbs as its head.
- Its search as Mythwright's side panels (gap 99): a line is found by every word typed, in any order; "Nothing listed
  here says “…”." where none is; `search.offer` (and `offerKeys`) offers "Search everything for “…”" under the box while
  anything is typed, pressed, or by Enter or Ctrl+K in the box; `searchEverything(app, words)` opens the kit's search of
  everything with them written.
- Pure: `statesOf`, `opens`, `cursorOf`, `outlineKey`, `guidesOf`, `wordsOf`, `saysEvery`, `nothingSaid`,
  `everywhereWords`.

`test/outline.test.ts`; `test/outlines.mjs`, with the shots `outline-workspace` and `outline-rail`; `test/repo.mjs`, with
the shot `outline-repo`. The demo's Workspace (Alt+Shift+K), Rail (Alt+Shift+Y) and Repository (Alt+Shift+P).

## An outline's lazy children

A thing marked `lazy` has its children asked of the source's `load(id)` as it is first opened (decision 0067): a loading
line meanwhile, then the children, or the refusal's sentence in their place (Enter asks again). `withLoaded` and
`toLoad` are the rules. `test/outline.test.ts`; `test/lazy.mjs`, with the shot `lazy-outline`. The demo's Archive (Alt+Z).

## Inbox lines

An inbox change may be answered later (decision 0065): `change` returns a promise of true or a sentence, the line is
drawn as it will be meanwhile (`pendingLine`), and a refusal puts it back with its sentence and the keyboard.

```tsx
<InboxLines source={box} label="Inbox" app={app} onOpen={(line) => open(line)} />
```

- An `InboxSource` gives the lines (`id`, `title`, `said`, `from`, `when`, `read`, `saved`), answers each change (`read`,
  `unread`, `save`, `unsave`, `away`, `done`, `back`) with true or a sentence, and is listened to (decision 0055).
- A line unread is read once it has been in sight `READ_DWELL_MS` (800 ms); one marked unread by hand stays unread until
  it is opened or marked read.
- Save (a bookmark, filled once saved), Put away (an ×) and Done (a check) fade in over a line's end, and when it came fades out
  under them; `acts` says others, or another order (moonglass-211). Keys: ↑ ↓ (j k), Home, End, Enter; r read or unread, s saved, e
  put away, d done, the last two with Undo in a toast (with `app`). A refusal is said on the list.
- While the pointer is on the inbox it holds still: what came is counted at its head and shown by a press, and a line
  taken away by somebody else stays faint in its place.
- Pure: `heldOrder`, `seenLong`, `readsBySight`, `inboxStep`, `changeOfKey`, `changeSaid`, `waitingSaid`, `actsOf`, `lineWhole`.

`test/inbox.test.ts`; `test/inbox.mjs`, with the shot `inbox-lines`. The demo's Inbox (Alt+Q).

## An outline the app keeps

```tsx
<Outline source={steps} label="Build" expanded={open} onExpanded={setOpen} show={{ tools: false, pinned: false, recents: false }} current={now} />
```

- `expanded` and `onExpanded` (decision 0053): the branches open, kept by the app, which may fold a group once at a
  moment of its own and then keep the person's choice. Without `expanded` the outline keeps its own and still tells
  `onExpanded`. (`onOpen` opens a thing, as before.)
- `show`: leave out the tools (Expand all, Collapse all), Pinned or Recents; each is shown by default.
- A node's own `mark` (✓, a number), `count` and `state` (`done`, `now`, `in-view`, `later`, or the app's own; the line's
  class `is-<state>` and `data-state`).
- `current` (`aria-current`; else the first line whose state is `now`): a folded branch holding it shows a dot, said
  "The current one is inside".
- Pure: `currentOf`, `holding`, `foldedHolding`, `toggled`.

`test/outline.test.ts`; `test/steps.mjs`, with the shot `steps-outline`. The demo's Steps (Alt+Y).

## The palette's recent commands, and the search of everything

```tsx
app.searches.add({
  id: 'orders',
  name: 'Orders',
  filters: [{ key: 'state', name: 'State', values: ['Queued', 'Shipped'] }, { key: 'after', name: 'Due after', date: true }],
  find: (asked) => server.orders(asked).then((rows) => rows.map((row) => ({ id: row.id, title: row.name, said: row.state, open: () => open(row) }))),
});
<Palette app={app} recent={kept} onRecent={keep} />
<SearchEverything app={app} />
<SearchEverything app={app} kinds={[{ value: "part", name: "Parts" }]} count over="Inventory" foot="Local records" />
<ShortcutsSheet app={app} keysAs="caps" order={['table']} unbound={false}
  more={[{ title: 'Notes', rows: [{ name: 'Post note', keys: ['Enter'] }] }]}
  foot="Change keys in Help and settings." />
```

- The shortcuts sheet groups keys by context. A command can appear under several headings. Search by name
  or by the keys shown there. `order` puts those context IDs first, leaving the others in their usual order.
  `unbound={false}` hides the group for commands with no key. By default its heading shows the palette keys.
  `keysAs="caps"` separates alternatives with “or”. `more` appends searchable groups of local keys as displayed,
  without binding them. `foot` adds the app’s words beside the Esc hint.
- Add `ids` to show and search command IDs. A name match comes before a match by ID alone.
  Use `keysAs="caps"` for separate keys and `foot` for the run and close hints. Give `foot` a string
  to add words on the left. Enter waits for text composition to finish.
- The palette: commands run from it lately first, under Recently used; of equal fits, the one used more lately.
- Ctrl+Shift+F: words, "phrases" and `key:value` filters (a value of two words with a dash, a date as `2026-12-01` or
  `today`); chips for the filters, keys and values offered as typed (Tab takes one), a sentence for one that cannot be;
  what is found by searcher, the arrows, Enter, Esc.
- Pure: `paletteOrder`, `used` (offered as `usedCommands`), `readSearch`, `filterOffers`, `holds`.
- A view opened by a command is given the keyboard in its next frame by `focusLater`, which gives it only where the
  keyboard has not gone since and never out of a palette or dialog open now (`mayFocusLater`, decision 0056). What opens over a
  dialog says `over`, and what is done once it has the keyboard (its words chosen, its caret put) is its `then` (moonglass-182).

`test/finding.test.ts`, `test/keyboard.test.ts`; `test/search.mjs`. The demo's orders and parts.

## Vim mode

```ts
hearVim(app);                                  // once; off until the setting `vim` is on
app.settingValues.set(VIM_SETTING, true);      // or the palette's "Turn Vim mode on or off"
```

- Every textarea, and any box marked `data-vim`, starts in Normal: `i` `a` `I` `A` `o` `O` to write, Esc to stop;
  counts; `d` `c` `y` `>` `<` over motions and text objects; `x X s S D C Y p P J r ~`; `u`, Ctrl+R and `.`; `v` and
  `V`; registers `"a` to `"z`, `"0` and `"_`, shared by the page's boxes; `/` `?` `n` `N` `*` `#` to search; Ctrl+D and
  Ctrl+U by half the box; `+` `-` `{` `}`.
- Ctrl and a letter, Tab, and Esc in Normal with nothing typed are left to the app. A status line at the foot of the
  page says the mode.
- Pure: `vimKey`, `vimSelection`, `vimSaid`, `vimKeyOf`, `VIM_START`.

`test/vim.test.ts`; `test/vim.mjs`. The demo's Help and settings, Settings.

## A person's own keys, and F6

```tsx
app.setOwnKeys(ownFromJson(kept, [], [], false).own);                 // as the app starts, from where it keeps them
app.listen(() => keep(ownToJson(app.ownKeys())));
app.dialogs.addSection('help', { id: 'keys', title: 'Keyboard shortcuts', body: () => <HotkeysPage app={app} /> });
```

- Change records the next keys pressed (Esc stops). Where they clash (the same keys in the same place, or heard before
  or after another), the page says so and asks Use or Cancel. Put back, Put every key back, Export, Import.
- A box leaves F1 through F24 with or without Shift, and shortcuts with Ctrl, Alt or Command, to the keymap.
  A box that acts on a key calls `preventDefault()` to keep it. Plain Esc stays in the box.
  Every app has `not-typing`. It skips text boxes, selects and keys the focused control uses itself, such as Space on a button.
  A dialog shortcut is held back only for F1 through F24 with no modifier or Shift alone while typing in a box with another modal open.
  F6 and Shift+F6 leave the keyboard in an open modal. Otherwise they go round the bar, the rail, the dock's groups and anything marked `data-pane`.
- Pure: `rebind`, `reset`, `changed` (offered as `keysChanged`), `clashesOf`, `clashSaid`, `keptFromPress`,
  `ownToJson`, `ownFromJson`, `paneStep`.

`test/hotkeys.test.ts`; `test/hotkeys.mjs`. The demo's Help and settings (F1), Keyboard shortcuts.

## Charts of several series

```tsx
<Plot title="Station times" labels={hours} series={[{ name: 'Frame', values, unit: 'min' }, { name: 'Cars', values: cars, unit: 'cars' }]} kind="line" />
<Plot title="Cars by station" labels={hours} series={stations} kind="stacked" />
<Plot title="Cost against stock" series={kinds} points={[{ x: 40, y: 1200, series: 0, label: 'Gearbox' }]} kind="scatter" log />
```

- `kind`: `line`, `bars` (side by side), `stacked` or `scatter`; `log` for a logarithmic scale. Series of different
  `unit`s stand in panels of their own.
- Each series a colour of the look's eight (`--mg-cat-1` to `--mg-cat-8`) and a shape (circle, square, triangle,
  diamond); its legend entry turns it off and on.
- A tip near the pointer; a drag across zooms, Reset or a double click goes back; with the keyboard, the arrows walk the
  labels and the values are said under the chart (Home, End, Esc).
- Pure: `axisOf`, `barsOf`, `stackTops`, `pathOf`, `xOfLabel`, `rangeOf` (offered as `plotRange`), `nearestMark`,
  `panelsOf`, `tickSaid`.

### Its options, as Mythwright's charts draw them (gaps 66, 69, 81)

```tsx
<Plot title="Views per day" kind="bars" width="fill" ticks="halves" whole legend="words" labelsAt="ends"
  series={[{ name: 'views', values: views }, { name: 'viewers', values: viewers, draw: 'dot' }]} labels={days} />
<Plot title="Run time" head={false} width="fill" ticks="halves" tickUnit labelsAt="ends" series={[{ name: 'Run time', values, unit: 'ms' }]} />
<Plot title="Cycle times" kind="scatter" width="fill" xSaid={timeOf} points={points} tools={<Segmented … />} />
```

- `limits` draws a line the values are held against, or a band they are to stay in, behind them: `[{ at: 130, to: 150, says: 'Dries a
  coat', tone: 'good' }, { at: 165, says: 'The most', tone: 'error' }]`. The axis always has them in it.
  `test/plotlimits.mjs`, in the demo's Recipe.
- Every option keeps the usual where it is not given. `width="fill"`: the box's whole width, followed as it is
  resized. `head={false}`: no title and key over it. `legend="words"`: each name after its mark, not buttons.
- `ticks="halves"`: lines at nothing, half and the top (`halvesAxis`); `whole`: the top an even whole number, at
  least 2. `tickUnit`: each line's number followed by its unit (`25ms`).
- `labelsAt`: `three` (the usual), `ends`, or `thinned`, as many as fit about 72 px apart (`labelsWritten`).
- A series' `draw: 'dot'` in a chart of bars: a dot over the middle of each label's bars. In a line chart a value with
  none beside it is always a dot.
- `xSaid` places a scatter from its first x to its last and writes its x along the bottom (a time). `tools` puts the
  app's settings at the end of the row over it; `pad` changes the room round the drawing.

### Its own bar, a chart filling its page, points coloured by a column, a scatter along a time (moonglass-19)

```tsx
<Plot title="Trial runs" kind="scatter" xTime colourBy="Station" points={runs} series={stations}
  width="fill" height="fill" bar app={app} log={log} onLog={setLog} held={held} onKeep={setHeld} onChoose={setChosen} />
```

- `height="fill"`: the box's height shared by its panels, followed as it is resized; in full screen it fills the screen.
- `bar`: a row over the panels, shown while the chart is pointed at or holds the keyboard (Mythwright's measures: 28 px,
  26 px tools a pixel apart, a 24 px zoom box). Zoom in and out (`=`, `-`), the zoom as a percentage typed or turned
  with the wheel, Reset (`0`); a drag zooms into a box (`z`), pans (`p`) or chooses points (`s`); zoom along `x`, `y`
  or both (`b`); a log scale where the app keeps one (`l`, `onLog`); the points in range as CSV (`c`); saved as a
  picture (`i`) or a drawing (`d`); full screen (`f`); each series shown or hidden. Below 560 px, all but zooming
  fold under More. With `app` each is a command in the context `plot` (`plotKeys`).
- A zoom says itself beside the key ("Zoomed: Time 78.6 to 350 · …"); Keep range hands it to the app (`onKeep`), which
  holds the chart to it by `held` ("Held: …"). Of a chart of labels only its y is kept.
- `onChoose`: the marks a box chose, each its series and place; the rest fade, copying takes those alone, Esc lets go.
- `colourBy`: the series are a column's values: the key headed by its name, the look's colours but its orange, the
  eighth and on the quiet ink (`valueTone`).
- `xTime`: each `x` a time (milliseconds, read as UTC), ruled at whole minutes, hours, days or months (`timeAxis`),
  said in full on pointing (`momentSaid`). `xSaid`'s points now say their x as it does.
- Pure: `zoomedAround`, `pannedBy`, `placesAround`, `placesPanned`, `levelOf`, `placesLevel`, `levelTyped`,
  `heldAxis`, `draggedAlong`, `keptNumber`, `csvOf`, `timeAxis`, `tickTime`, `momentSaid`.

## A sign-in page

```tsx
<SignIn title="Shop" mark={<Mark />} beside={<Where />} intro={<p>To begin, run <code>shop open</code>…</p>}
  refused={linkRefused} onAddress={spendLinkInBar}
  ways={[{ id: 'in', label: 'Sign in', said: 'Or sign in with an email and a password.', submit: 'Sign in',
           fields: [{ name: 'email', label: 'Email', type: 'email', autocomplete: 'username' }, …] }, …]}
  onSubmit={(way, values) => server.signIn(values).then(() => undefined, (error) => error.message)} />
```

- What anyone sees with no session (moonglass-10, decision 0097): a page of its own on the bare ground, the box a little
  above the middle (Mythwright's: 420 px wide, 22 px in, 14 px apart, a 20 px/650 title, labels at 12 px, a 34 px
  button), square unless the app says (`--mg-radius-signin`). Its width, room and gap are `signin-width`
  (420), `signin-pad` (22) and `signin-gap` (14); `--mg-signin-top` keeps room above it for a bar.
- Its head is the app's mark, name and what stands beside it; then what is said first (how a one-time link is had);
  then a refusal of the app's as a sentence (`refused`, a link already spent), in the error ink.
- The ways in are the app's, chosen by a Segmented with what each says beside it; each is its fields (`Field`s with the
  kit's box, `required` unless said) and its button. The first field has the keyboard as it is drawn.
- Sent, the button waits ("One moment", `waiting`) while the app is asked; the app's answer is nothing where it let
  them in, or a sentence where it refused, drawn under the fields; what was written is kept. Changing the way lets the
  refusal go.
- `onAddress` is told the address's `#` changed while it shows: a one-time link pasted into this page's bar.
- The kit decides nothing of who may come in: it hands what was written to the app.

`test/signin.mjs`, with the shot `signin-page`. The demo's Sign in (Alt+Shift+F).

## A table of figures

```tsx
<FigureTable label="Steps" rows={steps} columns={[
  { key: 'step', name: 'Step' },
  { key: 'failed', name: 'Failed', numeric: true, said: (n) => (n ? n : 'none'), quiet: (n) => n === 0 },
  { key: 'p95', name: '95% within', numeric: true, bar: true, said: (ms) => `${ms}ms` },
  { key: 'aCount', name: 'Count', numeric: true, group: 'a' },
]} />
```

- Heads in small capitals at the token `figures-head-size` (11 px); numbers at the right in figures of one width.
- `bar`: a bar before each value, as long as its share of the longest in its column (`sharesOf`), in the accent (82).
- `group`: a head spanning the run of columns of one group, a line down its left where it begins (`headGroups`, 78).
- `across(row, group)`: what stands in one cell across a whole group of a row, where it gives something ("not
  measured" under a way that never ran), right-aligned and quiet (moonglass-19).
- Read only, every row drawn: a table of figures is short. A long one is a `TableView`.

A stat tile's `ground="panel"` stands it on the panel's own ground with a line round it (80); its figure's size is the
token `stat-figure-size` (24 px).

`test/plot.test.ts`, `test/plotzoom.test.ts`, `test/figures.test.ts`; `test/charts.mjs`, `test/measures.mjs` (the shot
`chart-measures`), `test/trials.mjs` (the shot `chart-trials`). The demo's Charts (Alt+C), Measures (Alt+Shift+U) and
Trials (from the palette).

## Attachments and the viewer

```tsx
const files: Viewable[] = [{ name: 'parts.csv', type: 'text/csv', size: 412, url: '/files/parts.csv' }, { name: 'side.png', type: 'image/png', file }];
<Attachments items={files} label="Attached" progress={(i) => uploads[i] ?? null} onRemove={(i) => drop(i)} />
<Viewer items={files} at={at} open={open} onAt={setAt} onClose={() => setOpen(false)} />
```

- Give `Viewer` `acts={(i) => [{ label: "Source", run: () => showSource(files[i]) }]}` for buttons beside Save and Close.
  They fold into More actions when the head runs out of room. In the plain look they stay under the file.

- A chip opens the viewer among the others. The viewer: Previous and Next (the arrows, round the ends, Home and End), a
  strip, Save, × and Esc. A picture: fitted, 1 for 100%, + and − to zoom, 0 to fit, a drag to pan. Video and sound in the
  browser's player, a PDF in its viewer (Save where there is none), a CSV as a windowed table, text as it is.
- `progress` draws a bar and says "1.2 MB of 3.4 MB, 35%", then "Sent". The composer's own chips open the same viewer.
- `OnBody` draws anything on the page's body, as the viewer is.
- Pure: `viewKind`, `csvRows`, `fitScale`, `ZOOMS`, `zoomStep`, `carouselStep`, `uploadSaid`.

`test/viewers.test.ts`; `test/attached.mjs`. The demo's Attachments (Alt+U).

## Comments on a text

```tsx
const comments: CommentSource = {
  threads: () => threads,                                   // { id, anchor: { start, end, quote }, said: [{ id, who, text, at }], resolved }
  takesFiles: true,                                         // handed to start and reply; left out, files are refused in words
  start: (anchor, text, files) => server.comment(anchor, text, files),   // yes, or a sentence
  reply: (thread, text, files) => server.reply(thread, text, files),
  resolve: (thread, resolved) => server.resolve(thread, resolved),
  listen: (heard) => events.on('comments', heard),
};
<CommentedText text={page} source={comments} label="Spec" people={['Ada', 'Lin', 'Planner']} offers={offers} me="Ada" />
```

- Choose words (the pointer, or Shift and the arrows) and Comment, or Ctrl+Alt+M. A click on marked words opens their
  thread. Show resolved brings resolved threads back; threads whose words are gone stand under the margin.
- A thread past three comments shows the first and the last two ("Show N more replies"). `@` names of the people given
  are mentions; the source may refuse others (`strangersIn`), and the words come back to the field with the sentence.
- What is sent is drawn at once, faint, "Sending…", until the source answers.
- Files (moonglass-148): a comment's `files` (`{ name, type, size, url }`) are drawn under its words as a message's are, a
  picture as itself. A source without `takesFiles` has none offered, and one pasted or dropped is refused in `noFiles` or
  the kit's own sentence.
- `onOpens={(open) => …}` hands the app `open(thread, { focus })`, as `CommentedProse` does: the thread's words and the
  thread are brought into view and lit, a resolved one shown, `focus` gives its reply the keyboard, and it answers false
  where there is no such thread. It is for an app's own list of threads.
- The margin: each thread level with its words or just under the one above, the chosen one at its words, none above
  the margin's top. `Discussion` alone is a thread for a record's comments.
- **What is half written** stays in its box from thread to thread. To have it there again after the comments were closed,
  keep a store for each text and give it as `drafts`, to `CommentedText` or `CommentedProse`:

  ```tsx
  const drafts = keptDrafts.get(page.id) ?? keptDrafts.set(page.id, commentDrafts()).get(page.id)!;
  <CommentedProse source={comments} drafts={drafts} …>
  ```

  It keeps each thread's words, a new comment's words and where it is, and the thread that was open (open again where it
  has words). A new comment whose words are gone from the text stands under the rest, on its quote, and may be sent.
  Words leave the store once taken, by Cancel, and where a box is emptied; resolving a thread leaves them. Words refused
  after their box was gone come back, before any typed since. To let go of everything, as when somebody signs out, give
  new stores: emptying the old ones does not reach an answer on its way. Files added and not sent are not kept. A store
  of the app's own is a `CommentDrafts`: `get()` and `set(kept)` of a `KeptComments`.
- Pure: `anchorOf`, `anchorNow`, `stretchesOf`, `folded`, `foldSaid`, `mentionsIn`, `strangersIn`, `marginTops`,
  `commentDrafts`.

`test/comments.test.ts`, `test/commentdrafts.test.ts`; `test/comments.mjs`, `test/commentedpage.mjs`. The demo's Spec
(Alt+K).

## A choice's options

```tsx
<OptionsList label="Status" options={[{ name: 'Open', colour: 'blue', about: 'Taken, not yet built' }]} colours={colours} edits
  onOrder={(names) => api.order(names)} onAdd={(name) => api.add(name)} onRename={(from, to) => api.rename(from, to)}
  onRemove={(name) => api.remove(name)} onColour={(name, colour) => api.colour(name, colour)} onAbout={(name, about) => api.about(name, about)} />
```

- Decision 0102. Mythwright's Edit properties: a grip (a drag, or Alt and an arrow), the tag in its colour, its colour
  and what it means from a swatch, Rename and Remove, a box to add. Without `edits`, only the order and colours change.
- `colours` are the app's names for the kit's tag tones (`{ id, name, tone }`); an answer that is a sentence refuses.

A settings line chosen by a box at its left: `{ id, label, press, pick: (on) => …, picked, pickLabel }` (gap 107).

`test/options.test.ts`, `test/properties.mjs` with the shot `options-list`. The demo's Properties, from the palette.

## Pictures in a side panel's group (moonglass-217)

```tsx
{ id: 'media', name: 'Media', line: 'section', count: 2, children: [{ id: 'seam', name: 'weld-seam.png', picture: urlOf(seam) }, …] }
<Outline source={docs} label="Docs" sections="group" indent="none" onOpen={open} endOf={(node) => <button onClick={() => takeOff(node.id)}>×</button>} />
```

- A thing with a `picture` is a square tile, as many side by side as have room at `--mg-outline-tile` (100 px) or more, 6 px apart. One
  with none, or whose picture does not come, is a line by its name; a group may hold both. Nothing is fetched the app did not name.
- Its name is in a tip and read out. A press or Enter opens it; ← → go along the pictures, ↑ ↓ a row of them and on to the line over or
  under. What `endOf` gives stands over its corner. Columns, `buttons` and Pin are not drawn on a tile.
- Pure: `pictureOf`, `tileStep`.

`test/outlinetiles.test.ts`; `test/docspictures.mjs` with the shot `docs-pictures`. The demo's Docs with pictures, from the palette.

## Small looks of a board, a page and a form (moonglass-212)

```tsx
<Board … columnMenu="app.column" columnMark="rules" />
<Prose source={page} plain sites={(href) => iconOf(href)} />   // the site's icon, or null for a globe
<SiteMark icon={iconOf(href)} />                                // the mark alone, in an editor's own link
<Field look="form" label="Stations"><div role="group"><label><input type="checkbox" /> Body</label></div></Field>
```

- `columnMark` is the drawing of a column's menu button, `rules` where none is said. What a column does by itself is said whole in its
  menu by a heading with `note`.
- `sites` puts a mark before each link to a website: the address it answers, where a page may load it, or a globe, and a globe where
  the icon does not come; `true` for globes alone. It stands in place of the token `prose-away-mark`'s.
- `plain` draws tables ruled over, under their head and at their foot, and code in one ink, as `MessageList look="channel"`.
- `useCutEdges(row)` keeps `data-fade-left` and `data-fade-right` on a row that scrolls sideways; `ViewTabs` and `TabsBlock` have it.
- A look says a page's contents' measures: `--look-contents-size`, `-line`, `-in`, `-number`, `-under`; and `--look-page-line-icon`.

`test/smalllooks.test.ts`; `test/smalllooks.mjs` with the shots `small-looks` and `column-mark`. The demo's Small looks, from the palette.

## Spelling (moonglass-220)

```tsx
<Composer spellcheck onSend={send} />
{ id: 'notes', name: 'Notes', editable: true, spellcheck: true }   // a table's column
```

- The browser's own spell check is off in every box of the kit's, so no red lines stand under names, code and addresses. `spellcheck`
  turns it on: `Composer`, `Replies`, `CommentedText`, `CommentedProse`, `Pins`, `TextBox`, `TitleField`, `MarkdownEditor`, a
  table's `Field`. An app's own input or textarea in a `Field` is off unless it says `spellcheck` itself. Nothing refuses a checker
  an app or a person adds.
- For an app's other boxes, `<html spellcheck="false">`: a box that says nothing goes by what is round it.

`test/spelling.test.ts`, `test/spelling.mjs`.

## The box a card is described in (moonglass-210)

```tsx
<ComposerTools look="box" groups={CARD_TOOLS} kinds={kinds} kind={kind} onKind={make} use={use} />
```

- The classic client's nine tools in three runs, ¶ after the first, in the channel's drawings and by its names: 27 px from one to
  the next, 278 px in all, so they fit a card 360 px wide with a button beside them. In less room they stand closer, and only
  then do the least used go under "…". Give it all the room its row has (`flex: 1 1 0`): it lays itself out by its own width.

`test/detailsbox.mjs` with the shot `details-box`. The demo's Reading, from the palette.

## Replies drawn as a tree

```tsx
<Replies replies={replies} offers={names} triggers={["@"]} answer={answered} asked={openedAt} time={(at) => when(at)}
  onReply={(words, parent) => api.reply(words, parent)} onMark={(seq) => api.answer(seq)} />
```

- `beforeActs={(reply) => <Reactions … />}` draws what puts an emoji on a reply first on its line, before Reply; a card's go under
  the words by `after`. With no `time` of the app's, a reply says `11:27 AM MST`, on the clock `clock` says (moonglass-210).
- Decision 0103. Mythwright's page discussion: what answered the page over the replies, how many, a box to say
  something on the page, then each reply under the one it answers (a 27 px step with a line at its left, no deeper than
  eight), who and when over its words, Reply and Mark as the answer at 24 px.
- A chain longer than five starts folded past its third reply ("4 more replies"), never the one holding the answer or
  `asked`. ↑ ↓ Home End along the replies, ← up, → in (opening a fold), Enter or r to reply, Esc out of a box.
- A `Reply` is `{ seq, parent, who, by?, picture?, at, body, deleted? }`; without `onReply` nobody may reply, without
  `onMark` nobody may mark. `faces` draws each one's `Avatar`; `words` draws a reply's words the app's way.
- `emoji` (moonglass-198) puts the emoji in every box as a channel's composer has them: a button opening the picker, and
  `:` with two letters of a name offering them (↑ ↓, Enter or Tab, Esc); `true`, or the app's own and recent ones as a
  `BarEmoji`. `onFile` is handed each file chosen by the clip, pasted or dropped, and answers `{ write }`, the words put
  where the caret was (`attachment:<id>`), a sentence that refuses it, or nothing.

`test/replies.test.ts`, `test/replyfiles.test.ts`, `test/discussion.mjs` with the shot `reply-tree`. The demo's Discussion, from the palette.

As a card's comments (decision 0137, gap 167):

```tsx
<Replies look="card" replies={said} time={when} postLabel="Say something on this card" postBeside={<PublicBox />}
  postSaid={{ placeholder: 'Say something on this card.', send: 'Say', sending: 'Saying…' }}
  after={(reply) => <Reactions reactions={reactionsOf(reply)} me={me} onToggle={…} />} onReply={say} />
```

- The box to say something first (64 px, 13 px), `postBeside` at its left and a plain button at its right; each comment
  a box on the raised ground, its face, the name bold and "said · the time" faint at 11 px, its words at 13 px, `after`
  under them; replies one step in by a 2 px rule ("replied", or the app's `verb`); Reply under the thread opening a box
  for the thread, also by Enter or r on any of its replies. Two deep; no count and no Mark.

`test/cardcomments.mjs` with the shot `card-comments`. The demo's Reading, from the palette.

## A filter builder of rules in groups

```tsx
<FilterBuilder join={join} parts={parts} fresh={() => ({ field: 'station', op: 'is', value: '' })}
  rule={(rule, change, at) => <RuleBoxes rule={rule} fields={fields} ops={ops} at={at} onChange={change} />}
  onChange={(join, parts) => keep(join, parts)} />
```

- Decision 0104. Mythwright's filter builder: Where, the join (And or Or) chosen on the second line, the rule's boxes, a
  26 px button to remove the line; a group inside boxed 8 px in, three deep at most; Add a filter rule, Add a filter group.
- Parts are rules or `{ all: [...] }` and `{ any: [...] }`; `rulesHold(parts, test, join)` says whether a row meets
  them. `RuleBoxes` takes the app's fields (or words typed), its `RuleOp`s (`value`: words, choices or `'none'`) and a
  `wrong` sentence.

`test/rulegroups.test.ts`, `test/rules.mjs` with the shot `filter-builder`. The demo's Rules, from the palette.

## A block editor's parts

```tsx
<BlockMenu typed={slashAsked(lineBeforeCaret)} caret={caretBox} onPick={(block) => turnInto(block.id)} onPutAway={leaveIt} />
<FormatBar words={chosenBox} tools={[{ id: 'bold', label: 'Bold', face: <b>B</b>, pressed, keys: 'Ctrl+B' }, 'rule', { id: 'comment', label: 'Comment' }]}
  onTool={apply} onPutAway={hideBar} onBack={() => editor.focus()} />
```

- Decision 0106. Mythwright's page editor's `/` menu (264 px, 4 px in, lines 6 by 9, the chosen one lit) under the
  caret's line or over it, and its bar over chosen words (28 px tools, a 16 px rule, 6 px over the words). The editor is
  the app's: it says where the caret or the words are (`Boxed`), and the parts hear their keys first while open.
- `BLOCK_OFFERS` (Mythwright's ten), `blocksMatching`, `slashAsked`, `atCaret`, `overWords`. Alt+F10 into the bar.
- `BlockHandle` (`blocks` as `HandleBlock`s in the editor's positioned box, `at` the caret's block, `onAdd`, `onMenu`,
  `onMove`): + 22 by 24 and a grip 18 by 24, 6 px clear of the words at the first line's middle, a 3 px line where a
  carried block lands. `LiveCarets` (`others`: name, colour, caret, chosen boxes): a 2 px caret, a flag at 600 and 10.5 px,
  words tinted 26%. `boxWithin` puts a box on the screen into the editor's box's measure.

`test/writing.test.ts`, `test/writer.mjs` with the shot `block-menu`. The demo's Writer, from the palette.

The bar's menus, its link box, a block's menu and the faces at a page's head (decision 0109):

```tsx
<FormatBar words={box} tools={[bold, 'rule', { id: 'color', label: 'Text colour', face: <InkFace side="text" ink={ink} />, menu: inkMenu('text', ink) },
  { id: 'turn', label: 'Turn into', face: 'Turn into', menu: turnMenu(line) }]} onTool={(id, line) => act(id, line)}
  link={href} onLink={makeLink} onLinkPutAway={() => setHref(null)} onPutAway={hide} />
app.menus.add({ id: 'block', title: 'Block', items: (id) => blockMenuItems({ kind, at, of, comments }).map(withRun) });
<LiveFaces faces={[{ id, name, colour: 'var(--mg-cat-2)', agent: true, said: 'Planner is writing' }]} />
```

- A tool's `menu` (`BarMenu`: `heading`, `label`, `lines` with `ink` and `checked`) opens under the bar, over it where
  there is no room (`barMenuAt`). `WORD_INKS` are Mythwright's eight names; a page draws words in one with
  `<span class="mg-ink" data-side="text" data-ink="blue">`. `TURN_INTO`, `turnMenu`, `blockMenuItems`, `BLOCK_TURNS`.
- `LiveFaces`: 26 px faces, 6 px over the next, a 2 px ring, initials at 10.5 px and 700; `onFace` and `pressed` make
  them buttons.

`test/inks.test.ts`, `test/barmenus.mjs` with the shot `bar-menus`.

## Five parts as Mythwright draws them

```tsx
<Panel look="part" title="Extensions installed" count={3}>…</Panel>
<Outline source={{ nodes: () => [{ id, name, said: 'What it does', dot: 'good' }] }} endOf={(node) => <button>Install</button>} … />
<DocumentPage title="Paint check" aside={<><span>paint-check</span><Badge tone="good">ready</Badge></>}><p>…</p></DocumentPage>
<StatTile look="tile" label="Cards" value="12" unit="open" sentence="3 waiting" onOpen={open} />
<SettingsLines look="rows" label="Starts with" groups={[{ id, lines: [{ id, label, said, on, press }] }]} />
```

- Decision 0110, gaps 113 to 117: About's panel, an Extensions line of two rows, an extension's page, a project's tile,
  New project's rows. Each measured as Mythwright's; the usual looks unchanged.

`test/packages.mjs` with the shot `packages-parts`. The demo's Packages, from the palette.

## An icon picker, and a page's icon over its title

```tsx
const icons = [{ name: 'calendar', words: 'date,schedule' }, …];
<PageIconHead icon={page.icon} called={page.title} icons={icons} drawIcon={(name, size) => <MyIcon name={name} size={size} />}
  own={[ownEmoji('shipit', pictureOf('shipit'))]} onChoose={(icon) => save({ icon })} />
<IconPicker open={open} anchor={() => button.current} called="Station" icons={icons} chosen={column.icon}
  onChoose={(icon) => (close(), choose(icon))} onClose={close} />
<IconFace icon="calendar:blue" size={16} drawIcon={draw} />
```

- Decision 0112, gap 112: Mythwright's picker, 320 by 366 px (432 with its tabs and tints), a box that finds by every
  word typed, cells 32 px tall 2 px apart filling a row (40 px under a finger), the foot naming the one marked. With
  `emoji`, Emoji and Icons tabs with Remove at their end, the app's own emoji under Custom at 22 px, and the tints on
  Icons: the text's colour and the kit's nine tones, 18 px round swatches.
- What is chosen is a string as the field keeps it: `book:blue`, an emoji, `:name:`, or null to take it away;
  `pageIconOf` reads one back. ↑ ↓ from the box move the mark, ← → Home End once they have; Enter or a press chooses,
  Esc closes, Tab goes round inside.
- `PageIconHead`: a 64 px square with the icon at 52, 12 px under what is above it; Add icon in its place where the
  page has none, shown as the head or the title under it is pointed at. Without `onChoose` the icon is drawn alone.

`test/iconpick.test.ts`, `test/icons.mjs` with the shot `icon-picker`. The demo's Icons, from the palette.

## A column's icon and a line's icon, changed where they stand

```tsx
<TableViews … table={{ look: 'grid', headIcon: (field) => icons[field.id] && <IconFace icon={icons[field.id]} size={14} /> }}
  columnLines={(field, head) => [{ id: 'icon', label: 'Choose icon…', run: () => openPicker(field, head()) }]} />
<Outline … icon={(node) => <IconFace icon={node.icon} size={14} />} onIcon={(node, button) => openPicker(node, button)}
  iconChanges={(node) => mayWrite(node)} iconOpen={pickingId} />
```

- Decision 0117, gaps 123 and 124: `columnLines` are the app's lines at the top of a column's menu, over a line and
  the kit's own, given the column's head to open under; the head draws `headIcon` in place of its kind's mark.
- With `onIcon`, a line's icon is a button of its own, 14 by 20 px and 7 px before the name, its ground reaching 3 px
  past it as it is pointed at or its picker is open; a press on it neither opens nor carries the line, and `i` on a
  line presses it. Lines `iconChanges` refuses draw the icon in the line.

`test/library.mjs` with the shot `library-icons`. The demo's Library, from the palette.

## A tools panel's row of tabs, and groups as Mythwright's Docs

```tsx
<ViewTabs label="Tools" look="tools" tabs={[{ id: 'thread', name: 'Thread', drop: 'Close the thread' }, { id: 'docs', name: 'Docs' }]}
  at={at} onPick={setAt} onDrop={close} onAdd={addTab} start={<IconButton label="Close the tools panel" icon="fold" onPress={fold} />} />
<Outline … fold="box" indent="none" sections="group" two="plain" expanded={open} onExpanded={setOpen}
  endOf={(node) => node.id === 'documents' && <button class="mg-control mg-button ghost small">Add a document</button>} />
```

- Decision 0118, gaps 125 to 127: `look="tools"` is the row beside a channel, 14 px under the panel's top and 10 px in,
  the tabs as tall as the row; a tab with `drop` has a 16 px × shown on the tab shown and one pointed at, and Delete;
  `start` stands before the tabs; the wheel turns a row too narrow for them.
- `sections="group"`: a section's line a boxed fold 26 px tall pressed anywhere (or Enter) to fold, its name in 11 px
  capitals at 650 on 15.95 with its count after it, `endOf` at its right; groups 10 px apart, lines 4; leaves keep no
  room for a fold. `two="plain"`: a line 38.5 px, 13 px on 16.9 over 12 on 15.6, the name at 400. `mg-button small`: 26 px.
- `underOf` (moonglass-195): the app's words under a section's head, a line or two at 12 px in the faint ink, read out with
  the head and put away as it is folded; a section with nothing in it yet keeps them. An act in plain words at the head's
  right is `endOf` giving a `mg-control mg-button ghost small`: no ground until it is pointed at.
- `currentFill` (moonglass-196): the line of `current` filled with the look's third grey whether or not the keyboard is
  there, its words at the others' weight; told from the one pointed at and the one the keyboard is on.

`test/tools.mjs` with the shot `tools-docs`; `test/paneloutlines.mjs` with the shots `outline-words` and
`outline-shown`. The demo's Tools and Panel
outlines, from the palette.

## A tone's mark, and a choice of the nine tones

```tsx
<ToneMark tone={type.tone} />                      // a 16 px ring with a dot, in the tone's colour
<ToneChoice value={tone} onChange={setTone} label="Colour" />
```

- Decision 0119, gap 128, as Mythwright's card types: the mark a ring with a dot in a tone (0 to 8, or a name it comes
  to); the choice nine round swatches of 22 px, 6 px apart, the chosen ringed in the text's ink, a radio group whose
  arrows, Home and End choose, one stop of Tab. Their colours are the tag tones' (`--mg-tag` by `data-tone`).

`test/tone.test.ts`, `test/tones.mjs` with the shot `tone-choice`. The demo's Tools, its Board tab.

## A design canvas's frame across the whole frame

```tsx
<CanvasFrame title="Shop" middle={switch} whole={shown !== 'canvas'} layers={…} side={…}>{board}</CanvasFrame>
```

- Decision 0120, gap 129: with `whole`, the board spans the frame under its bar with no layers column and no side,
  as Mythwright's design Library and Site; at a phone's width it fills what the bar leaves.

`test/designwhole.mjs` with the shot `canvas-whole`. The demo's Design library, from the palette.

## A card's small parts: a list's lines, a small heading, a link a button tall, a file's own acts

```tsx
<PanelLine look="list" badge={<ToneMark tone={2} />} title="Defect" said="What it is for" />
<SmallHeading size={13}>Times</SmallHeading>                 // 11 px unless said, capitals at 650, the faint ink
<button class="mg-control mg-button link">line-12 Torque check</button>
<Attachments items={files} label="Attached" acts={(i) => loose(i) && [{ label: 'Add to project…', run: () => place(i) }]}
  note={(i) => keptAt(i)} onOpen={(i) => openBeside(i)} />
```

- Decision 0122, gaps 131 to 133, as Mythwright's card types, a card's Times, a release's cards and a message's files.
- `PanelLine look="list"`: Mythwright's settings list line, 8 px over and under it, 10 at its left and 6 at its right,
  the words 1 px apart and what it says at 12.5 px: 54 px for a line of two, the rule between lines in that room. A
  type's mark goes in `badge`, 2 px down.
- `SmallHeading`: an `h3` (or `level`) in capitals at 650 with 0.06em between letters, 11 px or `size`, in the faint
  ink or `ink="dim"` or `"text"`; a `class` of the app's and the `part` it heads (`data-part`) for the room the app gives
  it there (gap 161).
- `mg-button link`: words underlined in the strong line's ink with no box, as tall as a button (28 px in Mythwright's
  looks), so a release's column of one card is 48.8 px.
- `Attachments` `acts`: the app's acts beside a file, quiet links at 12 px 6 px from its chip and outside it; `note`
  says where a file is kept under its name in place of its size; `onOpen` opens it the app's way, true keeping the
  viewer shut.

`test/cardparts.mjs` with the shot `card-parts`. The demo's Card parts, from the palette.

## A design token's value drawn by its kind

```tsx
<TokenValue kind="colour" css="var(--dt-accent)" said="#46e3ff" />
<TokenValue kind="radius" css="12px" said="{radius.large}" reference="large" referenceWhole="{radius.large}" />
<TokenValue kind="type" type={{ family, size: '20px', weight: '650', line: '28px' }} sample="Heading" said="Georgia 20/28 650" />
<TokenValue kind="curve" curve={[0.2, 0, 0, 1]} said="0.2, 0, 0, 1" onPress={(from) => edit(from)} label="ease in Light" />
```

- Decision 0123, gap 130, as Mythwright's tokens table (`.dt-*`): a value a line 28 px tall at least, 2 by 6 px in, its
  sample 8 px before its words in the monospace at 12 px. `colour` a 16 px swatch; `length` a bar 6 px tall as long as
  it and at most 96 (`noBar` for a page's width); `radius` a 14 px corner rounded by it; `font` and `weight` written in
  themselves; `type` its sample over what it comes to at 11 px; `shadow` a 16 px square casting it; `curve` an 18 px
  curve; `words` only its words. `reference` draws a chip naming the token in place of the words.
- Every value is CSS the app gives (a `var()` it set, or a value it resolved); the kit reads no token file. With
  `onPress` the value is a button, its editor the app's.
- `curveOf`, `curvePath` and `barWidth` in `core/tokenshown.ts`.

`test/tokenshown.test.ts`, `test/designtokens.mjs` with the shot `token-values`. The demo's Design tokens, from the palette.

## A record's properties as a details list, and a row's Open

```tsx
<TableView source={rows} label="Parts" look="grid" openButton="Open" onOpen={(row, index) => open(index)} />
<Inspector look="details" parts={[{ title: 'Fields', fields }, { title: 'Stamps', fields: [{ id: 'made', label: 'Created', value: made, fixed: true }] }]}
  onChange={(id, value) => write(id, value)} />
```

- Decision 0113, gap 118: Mythwright's details list, a 96 px column of labels (`--mg-inspect-label`) beside values as
  words, a box only while one is written in, no title or headings; `fixed` fields are the stamps. A name stands on its
  value's first line, however many it has (moonglass-183).
- `openButton` puts Open in each row's first cell as the row is pointed at; Enter on a row opens it as before.
- `openRow="order-1002"` is the row open beside it, by its `rowKey` (moonglass-226): on grey for as long as you say so, wherever the table is
  sorted to. Null for none.
- `{ id: 'due', label: 'Due', value: '2026-12-19', kind: 'date' }` is a day, typed or chosen in a month. `onChange` is given `2026-12-19`, or
  an empty string for none. A date with a time reads in words with its written offset. Set `hours: '24h'` for a 24-hour
  clock or `dayAs: 'words'` for plain days too. Editing shows the kept value. DateField alone uses its usual text unless
  given `atRest` for display. Its optional `onTyped` handles typed days separately from calendar choices. Hand the inspector the reader’s `today`. The same `required` and `unavailable` options apply as in DateField.
- `{ id: "tags", label: "Tags", kind: "tags", value: tags, offers: ["Front", "Rear"], onChange: setTags }` offers names and accepts new ones.
- `{ id: "ready", label: "Ready", kind: "switch", value: ready, onChange: setReady }` turns a boolean on or off.
  Use `InspectPart["fields"]` for mixed lists. `InspectField` still describes fields written as strings.
  These two callbacks receive the whole string array or boolean. Return a sentence to refuse, immediately or by promise.
  Keep the old value on refusal. The inspector’s own callback still receives strings.
- `{ title: 'Who it is', headed: true, fields }` has its title over it with a line above (moonglass-245); a part that does not say so has
  none, its title only its name.
- `{ id: 'instructions', label: 'Instructions', value: text, kind: 'lines' }` is a text of many lines, whole and as tall as its words
  (moonglass-244): Enter begins a line, and it is written as it is left or by Ctrl+Enter.

`test/records.mjs` with the shot `record-details`. The demo's Records, from the palette.

## A plain dialog, a box of pills put in order, and lines that open what they name

```tsx
<Dialog open={open} onClose={close} label="The board's columns" look="plain" footer={<><button>Cancel</button><button class="mg-control mg-button primary">Apply</button></>}>
  <PillBox label="Columns" chosen={columns} makes ordered hint="Left to right. Type to add one; drag one by its grip."
    onChange={(next) => (next.length ? setColumns(next) : 'A board needs one column at least.')} />
</Dialog>
<ul class="mg-button-lines"><li><button class="mg-control mg-button quiet mg-button-line">{release.title}</button></li></ul>
```

- Decision 0114, gap 119: Mythwright's small dialog (420 px, no head bar, 22 px in), the board's columns as an ordered
  box of pills, System's Version's lines (28.85 px with one line of words).
- `onTyped` (moonglass-230), of a `PillBox` and a `TagBox`: what stands typed and is no tag yet, or null. An Apply or a Save asks it, so that
  no word is lost: `const added = typed ? await typed.add() : { tags, refused: null }; if (added.refused) return;` and goes on with
  `added.tags`, what it holds itself being those of the last draw.
- `PillBox` keeps one let go as an option, unticked, to be chosen again; a sentence the app answers is said under it
  and the change put back.
- Where one `PillBox` or `TagBox` stands for one thing after another, give it `key={thing.id}` (moonglass-384): without it, what
  was chosen or typed for one can be shown in the next, and written into it. So too a `DateField`, a `NumberBox` and an
  `OptionsList` used alone.
- `<Inspector thing={id} …>` and `<TitleField thing={id} …>` say which thing they show (decision 0217). Letters typed then stay
  when somebody else changes the field, and a line under the box says what they wrote: Enter or leaving keeps one's own, Esc
  takes theirs. Another `thing` takes nothing over. Without it their value is written in over the letters.
- Letters not yet left are dropped when the app itself opens another thing, as by a key. To have them saved first, leave
  the box before changing `thing`: `(document.activeElement as HTMLElement).blur()`.

`test/pillbox.test.ts`, `test/columns.mjs` with the shot `pill-box`. The demo's Columns, from the palette.

Lines bare until pointed at, as Mythwright's start screen's (decision 0140, gap 142), with their keys as caps:

```tsx
<ul class="mg-button-lines bare"><li><button class="mg-control mg-button mg-button-line bare">
  <span class="mg-button-line-name">Open the palette</span><KeyCaps keys="Ctrl+K" /></button></li></ul>
```

- A bare line: no ground or edge, 32 px tall at least, 10 px in, its name cut where long; the panel's ground with the
  line's edge as it is pointed at, the strong line's edge with the keyboard.
- `<KeyChoices all={["Ctrl+Shift+P", "F1"]} />` draws each binding with `KeyCaps` and puts “or” between them.
- `KeyCaps`: a cap a key on the raised ground at 11.5 px, a thin `+` between the keys of a press, the presses of a
  sequence (`G I`) apart, heard as words; `capsOf` reads them.

`test/smalloptions.test.ts`, `test/launch.mjs` with the shot `launch-parts`. The demo's Launch, from the palette.

## An inspector's own fields under no heading

```tsx
<Inspector title={node.name} parts={[
  { fields: [{ id: 'name', label: 'Name', value: node.name }, { id: 'kind', line: `${node.kind} · ${node.id}` }, { id: 'text', label: 'Text', value: node.text }] },
  { title: 'Size', fields: [width, height] },
]} onChange={write} />
```

- Decision 0115, gap 120: a part with no `title` stands with no heading or rule; `{ id, line }` is a faint line among
  the fields. `test/designside.mjs`; the demo's Design.

## A design canvas's marks, and snapping

```tsx
const met = snapped(box, { x: 'both', y: 'both' }, others, snapWithin(zoom));
<div class="plane" style={{ transform: `scale(${zoom})`, transformOrigin: '0 0' }}>
  {frames}
  <CanvasMarks zoom={zoom} selected={[{ id, box: shiftBox(met.box, frame), name }]} guides={shiftGuides(met.guides, frame)}
    gaps={shiftGaps(gaps(met.box, neighbours), frame)} drop={line} onHandle={startResize} />
</div>
```

- Decision 0107. Mythwright's `snapping.ts` carried whole with its cases: `snapped` (edges and middles brought onto
  what is near, with the guides where they met), `gaps` (the room to the nearest neighbour each side), `placeAmong`
  (where something dragged among others goes). Beside them: `SNAP` (6) and `snapWithin(zoom)`, `resizedFrom` (a box
  resized from one of the `HANDLES`, and which edges moved), `dropLine`, `shiftBox`, `shiftGuides`, `shiftGaps`.
- `CanvasMarks` is drawn on the board's plane, in its pixels, given its `zoom`: `hover` a 1 px ring, `selected` a 1.5 px
  ring with its name over it (11 px, 1 by 4 px in) and eight 8 px handles (`handles`, `onHandle`), a guide 1 px, a gap
  dashed with its size at 10 px, `drop` a line; all one size on the screen at any zoom. The app's own marks go in as
  children. Colours: `--mg-pick` (#0d99ff), `--mg-snap` (#f24822), `--mg-marks-ink`, Mythwright's in every look.

`test/snapping.test.ts`, `test/design.mjs` with the shot `canvas-marks`. The demo's Design, from the palette.

## A design canvas's frame, layers and inspector

```tsx
<CanvasFrame title="Shop" middle={<Switch />} end={<Acts />}
  layers={<LayersTree layers={frames} chosen={chosen} onChoose={(id, adding) => choose(id, adding)} mark={markOf} />}
  side={<><InsertTiles tiles={tiles} onInsert={insert} /><Inspector title={name} parts={parts} onChange={write} onReset={reset} /></>}>
  <Board />
</CanvasFrame>
```

- Decision 0108. Mythwright's Design page: the bar 44 px, the layers 10 to 14 rem, the side 13 to 17 rem (its rems, as
  pixels), one under another at a phone's width.
- `LayersTree`: `LayerNode`s (`id`, `name`, `faint`, `children`), lines 28 px, a level 10 px in; ↑ ↓ Home End, Enter,
  Shift adding. `layersInOrder`, `layerStep`.
- `Inspector`: `parts` of `InspectField`s (`kind` text, choice or colour, `options`, `offers`, `swatch`, `suffix`,
  `marked`, `note`, `beside`), a pair as a tuple; `onChange(id, value)` answers a sentence to refuse; `onReset`;
  `writes`; `refused`; `empty`; the app's lines as children. `fieldWrites`.
- `InsertTiles`: `tiles` (`id`, `name`, `mark`, `title`) and `onInsert`.

`test/layers.test.ts`, `test/designside.mjs` with the shot `canvas-frame`. The demo's Design, from the palette.

## Comments in the margin of a drawn page

```tsx
<CommentedProse source={comments} label="Guide" people={people} offers={offers} me="Ada">
  <Prose source={markdown} id="guide" />
</CommentedProse>
```

- Decision 0101. The page is the app's; its threads' words are found by their quote, the words either side and the
  headings over them (`quoteFound`), never by a place, and marked by the browser's highlights. A thread whose words are
  gone stands under the rest; it comes back beside them when they do.
- Words chosen are kept as `quoteAnchorOf` makes them: the quote (a line a block where it runs over several), `before`,
  `after` and `under`, with `start` and `end` its place in the page's words as read then, for the source's own use.
- The margin is `CommentMargin`, as `CommentedText` draws it.
- `layout="list"` (0146) lists the threads after the words for a narrow place; `layout="under"` (0234) stands each under
  the block or list item its words are in, folded to a line, and opens it there (`test/commentedunder.mjs`, the demo's
  Spec, under).

`test/quoted.test.ts`, `test/commentedpage.mjs` with the shot `commented-page`. The demo's Spec page, from the palette.

## A view's layouts and colours

```tsx
const views: View[] = [
  { id: 'cards', name: 'Cards', shared: false, layout: 'gallery', title: 'order', group: 'model', colours },
  { id: 'due', name: 'Due', shared: false, layout: 'calendar', date: 'due', title: 'order', colours },
];
const colours: ColourRule[] = [{ rule: { field: 'state', op: 'is', value: 'Shipped' }, colour: 'green' }];
<TableViews app={app} source={orders} label="Orders" views={views} onOpen={(row, at) => open(at)} />
```

- `layout`: `table` (where none is said), `gallery`, `list` or `calendar`; `title` the field a card is titled by (the
  first where none), `date` the field a calendar places by (the first date where none). Pickers beside the search change
  them, as a draft of a shared view.
- Colours: rules each with one of `red`, `orange`, `yellow`, `green`, `teal`, `blue`, `violet`, `grey` (`--mg-tint-*`),
  the first a row keeps to winning; + Colour adds one.
- A rule with `on: 'cell'` colours only the cell it looks at, with a thin bar at its left (moonglass-218). An app with rules of its own
  answers instead: `<TableViews … tint={(row, field) => (field ? cellTint(row, field.id) : rowTint(row))} />`, asked each row with
  no field and each of its cells with its field, in every layout; there is then no rule to make in the views. A calendar shows a
  row's colour and no cell's.
- A gallery and a list: cards in lines, bands as headings, only those in sight drawn; the arrows, Home, End, Enter or
  a double click to open; Ctrl or Shift and a click, Shift and the arrows, Shift+Space, Ctrl+A and Esc to choose.
- A calendar: a month from Monday, three chips a day and "+N more"; the arrows a day or a week, Page Up and Down a
  month, Enter the day's row or a list of them; ‹, › and Today. `Cards` and `CalendarView` may be used alone.
- Pure: `colourOf`, `cellColourOf`, `tintedSource`, `titleField`, `dateField`, `columnsIn`, `linesOf`, `linesInSight`, `cardStep`, `monthDays`,
  `monthSaid`, `rowsByDay`, `dayStep`, `dateMoved`.

`test/layouts.test.ts`; `test/layouts.mjs`. The demo's Orders: Cards and Due. `test/colours.test.ts`; `test/colours.mjs` with the shot
`cell-colours`. The demo's Coloured orders, from the palette.

## Rows chosen, and rows fetched a page at a time

```tsx
app.rowActions.add({
  id: 'orders.hold',
  name: 'Put on hold',
  tables: ['Orders'],                                   // every table where none is said
  when: (rows) => rows.every((one) => one.state !== 'Shipped'),
  run: async (rows, at) => ((await server.hold(at)) ? undefined : 'Why it was refused.'),
});
const [picked, setPicked] = useState(NOTHING_PICKED);
const rowKey = (row) => String(row.id);
<TableView source={source} label="Orders" rowKey={rowKey} picked={picked} onPick={setPicked} />
<BulkBar app={app} table="Orders" source={source} rowKey={rowKey} called={['order', 'orders']} picked={picked} onPick={setPicked} />   // TableViews does both itself

const ledger = pagedSource({ fields, count: () => 1_000_000, fetch: (from, to) => api.rows(from, to), page: 100 });
<TableView source={ledger} label="Ledger" />
```

- `rowKey={(row) => String(row.id)}` says what a row is known by, for `TableView`, `TableViews`, `Cards` and the calendar. Give it
  wherever rows may come or go while they are looked at: without it a row is known by its place, and one that comes above a
  row being pressed takes the press. A table whose rows can be pressed says so once in the console where it has none.
- Choosing: a click on a row's number toggles it; Ctrl or Cmd and a click toggles any row; Shift and a click picks the
  range from the last picked. Shift and the arrows stretch, Shift+Space toggles, Ctrl+A picks all, Esc lets go. A plain
  click on a cell lets the rows go. Bands, rows loading and the New row are never picked.
- A table with no numbers (`look="grid"`, `"list"`) shows a box to tick before its first column with `picks`
  (moonglass-213), `TableViews table={{ look: 'grid', picks: true }}`: one over the rows for all of them, a row's as it is
  pointed at, and every row's once one is chosen. Ctrl and a click, Shift and the keys are as they were.
- Rows chosen are kept by their `rowKey` (moonglass-207): as others come and go the same rows stay chosen, one removed is no
  longer, and an action is given them where they stand as it is pressed. Without a `rowKey` they are let go once there are
  more or fewer rows. An action that takes a while acts by what the rows are (`rows`), not by their places (`at`).
- The bar says how many in the app's word (`called`), offers the actions for the table and rows, and × for Clear. An answer
  of no is said as a toast; yes lets the rows go.
- `pagedSource` asks each page once, keeps sixty, draws rows not yet come as loading. A page refused says its error's
  message in its rows and is fetched again after `retryAfter` (2 s) while in sight.
- Pure: `pickClick`, `pickStretch`, `pickAll`, `keptBy`, `placed`, `pickedOf`, `pickedRows`, `pickedSaid`, `actionsFor`, `pagesOf`, `PageCache`.

`test/picking.test.ts`; `test/rows.mjs`. The demo's Orders and Ledger (Alt+J).

## The board

Give the board’s box a height. Without one, the board grows to 80% of the window height and then
scrolls inside. A height above both 5,000 px and twice the window height gets the same limit.

```tsx
const source: BoardSource = {
  columns: () => [{ id: 'todo', name: 'To do' }, { id: 'doing', name: 'Doing', limit: 5 }, { id: 'done', name: 'Done', done: true }],
  cards: (column) => cards.filter((one) => one.column === column),          // { id, title, column, kind, labels, assignee, waitsOn }
  move: async (id, column, before) => ((await server.move(id, column, before)) ? undefined : 'Why it was refused.'),
  listen: (heard) => events.on('cards', heard),
};
<Board source={source} label="Board" onOpen={open} onRefused={(said) => app.toasts.add(said, { kind: 'error' })} names={{ card: 'card' }} />
```

- Set `readOnly` to keep moves with the source. The app decides when. A `ReadOnlyBoardSource` can omit `move`
  with `readOnly={true}` or a string. Give a sentence such as `readOnly="Only the factory moves orders."` to say it
  once through `onRefused` on a move key. Without a sentence those keys stay with the app. Cards still open, scroll
  and follow the source. See Production in the demo. The board bears `data-readonly` while set.
- Plain data through the source; the board changes nothing itself. A move is shown at once and asked of the source;
  `false` or a sentence takes it back and says why through `onRefused`.
- Each column draws only the cards in sight (`CARD_HEIGHT` 76 px, `CARD_GAP` 6 px), its head its count against its
  limit, over it in the error colour.
- Keys: the arrows across and along (`boardStep`), Home and End, Enter opens, Alt and the arrows move (`moveKey`),
  `m` and a column's letter move to that column's end (`columnLetter`, `columnOf`).
- Press the title or use Enter to open a card (`onOpen`, `opensCard`, moonglass-205). In a custom face, put `data-card-title`
  on the title text. A press elsewhere selects the card. A double press on the title opens it once. Dragging a card
  opens nothing, and a button, a link or a field in its face keeps its own press. Giving a card the keyboard scrolls its
  column, and the board across (`acrossTo`), never what stands over the board.
- The pointer: a press that moves four pixels drags (`dragging`), a ghost following and a line where it lands, written
  at most once a frame; Esc calls it off.
- `face(card, { waiting, query })` draws an app's own face; the board's shows kind, title, labels, who has it and what
  it waits on not yet done (`waitingOn`). `query` filters (`matches`: every word, `@name` for who has it); while it
  hides cards a column's count says how many of how many (`0 of 2`, `countSaid`), and the words found are marked
  (`FoundWords`, `foundPieces`, in an app's face too; gap 151).
- The drag primitive (`src/core/drag.ts`): `dragging`, `dropIndex`, `listAt`, `moveItem`, `reorderKey`.

- As Mythwright draws one (decision 0074): `columns="open"` (no box, the columns sharing the width, a column's `says`
  under its name, letters only while `m` asks) and `fit="face"` (each card as tall as its face, measured, the column
  still drawing only the cards in sight: `stacked`, `inSight`, `scrollToCard`, `landingAt`).
- Gap 44 (0.57.0): `count="end"` puts a column's count at its head's right end in the head's words; `columnMenu` names a
  menu (`app.menus`, its context the column's id) opened from beside the name; `gap` the room between cards. Tokens, each
  default today's: `board-head-top`, `-side`, `-bottom` (8, 10, 8), `board-name-weight` (600), `board-count-size` (11),
  `board-count-weight` (400), `board-card-block` and `board-card-inline` (7, 9), `board-card-lines` (4).
- `reveal` (decision 0232): a card chosen and brought into sight with the keyboard on it, once, as a link or a search asks.

`test/board.test.ts`; `test/board.mjs`, with the shots `board-drag` and `board-lanes`. The demo's Board (Alt+B) and Lanes
(Ctrl+Alt+B).

## The composer's sending

```tsx
<Typing names={typing} />
<Composer
  offers={({ trigger, query }) => (trigger === '@' ? people(query) : commands(query))}   // { id, label, insert, hint }
  recall={sent}                       // ↑ in the empty field brings these back, newest first
  clearAtOnce                         // out of the field at once; words back if refused
  onSend={async ({ text }) => { const id = draw(text); const ok = await post(text); return ok ? void arrived(id) : 'Why it was refused.'; }}
/>
<Sending state={note.state}>…</Sending>   // faint, with "Sending…", while on its way
```

- `offers`: a word after `@` anywhere, or `/` at the very start (`triggerAt`), lists what the app offers above the
  field; ↑ ↓ move, Enter or Tab take one (`completeWith`), Esc lets them go for that word.
- `clearAtOnce`: the field empties the moment it is sent, once only while busy; `onSend` answering `false` or a
  sentence puts the words and files back, the sentence said under the field as an alert. `Outbox` keeps what is on
  its way for the app's list (`add` refuses words already on their way, `sent`, `refuse` hands the words back).
- Writing on while a message is on its way: the field is not locked, and what is typed and attached then is kept
  (moonglass-389, the rules in `core/sentwhile.ts`, for a reply's box too). Once taken, only what was sent leaves; the
  keyboard comes back only where the box has it still or nothing does. `onTaken(left)` is told then: an app that puts
  its composer away once a message is kept does so where `left` is false. Send is free as soon as the answer comes;
  only a change of words over something typed since waits for a word being put together (a phone's keyboard), and Send
  pressed meanwhile makes it first (`preact/sentbox.ts`).
- `recall`: ↑ in the empty field and ↓ back (`recallStep`). `Typing` says who is typing (`typingSaid`).

`test/composer.test.ts`; `test/sending.mjs`. The demo's Notes (Alt+N).

## Fields and pickers

```tsx
<Field label="Due" problem={refused.due} hint="2026-12-13, 13/12/2026, or today">
  <DateField label="Due" value={due} onChange={setDue} onProblem={setProblem} />
</Field>
<Field label="Model"><Select label="Model" value={model} options={['Coupe', 'Van']} onChange={setModel} /></Field>
<Field label="Colour"><ColourField label="Colour" value={hex} onChange={setHex} swatches={['#d23c3c', '#2f6fd6']} /></Field>
<Field label="Extras"><TagBox label="Extras" tags={tags} onChange={setTags} all={offeredTags} /></Field>
<Field label={<>Model <span class="mg-field-aside">(needed)</span></>} hint={<>Any the factory knows. <a href="#models">See them</a></>}><input class="mg-input" /></Field>
<FieldGroup legend="Set by the dealer" disabled>…</FieldGroup>
```

- `Field` gives its control the label's id, `aria-describedby` and `aria-invalid`, and says under it the problem
  (a server's refusal, or the field's own, as an alert) or a hint. Show a refusal by giving the field its sentence.
- `Select` looks like a text field; ↓ ↑ Enter or Space open its list on the choice made; the arrows, Home, End and
  letters move; Enter chooses and the keyboard stays on the field.
- `TagBox`: chips and a line to type; offers as one types (those that start with the words first), ↓ and Enter take
  one, Enter or a comma adds what was typed (once only), Backspace on nothing typed takes the last.
- `TagBox face={(id) => ({ before: '127', title: 'A guard on the press', after: 'Ready' })}` (moonglass-235): tags that are ids of cards or
  any things with a number, each a `CardTag`, found by number and title; `onOpen(id)`, and `most` for how many it takes. What is
  typed and names none comes in `onChange` as it was typed: make the thing and give its id. `<CardTag face onOpen onRemove />` is the
  tag alone, for a message or a page.
- `DateField`: typed as `2026-12-13`, `13/12/2026` or `today`, read as it is left or on Enter, what cannot be read said
  through `onProblem`; Alt+↓ or its button opens a calendar on the day: ← → a day, ↑ ↓ a week, PageUp and PageDown a
  month (Shift a year), Home and End the week's ends, Enter chooses, Esc gives the keyboard back.
  Tab cycles through Today, Clear, the month and year buttons and the days. Clear sends `null`. Set `required` to omit it
  and reject erasing a day. An initially empty field stays quiet. `unavailable(day)` returns a reason to show inside the calendar or null. A date with a time keeps it when choosing a day.
- `ColourField`: hex typed, or its picker (the swatch, or Alt+↓): a square of saturation and value moved by the pointer
  or the arrows (Shift a tenth), a hue slider, swatches.
- Every popup opens below its field by presence, kept inside the window, and closes on a press outside; Esc in it
  closes it before any dialog it is in.
- `FieldGroup` draws its fields in a box with its legend on the line (the usual), or with `look="heading"` with no box,
  its legend a heading over them (gap 96): 12 px at 600 in the dim ink, 8 px over the first field, 14 px after the
  group, by `field-heading-size`, `field-heading-weight`, `field-heading-under` and `field-heading-after`.
- The pure part (`src/core/field.ts`): `monthGrid`, `dateStep`, `readDay`, `addMonths`, `readColour`, `hexOf`,
  `hsvOf`, `rgbOf`, `colourStep`, `tagKey`, `offered`.

`test/field.test.ts`; `test/fields.mjs`. The demo's New order (Alt+O).

## The frame's measures

- Decision 0083 (gap 61): `rail-width` (52), `rail-gap` (6, between its places, each 36 px tall), `dock-edge` (8, the room an edge between panels takes), `dock-grab` (8, how
  wide it is grabbed, the rest lying over the panels and taking no room) and `dock-padding` (8) as tokens.
  `page-quiet-line` (0, the words' own height) is the line a page head's quiet words stand on.
- Panels that meet with `dock-edge` 0 draw one line, not two: the second lies 1 px over the first's border (gap 71).
- `dock-rim` (1): a panel's border where it meets the window. At 0 a page runs to the window's top, right and foot, as
  Mythwright's main does, and the line between two panels that meet is the first's alone (gap 227, decision 0148).
- A narrow table's card stands on `--mg-card-ground` (the panel's ground by default), never an ink of the look's (gap 77).

`test/frame.mjs`; `test/heads.mjs`.

## A panel that stays is kept

A panel beside another opens, closes, is folded or is dragged, and the ones that stay are moved to their new place, not
made anew (decision 0218): their views keep the keyboard, the caret, the marked words, every scroll and their state, and
a page in a frame is not loaded again. A view's ref finds it on the page, also in a panel just opened. An app does
nothing for this. A view dragged to another group is made anew.

A panel folded, or put away in a narrow window, is **hidden and not taken down** (decision 0220), as a tab that is not
shown is: its views take no keyboard, a surface is told it is hidden, and shown again it is as it was left. A view is
built only as it is first shown, and taken down once it is closed. **A view's own effects, timers and frame drawing go
on while it is hidden.** A view that is hidden is not told so unless it is a surface, so a list of the app's own that
goes to its newest line has to do it as lines come and as its box gets a height again; it says `data-own-place` on the
box it scrolls, so that the dock puts no earlier place back in it. A view that should be taken down instead says so:

```ts
app.views.add({ id: 'preview', title: 'Preview', putAway: 'down', body });
```

**Undo is not kept across a move**: in a panel that changes its level in the layout, what was typed before cannot be
undone, and so from a narrow window to a wide one or back, or with a phone turned. It goes on in a panel only resized,
in one folded and unfolded, and in one put away in a narrow window and shown again (decision 0221): its drawer stays on
the page, hidden and inert, once it has been open, so an element with `mg-part-over` is shown only where it is not
`hidden`. In a browser without `moveBefore` the keyboard, the caret and the scroll are
put back by hand, a box that saves as it is left hears a blur meanwhile, and **a page in a frame is loaded again**.

What a move keeps, tried in Chromium 149 and in no other browser:

| | `moveBefore` | `insertBefore` |
|---|---|---|
| Keyboard | kept | lost, put back |
| Textarea: caret and marked stretch | kept | put back |
| Contenteditable: caret and marked stretch | lost, put back | lost, put back |
| Scroll of textarea, list and outer box | kept | lost, put back |
| Scroll of contenteditable | lost, put back | lost, put back |
| Undo of what was typed before the move | **lost** | **lost** |
| iframe | not loaded again | **loaded again** |
| WebGL canvas | kept | kept |
| Running animation | goes on | starts again |

`test/dockkept.mjs`, `test/dockways.test.ts`.

## What is opened in a narrow window

In a window too narrow for its panels a panel is put away to a strip, and shown over the middle (decision 0186).
**What is opened is seen**: `app.openView`, a view's command and key, a toggle that opens, a place gone to, Back and
Forward, and an address the browser comes to all put the panel over the middle away, and what was opened has the
keyboard. A view in a panel put away is shown over in its place. A change of only the `#` of the thing showing leaves
the panel, which may be what changes it; `app.setDock`, `openBeside`, a resize, a fold or a view closed leave it too.
A toggle of a view the panel covers shows it first, and closes it the next time.

For what an app opens by itself while somebody writes, `app.openView(id, { behind: true })` opens the view and chooses
it where it belongs: the panel over the middle stays and the keyboard stays where it is, in a wide window too. In the very
group somebody is writing in it is a tab and not chosen. Shown one thing at a time (`in-place`), a place takes the place of
the one showing all the same: open nothing by itself there while somebody writes in it.

`test/narrow.test.ts`; `test/narrow.mjs`.

## A group with no tab strip, and rail items

`group('main', views)` with `strip: false` (or `app.stripGroup('main', false)`) shows one view at a time in place, its
views gone to by places, the rail and keys (decision 0070). A `RailItem` is `{ view }` or `{ command }`, with a
`badge`: true for a dot (its ink a look's `--mg-rail-dot`), a number for a count. A `RailButton` at the rail's foot with a
`face` draws somebody there, round, 26 px on a raised ground, in place of its icon (moonglass-200). `test/dock.test.ts`; `test/frame.mjs`, with the shot `frame-bare`.

## Avatars, a workspace switcher and a page head

```tsx
<Avatar who={{ id: 'ana', name: 'Ana Lima', picture }} size="medium" round coloured />
<AvatarStack people={here} most={4} label="Here" />
<WorkspaceSwitcher id={ws.id} name={ws.name} menu="app.workspaces" />      // the app's registered menu
<PageHead title="Safety" said="Handbook" actions={<>…</>}>{body}</PageHead>
```

- Decision 0069. An avatar is initials where no picture is given (`initialsOf`), nearly square or a circle, in three
  sizes; a stack shows its last place as "+N" (`stackOf`) and says who is in it, its people coloured by their names or, with
  `coloured={false}`, grey.
- What somebody is, where the app says (`kind`, moonglass-193): an agent's letters in the agent ink on 22% of it, a bot's in
  the info ink on its soft ground (`--mg-info-soft`, 12% of the ink where a look says none), mixed on the panel in a
  stack; a person as ever. It is said after their name too, "line-builder (agent)" (`calledOf`). A message and a reply
  take it as `faceKind`, a menu's line in its `face`. A message's face is `--mg-message-face` (28 px) with its letters
  `--mg-message-letters` (11 px), an app's or a look's to say.
- The switcher opens the app's menu on a press, as a menu opens by the keys. The page head keeps its title and buttons
  while the body scrolls under it.

`test/avatar.test.ts`; `test/avatars.mjs`, with the shot `page-head`; `test/faces.mjs`, with the shot `face-kinds`. The demo's
Handbook (Alt+A) and Faces (from the palette).

## A compact page head, and views and tools as icons

```tsx
<PageHead look="compact" where={[{ title: 'shop', link: placeLink(app, 'shop') }, { title: 'Notes' }]} title="Notes"
  said="3 notes" quiet="Edited 3:01 PM" actions={<>
    <IconButton label="Follow" icon="bell" words="Follow" on={following} onPress={toggle} />
    <IconButton label="Copy link" icon="link" onPress={copy} />
    <IconButton label="More for this page" icon="gear" menu="app.page" />
  </>}>
  <TableViews app={app} source={notes} label="Notes" views={views} bar="icons" onNew={addNote} />
</PageHead>
```

- Decision 0075. A compact head: the title at 20 px and 650, no rule, the path above, what is said beside the title,
  quiet words that give way before the buttons. `IconButton` takes the app's drawing or a kit glyph by name. `on` is
  what the app keeps on or off (Follow, moonglass-197): on, its drawing filled and its words in the text's ink, with no
  ground laid; `pressed` lays a ground while what it opens is open.
- `wrap` (a big or compact head): the buttons go under the title, at the line's start, where the title and what is
  said beside it (a long path) leave them no room, as Mythwright's heads do (gap 89); the usual keeps them on the
  title's line, what is said giving way.
- `bar="icons"`: the views as tabs with their layout's icons (the app's by `icons`), + a menu of layouts, Filter, Sort
  (a menu) and the magnifier's search, New at the right. A view's layout and colours are lines of its tab's menu.
- A board's head is the same parts: `ViewTabs`, `ViewTools` with `IconButton`s and `FindWords`, then the board.
- `newItems` makes New a menu of what the page can make, given by the app as it opens, by a press or the keys (64).
- `onShown` tells the app the view shown, its draft where it has one, as it is first drawn and as it changes; `footOf`
  draws the grid's foot for that view, given how many rows of data it holds (63).

`test/heads.mjs`, with the shot `head-compact`. The demo's Inspections (Alt+Shift+I) and Lanes (Ctrl+Alt+B).

## A table's grid and a list in columns

```tsx
<TableView source={notes} label="Notes" look="grid" onAddField={addField} foot={{ adding: 'New note', count: '3 notes' }} />
<TableView source={agents} label="Agents" look="list" bandCount={(n) => `${n} agents`} rowMenu="app.agent"
  rowMenuContext={(row) => String(row.name)} sub={(row) => String(row.state)} cell={(field, value) => (field.id === 'now' ? <Doing value={value} /> : undefined)} />
<TableViews … table={{ look: 'grid', foot: { … } }} />
```

- Decision 0076. `grid`: no numbers, heads in the words' case with their kind's icon, the first field bold, the columns
  filling the width with + at the end, rows of 34 px, lines between the columns, a foot. `list`: no numbers, bands named
  in capitals with their count apart, the first field bold in the link's ink (`--mg-link`), rows of 36 px, a rule
  between, a menu at each line's end; `sub` puts a faint line under the first field's words, each row as tall as its two
  lines measure (the client's blueprints, 55 px), in a tone where `subTone` says one (0.56.0).
- A field of kind `time` holds a moment (milliseconds or an ISO time): how long ago in the dim ink, exactly when on
  pointing in its `clock` (`{ zone, hours }`), never edited, sorted by the moment (gap 109, decision 0105; `since`,
  `exactly`).
- A list's columns give way (`gives`, moonglass-248): with less room than they take (a panel opened beside it) each draws closer by its share
  of what it can spare, down to its field's `least` (96 px, the first 160); one made wider by hand stays so. Where even that does not fit
  they are scrolled and the row's menu stays at the edge. An app's own cell cuts its words with the class `mg-cell-words`.
  A field can give a `compact` width to use as soon as the full columns no longer fit. For example, Agents uses
  247, 200 and 271 px with `compact` widths of 160, 129 and 175 px before Permissions (180 px). If those still
  do not fit, the columns give way from there down to `least`.
- `<Badge look="stands" tone="warn">idle · 31m ago</Badge>` in such a cell: a dot in its tone before quiet words, cut where it is narrow.
- Each option alone: `numbers`, `heads`, `lead`, `fill`, `lined`, `ruled`, `rowHeight`, `bands`. A foot's + begins the
  New row where the source adds rows, or runs the app's `onAdd`.
- `bandRows(index, band)`: the app's own rows under a band's heading, above its rows (a project's team over its
  agents), a line each, each as tall as one drawn measures; the list is still laid out by arithmetic (`spaced`, gap 54).
- `cards`: each row a card of its fields where the table's own room is narrower than the width given (or always with
  `true`): its title, then a line a field said by its name, a row's menu at the corner, a band's heading a line tall; the
  keys, editing and the windowing as before (gap 56).
- `rowTools`: the app's icon buttons at each row's end, before its menu, each named by its tip and reached by Tab; one
  `hidden` for a row keeps its room (gap 59). `PageHead`'s `icon` stands before a big or compact title too.
- `toolsPinned`: the row's tools and menu held at the table's right edge as it scrolls sideways, under a head of their
  own (the words given, or none with `true`), on a solid ground (`--mg-pinned-ground`), the columns before them cut
  (gap 68, decision 0090).
- `onOpen(row, index)`: a row opened by Enter or a double press on a cell that is not to be edited, as cards, lists and
  the calendar open theirs; a cell that may be edited is edited. `TableViews` gives its `onOpen` to the grid too.

`test/rooms.test.ts`; `test/grids.mjs`, with the shots `table-grid` and `table-list`; `test/cards.mjs`, with the shot
`table-cards`. The demo's Inspections, Crew (Alt+Shift+C) and Orders.

## Settings lines

```tsx
<SettingsLines label="Settings" at={openedFrom} groups={[
  { id: 'rows', heading: 'Rows', lines: [
    { id: 'who', label: 'Who writes them', icon: 'gear', value: 'Everybody', opens: true, press: () => open('who') },
    { id: 'kept', label: 'Kept running', icon: 'play', on: kept, press: () => setKept(!kept) },
    { id: 'csv', label: 'Export as CSV', icon: 'copy', disabled: 'There is nothing to export yet.', press: exportCsv },
  ] },
  { id: 'end', lines: [{ id: 'remove', label: 'Remove', icon: 'minus', tone: 'error', press: remove }] },
]} />
```

- Decision 0090, gap 60: a thing's settings or details as one list, groups under quiet headings (11.5 px at 600 in the
  faint ink), lines 28 px tall of an icon, words, a value at the right in the words' type and the faint ink, then a
  chevron (`opens`) or a switch (`on`); `said` writes faint words under a line; `tone: 'error'` for Remove.
- A line with no `press` is words only. One `disabled` is dim, says why as its tip where `disabled` is a sentence, and is
  passed over by the keys.
- ↑ and ↓ along the lines that may be pressed, Home and End to the first and last, one line in the Tab order; Enter
  or Space presses a line, → presses one that opens. What a line opens is the app's to draw in the list's place; `at`
  rests the keys on the line it was opened from when the list comes back.
- `choices`, `chosen` and `choose` (gap 103, with the list's `app`): the line says the chosen one's words with a down
  chevron, and a press or Enter opens its choices under it as a menu as wide as it, 2 px below, the chosen checked at
  the right, as Mythwright's Rows written by. Any menu may be opened so: `app.menus.show(id, box, context, byKeys,
  { wide, checks: 'end' })`.

`test/lines.test.ts`; `test/workshops.mjs` (the shot `settings-lines`). The demo's Workshops (Alt+Shift+O), with a
grid whose tools are pinned.

## A view the app draws, and a field as a form draws it

```tsx
<TableViews … views={[…, { id: 'ask', name: 'Ask', shared: true, body: 'form' }]}
  bodies={{ form: { name: 'Form', icon: <Glyph name="form" />, draw: (view) => <AskForm view={view} /> } }} />
<TitleField label="The form's title" value={title} onDone={(words) => save(words)} />    // a sentence back refuses
<Field look="form" label="What is checked" required help="One thing." problem={problem}><input class="mg-input" … /></Field>
<Field look="form" label="Notes"><TextBox value={notes} onInput={setNotes} /></Field>
<ViewTabs … end={<button …>Add card</button>} />
```

- Decision 0077. A view's body is the app's while it is shown; its tab, menu and draft stay the views'. A form's
  label's size and line are `form-label-size` and `form-label-line` (0.56.0).
- The side peek's tokens: `peek-width` (440), `peek-head-height` (0, as tall as what is in it), `peek-title-size` and
  `peek-title-line` (0, the words' around it), `peek-title-weight` (600), `peek-controls` (`trail`, `close`).

`test/forms.mjs`, with the shot `form-view`; `test/peek.mjs`. The demo's Inspections, its Ask view.

## The search placed in a page, a boxed panel, a status badge and tags

```tsx
<SearchInPage app={app} />                                   // the searchers of app.searches; Found's kind and where said
// Both searches take kinds (values of the registered kind filter), count, over and foot.
// All clears kind. Tab reaches the choices, then left and right select. With kinds the dialog shows Found.kind too.
// The page counts by default. Pass count to put it beside the kinds, or false to hide it.
<Panel title="Setup guide" end="1 of 5 done">
  <PanelLine badge={<Badge tone="good">done</Badge>} title="Install" said="It is on this machine." action={<button …>Open</button>} />
</Panel>
<Badge dot={false}>page</Badge>   <Pill tag="bug">bug</Pill>   <Pill tag={3}>chosen</Pill>
```

- Decision 0078. A badge's tones: `good`, `warn`, `error`, `neutral`; its corners by `badge-shape` (`square`, `pill`).
- A tag's tone is the app's (0 to 8) or its name's (`tagTone`), each look's tones its own colours.

`test/start.mjs`, with the shot `start-page`; `test/finding.test.ts`, `test/tone.test.ts`. The demo's Start
(Alt+Shift+H).

## Measures of another client: a top row's title, a method's mark, boxes, buttons and fields

```tsx
<PageHead look="compact" title={<TitleField value={name} label="Name" size="place" onDone={rename} />} … />
<Pill mark="good">GET</Pill>
<Field label="id" labelAt="beside"><input class="mg-input" … /></Field>
<button class="mg-control mg-button ghost">GET /orders/7</button>
```

- Gaps 85 to 88, 91 and 92 (0.69.0), the usual kept: `page-head-top` (14 px) is a compact head's room above its title;
  `page-top-title-size` (13) and `page-top-title-weight` (600) a top row's title; `peek-head-block` (6) the room above
  and below what is in a side peek's head.
- `Pill`'s `mark` (`good`, `info`, `warn`, `error`, `neutral`): short words in the code's type at 11 px and 600, in that
  state's ink on the quiet ground, 15 px tall.
- A box of words by `input-height` (32), `input-pad-block` (5), `input-pad-inline` (8) and `input-ground` (`tint` or
  `page`); a button's words by `button-weight` (500); `ghost` on a kit button for one with no ground or line until it is
  pointed at.
- `Field`'s `labelAt="beside"`: the label at its box's left in the code's dim type; a group's room by `field-group-top`
  (10), `field-group-side` (12) and `field-group-bottom` (0).
- A side peek whose controls are a close alone (`peek-controls: close`) shows ‹ before its name where it has somewhere
  to go back to (91). `TitleField`'s `size="place"` renames at the size and weight of where it stands (92).

`test/requests.mjs` (the shot `requests-page`), `test/peek.mjs`. The demo's Requests (Alt+Shift+Q) and Guide.

## Emoji and reactions

```tsx
<Reactions label="Reactions" reactions={said.reactions} me={myName} own={[ownEmoji('shipit', pictureOf('shipit'))]}
  recent={recent} onRecent={setRecent} onToggle={(emoji, on) => api.react(said.id, emoji, on)} />
<EmojiPicker label="Put in an emoji" recent={recent} onRecent={setRecent} onChoose={insert} onClose={close} />
```

- Decision 0092, gap 5. `EMOJI_SET`: the 322 emoji of Mythwright's classic client in its order (moonglass-203), then twenty of the kit's own, each with the
  words it is found by, the first its name and what is typed for it (`:blue_book:`); an app's own are
  `ownEmoji(name, picture, words)`, written `:name:` and drawn as their picture where its address is one the page may
  load (`loadableImage`).
- The picker: a box that finds by every word typed (those beginning with them first), the recent first while nothing is
  typed, a grid of eight to a row; ↓ from the box into the grid, the arrows, Home and End, ↑ from the first row back to
  the box, Enter or a press chooses, Esc closes; what the keys are on named under it.
- Reactions: a chip each, its emoji and count, who in its tip (`reactedSaid`), the reader's own lit; a press is drawn at
  once and asked of the app (`onToggle`), which answers nothing, or a sentence that puts it back and is said under the
  chips in the error ink. A smiling face opens the picker under it, on the page's body; `adding="beside"` draws it only
  where there are chips. The tip says the emoji itself, and You for the reader. A chip's corners: `--mg-radius-reaction`.

`test/emoji.test.ts`; `test/reactions.mjs` (the shot `reactions-picker`). The demo's Reactions (Alt+Shift+Z).

## A page's top row, and the pages under it as blocks

```tsx
<PageHead look="top" where={[{ title: 'shop', link: placeLink(app, 'shop') }]} sep="/" icon={<Glyph name="page" />}
  title="Notes" actions={<>…</>}>
  <Prose source={words} pageBlock={(href) => pages[href] ?? null} onLink={follow} onNewPage={canWrite ? addPage : undefined} />
</PageHead>
```

- Decision 0079. The top row stays in sight; its inset is `page-top-inset`. A page block is a paragraph that is one link
  the app names as a page. `prose-h3-weight` and `prose-away-mark` complete a page's type as a look sets it.
- `newPageLook="button"` draws New page as a quiet button, 13 px and as wide as its words (gap 202; the demo's Page
  list, `test/pagelist.mjs` with the shot `page-list`).

`test/pages.mjs`, with the shot `page-top`. The demo's Guide (Alt+Shift+G).

## The composer's formatting toolbar

```tsx
<Composer look="flush" tools onSend={send} />                       // every tool; or tools={['bold', 'link', 'bullets']}
```

- Decision 0080. Each tool named by its tip with its keys; the least used fold under "…" as the row narrows (`foldTools`,
  `FORMAT_DROPS`); what each does is `formatWritten`.

`test/format.test.ts`, `test/toolbar.mjs` with the shot `composer-tools`. The demo's Guide, its comment.

## The composer's bar

```tsx
<Composer layout="bar" tools emoji wide={wide} onWide={() => setWide(!wide)}
  second={(text) => (namesTwo(text) ? { label: 'Ask them to discuss', short: 'Discuss' } : null)}
  onSend={({ text, second }) => send(text, second ? 'discuss' : 'say')} />
```

- Decision 0100. Mythwright's channel composer: one bar over the words, its order and what drops first under "…" as it
  narrows (`BAR_ORDER`, `BAR_DROPS`), each kind of line under "…" a line of its own. `tools: true` is every tool of
  Mythwright's bar, the kinds of line among them; underline is `++`.
- Narrow, the tools first draw closer together, so that a thread's panel 383 px wide has them all, and then drop
  (`barFold`, moonglass-203). `wideLabel` is what Widen says it does, in the app's words.
- `emoji` (or `{ own, recent, onRecent }`): the picker's button, and `:` with a name offering emoji in any layout.
- `wide` is the app's: the composer takes the room it is given, its bar one run from the left; Enter makes a line and
  Ctrl+Enter sends. `second` draws a second send beside Send while given.
- Its width is the `composer-width` token (720) less 20 px either side.
- Send while nothing is written is in the accent, dimmed, as Mythwright's; the `send-idle` token (`dim`) draws it in
  the dim ink (gap 108, decision 0105).

`test/composerbar.test.ts`, `test/composerbar.mjs` with the shot `composer-bar`. The demo's Channel.

## How a list stands: loading, refused, empty or here

```tsx
let stands: Stands = 'reading';
const parts: TableSource = { fields, count: () => rows.length, read, listen, stands: () => stands, again: load };
async function load() {
  stands = 'reading';
  tell();
  try {
    rows = await api.parts();
    stands = 'here';
  } catch (error) {
    stands = { failed: 'The parts could not be read: the server does not answer.' };
  }
  tell();
}
<TableView source={parts} label="Parts" empty="No parts yet." />
```

- Decision 0196 (moonglass-214). Every source takes `stands` and `again`: a table's, a board's (each column by itself too,
  `stands(column)`), an outline's, messages', an inbox's, a log's. A menu has them in its spec with `listen`; `Cards`,
  `CalendarView`, `FigureTable` and `FindOffers`, which are given plain rows, as props. A table's views pass on their source's.
- **Say `'here'` once it has been read, also where it holds nothing.** A list that holds nothing and says nothing is shown as
  still loading, never as empty; after five seconds the console says so as you work on it.
- Loading is faint lines the size of what is coming, seen only after 300 ms; `{ failed }` is its sentence with Try again,
  which calls `again`. What is here already stays while it is read again.
- A table's and an outline's words where there is nothing are `empty`; messages, an inbox and a log have the kit's own.
- For a list of the app's own: `<ListStanding label="Parts" shows={listShows(rows.length, stands)} tall={28} again={load} />`
  beside it, and the app's words where `listShows` says `empty`.

## A message list

Give the channel’s box a height. Without one, the channel grows to 80% of the window height and then
scrolls inside. A height above both 5,000 px and twice the window height gets the same limit.

- To open at the first unread message, give `opensAt="new"`. A specific `reveal` takes priority.
  Supply `news` with extra ids to include alongside messages after `lastRead`. Set `me` to exclude the reader's own.
  `newSaid(count, more)` supplies the divider text and the one opening announcement. When `more` is true,
  the count is a lower bound. Older pages move the line and increase the count until the first is known.
  Arrivals after opening never add to that count or create a counted line. The resolved count stays fixed
  while the list stands. `below(count)` labels the button for the next unread message below the window.
  `onRead(ids)` reports each message once after its top stays in sight for 2.5 seconds. The app keeps any
  lasting record. Mount a separate list for each conversation. Without these options the list opens at the
  foot and the marker says New.

```tsx
const channel: MessageSource = { messages: () => had, listen, older: fetchOlder, hasOlder: () => more, act: (id, action) => api.act(id, action) };
<MessageList source={channel} label="Messages in #line" lastRead={readAt} me={myId} marks={mentions}
  actions={[{ id: 'pin', label: 'Pin', icon: 'pin' }]} onThread={setOpen} threadOf={open?.id} thread={open && <Thread of={open} />} />
```

- Decision 0082. Each message its author's picture, name, a quiet word (`kind`) and its time, its words by `Prose`
  (`compact`, `marks`); one carried on from the one before by its author within five minutes drawn without its name; a
  line for each day (Today, Yesterday, the date) and the new line before the first message since `lastRead` by another.
- Only the lines in sight are drawn, each as tall as it measured; the first line in sight stays put as older messages
  come above (asked of `older` near the top, once at a time) or a line changes height; at its foot it follows. A new
  message of the person's own (`sending`, or by `me`) brings it to its foot from wherever it was scrolled (`ownCame`);
  keep the same `source` object for a conversation, since with another nothing counts as new.
- ↑ ↓ Home End from message to message, Enter its thread (beside the list, the app's `thread`); `actions` are pointed at
  or reached by the keys, done by the source's `act`, a refusal said under the message in the error ink. A message
  `sending` is faint, saying so; one `refused` says why.
- `actions` may be a function of the message (moonglass-202). One kept `on` or off (Save, Pin) is filled while it is on; one
  that `opens` something, the emoji picker say, has it at its own button, the message's tools in sight until it closes.
  Reply comes first, with the thread's sign, while a message has no replies; after that their count opens them.
- `look="channel"`: as Mythwright's classic client draws a channel and, given to its list too, a thread: 6 px between
  messages whoever said them, faces 30 px, what may be done beside the name, Today only under an earlier day, tables as wide
  as the message with no uprights, code in one quiet box and one ink. With it, `<Reactions adding="beside">` in `parts`
  draws nothing under a message without reactions, so nothing moves as one is pointed at.
- Pure: `mergeMessages`, `carriesOn`, `entriesOf`, `daySaid`, `laidOut`, `lineAt`, `messagesInSight`, `keptAt`,
  `atFoot`, `messageStep`, `messageTime`, `newMessages`, `messagesBelow`, `topsInSight`, `readMessages`.

- `over(message)` (moonglass-191): one quiet line between who said it and the words, as `<><Glyph name="pin" /><span>Pinned by Ana</span></>`;
  its signs 11 px, its words faint, measured with the message; null for none, which leaves no room.
- `parts(message)`: the app's content under a message's words (choices answered in place, attachments, reactions),
  in the line and measured with it as it changes height. `initials`: the app's own, passed to the avatars
  (`firstWordsInitials`). `reveal`: a message brought into sight with the keyboard, older pages asked for until it
  comes; set it again after `null` to reveal the same message again (0084).
- `time` (gap 83): a message's time in the app's words, `(at) => string`, beside the name, beside a carried message
  and in what is read out, so an app writes the reader's clock and zone (`7:23 PM MST`); the kit's `messageTime`
  (`14:05`) by default. The demo's thread writes its times on a twelve-hour clock.
- `onLink(href, event)` (gap 94): told a link in a message is followed, before the page follows it, as `Prose`'s;
  true where the app went there itself, so its own address opens in place rather than reloading the page.
- `own` and `ownLine` (decision 0232): lines of the app's own at their time (`{ id, at }`, drawn by `ownLine(id)`), which are no
  message: never unread, and passed by the arrows. `marked` is the message a link or a search asked for, tinted until another
  is. A message whose arrival is not known says so in `unsure`, in the quiet ink.

`test/messages.test.ts`; `test/messages.mjs`, with the shot `message-list`. The demo's Channel (Alt+Shift+M).

## A log that follows a stream

Give the log’s box a height. Without one, the log grows to 80% of the window height and then
scrolls inside. A height above both 5,000 px and twice the window height gets the same limit.

```tsx
const log: LogSource = { lines: () => had, listen, earlier: fetchEarlier, hasEarlier: () => more, letGo: () => said };
<LogView source={log} label="The step's log" wrap empty="Nothing written yet." end={<IconButton … />} />
```

- Decision 0084. Lines merged by their number (`mergeLines`), monospace on Mythwright's measures (12 px on 18 px rows,
  10 px and 12 px inside), each its time and level said quietly before it, its tone by its level (`logTone`; a line's
  own `tone` first): an error in the error ink, a warning in the warning's, debug faint.
- Only the lines in sight are drawn, each as tall as it measured; lines wrap, or stay one row each (`wrap={false}`)
  with the view scrolled sideways.
- At its foot it follows what comes; scrolled up, what is read stays still and a button over the foot counts what came
  (`3 new lines ↓`) and goes back down. Earlier lines are asked of `earlier` near the top, once at a time; `letGo` is
  said over the first line once none are left.
- `tools` (on): a search (Ctrl+F or / from the lines; Enter and Shift+Enter, F3 and Ctrl+G between the lines found,
  round the ends; Esc clears, then gives the keyboard back) and Copy (the words a line a line, or with times and
  levels with `copyWhole`; the clipboard's, or the app's `copy`). The app's own tools end the row (`end`).
- Pure: `mergeLines`, `logTone`, `logTime`, `foundIn`, `linesFound`, `foundStep`, `foundSaid`, `logText`, `cameSaid`.

`test/logs.test.ts`; `test/logs.mjs`, with the shot `log-view`. The demo's Run log (Alt+Shift+L).

## A run's steps: a row of boxes, and a graph in the order they ran

```tsx
<StepRow steps={steps} label="The run's steps" chosen={chosen} onChoose={setChosen} />
<RunGraph app={app} steps={steps} needs={needs} label="The run" chosen={chosen} onChoose={setChosen} />
```

- Decision 0085. A `RunStep` is its `id`, `name`, `state` (`waiting`, `running`, `done`, `failed`, `skipped`,
  `cancelled`, `not-run`), `action`, `started` and `ended`; its mark is filled in the go ink, the error ink or the
  accent, and dashed and faint where it never ran or was let be.
- `StepRow`: a box a step, arrows between; ← → Home End along it, a press or Enter choosing.
- `RunGraph`: the list beside a canvas, a node a step (mark, name, action, time). Laid out left to right by `needs`
  where given (one column past the furthest needed), else by the run's times (begun before the column before it ended:
  beside it). Chosen in either, chosen in both; ↑ ↓ j k Home End along the list. The canvas is a `ZoomArea`: the
  surface's keys and gestures, its tools in the corner, fitted until moved, its start shown where it cannot be whole.
- Pure: `layOutRun`, `nodeAt`, `runExtent`, `edgePath`, `stepAlong`, `stateSaid`, `tookOf`, `tookSaid`, `clipWords`.

`test/runs.test.ts`; `test/runs.mjs`, with the shot `run-views`. The demo's Run (Alt+Shift+R).

## A path of steps drawn

```tsx
<PathSteps label="Its stages" steps={steps} chosen={chosen} onChoose={setChosen} opened={chosen && <What id={chosen} />} />
```

- Decision 0139, gap 169, as Mythwright's Stages draw a card's path: a box a step down a line, past solid on the raised
  ground, now marked by the text's edge, ahead dashed, a fold dotted; the words of a turn beside the line (`into`); the
  steps off the line (`branches`, each with its `when`) beside the box they leave, or under it 22 px in below 440 px.
- A `PathStep` is `{ id, title, tense, right?, sub?, mark?, tone?, said?, into?, live?, full?, branches? }`; a box is 44
  px at the usual size and 13 more for `said`; `live` pulses (still with calm motion and at flat).
- One list of tabs: ↑ ↓ ← → Home End along, Enter, Space or a press to choose and again to let go, Esc to let go (from
  what it opened too). What a step opens is the app's `opened`: under the drawing, or in place under the step where
  narrow, the steps after moved clear of it.
- Pure: `layPath`, `wrapWords`, `PATH_BOX`, `PATH_NARROW`.

`test/stepspath.test.ts`; `test/pathsteps.mjs` with the shot `path-steps`. The demo's Reading, from the palette.

## A value raw or as a tree, and two values' differences

```tsx
<ValueView value={gave} label="What it gave" shown={shown} onShown={setShown} />
<ValueDiff before={was} after={now} label="What it changed" />
```

- Decision 0086. `ValueView`: a bar (a search, Raw and Tree, Copy) over the value, raw (its JSON two spaces in,
  monospace; the app's `raw` text where given) or as a tree: a branch its count and a box to fold it, a leaf its key
  and its value in its type's ink. Two levels open at first; drawn a row at a time, so a list of thousands stays fast.
- The keys: ↑ ↓ j k along, → l opens or goes in, ← h folds or goes up, Home End, Enter or Space turns; a press turns
  a branch. The search finds by key or value, opening the branches over what it finds; Enter and Shift+Enter go
  between them. Copy gives the JSON (or the app's `copy`).
- `ValueDiff`: one tree of the two, added in the go ink (+), removed in the error ink (−), a changed leaf (~) its old
  value struck through beside the new; branches with a change open, the same folded; the counts in the bar.
- Pure: `valueLines`, `valueFound`, `openFor`, `treeStep`, `turnedWith`, `leafOf`, `countSays`, `rawLines`, `valueDiff`,
  `diffLines`, `diffCounts`.

`test/values.test.ts`; `test/values.mjs`, with the shot `value-views`. The demo's Values (Alt+Shift+V).

## What a change changed, and a text of code

```tsx
<DiffView older={was} newer={now} label="What it changed" layout={layout} onLayout={setLayout} />
<CodeView text={source} lang="python" label="The script" editable indent={4} onChange={setSource} />
```

- `DiffView` shows `names` in both layouts, older first (by default Before and After). In one column, point at a shortened name to read it in full.
- For a piece of a file, `olderFrom` and `newerFrom` say the line each side begins at (1 where nothing is said): a
  patch's `@@ -40,7 +43,9 @@` is `olderFrom={40} newerFrom={43}`, one `DiffView` for each piece.
- Put the pieces of one file inside `DiffPieces`, and n, p, F7 and the arrows go on from one piece to the next:
  `<DiffPieces>{pieces.map((one) => <DiffView key={one.id} … />)}</DiffPieces>`. It draws nothing and takes no options.
  The pieces stand in the page's order, so one added later is gone to where it stands; one with no change or not shown is
  passed over. Only one change among them is marked, "change 2 of 3" counts within its piece, and nothing goes round.
  The change gone to is scrolled into sight, all of it with two rows either side, and by the keys the keyboard goes
  with it. A head that stays at the top of what scrolls round the pieces is kept clear of where that scroller says its
  height as `scroll-padding-top`. An arrow pressed goes on from the mark where its piece holds it or its arrows were
  pressed last, and otherwise begins in its own piece. With several files inside one `DiffPieces`, n goes on from file
  to file. A `DiffView` outside one, or under a line of a piece, stays by itself.
- Decision 0087. `DiffView`: in one column (each line's numbers in the older and newer text, − and + in a gutter) or
  side by side (`names` over the columns); taken out on the error ink's ground, put in on the go ink's, the words that
  changed deeper; kept runs past `around` (3) either side of a change folded, a fold opened by a press. n and p (F7,
  Shift+F7) or the bar's arrows from change to change. Long lines wrap by default. Use `long="scroll"` for horizontal scrolling.
- A thread under a line of a change (moonglass-236): `notes={[{ side: 'newer', line: 42, says: '2 comments', under: <Replies … /> }]}`,
  a line being known by its number in the newer text, or in the older where it was taken out. `says` is its mark's words, `under`
  whatever you draw. `onLine={(place) => …}` is told the line chosen, by a press on its number or the arrows and Enter: put your box
  under it as a note and give it the keyboard. Taking it away returns focus to the lines. A draft stays mounted when scrolled away.
  Use `lineSaid` for the number’s tip and `Replies.onPostAway` to dismiss the post box with Escape.
  When switching layouts a paired row keeps the newer line’s draft. A draft on the removed half can be lost when the two lines share one row. Keep such drafts in the app by side and line number.
  With `onLine`, ↑ ↓ Home End choose a line. In a pair ← → change sides where possible, otherwise they scroll long lines.
- `problems` are marked on their lines and said under the code: `[{ line: 3, from: 6, to: 9, kind: 'warn', says: 'There is no paint
  called “blu”.' }]`, the first line and the first letter being 1. Without `from` the whole line's words are marked. A press on
  a sentence, or F8 and Shift+F8, puts the keyboard on its letters. `test/codeproblems.mjs`, in the demo's Recipe.
- `CodeView`: lines coloured by language (the plain highlighter) beside their numbers, a row at a time; Ctrl+F and
  Enter, Shift+Enter between matches. `editable`: the browser's own text box over the coloured rows, so typing, the
  clipboard and undo are the browser's; Tab indents the lines chosen, Shift+Tab takes an indent off. Esc leaves the keyboard on the box: then Tab goes on to
  what follows the code (a problem under it first), Shift+Tab back to what is before it, and Enter goes back to writing
  at the same place.
- With `indent={4}` (1 to 8) Enter starts the new line under the one before, a step further in after a colon that opens a block in Python, and Backspace among a line's first spaces, Tab and Shift+Tab go by that step (0231; `test/newline.mjs`).
- For an app's own language pass `language={lamp}` in place of `lang` and `languages={[lamp]}` to Prose.
  See [Lamps](../demo/language.tsx) and [CodeLanguage](../src/core/language.ts). All members are optional.
  `names` lists fence aliases. `tokens(line, state, stateOnly)` returns the line as tokens including spaces,
  or always `{ tokens, state }` for multiline syntax. State starts undefined. When skipping ahead the editor
  can ask for state alone, so return empty tokens then. The look can set `--mg-code-instruction`, `--mg-code-jump`,
  `--mg-code-register`, `--mg-code-label` and `--mg-code-name`.
- In an editable box, `offers(text, at)` supplies choices while typing or by Ctrl+Space. Move with ↑ and ↓,
  accept with Enter, Tab or a press, dismiss with Esc. Each choice's `insert` replaces the word prefix
  unless `from` or `to` says otherwise. Hover or F1 asks `says(text, at)` for a title and detail.
  Ctrl+click or F12 follows the offset from `goes(text, at)`, Alt+Left returns. Offsets count UTF-16 units from zero.
- Pure: `steps` (Myers), `diffLines`, `foldedLines`, `sideBySide`, `changesIn`, `changeStep`, `diffSaid`; `codeLines`,
  `lineStarts`, `placeOf`, `matchesIn`, `matchesOnLine`, `matchStep`, `matchesSaid`, `indented`.

`test/diff.test.ts`, `test/code.test.ts`; `test/changes.mjs`, with the shot `changes-views`. The demo's Changes
(Alt+Shift+D).

## A view the server shows

```ts
const ledger = pagedSource({ fields, count, fetch, view: { countView: (query) => api.count(query), fetchView: (query, from, to) => api.rows(query, from, to) } });
<TableViews app={app} source={ledger} views={views} label="Ledger" />   // the views read through the server
```

- A source read a page at a time may take the view (decision 0064): the view's filter, sorts, group and words
  (`queryOf`, said the same way each time by `queryKey`) are asked of the server. It answers a count (`entries`,
  `rows`) and a page of entries: `{ band, count }` or `{ row, at, number }`.
- `TableViews` asks `source.viewed(view, words)` where the source offers it; columns and colours stay the page's. Only
  the table layout is offered for such a view.
- Loading until the count and each page come; a refusal said in the rows, asked again after a while. A change goes to
  the source's row, and the view is read again.
- Pure: `queryOf`, `queryKey`, `pagedView`, `pager`.

`test/pagedview.test.ts`; `test/serverviews.mjs`, with the shot `serverviews`. The demo's Ledger views (Alt+H).

## A calendar's week and day

```tsx
{ id: 'week', name: 'Week', shared: false, layout: 'calendar', date: 'slot', span: 'week' }   // a view, as data
<CalendarView … span={span} onSpan={setSpan} onMove={(index, value) => ask(index, value)} />
```

- A month, a week or a day (decision 0063); M, W and D choose it, ‹ and › go by it. In a week or a day each row with
  a time stands at it, rows at once side by side (`lanesOf`), rows with only a day in the day's strip.
- A row is dragged to a day and a quarter hour, or into a day's strip (only its day kept); Esc takes it back. Or moved
  by Alt and the arrows: a day across, a quarter hour up and down.
- Keys: ← → a day, ↓ into a day's rows and along them, ↑ back, Enter opens one, Esc back to the day, Page Up and Down
  a span.
- `TableViews` asks the source's `change` for a move; a refusal is said under the calendar. The value keeps its form
  (`movedValue`).
- Pure: `weekStart`, `spanDays`, `spanStep`, `spanSaid`, `whenOf`, `timeSaid`, `movedValue`, `placedByDay`, `lanesOf`,
  `minutesAt`, `moveByKey`, `spanDayStep`.

`test/calendar.test.ts`; `test/calendar.mjs`, with the shot `calendar-week`. The demo's Deliveries (Alt+V).

## Prose

```tsx
<Prose source={markdown} id="readme" resolveImage={(src) => mine[src] ?? null} onTask={(index, done) => …} />
const doc = parseMarkdown(markdown);                     // the same tree, read for other ends (headings, words)
```

- Markdown drawn in the kit's type (decision 0062): headings with anchors, paragraphs, quotes, lists and task items,
  code fenced and indented, rules, pipe tables with their alignment, footnotes, links inline, by reference and bare.
- Nothing written in the text becomes markup: it is read into plain values and drawn element by element. HTML stays
  text, and a link leads only to http, https, mailto, the same site or a place on the page (`safeHref`).
- A letter lower or higher, as in vₙ and x²: `v<sub>n</sub>` and `x<sup>2</sup>`, written exactly so, the only tags read
  (decision 0219). Plain words of them (`plainOf`, a heading's anchor) are the letters alone.
- An image is fetched only where `resolveImage` gives an address the page may load; else its words stand in.
- A link to a place in the page takes the keyboard to its anchor and leaves the address alone. Anchors begin with `id`.
- Code: its language, Copy (a button by the keys, saying what it did), and the plain highlighter's marks in the look's
  colours (`highlight`, `linesOf`): comments, strings, numbers, keywords, types, punctuation, tags and attributes.
- A task item is ticked only where the app takes it (`onTask`, by its place among the document's tasks).
- Pure: `parseMarkdown`, `parseInline`, `plainOf`, `safeHref`, `slugOf`, `highlight`, `knowsLanguage`, `linesOf`;
  `loadableImage`.

- `Contents` folded by the app (moonglass-222): `<Contents source={page} folded={folded} onFolded={setFolded} />`. Keep `folded` where you keep
  what a person chose, and the next page is as they left it; fold it yourself where the page has little room.
- `compact` draws a message's words; `Contents` lists a document's headings numbered beside it, with Hide; `marks`
  draws the app's elements where its patterns match the words (`marked`), never HTML (decision 0071).
- A page's type is tokens a look or an app says, each default today's (decision 0072): `prose-gap` (12 px after a
  paragraph), `prose-item-gap` (3), `prose-h2-size` (20), `prose-h2-weight` (650), `prose-h2-rule` (`line`, `none`),
  `prose-h3-size` (16), `prose-h3-ink` (`text`, `dim`, `faint`), `prose-h3-case` (`as-written`, `capitals`),
  `prose-code-size` (12.5), `prose-code-line` (1.55), `prose-code-head` and `prose-code-copy` (`shown`, `none`), `prose-table-width` (`fit`,
  `full`), `prose-table-size` (13), `prose-table-line` (0, the prose's own), `prose-table-lines` (`grid`, `rows`), `prose-link-ink` (`accent`, `text`) and
  `contents-title-size` (11). Compact prose keeps its own headings.
- Its room round its blocks (gap 58, 0.57.0), each default today's: `prose-h2-above` (22 px), `prose-quote` (`bar`,
  `box`), `prose-code-ground` (`boxed`, `grey`: no box), `prose-table-ink` (`line`, `text`), and `prose-away-mark`'s
  `circle` beside its `arrow`.

- `look="page"` draws the document as the page it is published as (gap 90, decision 0094): on the page's own ground
  (paper `#f4f3ef`, or `#0f1114` dark) in its ink, 44 px above, 28 at the sides and 96 under, one column 720 px wide
  in the middle, 16 px on 1.68 in the system's sans serif, headings at 2, 1.45 and 1.18 em in 700, code on the wash
  with no head and no highlighter's marks, links in the page's accent, tables boxed the full width. Light or dark as
  the system says, or held by `page-scheme` (`system`, `light`, `dark`); `page-corners` (`square`, `soft`: 4, 8 and
  6 px on code, blocks and pictures), `page-size` (16), `page-line` (1.68), `page-column` (720, a CSS length too).
  Each ink is a variable an app may set, light and dark: `--mg-page-bg-light`, `--mg-page-bg-dark`, and `text`, `dim`,
  `line`, `wash` and `accent` the same way; `--mg-page-font` and `--mg-page-mono`.

`test/markdown.test.ts`; `test/prose.mjs`, with the shots `prose-readme`, `prose-code`, `prose-message` and
`prose-page` (a page's type said by tokens, Mythwright's words at 15 px on 1.68); `test/published.mjs`, with the
shot `prose-published`. The demo's Readme (Alt+D) and Published (Alt+Shift+X).

## A link as a card, and a feed of them

```tsx
<LinkCard href={url} title="Kestrel Drives, prices for 2027" summary={says} site="Kestrel Drives" icon={icon} picture={picture}
  day={{ iso: '2026-12-05', said: '5 Dec 2026' }} onOpen={(event) => openBeside(url, event)} />
<LinkFeed>{links.map((one) => <LinkCard key={one.href} {...one} />)}</LinkFeed>
<Prose source={page} linkCards={(link) => kept.get(link.href) ?? null} />
```

- A link alone on its line as Mythwright's pages draw it (decision 0195): 84 px tall at least, two lines of headline and two
  of what it says, the site and the day at the foot, the picture at the right. Where the card itself is 460 px wide or less
  the picture is over the words. Only the address, the headline and the site are needed; what is missing takes no room.
- The app hands over every word and address. The part fetches nothing about the page: an icon that is missing or fails is a
  plain ring, a picture that fails is left out, and `why` says in its tip why there is no more to say.
- One real link to a tab of its own, one stop of Tab. `onOpen` is told a plain press or Enter, and true means the app opened
  it; with Ctrl, ⌘, Shift, Alt or the middle button it is never asked. An address `safeHref` refuses is a card with no link.
- `LinkFeed` is a list named Bookmarks unless `label` says: 8 px apart, two to a line from 640 px of its own width, never
  three, one left alone half the width. `--mg-link-feed-gap` is the room between its lines.
- `linkCards` of `Prose` is asked each link alone on its line: a paragraph of its own, or links with two spaces or a
  backslash at each line's end. Links on lines with neither are one line of words, as Markdown reads them. Null leaves the
  link as it is written and ends the run; `pageBlock` comes first; a card with no `onOpen` tells `onLink`. Not in a list whose
  items stand close together.
- For pages, their columns and tabs, not for messages; a page named among words is a `MentionChip`.
- Its rules are pure in `core/linkcards.ts`: `linksAlone`, `cardRuns`, `cardAddresses`, `plainPress`.

`test/linkcard.test.ts`; `test/linkcards.mjs`, with the shots `link-cards` and `link-cards-narrow`. The demo's Link cards
(from the palette).

## Mythwright's looks, and a look's scales

```tsx
applyTheme(document.documentElement, 'rose-pine');       // grid-iron, rose-pine, tokyo-midnight beside moon's own
wearLooks(app, { theme, listen });                       // light or dark and the words, as settings with commands
<LookSettings app={app} />                               // a row of choices each, for a settings section
app.tokens.apply(lookTokens({ size: 'larger', density: 'compact', corners: 'square' }));
```

- The client's three looks, each dark and light (`data-light`, by `applyLight`), solid at every tier (decision 0061).
- The scales are tokens: `size` (every size of text), `density` (the room within rows, cells, controls, tabs, menus and
  fields), `round` (the radius tokens, 1 as usual) and `letters` (a stack of letters the system has). Heights of rows
  and controls go by `--mg-tall`, size times density.
- A stylesheet writes a size of text as `calc(12px * var(--mg-size))`. A part laying out rows by number reads
  `useRowHeight(28)`; the table does. A whole base is laid out in whole pixels; one the app gives that is not
  (`<TableView rowHeight={33.2} />`, gap 158) is kept to a tenth of a pixel.
- Words, as the client says them: letters `usual`, `serif`, `humanist`, `mono`; size `smaller` to `largest`; density
  `compact`, `usual`, `roomy`; corners `square`, `usual` (2 px), `round` (the client's 7 px). `lookRefusal` says why a
  look is not one.
- The look's text and buttons (decision 0072): `line`, the line height everything inherits (0, the usual, is the font's
  own), and `button-height`, a kit button's (`mg-control mg-button`) height times `--mg-tall`, its line centred
  (unsaid, at least 34 px as before). Mythwright's looks say 1.45 and 28 px; an app's value lies over them.
- A primary button, `class="mg-control mg-button primary"`: the one main action of a view, in the look's accent with
  the ink drawn on it (`--mg-accent-ink`), at the control height.
- Pure: `lookTokens`, `lookRefusal`, `lookSaid`, `wordOf`, `rowHeight`, `scaleOf`, `isLight`, `hasLight`, `applyLight`.

`test/lookwords.test.ts`; `test/looks.mjs`, with the shots `looks-rose-pine` and `looks-grid-iron-light`. The demo's Help
and settings (F1), and the palette's Look commands.

## The error ink

Every refusal, problem and error is drawn in `var(--mg-error)` (decision 0066), which every look says for itself, dark
and light; never a red of a stylesheet's own (`test/ink.test.ts`).
Green words (`--mg-go` and `--mg-good`) reach 4.5 to one on plain grounds, added lines and badges, as `test/errorink.test.ts` checks.

## Square corners

Every radius is a token (decision 0021): `--mg-radius` (2 px times `--mg-round`, decision 0061), `--mg-radius-small` (1 px), `--mg-radius-round` (circles
only), `--mg-radius-pill` (a switch's track only) and `--mg-radius-glass` (14 px, the glass composer only, decision
0023). `test/corners.test.ts` fails on any other.

## A file's head and its text filling the page

```tsx
<PageHead look="path" sep="/" title="prices.toml" where={[{ title: 'shop', link }, { title: 'menu', link }]} said="20 lines · 255 B" actions={…}>
  <CodeView look="page" text={text} lang="toml" label="The words of prices.toml" editable={editing} onChange={setText} />
</PageHead>
```

- Decision 0126, gap 159, as Mythwright's file head and editor: the path and title on one line at `page-path-size`
  (15 px), the title at 650, what is said at 13 px in the faint ink; the file filling the body at 12.5 px on 1.55, 4 px
  over its first line, the numbers ruled off and the words 6 px from the rule.
- The search floats at the top right once Ctrl+F asks for it; Esc clears it, Esc again takes it away.

`test/filepage.mjs` with the shot `file-page`. The demo's Project file, from the palette.

## A settings page as Mythwright's System page

```tsx
addSettingsPage(app, { dialog: 'help', id: 'system', path: '/system', title: 'System', glyph: 'gear', look: 'page' });
```

- Decision 0127, gap 155, as Mythwright's System: the title at 20 px over a list 200 px wide and the chosen section 24 px
  beside it; lines 28.8 px tall, 4 by 8 px in, the chosen one bold on the raised grey; a heading at 11.5 px, 14 px under
  the group before it; the section boxed under its title at 15 px, its action at the right.
- The same sections, order, addresses and keys as the usual look (0060).

`test/system.mjs` with the shot `system-page`. The demo's System, from the palette.

## Inbox lines as a side panel draws them

```tsx
<InboxLines look="side" tabs={tabs} shows={listId} source={box} label="Inbox" title="Inbox" said="2 unread" all={{ label: 'Mark all as read', onPress }} />
<InboxLines look="side" source={saved} label="Saved" title="Saved" back={{ label: 'Back to the inbox', onPress }} />
```

- Decision 0128, gaps 154 and 174, as Mythwright's side panel: a line 7 px over and under and 16 px in; its title and
  when on its first row at 12.5 px (when 11.5 px, faint); the words under them on two lines at most, on 1.35; `where`
  faint under them; the round unread dot 6 by 13 px in.
- `title` (14 px, 700) with `back` and `titleEnd`; `said` and `all` a row over the lines.
- A disabled `all` stays reachable by Tab. Set `all.why` when there is another reason besides everything being read.
- `entry` accepts one shortcut or an array. `empty` is text or a function of whether the search has words.
- Give `elsewhere` a label and onPress to switch tabs with the search intact. This replaces the empty sentence.
- Give `after` a label, optional mark, filtered lines, open and onOpen. Search reveals matching lines without changing open.
  Use distinct ids across the two lists. Supply acts with a label, key, glyph name as mark and onPress(line).
  The arrows visit entries, lines, the other tab link, the fold and its visible lines in order.
- A line's buttons are a bookmark and an ×, 20 px each, ending where when ends; `d` does a line all the same, and `acts` draws Done
  (moonglass-211). Resting on a line, or reaching it by the keys, says all of it in a tip at its right: `title` in `where`: `said`.

`test/inboxside.mjs` with the shots `inbox-side` and `inbox-pointed`. The demo's Side inbox, from the palette.

## The workspace switcher at a side panel's foot, and a menu's own width

```tsx
app.menus.add({ id: 'spaces', title: 'Workspaces', width: 256, items: () => … });
<WorkspaceSwitcher look="foot" id="shop" name="Shop" menu="spaces" letters={1} />
```

- Decision 0129, gap 179, as Mythwright's side panel's foot: as wide as its room and 36 px tall, the name at 14 px and
  600 on 1.3, the tile 22 px on the raised grey with its letters dim at 12 px.
- A registered menu's `width` draws it that wide, within the window.

`test/switcherfoot.mjs` with the shot `switcher-foot`. The demo's Side inbox, from the palette.

## Overlays measured by a look's variables

```css
:root[data-theme='my-look'] {
  --mg-overlay-top: 12vh;
  --mg-dialog-lift: min(-38vh, -50%);
  --mg-palette-width: min(780px, 94vw);
  --mg-toast-width: min(380px, calc(100vw - 56px));
}
```

- Decision 0130, gaps 152, 153, 180 and 181: the palette, the search, the keys' sheet, a dialog's place and a toast
  each read their measures from variables whose defaults are the kit's; Mythwright's looks set its client's.
- The variables: `--mg-overlay-top`, `--mg-palette-*`, `--mg-search-line-*`, `--mg-sheet-*`, `--mg-dialog-lift`,
  `--mg-toast-*` and `--mg-toasts-*` (the changelog of 0.110.0 lists each).

`test/overlays.mjs` with the shot `overlays-palette`.

## A gallery's cards and a month placed by a moment

```tsx
<TableViews … layoutLook={{ choices: false, spans: false, card: { least: 96, width: 220, room: 20, gap: 12 } }} />
const VIEWS = [{ id: 'month', name: 'By day made', layout: 'calendar', date: 'made' }];   // `made` a time field
```

- Set `layoutLook={{ card: { fields: 'tags' } }}` on `TableViews` or `fieldLook="tags"` on `Cards`.
  The gallery shows up to three lines of the first other visible text field. Choices, fields with options
  and links follow in view order. The list shows the same tags beside its title. A cover keeps its own layout.
  Without the option both layouts keep their labelled values.
- For comma-separated labels set `cardTags: 'list'` on a field. For people use `cardTags: id => people.get(id)`
  with a map of `Someone` by id. Unknown people keep their id. Choice and list tags use the field's `tones`.
  Each value is read with its column name. Tab from the current card reaches its links, Enter opens one.
  Each visible line is measured at its tallest card so tags can wrap. See `test/tagcards.mjs` and the Orders demo.
- Decision 0131, gaps 175 and 176, as Mythwright's table layouts: no Titled by or Placed by in the bar, no Month, Week
  and Day; cards 96 px tall at least, 220 wide, 20 px from the edges and 12 apart.
- A row is placed on the day of its moment where the page is (`dayOf`); a time field may place a calendar.
- `weeks: 'touched'`: a month of only the weeks it touches, as Mythwright's (gap 201); six as usual.

`test/notebook.mjs` with the shot `notebook-month`. The demo's Notebook, from the palette.

## A gallery of the app's pictures

```tsx
<TableViews … layoutLook={{ choices: false, card: { width: 322, fixed: true, coverHeight: 202, room: 20, roomTop: 4, gap: 14,
  cover: (row) => ({ body: <SmallPage row={row} />, edge: row.variant ? 'dashed' : undefined }),
  line: (row) => <>{row.title}<Badge>{row.stage}</Badge></> } }} />
```

- Decision 0138, gap 139, as Mythwright's mockups: a card with no box of its own, the app's picture `coverHeight` tall
  boxed by the line's edge on a white ground (`--mg-cover-ground`), dashed where it says, 6 px over a line of 20 at 13
  px the app draws (`line`; the title alone by default). `fixed` keeps each card `width` wide; `roomTop` the room over
  the first line. A press on the picture opens it, as Enter and a double press do; the keys and choosing as before.
- The same options on `Cards` itself.

`test/sketches.mjs` with the shot `cover-cards`. The demo's Sketches, from the palette.

## A property grid as a settings section's lines

```tsx
<PropertyView grid={propertyGrid('Telemetry', (g) => g.toggle('Telemetry', () => on, set))} look="setting" />
```

- Decision 0132, gap 177, as Mythwright's settings sections: the label in the words' ink at 12 px and 600, growing, the
  switch at the line's end 30 by 18 px with a 14 px knob, on in the words' ink, off on `--mg-switch-off` with a strong
  line round it.

`test/linesettings.mjs` with the shot `switch-setting`. The demo's Line settings, from the palette.

## A line's ⋯, and an outline's line menu

```tsx
<Outline source={resources} label="Resources" lineMenu="resource-line" />
<IconButton look="more" label={`${row.name}: more`} icon="more" menu="token-line" menuContext={row.name} />
```

- Decision 0133, gaps 166 and 173, as Mythwright's side panel and tokens table: a ⋯ 22 px in the muted ink, no tip,
  seen as its row or line is pointed at or holds the keyboard; `skip` leaves it out of Tab's order. Its width is
  `--mg-more-width` (22 px; 28 in Mythwright's looks, gap 212).
- A menu in the row look is as wide as its lines from 168 px, where it is given no width (gap 213).
- `lineMenu` names a registered menu each thing's line opens, its context the line's id: from the ⋯ 8 px in from the
  panel's edge, by a right press and by Shift+F10.

`test/sidelines.mjs` with the shot `line-more`. The demo's Side lines, from the palette.

## A tile on the panel's ground

```tsx
<StatTile look="tile" ground="panel" label="Cars built" value="41" unit="today" sentence="Two held at Final check" />
```

- Gap 157, as Mythwright's Measurements draws its tiles: a project's tile (0110) on the panel's ground with a line round
  it, its label at 13 px, its figure at 22 px and 650 in the sans, 99.6 px tall with its line of words.

`test/tiles.mjs` with the shot `tiles-panel`, the part alone. The demo's Small parts, from the palette.

## The leaving question in an app's words

```ts
app.places.leavingWords = {
  look: 'plain',
  title: (title) => `${title} has changes that are not saved`,
  said: (_title, why) => (why === 'close' ? 'Closing it without saving loses them.' : 'Leaving it without saving loses them.'),
  stay: (why) => (why === 'close' ? 'Keep it open' : 'Stay'),
  save: (why) => (why === 'close' ? 'Save and close' : 'Save and go'),
};
```

- Decision 0134, gap 136, as Mythwright asks: a plain dialog 420 px wide, the title over the words in the muted ink,
  Save the primary; each word the kit's where the app gives none.

`test/leaving.mjs` with the shot `leaving-plain`. The demo's Dealers, its words from the palette.

## A line under one row, and a state said as words

```tsx
<TableView source={agents} label="Agents" look="list"
  under={(index) => (needsKey(index) ? <><Badge tone="warn" look="words">Needs a key</Badge><code>{key}</code><button class="mg-control mg-button">Set</button></> : null)} />
```

- Gaps 134 and 135, as Mythwright's agents list: `under` draws a line of the app's across one row, under its cells at
  12.5 px with its buttons 24 px tall; the row is taller by the line as one drawn measures, the list still laid out by
  arithmetic.
- `Badge look="words"`: the state in its tone's ink at 12.5 px and 600, with no ground or dot.

`test/needskey.mjs` with the shot `row-under`, the part alone. The demo's Small parts, from the palette.

## A two-way choice of its own height

```tsx
<Segmented label="For whom" options={['me', 'everyone']} names={{ me: 'For me', everyone: 'For everyone' }} value={whom} onChange={setWhom} height={26} />
```

- Gap 160, as Mythwright's For me and For everyone: `height` gives this one's options their height over the
  `segmented-height` token, the box 6 px taller (26 in 32).

`test/pair.mjs` with the shot `choice-pair`, the part alone. The demo's Small parts, from the palette.

## A field's label in small capitals

```tsx
<Field label="Who" look="caps"><input class="mg-input" … /></Field>
```

- Gap 162, as Mythwright's forms label a box: 11 px capitals 0.05em apart in the faint ink, 4 px over the box.

`test/capsfield.mjs` with the shot `field-caps`, the part alone. The demo's Small parts, from the palette.

A label of another size is the variable `--mg-field-label-size` (12 px as usual), set where the app's labels are another
size (gap 158: Mythwright's workspace's name at 12.5). `test/halfpixel.mjs` with the shot `half-pixel`, the demo's
Viewers, with a table's rows 33.2 px.

## A menu's look, its marks and its head

```tsx
app.menus.add({ id: 'lane', title: 'Ready', look: 'row', width: 320, items: () => [
  { kind: 'heading', label: 'Rules' },
  { id: 'pause', label: 'Pause the rule for Ready', mark: 'pause', run: pause },
  { id: 'placed', label: 'As placed', checked: true, run: placed },
] });
app.menus.add({ id: 'people', title: 'Who takes part', look: 'people', width: 280, initials, items: () => people.map(
  (one) => ({ id: one.id, label: one.name, hint: one.kind, face: one, run: () => open(one) })) });
<TableViews … columnMenu={{ look: 'column', rename: (field, name) => …, words: (field) => …, onWords: (field, words) => … }} />
<IconButton label="Remove the page" icon="bin" disabled="A canvas keeps at least one page" />
```

- Gaps 150 and 172 (decision 0135): `look` on a menu's spec draws it as Mythwright's row menu (`row`), its list of who
  takes part (`people`) or its column menu (`column`, 252 px); `mark` puts a glyph before an item, every item keeping
  its room; `initials` gives a face's letters; `head` heads it with the thing's mark, name and what it is for.
- `columnMenu` opens a column's menu by a press on its head, headed by the column, its name renamed in place.
- Gaps 164 and 165: the glyphs `pencil`, `bin`, `moon` and `sun` (with marks for a menu), and `IconButton`'s
  `disabled`, a sentence saying why it cannot be pressed.

`test/menulooks.mjs` with the shots `menu-row`, `menu-people` and `menu-column`. The demo's Menus, from the palette.

## A graph's head and a table page's head

```tsx
<PageHead look="compact" title="Atlas" said="Body line" actionsAt="title" actions={<>
  <Segmented … height={24} />
  <button class="mg-control mg-button chip" aria-pressed={shown}><span class="mg-chip-dot" style={…} />Guides<span class="mg-chip-count">4</span></button>
</>} />
```

- Gap 171: the tools beside the title, each wrapping alone, a kind a chip 26 px tall; the head 54 px with a 30 px choice.
- Gap 170: Mythwright's looks put the view tabs 12 px under a compact head (`--mg-page-tabs-room`) and make a row of
  tools 30 px tall (`--mg-viewtools-least`).

`test/atlas.mjs` (the demo's Atlas, Alt+Shift+A) and `test/notebook.mjs` (the Notebook in grid iron).

## A table's rows as tall as what they hold

```tsx
<FigureTable label="Grants" rowsAs="fit" rows={grants} columns={[{ key: 'who', name: 'Who', whole: true }, …]} />
<Panel title="Flags" look="inset">
  <FigureTable label="Flags" rowsAs="middle" rows={flags} columns={[…, { key: 'dev', name: 'Dev', said: (_, row) =>
    <button class="mg-control mg-button toggle" aria-pressed={on}>{on ? 'on' : 'off'}</button> }]} />
</Panel>
```

- Gaps 163, 178 and 158: rows as tall as they hold, 7 px in at the top or 6 px in the middle; a panel inset 12 by 14 px
  with no rule under its head; a value turned by a press.

`test/figurerows.mjs` with the shot `rows-fit`, the two parts alone. The demo's Small parts, from the palette.

## An emoji picker in groups

```tsx
<Reactions … own={teamEmoji} pickerLook="grouped" onAddEmoji={() => openAddEmoji()} />
<EmojiPicker label="Add a reaction" look="grouped" own={teamEmoji} onAdd={…} onChoose={…} onClose={…} />
```

- Gap 156 (decision 0136): the app's own under Custom with Add emoji, the rest under Emoji, 35.5 px cells under a 298
  px box, the count at the foot; the arrows keep their column across the groups.
- Gap 230 (decision 0148): `adding={(back) => <Form …/>}` draws the app's form in the picker's place as Add emoji is
  pressed; `back(name)` brings the emoji back with the new one found and first, Esc in the form is `back()`. An own
  emoji's `by` is said at the foot ("`:name:` added by …") and, where the app says `mayRemove`, Remove stands in the
  count's place and calls `onRemove`. `Reactions` hands them on as `pickerAdding` and `onRemoveEmoji`, and a composer's
  bar as its `emoji`'s `look`, `onAdd`, `adding` and `onRemove`.

`test/emojigroups.mjs` with the shot `emoji-groups`. The demo's Small parts, from the palette.

## What a card's peek holds

```tsx
<PanelLine look="member" badge={<Avatar who={one} size="small" round />} title={one.name} said="agent · works it" />
app.places.routes.add({ id: 'article', path: '/articles/:id', title, make, headActs: (place) => <button class="mg-button ghost">Open in browser</button> });
<Prose source={words} look="article" />
```

- A member as a box of its own (`look="member-box"`, moonglass-194), as Mythwright lists a channel's members: a line round
  it, the face 30 px, the name in the ink of its `kind`, `what` it is at the right, `said` a line for each thing in a
  list, and `stands`, a dot before the name with its words. With `onOpen` the whole box is pressed, and `action` in it is
  still its own button. `test/faces.mjs`, with the shot `member-boxes`.

  ```tsx
  <PanelLine look="member-box" badge={<Avatar who={one} />} kind="agent" title={one.name} what="agent"
    stands={{ tone: 'good', says: 'Working' }} said={[one.team, one.now]} onOpen={open} action={makeManager} />
  ```

- Gap 168: a member's line boxed on the page's ground. Gap 143: the app's acts on a peek's head line. Gap 144: an article
  read beside its page, Mythwright's heading levels as written (a second level 18 px).

`test/reading.mjs` with the shot `reading-peek`. The demo's Reading, from the palette.

## A tab's marks in a tools row

```tsx
<ViewTabs look="tools" tabs={[{ id: 'pins', name: 'Pinned', icon: <Glyph name="pin" />, count: 2 },
  { id: 'spec', name: 'Spec', icon: <Glyph name="page" />, after: <span role="img" aria-label="Pinned for everyone"><Glyph name="pin" /></span> }]} … />
```

- Gap 149: a mark after a tab's name and a count, faint. The kinds' own marks are the app's icons, handed in as `icon`.

`test/tools.mjs`, the demo's Tools.

## Glyphs for another app's marks

```tsx
<Glyph name="clip" />            // a file attached
<Glyph name="chevron-left" />    // a way back (`back` is the transport's skip)
<Glyph name="fold-left" />       // a panel at the left folded away; `fold-right` one at the right, or the left one shown again
<Glyph name="activity" />        // a kind of thing, before a tab's name
```

- Gaps 185, 190, 231 and 232: a paper clip, a way back, what is done to a thing (moved, opened elsewhere, talked over,
  closed, archived, measured, locked, trusted, timed, stopped, sent, left, where it is, a pipeline) and the kinds of
  things (Activity, an API, a package, a secret, layers, a branch, a repository, a record, a library and more). A
  ring or a diamond with a part filled draws that part solid; `glyphDrawing(name)` says what a name draws.

`test/glyphs.test.ts`; the demo's Icons and Library offer them all.

## Quiet words

```tsx
<Typing names={writing} look="line" />
<LogView source={turn} label="What its program printed" empty="Nothing was written" emptyAs="title" />
<LookSettings app={app} look="line" />
```

- Gap 206: who is typing as a line of its own, its room kept, three dots swelling before the words (still where less
  motion is asked for). Gap 207: an empty log said as a page says it is empty. Gaps 209 and 216: the look's settings as
  a section's lines, names in small capitals beside choices 24 px tall.

`test/quietwords.mjs` with the shot `quiet-words`. The demo's Quiet words, from the palette.

## Fields at a small panel's height

```tsx
<div class="mg-fields-small">
  <Field label="Refers to">
    <Select label="Refers to" value={refers} onChange={setRefers}
      options={[{ value: 'none', label: 'Its own value' }, { value: 'paint.base', label: 'paint.base', group: 'Colours' }]} />
  </Field>
</div>
```

- Gap 187: boxes, selects and a colour 28 px tall at 12 px inside `mg-fields-small`. Gap 189: a choice's `group` heads
  the select's list where it changes.

`test/smallfields.mjs` with the shot `small-fields`. The demo's Small fields, from the palette.

## The page's own ground, and quieter inks

```tsx
group('pages', ['start', 'board'])           // in the app's layout, then:
{ ...pagesGroup, ground: 'page' }            // stands on --mg-page-ground where the look says one
{ id, author, name: 'line-bot', nameInk: 'var(--mg-info)', at, text }   // a message's name in the app's ink
```

- Gap 217: the group of pages on the page's ground, its panels on the panel's. Gaps 218, 220 and 221: a column's count,
  a table's heads in words, a card's edge, a side panel's line at rest and code's grey ground are variables a look says
  (`--mg-board-count-ink`, `--mg-head-ink`, `--mg-board-card-edge`, `--mg-outline-ink`, `--mg-code-ground`). Gap 219: a
  message's `nameInk`.

`test/grounds.mjs` with the shot `page-ground`; the demo with `?ground=page`.

## A thread's count under its message

```tsx
<MessageList source={{ messages: () => [{ ...about, after: '2 replies' }, ...replies] }} label="The thread" now={now} />
```

- Gap 191: a message's `after` draws a quiet line under it across the list with a rule after its words.

`test/messages.mjs`, the demo's Channel's thread.


## Pages in frames, full screen and files as they come

```tsx
const full = useFullScreen();
<FullBox full={full}><PageFrame id={id} html={html} label={name} tallest={480} fill={full.on} told={colours} /></FullBox>
<FullButton full={full} />
<ShownPage name="report.html" frame={({ fill, tallest }) => <PageFrame … fill={fill} tallest={tallest} />} acts={[…]} />
<Viewer items={[{ name: 'Hand-back', type: 'text/markdown', drawn: () => <HandBack /> }]} … />
<DropFiles onFiles={add} />
<Composer … onFiles={(files) => (files.length > 2 ? ask(files) : undefined)} />
```

- Decision 0149 (gaps 137, 138, 141, 186, 194, 195): the page is the app's to read; the kit frames it with no origin
  under `framePolicy()`, hears only `{ view, ready }` and `{ view, height }`, and tells it `{ theme: told }`.
- `onFiles` answers the files to take: some, all, none (`null` or `[]`), or nothing for all, at once or by a promise.

`test/framedpages.mjs` with the shot `framed-pages`. The demo's Framed pages, from the palette.

## A settings section's marks, words and panels

```tsx
app.dialogs.addSection('yard', { id: 'gates', title: 'Gates', mark: GATE_PATH, said: 'what lorries come in by', action, body });
app.dialogs.addSection('yard', { id: 'yard', title: 'Yard', body: () => null, panels: [{ id: 'hours', title: 'Hours', said: '…', body }] });
<Panel title="Theme" said="kept with your account">…</Panel>
```

- Decision 0150 (gaps 196, 197, 198, 272): `mark` is a path on the 24-unit square or the app's drawing; `said` stands
  after the title in the dim ink, taking the room; `panels` box a section several times, 20 px apart.

`test/yardsettings.mjs` with the shot `yard-settings`. The demo's Yard settings, from the palette.

## Pinned beyond the tree, and a menu only where a line has one

```tsx
<Outline … pinned={['notes']} pinnedOthers={[{ id: 'file:jig.svg', name: 'jig.svg', kind: 'file' }]}
  lineMenu={(node) => (node.readOnly ? null : 'app.page-line')} lineHeight={30} />
```

- Gaps 184, 211 and 214: Pinned lists `pinnedOthers` after the tree's own, each pinned line opening the line's menu by
  its ⋯; `lineMenu` as a function draws a ⋯ only where a line has a menu; `lineHeight` sets this outline's lines alone.

`test/pinnedlines.mjs` with the shot `pinned-lines`. The demo's Pinned lines, from the palette.

## A peek with its own row of tabs

```tsx
app.places.routes.add({ id: 'run-settings', path: '/run/settings', title: () => 'Settings and details', untitled: true, make });
<ViewTabs look="drawer" label="Settings and details" tabs={[{ id: 'settings', name: 'Settings' }, { id: 'comments', name: 'Comments', count: 3 }]} at={pane} onPick={setPane} />
```

- Decision 0151 (gap 182): a route `untitled` in a peek has no title in its head, the peek still named by it; the drawer
  look's tabs are 30 px, 6 px in and together, each as wide chosen as not, a count said " (3)" in the faint ink.

`test/drawertabs.mjs` with the shot `drawer-tabs`. The demo's Running page, from the palette.

## The dock's tabs one width, a + after them, and an app's lines in a tab's menu

```tsx
app.tokens.apply({ 'tab-sizing': 'even', 'tab-width': 220 });
app.commands.add({ id: 'tabs.new', name: 'New tab', run: () => app.openView('start') });
app.tabLines.add({ id: 'pin', items: (view) => [{ id: 'pin', label: 'Pin to #yard', mark: 'pin', run }] });
```

- Decision 0151 (gap 205): `tab-sizing: even` gives every tab `tab-width` while there is room, narrower together down to
  76 px; a registered `tabs.new` stands as a + 1 px after the last tab; `app.tabLines` come first in every tab's menu.

`test/windowtabs.mjs` with the shot `window-tabs`. The demo's "Window tabs as Mythwright's", from the palette.

## Two or three ways to go on

```tsx
<Dialog open={open} onClose={close} label="Add or invite an agent" look="plain">
  <PickLines label="How to add an agent" onPick={(id) => go(id)} lines={[
    { id: 'here', title: 'An agent run here', says: 'One this factory runs, on a model of your choosing.', icon: <Glyph name="robot" /> },
    { id: 'outside', title: 'An agent from outside', says: 'Somebody runs it themselves, and it joins with an invitation.', icon: <Glyph name="globe" />, refused: mayInvite ? undefined : 'Only an owner may invite one.' },
  ]} />
</Dialog>
```

- moonglass-246, as the classic client's: the whole line is the button and is picked at once. Where one is to stay chosen in a form,
  take `ChoiceCards`; for many, `ChoiceList`.

`test/picklines.test.ts`; `test/picklines.mjs` with the shot `pick-lines`. The demo's Small parts.

## A name that opens something

```tsx
<ul class="mg-button-lines"><li><button class="mg-control mg-button mg-button-line named" onClick={() => open(card)}>{card.title}</button></li></ul>
```

- Decision 0198: a name, a title or an id that opens its thing is underlined as it is pointed at, with nothing behind it. The kit's own do so by
  themselves; a list of titles of yours says `named`. A button with a word of its own (Save, Open the palette) keeps its ground.

`test/names.test.ts`; `test/names.mjs` with the shot `names-pointed`.

## Linked rows, days in words and switches in a cell

```tsx
{ id: 'carts', name: 'Carts', kind: 'link', linkTitle: (id) => titles[id], openLink: (id) => open(id) }
{ id: 'cut', name: 'Cut', kind: 'date', dayAs: 'words' }
{ id: 'listens', name: 'Listens', kind: 'checkbox', tickAs: 'switch', editable: true }
```

- Decision 0151 (gap 208): a link cell's value is the ids it names, apart by commas, each a chip 21 px tall by its title
  as Mythwright's table draws a relation's rows (gap 288; the id where it has none), its press opening it; a day in words as the reader's language says one. `LinkedRows` draws
  the chips elsewhere.

- A `checkbox` column's cells are switches with `tickAs: 'switch'` (moonglass-247): turned by a press on one or by Space, shown so at once, and
  put back with your sentence where `change` refuses. Not `editable`, or with no `change`, each is faint and only says how it is.

`test/linkedcells.mjs` with the shot `linked-cells`; `test/cells.mjs` with `cell-switches`. The demo's Stones, from the palette.

## A column's menu with an app's lines

```tsx
columnMenu={{ look: 'column', onMark: (field, from) => pickIcon(field, from), lines: (field, kit) => [
  { id: 'type', label: 'Change type', said: 'Text', items: kinds }, { kind: 'separator' },
  ...kit.filter((one) => one.id !== 'show'),
  { id: 'declares', label: 'Declared by stones.toml', quiet: true, said: '›', run: openToml },
  { kind: 'heading', note: true, label: 'Its columns are said there.' },
] }}
```

- Decision 0151 (gap 226): `lines` is given the kit's lines by their ids and answers the lines drawn; `said` stands at a
  line's end at 12 px, in an ink that can be read (moonglass-436); `quiet` draws a line's words faint and wrapping with no mark's room; a `note`
  heading is words said, never chosen, in an ink that can be read, marked by a drag and copied with the menu open
  (moonglass-434); `onMark` makes the head's mark a button.

`test/columnlines.mjs` with the shot `column-lines`.

## An agent's line over its keys

```tsx
<TableView … under={(index) => keysOf(index).map((key) => <NeedsKey name={key} />)} underLead={30} />
```

- Gap 284: `underLead` is a row's own line where lines stand under it (Mythwright's agent's 30 px), each line under it as
  tall as one drawn measures.

`test/needskey.mjs` with the shot `row-under`.

## Colours of one's own

```tsx
const { refused, off } = wearOwnColours({ ground: '#101a14', text: '#dfeadf', accent: '#7fbf6a', ok, bad, info, agent, card });
```

- Decision 0151 (gap 146): the eight are worked out into every colour a look says (`ownColourList`, as Mythwright's
  `listOf`) and put on the root over the look in use, marked `data-own-colours`; colours that cannot be read are refused
  in a sentence and nothing is worn; `off()` takes them off. The app says which version, dark or light, it hands in.

`test/owncolours.mjs` with the shot `own-colours`. The demo's "Look: colours of my own, Moss", from the palette.

## A loading screen

```html
<style id="app-booting-lines">/* bootingLinesSheet(3), worked out where the page is made */</style>
<div id="mg-booting" class="mg-booting" role="status" aria-label="Loading">
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="…" /></svg>
  <p class="mg-booting-lines" aria-hidden="true"><span style="--n: 0">…</span><span style="--n: 1">…</span></p>
</div>
```

```ts
booted({ sheets: ['app-booting-lines'] }); // once the first view is drawn whole; booted({ failed: true }) where it could not start
```

- Decision 0151 (gap 147): it is in the page before any script runs, comes only once loading has taken 400 ms, and goes
  as a fade of at most 300 ms (120 with less motion) that takes no press; an app's own picture is `data-own` with an img.

`test/booting.mjs` with the shot `booting-screen`. The demo at `?booting` (`?booting=hold` keeps it for the check).

## A find box over grouped offers

```tsx
<Popover open={open} anchor={() => plus.current} close={close} label="Add a tab" class="mg-find-offers-pop">
  <FindOffers label="Tabs to add" offers={offers} groups={{ hidden: 'Hidden from you', pages: 'Pages' }} above={<Segmented … />} onChoose={pin} onClose={close} />
</Popover>
```

- Decision 0151 (gap 148): the box has the keyboard, the offers narrowed by the words typed (or by the app with
  `narrowed` and `onWords`), each group under a quiet head, each offer two rows after its mark; ↓ ↑ Enter and Esc.

`test/findoffers.mjs` with the shot `find-offers`. The Running page's +.

## A comment's mark, and who is here over the comments

```tsx
<Replies look="card" replies={[{ …, mark: { words: 'public', says: 'It may be told outside the factory.' } }]} above={<WhoIsHere />} … />
```

- Decision 0151 (gap 233): a reply's `mark` stands 6 px after its time at 10 px in the dim ink within a line, what it
  means in its tip; `above` is the app's, over the box to say something.

`test/cardcomments.mjs` with the shot `card-comments`.

## A path's legend, rules between groups of cards, New page at the end, a month's head

```tsx
<PathSteps … legend={{ past: 'where it has been', ahead: "where it is expected to go, as its board's rules say" }} />
layoutLook={{ card: { …, bands: 'rules', bandOf: (row) => row.page }, monthHead: 'end', monthSaid: 'by the day each was made' }}
<Prose … newPageLook="button" newPageAt="end" onNewPage={add} />
```

- Decision 0151 (gaps 234 to 237): the legend stands 6 px under the path at 12 px faint, an 18 px stroke before each
  part, solid then dashed; a grouped gallery's bands as rules stand 18 px under a group and 18 over the next, none over
  the first; a gallery's groups the app's by `bandOf` where its view groups by nothing, in the order the rows are given,
  with no "Grouped by" among the view's chips (moonglass-105); New page after everything, its words "+ New page" 8 px in on the words' line; a month's name at the left,
  `said` faint and ‹ Today › quiet at the right, 20 px in with nothing over it.

`test/pathsteps.mjs`, `test/cardrules.mjs` (the shot `card-rules`, the demo's Mockups), `test/pagelist.mjs` and
`test/notebook.mjs`.

## The caret menus' ground, the client's last glyphs and an agent's ink

```css
:root { --mg-caret-menu-ground: var(--mg-raised-solid); --mg-caret-menu-depth: var(--look-focus-depth); }
```

```tsx
<Glyph name="sync" /> <Glyph name="pause-circle" /> <Glyph name="code" /> <Glyph name="mockup" />
message.nameInk = 'var(--mg-agent)';
```

- Gaps 241, 243, 246 to 248: a bar tool's ▾ 8 px after its face; the `/` menu and the bar on the ground and depth a look
  says; the glyphs Mythwright's client drew by their paths; an agent's ink in every look, the record's where a look says
  none.

`test/barmenus.mjs` (with the shot `bar-menus`) and `test/owncolours.test.ts`.

## A list of many choices

```tsx
<ChoiceList label="What the editor is built on" choices={[{ id: 'ts', name: 'TypeScript', group: 'Languages' }, …]}
  chosen={chosen} onChange={(next, pressed) => setChosen(next)} many={false} findAfter={12} foldPast={6} />
```

- Decision 0152 (moonglass-89): as Mythwright's decide grid, a box 2 px in on the raised ground with the line's edge,
  pills 24 px tall 12 px in up to four; past four a grid 704 px wide at most, two columns up to eight and three past,
  each choice at least 28 px tall 2 by 10 px in, its number 15.4 px wide at 11 px in the faint ink; the one chosen on
  the page's ground with the strong line round it. Groups under a small heading with their count, folded past six with
  "N more"; a find box past twelve. The words are the page's.

`test/choicelist.test.ts`; `test/longchoices.mjs` with the shot `long-choices` (the demo's Long choices).

## The row of tools over a page being written

```tsx
<ComposerTools groups={[['bold', 'italic', 'underline', 'strike'], ['link', 'numbers', 'bullets', 'todo'], ['quote', 'code', 'codeblock']]}
  use={use} kinds={[{ value: 'text', label: 'Text' }, { value: 'h1', label: 'Heading 1' }, …]} kind={kindAtCaret} onKind={make} />
<IconButton look="worded" icon="chat" words="Comment" label="Comment on the words chosen, or on the page" keys="Ctrl+Alt+M" onPress={comment} />
```

- Decision 0153 (moonglass-90 and 92): each tool 26 px tall, a rule 1 px in the line's colour 6 px from the tools either
  side, ¶ and ▾ 36 px wide at the end of the first run with the kind the caret is in checked; Comment 30 px tall at
  12.5 px on the look's line, 8 px in and 6 apart, dim.

`test/format.test.ts`; `test/writingrow.mjs` with the shot `writing-row` (the demo's Writing row).

## A page being written: the app's Comment, a page's line, the grip alone, sides as written

```tsx
<CommentedProse ownComment={false} onReady={(begin) => (beginComment = begin)} …><Editor /></CommentedProse>
<PageLine href={page.href} title={page.title} onLink={open} />  <NewPage look="button" onPress={newPage} />
<BlockHandle blocks={blocks} room={marginLeftOfWords} … />
<ChoiceCards look="written" lay="row" options={[{ id: 'yours', name: 'Yours', says: mine }, { id: 'theirs', name: 'Theirs', says: theirs }]} … />
```

- Decision 0154 (moonglass-91, 93, 94, 95): the bar's Comment begins a thread through `begin`, which answers whether
  words were chosen; a page's line 32 px tall `prose-page-line-top` under what is over it, "+ New page" 28 px at 13 px 8 px
  in; the grip alone 18 by 24 px 6 px clear of the words where the margin has room for it and not for +; each side 8 by
  10 px in, its name at 11.5 px and 600 in capitals, its words keeping their lines.
- Decision 0194 (moonglass-187): the grip is drawn in a margin from 18 px up, nearer the words the less room there is, to
  against them at 18 (`handleFit`, `handleClear`); under that nothing.

`test/writing.test.ts`; `test/pagewriting.mjs` (the shots `grip-alone` and `grip-tight`) and `test/writingrow.mjs` (the shot
`choose-written`).

## The targeting display's colours

```css
:root { --mg-hud-ink: var(--mg-dim); --mg-hud-ground: var(--mg-panel-solid); --mg-hud-value: var(--mg-text); }
```

- Decision 0155 (moonglass-101): the display over a bubble or a petal in the look's greys, rupture and the alarm muted;
  each a variable an app may set, the accent back by `--mg-hud-ink: var(--mg-accent)`.

`test/backdrop.test.ts`; `test/inspect.mjs`.

## A page played in a frame, and what stands while a thing is made

```tsx
<FramedPlayer word={hostWord} id="visual-1" label="The pace of the line" src={wayIn} tallest={480} app={app} />
<PageFrame id="mockup" label="Checkout" src={wayIn} tallest={600} />
<Standing stages={[{ id: 'drawing', label: 'Drawing', state: 'now' }]} since={startedAt} act={<button …>Stop</button>}>Making the visual…</Standing>
```

- Decision 0156 (moonglass-97, 98, 99): the frame from an address keeps no origin and is drawn anew for a new address;
  the player's bar comes once the page has said how it stands, each control asked of the page and drawn as it answers;
  the standing box as Mythwright's `.visual-standing`, its clock its own.

Pass `html` to `FramedPlayer` to play a page that uses animation frames or timers. For `src`, serve
`clocked(html, hostWord)` from the app with inline scripts allowed. The sandbox keeps the host from changing a
loaded document. A page with its own simulation bridge keeps control of playback. A still page gets no bar.

A single canvas or SVG with little text fills the available height up to `tallest`, keeping its shape.
The player floats at the foot and hides after three quiet seconds of playback. How to play shows longer
instructions. Tab brings hidden controls back into view. Press F8 for the original layout and again to fit.
H also works while a player control has focus. Inside the picture H belongs to the game.
Games that already fill the window keep
their layout. Pages with substantial text or several large pictures stay pages.

Inside the page, read the returned object on each frame. Start again reloads the page with the chosen values and
speed in the frame's name. An optional second argument to `simControls` receives each changed name and value.

```js
const settings = simControls([
  { name: 'Wind', kind: 'number', range: [0, 10, 1], default: 3 },
  { name: 'Rain', kind: 'flag', default: false },
  { name: 'Sky', kind: 'choice', options: ['Day', 'Night'], default: 'Day' },
  { name: 'Boost', kind: 'press' },
], name => {
  if (name === 'Boost') boost()
})
```

Each press calls the handler with the name and `true`. It stores no value. The host sends
`{ [hostWord]: 'sim', do: 'press', name }` for these buttons beside playback.

The usual state message may carry `moves`, `params` (up to 24 parameters or buttons) and `values` alongside
`state`. Older hosts can ignore them. The host sends `{ [hostWord]: 'sim', do: 'set', name, to }` for a change.
The injected clock marks its answers with `fallbackClock: true` and yields on `{ yieldClock: hostWord }`
when the host hears the page's own answers.

`test/clock.test.ts`, `test/simclock.mjs`, `test/simplayed.test.ts` and `test/played.mjs` with the shot `standing` (the demo's Played page).

## A framed page's palette, and the bar over it

```tsx
// In the page (or written into it by `withPaletteScript(html, hostWord)`):
//   <meta name="palette" content="background: --bg; panel: --panel; accent: --accent">
bridgePalette(hostWord);

// In the host:
const frame = useRef<HTMLIFrameElement>(null);
const colours = usePalette(frame, hostWord); // or useFramePalette(frame, hostWord, coloursTheAppKeeps)
<PaletteBar palette={colours.palette} colours={colours.set} onChange={colours.change} onReset={colours.reset}>
  {/* the app's own tools */}
</PaletteBar>
<iframe ref={frame} sandbox="allow-scripts" src={wayIn} />
```

- Decision 0157 (moonglass-102): the page names its colours and their variables on `:root`; the host says hello, hears
  the palette from that frame alone, and sets colours whole by name; a six-digit hex keeps each variable's own
  transparency; Reset is an empty set. `KIT_PALETTE` is the kit's tokens as a palette line.
- Decision 0161 (moonglass-115): each colour of the bar is a `Swatch` with its name, a press opening its picker in a
  popover under it while the bar and the app's tools stay where they were; the one chosen is marked only by its words
  lightening.

`test/framepalette.test.ts`; `test/framedcolours.mjs` with the shot `colour-bar` (the demo's Framed colours page).

## The system look and the look switch

```tsx
applyTheme(document.documentElement, 'system');           // the first look: the system's greys and a quiet accent
wearAppearance(app, { keys: 'alt+shift+l' });             // Dark, Light, Follow the system: commands, key, kept, live
wearAppearance(app, { init: 'dark' });                    // where it starts before the person says (the demo's)
<AppearanceSwitch app={app} />                            // the three as a Segmented, for a menu's foot or a section
```

- Decision 0158 (moonglass-104): every look the kit ships is dark and light (`data-light`); `system` is every
  template's first look and the starter's. The switch's choice is kept for every app of the page's origin
  (`moonglass.look.appearance`, or the app's own `kept`), following the system's own as it changes while open.
- Its commands are `look.appearance.dark`, `.light` and `.system` (in the palette, each `checked` where chosen, so a
  menu marks it) and `look.appearance.next` on the keys given. Every template has the three in its View menu and
  Alt+Shift+L; `wearLooks` wears the switch with the look's words.

`test/lookwords.test.ts`; `test/appearance.mjs` with the shot `system-light` (the image template, light).

## A colour's transparency, and the one swatch

```tsx
<ColourField label="Overlay" alpha value={overlay} onChange={setOverlay} />   // a strip, #rrggbbaa or rgba()
<Swatch label="Accent" value={accent} onChange={setAccent} onPress={choose} /> // double press, Enter or Space: the picker
<Swatch label="Shown only" value="#8a5cd8" picker={false} />
<Swatch label="accent" value={accent} onChange={setAccent} pressOpens>accent</Swatch> // a single press opens it too
<SwatchPair front={ink} back={paper} onChange={(which, colour) => …} onSwap={swap} onReset={reset} />
```

- Decision 0159 (moonglass-100 and 103): `alpha` adds a transparency strip over a checkerboard, the colour given in the
  form it came (`#rrggbbaa`, `rgba()`), a solid one as written; `opened` starts with the picker open. A swatch's single
  press is the app's; a double press, Enter or Space opens the picker beside it, live, Enter keeping and Esc putting
  back. The image template's colours and the design inspector's colour are swatches; `readColourAlpha`,
  `colourWritten` and `swatchGround` are the rules.

- `onClosed(colour, before)` (moonglass-450) is told once as a swatch's picker closes, however it is closed: for an app
  that shows a colour as it moves (`onChange`) and keeps it as one change. Not where a name was the last thing told.

`test/field.test.ts`; `test/swatches.mjs` with the shot `swatch-picker` (the demo's Swatches).

## A list of named colours

```tsx
const uses = usesOf(things.map((one) => one.colour));   // what uses a colour holds its id, never its name
<SwatchList label="Colours of the poster" colours={colours.map((one) => ({ ...one, uses: uses.get(one.id) ?? 0 }))}
  onShow={(id, value) => show(id, value)} onChange={(id, value) => keep(colourChanged(colours, id, value))}
  onRename={(id, name) => keep(colourRenamed(colours, id, name))} onAdd={(name, value) => keep(colourAdded(colours, { id: made(), name, value }))}
  onOrder={(ids) => keep(coloursOrdered(colours, ids))} onRemove={(id, instead) => takeAway(id, instead)}
  chosen={thing.colour} onPress={(id) => paint(thing, id)} />
```

- Decision 0236 (moonglass-450): an app's own colours, `{ id, name, value, uses }` a line, each with a grip, the colour
  as a `Swatch` that one press opens, its name, how often it is used, Rename and Remove; a box at the foot adds one, in the
  colour of the one chosen, else a middle grey. What the app gives no handler for is not offered. `uses` null or left
  out is not known: a dash that says so, never a 0.
- **Shown as it moves, kept once**: `onShow` as the hand moves, `onChange` once as the picker closes on another colour,
  so that it is one step of Undo. Esc gives `onShow` the old one and `onChange` nothing. Without `onShow` the list alone
  shows the colour meanwhile. A change that is refused gives `onShow` the old one too.
- `onChange`, `onRename`, `onAdd`, `onOrder` and `onRemove` are answered with nothing, or with a sentence that refuses, at
  once or later. An empty name and one that is taken (capitals and the spaces at its ends make no difference) the list
  refuses itself, the words kept.
- **Taken away**: one used 0 times goes at once (`instead` null). One that is used, or may be, asks first: the bare colour
  kept there (`{ value }`), or another named one in its place (`{ id }`). The app changes what used it.
- The app's side of each change, pure: `colourChanged`, `colourRenamed`, `colourAdded`, `colourRemoved`, `coloursOrdered`
  (each the very same list where nothing changes), `namedColour` (the colour of an id), `usesOf` and `nameFree`.
- What Esc and a refusal put back is what stands: the last change still waiting for its answer, else the last colour the app
  kept, never one it refused meanwhile.
- `orderedlines.tsx` is the grip, the order and the small acts it shares with `OptionsList`. A line held at the edge of a
  long list scrolls it.

A named colour picked anywhere else stays tied to its name:

```tsx
<ColourField label="Fill" value={colourOfThing} swatches={[...colours, '#ffffff']} named={thing.colour}
  onNamed={(id) => tie(thing, id)} onChange={(value) => letGo(thing, value)} />
```

- `swatches` of `ColourField`, `Swatch`, `SwatchPair` and `ColourPicker` takes named colours beside strings. The named ones
  stand first, a line each, by the arrows, Home, End and Enter. One chosen is told `onNamed(id, value)` **and not**
  `onChange`, nor `onClosed` when the picker closes on it. Without `onNamed`, `onChange(value)` as for any other.
- `named` is the id the value is tied to (`{ front, back }` in a pair): marked in the picker, its name shown at a field and
  said with a swatch's colour. The app works out `value` from it, and lets go of it as `onChange` is told: moved by hand,
  typed, or chosen from the bare ones. An id that is not among the `swatches` is no tie.
- Esc in a `Swatch` puts a tie back by `onNamed`, a bare colour by `onChange`, and tells neither where nothing was touched. In
  a `ColourField` Esc closes the picker and keeps what was chosen, as ever.

`test/namedcolours.test.ts`; `test/namedcolours.mjs` with the shot `named-colours` (the demo's Named colours, from the
palette).

## A frame's leave, the older tongue, and a visual's sketch

```tsx
<PageFrame id="mockup" label="A mockup" src={wayIn} may={['forms', 'modals']} tallest={480} />
<FramedPlayer word={brandId} id="v1" label="A visual" html={read} policy={framePolicy([libraryAddress])} tallest={480} />
<Sketch html={writtenSoFar} plan={plan} />
```

- Decision 0160 (gaps 290 to 293 and 295): `may` lets forms, dialogs or windows, never the frame's own origin;
  `FramedPlayer` hears the older `{ visual: 'time' }` and asks in it; its `policy` goes to the frame; `Sketch` draws
  what is written with no script, or the plan's sentences as boxes.

`test/framed.test.ts`, `test/simplayed.test.ts`, `test/writing.test.ts`; `test/visuals.mjs` with the shot
`visual-sketch` (the demo's Visuals).

## A sketch canvas

```tsx
<SketchCanvas app={app} width={640} height={400} shapes={seed} onChange={setShapes} onRefused={say}
  control={(sketch) => (held = sketch)} grid={8} gridShown={false} corners={0} label="Design your own: sketch" />
held.shapes();            // [{ id, kind: 'box' | 'text' | 'line' | 'picture', x, y, w, h, text, fill, stroke, order }]
held.seed(list);          // put in its place, undoably; the sentence where it is refused
held.picture(2);          // a PNG as a data address, twice the slate's size, painted here
sketchPicture(list, { width: 640, height: 400, ground: '#0d1324' });
```

- Decision 0163 (moonglass-120, for ArgoFab's Design your own): a slate with Select, Box, Text, Line and Picture, a
  swatch each for the fill and the stroke, the grid, undo and redo. A drag draws (a press puts its kind's size); a press
  chooses, a drag moves, the design canvas's handles resize, and what moves meets the others' and the slate's edges and
  middles within six pixels with its guides, and the grid where it shows. A text's words are written in place.
- The keys (with `app`, context `sketch`): V B T L P, the arrows and Enter to draw, Tab and Shift+Tab, the arrows and
  Alt with them, Shift for ten, Delete, `[` `]`, G, Ctrl+Z, Ctrl+Shift+Z and Ctrl+Y. Colours are the look's
  (`--mg-sketch-ground`, `-fill`, `-stroke`, `-gridline`), corners square, nothing eased.

`test/sketch.test.ts`; `test/sketchcanvas.mjs` with the shot `sketch-canvas` (the demo's Sketch canvas).

## What an agent is doing

```tsx
<Doing name={<strong>Claude</strong>} steps={steps} label="What Claude is doing" sinceAfter={60_000} />
<DoingList steps={steps} label="Claude's steps" sinceAfter={60_000} />   // the list alone
```

- moonglass-143: one line, "Choosing the stack, 2 of 4", which a press, Enter or Space opens to the list under it and Esc
  closes. A step is `{ id, text, state: 'waiting' | 'doing' | 'done', since? }`, the app's, in its order; with none,
  nothing is drawn. Between two, the line says what is next; with all done, that they are.
- `sinceAfter` (ms): once the step being done has stood that long since its `since`, the line says so in whole minutes.
  Nothing spins: a part that has heard nothing says how long, and no more.
- A change is read out once, as it settles. Drawn alone beside something that says the changes, the list is `silent`.
- `opened` and `onOpened` where the app keeps whether it is open; the list's room is `--mg-doing-most`.
- The rules are `src/core/doing.ts`; the demo's Doing, `test/doing.test.ts`, `test/doing.mjs`.

## A drawer over a view

```tsx
<ViewDrawer at={card?.id ?? null} onClose={() => setCard(null)} label="The card" size={size} onSize={setSize}
  head={<h3>{card?.title}</h3>} foot={<Composer … />}>{card && <Details card={card} />}</ViewDrawer>
```

- Decision 0175 (moonglass-145): it stands over its nearest positioned element, whose `overflow` should be hidden, and
  shifts nothing in it. `at` names what it shows, null where it is shut: another name fades in with no second slide, and
  a press on what opened it closes it, so a list's lines only ever say which is open.
- `edge` is `right` unless given; below 560 px of room a side becomes a sheet from the bottom. Without `onSize` its
  edge is not to be moved; with it the app keeps the size and hands it back as `size`, in pixels.
- It is not modal. The keyboard goes in as it opens or shows another, and back to what opened it as it shuts.
- `closes="collapse"` (moonglass-162), here and on `Drawer`: its button is the panel folding to its edge, for a drawer that
  is there to be had again, and says Collapse; the × and Close are for one done with. `closeKey="Alt+C"` is the app's own
  key for it, said in the tip.
- A page's own menu or sheet is `Drawer`, and one more place beside a tab is the side peek.

`test/viewdrawer.test.ts`; `test/edges.mjs` with the shot `view-drawer` (the demo's Card drawer).

## Empty space behind a page

```tsx
<Backdrop scene={space({ quiet: talking ? 1 : 0, keepClear })} handle={(made) => (layer = made)} />;
layer?.rush(); // at the first words
```

- moonglass-432, decision 0233: few stars and a slow drift forward, over the page's own background or `ground`.
  `density` and `speed` as the other scenes; `quiet` from 0 (a first screen) to 1 (faint, behind a conversation), taken in
  place.
- `keepClear` gives what is read; stars are veiled near it. Tell the layer with `clearChanged` or `watchClear` as it moves.
- With motion reduced they stand still, and `rush` is dropped. Over a light ground none are drawn unless `onLight: 'faint'`.

## The backdrop's controls

```tsx
<BackdropControls app={app} turnOn={(what) => (what === 'backdrop' ? showBackdrop() : letThingsMove())} />
```

- moonglass-149, decision 0179: one line, anywhere in an app that draws a `Backdrop`. **Alt+Shift+B** opens and shuts a
  small panel over the page. No list says so: not the palette, the shortcuts sheet or the Hotkeys page. Keep it so in the
  app's own pages, and say it here and in your own notes for developers. `keys` gives another key, or null for none; an app that has a command of its own on these
  keys gives another, since nothing says that they meet.
- It offers the scene, its palette (flowers), density, speed, and hue (bubbles) or wind (flowers, snow, rain; empty space has neither). It is drawn at the
  app's tier, always. At its foot: how it is drawn, frames a second, the script's time a frame, how many things.
- What is changed is laid over the app's scene and tokens, and kept on that machine under `keep` (`moonglass-backdrop`;
  null keeps nothing). Nothing is told to the app. Another scene picked in the app's own setting afterwards stands.
- `turnOn` puts on what is off: the app's backdrop where none is drawn, or its motion. Without it, no button is offered
  for the first, and `app.setMotion('on')` is the second.
- `start` opens it as it is first drawn. Closing keeps what was changed; Reset gives the app's own again.
- The rules are `src/core/backdropset.ts`; the demo's /bubbles/, `test/backdropset.test.ts`, `test/backdropcontrols.mjs`.

## A preview box, and a choice with a live preview

```tsx
<PreviewBox word={APP} label="What the agent made" title="Paint shop" version={4} pages={[{ id: 'v4', html }]} at="v4"
  making={making ? 'Making version 5…' : undefined} tools={({ page, colours }) => <NewTheme … />} />
<PreviewChoice word={APP} label="Which layout?" options={[{ id: 'a', label: 'A list', page: { id: 'a', src: '/visual/a' } }]}
  own={null} chosen={chosen} onChoose={(id, add) => choose(id, add)} several={false}>{hint}</PreviewChoice>
```

- Decision 0177 (moonglass-142). `word` is the app's id for its messages to a framed page, as for its palette. A page given
  as `html` has the kit's policy and its lines written in. One given as `src` must have `sizeScript(word)` in it (and
  `paletteScript` for its colours), or it is taken for a page that failed; `screen` lays one out as a whole screen, 1440
  by 900. `picture` is an image.
- `at` is the page shown, of all in `pages`: give every one there is, since each is loaded once and kept. Without `making`,
  a page with neither `src` nor `html` is one not made yet, and `none` is said.
- `onChoose(id, add)`: the app chooses. `add` is true with `several`, or with Shift or Ctrl held. The numbers 1 to 9 and 0
  choose; the arrows go along and preview; `restMs` is how long the pointer rests before it does.
- The box is 16 to 10 of its width unless `--mg-preview-height` is set; the choices' width is `--mg-preview-list`.

`test/preview.test.ts`; `test/preview.mjs` with the shot `preview-choice` (the demo's Previews).

## Storage: what takes the room, and freeing some of it

```tsx
<StorageSection total={disk} parts={parts} kept={kept} counted={{ state: 'counted', at }} onCount={count}
  offers={offers} freeing={freeing} onFree={free} onFreed={() => setFreeing(null)} />
<AmountBar label="Memory" total={32e9} parts={[{ id: 'agents', name: 'Agents', amount: 6.2e9 }]} />   // the bar alone
```

- moonglass-138. A part is `{ id, name, amount }`. The largest is the first, in the bar and the key alike. Its colour is its
  place in your list (moonglass-431): keep the list in one order, and leave an empty part in it, with `amount` 0. It is not
  shown, and the others keep their colours. A part that is nothing of the app's and nothing it can free (`others`) stands
  after them in a quiet grey and takes no colour. `total` null is no limit: the parts fill the bar.
  `warnAt` (0.9) is from where it is nearly full; `nearSaid` and `fullSaid` word it.
- `kept` is `{ id, name, amount, sort, said, parts }`, as deep as the app has it; an amount left out is its parts' sum.
  `sort` is `yours`, `again` or `while`, and `sorts` words their headings; with none said there are no headings.
- `counted` is `never`, `counting`, `counted` with `at`, or `failed` with `why` (a sentence).
- An offer is `{ id, name, amount, said, ticked }`: say in `said` what comes back and what it costs. `onFree(ids)` asks the
  app, which answers by `freeing`: `going` (`done` of `of`, where it knows), `done` with `freed`, or `refused` with `why`.
- `said` words every amount, as for runs or seats. Pieces alone: `AmountBar`, `Breakdown`, `FreeUp`.
- The rules are `src/core/amounts.ts`; the demo's Storage, `test/amounts.test.ts`, `test/storage.mjs`.

## Background work

```tsx
<BackgroundWork items={running} choice={choice} onChoose={choose} pauses={[{ id: 'hour', name: 'For an hour' }]} pause={pause}
  onPause={setPause} pausedSaid="Paused for an hour, until 4:30 PM." details={{ label: 'All background work…', onPress: open }} />
```

- moonglass-139: put it in the window's status line. An item is `{ id, name, said, share }`: `share` is how much of the
  computer it takes, 0 to 1, where the app measures it, said as "8% of the computer" (`takes` words it). `said` is what it
  is at. A count there beside a share of the computer is read as two answers to one question: say the time left, or what
  it is at.
- With no items there is no mark, unless it is paused or `always` is given. Its dot moves only while something runs, and at
  flat or with motion off not at all.
- `choice` is `on`, `quiet` or `paused`, and `onChoose` tells the app, which does it: the part stops nothing itself. `words`
  puts the app's own names and lines in place of the kit's.
- `pauses`, `pause` and `onPause` are how long a pause lasts; `pausedSaid` says until when.
- The rules are `src/core/background.ts`; the demo's Background work, `test/background.test.ts`, `test/background.mjs`.

## A timeline of tracks

```tsx
<TimelineView app={app} label="The day on the presses" line={line} at={at} onAt={setAt} chosen={chosen} onChoose={setChosen}
  onChange={(next, what) => (steps.push(next, what), setLine(next))} marked={marked} onMarked={setMarked} />
```

- `line` is plain data: `{ fps, next, tracks: [{ id, name, kind?, locked?, muted? }], clips: [{ id, track, start, duration, name,
  tone? }] }`. `fps` is how many steps a second has; 1 where whole steps are counted. `tone` is one of the look's eight
  colours, the track's own where none is said.
- `moments: [{ id, track, at, name, tone?, span? }]` beside them is what happens at one time: a mark, a cue. No id is a
  span's. One with `span` belongs to that span: it goes with it, on its track, and stays inside it. Each is drawn as a
  diamond over the spans, or as `moment` says, its name in a tip; several at one time stand side by side. It is chosen,
  dragged, snapped and moved by the keys as a span is; `onPointMoment` is told the one pointed at. `addMoment`,
  `moveMoment` and `removeMoments` change them, and the edits of spans take them along. It holds no value and there are
  no curves between them. The demo's day has four with `?moments` in its address.
- With `onChange` a span is dragged along its lane and to another of its kind, never over another; trimmed at its edges; and
  nudged by the arrows. `mode="ripple"` moves what comes after. Each edit is told once, as it is let go, and Esc calls one
  off. `onShow` is told the line as a drag goes on, for an app that draws it elsewhere too. Without `onChange` it is looked at.
- `at` is the playhead: a number, or a function read in each frame the app asks for, where it plays.
- `marked` and `onMarked`: a stretch, by Shift and a drag on the ruler, or I and O at the playhead. A press with Shift lets it go.
- `says` writes a time, `tall` a track's height, `span` what a span draws, `trackEnd` what stands in a track's head, `onPoint` is
  told the span under the pointer. `accepts` and `onDropped` take something dropped on a lane.
- Ctrl and the wheel, = and - zoom; 0 fits; the wheel or a drag on an empty lane pans; Page Up and Page Down go from span to
  span and moment, each said to a screen reader; F brings the one chosen into the middle.

`test/timeline.test.ts`; `test/timeline.mjs`, shots `timeline` and `timeline-moments`. In the demo's Timelines view, and in
the video editor.

## A number held to its limits

```tsx
<Field label="Temperature" problem={wrong}>
  <NumberBox value={heat} onChange={setHeat} onProblem={setWrong} min={60} max={220} step={5} unit="°C" />
</Field>
```

- Typed, and taken by Enter or as the box is left. `numberRead` (`src/core/numberbox.ts`) reads it: digits grouped, the unit after
  them. What is past `min` and `max`, off a `step` or no number is not taken, and `onProblem` is told why in a sentence.
- ↑ and ↓ go a step, ten with Shift or Page Up and Page Down, from what is written; − and + too, and go on while held.
  `buttons={false}` draws neither. Esc puts back the number there was.
- `step` is 1 where none is said, so a whole number; 0 takes any. `onEmpty` is told of a box emptied; without it an empty box goes
  back to its number.

`test/numberbox.test.ts`; `test/numberbox.mjs`. In the demo's Small fields.

## Totals under a table's columns

```tsx
<TableViews app={app} source={orders} label="Orders" views={[{ id: 'all', name: 'All', shared: true, totals: { quantity: 'sum' } }]} onViews={keep} />
<TableView source={rows} label="Parts" totals={(field) => (field.id === 'price' ? { name: 'Sum', said: totalSaid('sum', field, prices) } : null)} />
```

- In views, a column's menu has Total under it, with what its kind can come to (`totalsFor`, `src/core/totals.ts`); the view
  keeps it in `totals`. It is of the rows the view shows, so a filter or a search changes it.
- The line stays in sight over the rows. A table drawn as cards has none.
- A view a server shows offers totals only where its source answers `totalled(field, total)`.

`test/totals.test.ts`; `test/totals.mjs`, shot `totals`.

## Columns that stay

A view with `frozen: 'part'` is frozen up to that column: it and those before it stay at the left as the rest are scrolled
sideways. A column's menu has Freeze up to here and Unfreeze, and it is a change of the view like any other. A `TableView` with
no views is told how many: `frozen={2}`. As many stay as leave the rest a third of the room. `test/frozen.mjs`.

## Two questions in a line of code

```tsx
const name = await askWords({ title: 'Rename the recipe', label: 'Name', value: was, does: 'Rename', refuse: (name) => (taken(name) ? 'There is one called that.' : null) });
if (await askSure({ title: 'Remove this recipe?', says: 'Its three coats go with it.', does: 'Remove', danger: true })) remove();
```

- `askWords` answers what was written, trimmed, or null where it was called off; `refuse` says why words will not do, under the
  box, and the question stays. Empty ones never do. `askSure` answers true for its button or Enter alone.
- What cannot be had back is asked with `forever` (decision 0197): `askSure({ title: 'Delete this recipe?', says: 'It cannot be brought back.', does:
  'Delete for good', forever: true })`. Its button is red with white words, the other says Keep it and has the keyboard. In a dialog of your
  own that button is `mg-button danger filled`; use it nowhere else, and leave out a third button.
- Drawn on the page's body by the kit's `Dialog`, so they need nothing of the app. The keyboard goes back to where it was.

`test/asked.mjs`.

## What each colour means

```tsx
<Legend label="What a thread does" items={[{ name: 'Computes', tone: 1 }, { name: 'Waits', tone: 8, says: '41%' }]} />
```

- `tone` is one of the look's eight colours, as `TimelineView` and the charts use them; `colour` one of the app's own. `mark` is a
  `square`, a `dot` or a `line`. `stacked` sets them one under another.
- With `onToggle` each is a button, and those in `off` are struck through: the app puts that part of its drawing away.

A line of code of the app's own is marked by `CodeView`'s `marks`: `[{ line: 4, says: 'Being run' }]`.

## A written table seen as a chart

```tsx
<Prose source={words} charts={keptStore()} />
<WrittenTable head={['Day', 'Cars']} rows={[['Mon', '41'], ['Tue', '44']]} kept={keptStore()}>{table}</WrittenTable>
```

- `charts` puts a quiet Chart over the right end of each table that has a column of numbers, seen as the table is pointed at or has
  the keyboard. Pressed, the same columns are drawn in its place, for that reader alone, with Table there to go back. It stands in the
  room every table in prose has over and under it (`--mg-table-room`, 24 px, moonglass-215), so nothing moves as it is seen.
- What is remembered goes by the table's headings to what the app hands over: `read` and `write`, as `keptStore()` has. `true`
  remembers until the page is left.
- `numberWritten` reads a cell (`1,202 MiB`, `0.52%`, `$12.50`, `5 min 28 s`, `20–100 µs`), and `chartWritten` the whole table;
  `test/written.test.ts` has the cases. A column with one cell that is no number is a column of words.

`test/written.mjs`.

## A grid of cells in colours

```tsx
<CellGrid label="Cars by day and hour" rows={['Mon', 'Tue']} columns={hours} scale={(value) => `${value} cars`}
  cell={(row, column) => ({ value: cars[row][column], says: `${cars[row][column]} cars` })} chosen={at} onChoose={setAt} />
<CellGrid label="The memory, a cell a block" rows={24} columns={96} size={[5, 9]} cell={(row, column) => ({ tone: kindOf(row, column), says: nameOf(row, column) })} />
```

- A cell with a `value` is as strong in colour as it is between nothing and the most there is; one with a `tone` alone is of that
  kind, and `Legend` beside it says what the kinds are. Null is no cell at all, as a day of another year.
- `rows` and `columns` are names, an empty one where none is to be written, or only how many. Names are written where each stands
  clear of the one before.
- Cells are as large as the room lets them be, within `size`; past the least, the grid scrolls by itself.
- The arrows go from cell to cell, Home and End along a row, Ctrl to the ends. Enter or a press tells `onChoose`.

`test/cellgrid.mjs`.

## A curve with points to drag

```tsx
<CurveEditor label="Heating" points={heat} shape="smooth" onChange={(next, what) => keep(next, what)}
  x={{ min: 0, max: 24, step: 0.25, said: (hour) => `${hour}:00` }} y={{ min: 10, max: 30, step: 0.5, said: (value) => `${value} °C` }} />
<CurveEditor label="The press's force" points={force} held x={{ min: 0, max: 100, step: 1 }} y={{ min: 0, max: 100, step: 1 }} onChange={setForce} />
```

- The points are the app's. A point dragged is drawn where it is held at most once a frame, and `onChange` is told once, as it is
  let go, with what was done in words; Esc calls it off. Without `onChange` it is only looked at.
- What follows a point while it is dragged is drawn from `onDragging`. Keep those points apart, never in `points`, so that Esc
  leaves nothing behind:

  ```tsx
  const [live, setLive] = useState<CurvePoint[] | null>(null);
  <CurveEditor label="Light" points={kept} x={along} y={up} onChange={keep} onDragging={setLive} />
  <Photo curve={live ?? kept} />
  ```
- A point lands on its axes' `step`s, inside them, and never closer than a step to the point beside it. With `held` the first and the
  last keep to the ends of x. `least` and `most` say how few and how many points there may be.
- `shape` is `straight`, `smooth` (through every point, never rising over or falling under the points beside it) or `steps`. Past
  the first and the last point the curve goes on flat, dashed. `curveAt(points, x, shape)` reads it anywhere, as the app needs it.
- A double press adds a point, and one on a point takes it away. Each point is a stop of Tab: the arrows move it a step, ten with
  Shift, + adds one after it and Delete takes it away, each said.

`test/curve.mjs`.

## A document written in Markdown

```tsx
<MarkdownEditor label="Notes" value={notes} onChange={keep} said={saving ? 'Saving…' : 'Saved'} />
<MarkdownEditor label="The release" value={text} view="read" prose={{ resolveImage, hideComments: true }} />
```

- The words are the app's: `onChange` is told each change, and `said` is what the app says of keeping them, at the row's end
  beside how many words there are. Without `onChange` they are only read.
- Write, Both and Read are the person's choice, `view` the first. Both stands side by side, one over the other under 640 px.
- The tools and their keys (Ctrl+B, I, E, Shift+X) put Markdown's marks in; ¶ makes a line a heading. Enter in a list begins
  the next item, and on an empty one ends the list. Each is one edit for the browser's undo.
- How it reads is `Prose`, given `prose` (pictures, links, marks); a task ticked there is ticked in the words.
- `<Prose source={text} hideComments />` leaves out blocks of whole HTML comments. The default shows them as text.
  Mixed or unfinished blocks stay visible. The editor keeps every comment in the Markdown.
- An editor that hides the marks as they are written is the app's own, with `BlockMenu` and `FormatBar` (decision 0106).

`test/markdowneditor.mjs`.

## Printing a view, and labels on paper

```tsx
await printElement(view, { paper: 'letter', orientation: 'landscape' });
<LabelSheet items={bins} label={{ width: 63.5, height: 38.1 }} gap={{ x: 2.5, y: 0 }} margin={7} draw={(bin) => <BinLabel bin={bin} />} />
```

- `printElement` prints one element and nothing round it, as it is seen: a copy as wide as it stands, smaller only where the paper
  is narrower, with its canvases' pictures and its boxes' words, in the look's colours or with `look: 'light'` in its light one.
  The copy stands only while the browser prints.
- `paper` is `a4`, `a5`, `a3`, `letter` or `legal`, turned by `orientation`, with `margin` in millimetres round it.
- `LabelSheet` lays its items on sheets, as many to a page as fit `gap` apart and `margin` from the edges, in the middle of
  each, each label at its size in millimetres. It is seen as the pages it prints as, and Print prints them one sheet a page.
- A canvas a GPU draws prints as it was last drawn only where it keeps its drawing; one drawn with the 2D canvas always does.

`test/print.mjs`.

## A map of places

```tsx
<PlaceMap app={app} label="Where each bird was heard" places={heard} chosen={id} onChoose={setId} />
<PlaceMap app={app} label="Dealers" places={dealers} tile={(z, x, y) => `/tiles/${z}/${x}/${y}.png`} credit="Tiles: our own survey" />
```

- A place is its `id`, its `at` in degrees north and east, its `name` and a `tone` of the look's eight.
- The kit fetches nothing (decision 0188). A tile is a picture only where `tile` names an address for it, and `credit` says
  whose they are. Without tiles, lines of latitude and longitude stand on the look's ground, each with its degrees.
- A place's name is written beside its mark where it stands clear of the rest; every one says it as it is pointed at.
- It opens fitted to every place; the wheel, a drag, + − and 0 zoom, pan and fit it, as every surface.
- A mark pointed at says its name. A press or Enter chooses it, and the arrows go from a place to the nearest one that way,
  each read out; with Shift the arrows pan.

`test/placemap.mjs`.

## A map of frames that hold things

```tsx
const laid = alone ? layAlone(things, links, alone, sizes) : layLevel(things, links, level, sizes);
<div style={{ position: 'relative', height: 520 }}>
  <FrameMap app={app} laid={laid} stand={alone ?? `level ${level}`} label="The plan" card={face} frame={head} says={said}
    counts={(link) => `${link.pairs.length} wait`} chosen={chosen} opens={(id) => kids(id).length > 0} onOpen={setAlone}
    onChoose={setChosen} onOut={out} />
</div>
```

- A thing is its `id`, `of` (what it is inside, empty for one of the biggest) and a `kind`; a link is `from`, `to` and a `kind`.
  Circles, a thing inside itself and a link to nothing are borne.
- `layLevel(things, links, open, sizes)` shows the first `open` levels: the last as cards, those over them as frames sized to
  what they hold, standing where their things stood on the level over it. `layAlone` opens one thing with the others of its
  level small beside it, what it waits on before it. `levelsOf` counts each level, for a choice of how far down to open.
- `sizes` says how large a big thing, a card and a small one are, the head of a frame and the room there is.
- Links between two frames are one arrow at their edges, its words `counts`; a part's own to another frame is drawn as it is
  pointed at, held by the keyboard or chosen. The lighter of two ways is dashed, a link back.
- The app draws each face (`card`, `frame`); the kit is told what was pressed (`onChoose`), opened (`onOpen`), gone out of
  (`onOut`) and, with `onDrop`, dragged onto another. It fills the box it is put in, which the app sizes.
- Each change grows out of what was there, at once with calm motion or at the flat tier. One stop of Tab: the arrows go from
  box to box, Enter opens, Esc and Backspace go out; = − 0 and the wheel zoom and pan as every surface.

`test/framemap.mjs`; the shot `frame-map`.

## An endless board of frames

```tsx
<div style={{ position: 'relative', height: 600 }}>
  <FrameCanvas app={app} label="Shop board" frames={frames} face={(frame) => <Page id={frame.id} />}
    chosen={chosen} onChoose={setChosen} onChange={(changes) => save(changes)} />
</div>
```

- A frame is its `id`, its `box` on the board in the board's pixels, its `name` and, where it may not be moved or resized,
  `locked`. `face` draws it as the app's own HTML: a web page, never a picture of one, its own controls keeping their
  presses.
- A press chooses a frame (Shift adds or takes away; a press on its name too); the ground lets the choice go. A drag
  carries what is chosen, a handle resizes the one chosen, each brought onto the other frames' edges and middles within six
  pixels of the screen with the guides and the room to them shown (`CanvasMarks`, `core/snapping.ts`). The arrows move what
  is chosen a pixel (Shift, ten) and pan with nothing chosen. Enter chooses the frame nearest the centre of the view
  or enters the last chosen frame at its first control. Esc cancels a drag, returns to the board or clears the choice.
  Tab and Shift+Tab leave the board in one press. Coming back from either side lands on the board. Inside a page
  Tab moves among its fields. Shift+Page Down and Shift+Page Up choose one page in array order, bring it into view
  and wrap at either end. With no choice they start at the first and last respectively. The board describes the
  current shortcuts and announces a keyboard choice by name and position. See ? for the keys. F frames the choice and 0 the whole board. The wheel, a drag
  on the ground and Space held with a drag pan. Use = and − or Ctrl with the wheel to zoom.
- It keeps no frame of its own: what is moved is shown where it was put and told the app (`onChange`, a `FrameChange` each,
  only what changed). The answer may come later: nothing keeps it, a sentence refuses it, when the frames go back to
  where the app has them and the sentence is said under the board in the error ink. A failure (a promise rejected, or
  `onChange` throwing) refuses too, in its words where it has them (`refusalOf`). The root's `data-waiting` says how many
  changes still wait to stand where the app has them, for a check or a test to wait on.
- Only the frames in sight, and a margin round them, are drawn (`inSight`). Rulers along the top and left say where the view
  stands, what is chosen marked along them; `rulers={false}` leaves them out. `onView` receives the origin, scale, `zoomTo` and `whole` to show the
  whole board. It fills the box it is put in, which the app sizes.
- What a frame draws on the GPU is a `FrameLayer` in its face, among its HTML: what comes after it there and is placed
  stands over it. The board's `layers` makes the one engine that draws them, on WebGPU else the 2D canvas, so a shader
  gives both forms. `draw` is asked whenever the picture is wanted at a size, and again where `drawn` is another value.
  Only the layers in sight hold a picture, and after a zoom they are drawn again once it has rested. One that throws is
  hatched, and `report` told why.

  ```tsx
  <FrameCanvas layers={() => boardLayers(app.frames, { report: setTrouble })} face={(frame) => (
    <FrameLayer id={frame.id} box={{ x: 0, y: 0, width: 240, height: 120 }} drawn={dye} label="Linen"
      draw={(device) => device.pass(cloth, { into: 'screen', uniforms: colourOf(dye) })} />
  )} … />
  ```
- The board's rules are pure in `core/frameboard.ts` (`movedBy`, `resizedBy`, `nudged`, `chosenBy`, `changesOf`,
  `rulerTicks`), for an app that draws a board of its own.

`test/framecanvas.mjs`; the shot `frame-canvas`. The layers: `test/framelayers.mjs`.

## Numbered pages (0215)

```tsx
<TableViews app={app} label="Orders" source={orders} views={views} pages />
<TableView label="Orders" source={orders} pages={{ size: 75, onSize, onPage }} />
<Pager label="Orders" count={2400} size={50} current={current} onPage={setCurrent} />
```

Visit the demo with `?pages` and open Orders or Ledger views (Alt+H). With no option, a table scrolls.
`true` starts at 50. Options include `size` (also `'off'`), `sizes` (25, 50, 75, 100), `most` (200) and
`names` for the words. The app can keep the reader's usual size. The view's `pages` overrides it, including
`'off'`. As usual clears that override. `onSize` receives that choice. Open the same choice from the bar or
`editing.open('pages', anchor)`. A shared view saves the size with its other changes. The place keeps the
page. `onPage` receives its one-based number and optional group. Alt+Shift+Page Down and Alt+Shift+Page Up
turn the page in the rows. The number box takes Enter, and Escape restores it.

A source can still fetch 100 rows at a time. Display pages bound those reads. A server can give `ViewedCount.atLeast`
for a lower bound and `groups` in order with each `band` and its `count` of data rows. Without them a grouped server
view scrolls. `locateRow(query, key)` returns a promise of a zero-based entry index including headings, or null.
Give `openRow` and `rowKey` to bring a linked row into sight. Counts and totals cover the entire view.
Ctrl+A, the header and Shift select only rows already received, on other pages too: a stretch of rows never read
would have the server asked for all of them at every draw. The bar asks again for a chosen row the cache let go.
Printing keeps the current page and its number. Tables with `follow`, lists, galleries, calendars and boards scroll.

### Folding groups in a table

Give TableViews `folds={{ folded, onFold: setFolded }}` to keep an array of group names per reader and grouped column.
Supply `description(value)` in folds for a longer name or a message about a removed option. Add `bandsAs="tag"` for
choice colours. On TableView give the grouped column as `bandField`. The app keeps the array. Searching temporarily
shows matches. Server views need complete group counts. Hidden rows still contribute to totals and checked counts.

Tab reaches one heading. Up, Down, Home and End move between headings. Left folds, Right opens, and Space or Enter
toggles. A group's pager returns to its page when opened again.

## Diagrams

`actions` selects `open`, `full` and `code` in that order (all by default). With `actions={[]}` the row disappears. Without Open, Tab to the drawing and press Enter or Space.

`<DiagramView diagram={company} wrap opensAt="director" />` tries two lines when the drawing is wider than
its column. A box splits at the space that makes its longer line shortest, provided the box saves at least a
line's height in width. Only a narrower drawing is kept. Arrow labels stay on one line. Open and Full screen
keep the same breaks. Without `wrap`, all labels stay on one line.

`opensAt` names a node by id. A scrolling drawing centres it as far as the edges allow, including when its
column changes, until the reader scrolls sideways. An absent or unknown id leaves the scroll position alone.
