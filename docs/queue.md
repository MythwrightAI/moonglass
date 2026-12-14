# What is queued in moon glass

Kept in step with the factory board of project moonglass; the cards are the list, this file the detail.

The work asked of moon glass and not yet landed, in the order it is to be done, for whoever takes it up next. Each
item says its number in the list it came from and who asked. Every version keeps the discipline in `AGENTS.md`:
`./check`, its own browser check and a baseline looked at, every shot check in three copies at once, the other checks,
demo entries, a decision entry, `docs/parts.md` and the changelog. Versions stay below 1.0.

## Landed but not yet run in full

- Nothing. 0.62.0 was run whole (its one fault fixed in 0.62.1), 0.63.0 whole, and 0.66.0 whole (2ae23ad's tree: every
  shot check in three copies, the others once, all passed), which holds 0.64.0 and 0.65.0 too.
- `test/remount.mjs` failed in one copy of three twice on 0.63.0's tree (machine load 7 to 11): the 2D canvas rung's
  device had in 1,030 and 1,241 ms where the check allows 1,000 (usually 20 to 30 ms). It passed in all three on 0.62.0
  and on 0.66.0, and nothing since 0.62.0 touches the backdrop. Crowd it (six copies, twice) before calling it the
  machine's.

## Next, in order

1. **Heads and tables** (Mythwright client worker): done; 35, 36, 23 and 45 in 0.50.0, 37 and 41 in 0.51.0, 38 and 39
   in 0.52.0 with 49 (the side peek's tokens) and 50 (`ViewTabs`' end).
