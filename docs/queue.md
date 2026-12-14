# What is queued in moon glass

The work asked of moon glass and not yet landed, in the order it is to be done, for whoever takes it up next. Each
item says its number in the list it came from and who asked. Every version keeps the discipline in `AGENTS.md`:
`./check`, its own browser check and a baseline looked at, every shot check in three copies at once, the other checks,
demo entries, a decision entry, `docs/parts.md` and the changelog. Versions stay below 1.0.

## Landed but not yet run in full

- None: 0.50.0 to 0.59.0 were each run whole (every shot check in three copies, and the others).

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
   Beside it, with the same windowed following (**42**, Mythwright client worker): a log view that follows a stream,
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

Near the tokens, from ArgoFab's hand-back: a size token that takes a length written in CSS (`clamp(18px, 3vw, 40px)`
for `page-margin`), checked for safety as every value is; the display type's constant as a token is in 0.47.0
(`display-base`).

From the client's charts (with the charts work): **66** a `Plot` option for Mythwright's days chart: the full width,
viewers as dots over bars, ticks in whole numbers.

## Notes for whoever is next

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
- Never copy the repository into a release tree with deletions after a check there accepted a new baseline: copy the
  baseline back first, or the new shot is lost.

## How the last versions were landed

Each version was built in a tree of its own (the index checked out to a scratch folder, its files copied in, built
with `MOONGLASS_NODE_MODULES` pointing at Mythwright's client's modules, served on a port of its own), its checks run
there with the address given, and its files staged from that tree into the index. It keeps one version's changes from
another's when several are in hand at once.