2. **16** the composer's folding toolbar, drawn flush: in 0.55.0.
3. **Small, ahead of MessageList** (Mythwright client worker): done; 52, 53 and 55 in 0.56.0; 54, 56, 59 (asked by the
   coordinator from the client's pipelines page), 43, 44, 57 and 58 in 0.57.0.
   In 0.59.0, right after MessageList's version, since it shifts every page: **61** the frame's measures (the client): the
   rail is 52 px wide where Mythwright's is 44, and the dock's edge between the side group and the main group takes 8 px
   of room, so every page's column starts 17 px further right and ends 9 px short. The rail's width a token, and the edge
   between groups thin (0 to 1 px of room, a wider grab area for resizing that takes no layout room); defaults stay.
   With it, in 0.59.0, **62** small type gaps (the client): `PageHead`'s quiet words ("Edited …") on an 18 px line, not 14; menu
   lines with room for a second, faint line of words under them, and a quiet heading (Mythwright's Follow menu).
   **63** (the client's pipelines page): `TableViews` tells the app which view is shown (`onViewChange`, or the view
   passed to `foot`), so a grid's foot can count what that view holds. **64**: `TableViews`' New may be a menu, the app
   giving what the page can make, opened by the keys too. And, unnumbered: a grid's row opens by Enter or a double press
   (`onOpen`), as cards, lists and the calendar do, so an app needs no cell hook for it.
   **68** (the client): a grid's `rowTools` pinned at the right under a head, an Actions column that stays in sight as a
   wide grid scrolls sideways, rather than past the columns.
   **60** a settings-lines list (the client), as Mythwright's Settings and Details panels: label and value lines with
   actions, grouped (`PropertyView` with buttons under it stands in for now).
4. **MessageList** (Mythwright client worker): in 0.58.0. It was asked as: windowed, older messages fetched on scroll up, merged by id as they
   come, grouped by author within minutes, day dividers, a "new since you last read" line, a thread beside it, words
   by `Prose` (`compact`, `marks`), arrows between messages and Enter for the thread, a source whose changes answer
   by a promise and may be refused in a sentence.
   **42** the log view: in 0.60.0 (`LogView`, decision 0084), with **46** and **48** (`StepRow`, `RunGraph`, 0085) and
   gaps 70 (MessageList's `parts`, `initials`, `reveal`), 71 (one line where panels meet) and 72 (GraphCanvas's
   `onChoose`). **47** in 0.61.0 (`ValueView`, `ValueDiff`, 0086) with gaps 74 (Segmented's `counts`), 75 (a menu line's face and
   wrap, a column's button marked) and 76 (`ChoiceCards`); faults 77 and 79 in 0.60.1. **67** and the
   diff view (inventory 21, gap 73) in 0.62.0 (`CodeView`, `DiffView`, 0087). **65** in 0.64.0 (`GraphCanvas`'s options and
   `graphIn3d`, 0088).
   As it was asked: beside it, with the same windowed following (**42**, Mythwright client worker): a log view that follows a stream,
   lines appended as they come and the view kept to its foot unless the person has scrolled up; windowed, so a long
   log stays fast; monospace, a line's time and level shown quietly; search within it and Copy; an app's source, read
   from what is kept first, then followed.
   After the log view, from the client's runs (Mythwright client worker): **46** a row of steps drawn as boxes with
   arrows between them, each lit by its step's state (waiting, running, done, failed), a press choosing that step, and
   the keys along them; **47** a value shown raw or as a tree (JSON as formatted text, or a tree that folds, with its
   types, Copy and a search; a large value windowed); **48** a graph laid out left to right in the order it ran, a
   layered layout beside `GraphCanvas`'s force layout, each node its mark, name, action and time, with the list beside
   it, choosing in one choosing in the other.
   After 46 to 48, **65** (the client's graph page; see the client's `beside-graph` shot and Mythwright's graph view):
   `GraphCanvas` options to draw it as Mythwright's graph, defaults kept: the app's own head row with the kit's tools row
   hidden; a boxed stage with a status line at its foot; nodes as round dots sized by their links, titles under them; the
   force layout's settings as options, for a tighter one; and 3D through the three module, as Mythwright's 2D/3D switch.
   **67** (the client), with the diff view below, which may share its line drawing: a code view and editor, text
   coloured by language, line numbers, find, editing with undo, read-only or editable, windowed for a long file. No
   outside editor library: if one seems needed, say so and stop, since fetching one needs the owner's word.
   Then a diff view (inventory 21, Mythwright client worker), for History's "What it changed" and later git and review:
   two texts the app gives, side by side or in one column, the words changed marked within a line, unchanged runs
   folded, windowed for a long file, and keys to the next and previous change. A value diff (two JSON values as a tree,
   the changes marked) comes with 47.
5. **EmojiPicker and Reactions** (Mythwright client worker): searchable by name, recent first, the app's own emoji
   from the source (a name and a picture); reactions as chips with counts and who, one's own lit; a toggle answered
   later and maybe refused.
6. **A sign-in page part** (Mythwright client worker): a factory's sign-in screen, a one-time link, a refusal as a
   sentence, plain, square corners.
7. **How a canvas mixes HTML frames and GPU-drawn layers** (the coordinator): a small prototype of each, under
   `experiments/canvas-mix/`: (a) separate planes, HTML in one and the GPU in another, no interleaving; (b) a `<canvas>`
   for each GPU layer inside the HTML, interleaved by z-order, under the cap on contexts a page has; (c) one WebGPU
   device drawing into many canvases, interleaved with no cap, and what the WebGL2 rung can do; (d) a frame either web
   or art, never mixed. Measure each on pan and zoom with 50 frames, where the context cap bites in each engine, one
   selection, snapping and undo across both kinds, exporting a mixed frame, and the WebGL2 and 2D rungs. Written up with
   figures and a recommendation in `docs/canvas-mix.md`; `FrameCanvas` follows from it. Headless only.
8. **`FrameCanvas`** (decision 0068, the owner's word): frames as HTML on an endless board, pan and zoom, selection,
   moves, resizing, snapping with guides and rulers, a layers outline and an inspector, every change answered by the
   app. Mythwright's Design page as it looks today is the bar.

From the client's start page and pages (Mythwright client worker): 27, 28 and 29 are in 0.53.0 with 51 (a tag's tones),
and 32, 33 and 34 in 0.54.0. Gaps 25 and 26 (an avatar's initials and the switcher's tile, given by the app) and 18 and 24 (prose's and an
outline's type as tokens) are in 0.46.0.

From the client's side by side at 0.49.0 (Mythwright client worker): 43, 44 and 45 are in 0.50.0 and 0.57.0.

Not to start until the coordinator says: forum parts (votes, post cards, polls, templates).

From ArgoFab (the coordinator, 2026-12-13), four small `Outline` asks it works round today, to batch with item 7 or
with the size tokens: **(a)** a node's `mark` drawn but not read out (decorative), its `note` saying what it means;
**(b)** an option of no indent by depth, every line on one left edge; **(c)** the words of the dot on a folded heading
given by the app, in place of the kit's "The current one is inside"; **(d)** as options, the keyboard's line left
unfilled (the focus ring alone), and a `tag` in the accent.

Near the tokens, from ArgoFab's hand-back (still open): a size token that takes a length written in CSS (`clamp(18px, 3vw, 40px)`
for `page-margin`), checked for safety as every value is; the display type's constant as a token is in 0.47.0
(`display-base`).

Done in 0.65.0 (decision 0089), as they were asked. From the client's Measurements (Mythwright client worker, 2026-12-13): **78** a table with grouped heads, a head row
spanning columns over their own heads; **80** a stat tile on the panel's ground, as an option; **81** a trend chart as
Mythwright's Measurements draws it (with 66 and 69, the charts batch); **82** a table of figures, numbers right-aligned
with an optional inline bar for each value's share. (79, views given later, is fixed in 0.60.1.)

Done in 0.65.0. From the client's charts (with the charts work): **66** a `Plot` option for Mythwright's days chart: the full width,
viewers as dots over bars, ticks in whole numbers. With it, gap **69**: Plot's width follows its box, labels thinned
when crowded, a time scatter offered, and a row of settings able to sit over the chart.

From the client's Requests page and Repo (Mythwright client worker, 2026-12-13; to batch, none urgent): **85**
`PageHead`'s top-row timing: Mythwright's API title sits in a 44 px top row where the compact head puts everything 7 px
lower, and a peek's title is 4 px lower than Mythwright's. **86** a method mark: tone ink on the quiet ground, 15 px tall
(a `Pill`'s tinted ground is 18 px). **87** inputs 32 px tall with 5/8 padding (the kit's are 32.8 with 6/9), button words
at 400, a quiet ghost button. **88** a field's label beside its box, and `FieldGroup`'s padding as a token. **89** an
`Outline` head as crumbs at 13 px/700, right-aligned columns (size, modified) in its lines, head actions wrapping under
the title. **90** a README drawn as the published page.

## Notes for whoever is next

- Next, in the coordinator's order (2026-12-13): the charts batch and 78 are in 0.65.0 (`Plot`'s options,
  `FigureTable`, 0089), and 63 and 64 in 0.66.0; then the small items (60, a grid row opened by Enter or a double press, 68, ArgoFab's Outline asks (a) to
  (d), CSS lengths in size tokens), then EmojiPicker with Reactions and the sign-in part, then canvas-mix and
  FrameCanvas. Forum parts wait for the owner's word.
- A part with an optional heavy look (three) takes a painter the app hands it, as `GraphCanvas`'s `deep` takes the
  three module's `graphIn3d` (0088): the core never imports three.
- A browser check that reads where a graph drew things reads the surface's `data-view` and the places `onSettled`
  told (`test/atlas.mjs`).
- A windowed list of rows of one height: `windowOf` and an absolutely placed row each (`values.tsx`, `diff.tsx`,
  `code.tsx`); rows of their own heights: `laidOut`, `messagesInSight`, `keptAt` from `core/messages.ts` (`logs.tsx`).
- A box with padding that follows its foot reads the foot from `scrollHeight - clientHeight`, never the space's
  height: the padding is in the scroll height (the log view missed its foot by 20 px until it did).
- Something pressable inside a `ZoomArea` (or anything `navigate` hears) stops its own `pointerdown`, or the surface
  takes the press as a pan's start and the click never comes (the run canvas's tools).

- A list laid out by arithmetic takes room of other heights through `spaced` (`src/core/windowed.ts`): a room under a
  row, or less than none for a shorter one. Reach for it before measuring rows one by one.
- `demo/demo.css` is near the 1,000-line limit: a new page's styles go in a file of their own beside it (`demo/start.css`,
  imported by `demo.css`).
- A field whose value the app may change and a person types in: write the app's value in only as it changes, never in
  an effect run as it is first drawn (on a loaded page that effect comes after the first keys; `TitleField`, 0.52.0).
- A check typing into something just opened waits for it to have the keyboard first (decision 0050).
- A heavy browser run (a full suite, or a check in three copies) goes under the shared lock, one on the machine at a
  time: `flock -o <the workspace lock> <the capped runner> <command>` (paths kept outside this repository). `-o` closes
  the lock for what runs; start a release tree's server outside the locked command, or it holds the lock as long as it
  serves.
- A copy of the working repository for a tree of one's own leaves out every `target/` (experiments' builds are hundreds
  of megabytes; one filled the scratch space mid-suite on 2026-12-13); `git archive` of a commit has none.
- Preact takes `key` for itself: a part's option is never called `key` (`Plot`'s is `legend`).
- A check reading what an effect told the app waits for it (`waitForFunction`): effects run after the frame is drawn.
- Never copy the repository into a release tree with deletions after a check there accepted a new baseline: copy the
  baseline back first, or the new shot is lost.

## How the last versions were landed

Each version was built in a tree of its own (the index checked out to a scratch folder, its files copied in, built
with `MOONGLASS_NODE_MODULES` pointing at Mythwright's client's modules, served on a port of its own), its checks run
there with the address given, and its files staged from that tree into the index. It keeps one version's changes from
another's when several are in hand at once.
