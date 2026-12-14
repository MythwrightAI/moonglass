# What is queued in moon glass

The work asked of moon glass and not yet landed, in the order it is to be done, for whoever takes it up next. Each
item says its number in the list it came from and who asked. Every version keeps the discipline in `AGENTS.md`:
`./check`, its own browser check and a baseline looked at, every shot check in three copies at once, the other checks,
demo entries, a decision entry, `docs/parts.md` and the changelog. Versions stay below 1.0.

## Landed but not yet run in full

- None: 0.50.0 to 0.56.0 were each run whole (every shot check in three copies, and the others).

## Next, in order

1. **Heads and tables** (Mythwright client worker): done; 35, 36, 23 and 45 in 0.50.0, 37 and 41 in 0.51.0, 38 and 39
   in 0.52.0 with 49 (the side peek's tokens) and 50 (`ViewTabs`' end).
2. **16** the composer's folding toolbar, drawn flush: in 0.55.0.
3. **Small, ahead of MessageList** (Mythwright client worker): 52, 53 and 55 are in 0.56.0. Left: **54** room under a
   list's band head for the app's own rows (Mythwright's team rows under each project's band, above its agents; the
   list is windowed by arithmetic, so the rows' height must be known, as two-line rows are measured); **43** and **44**,
   below; **56** a narrow table as cards (from the client's environments page): below a width the app sets, or by the
   container's own width, each row a card of its fields (each field's name as a label, its value beside it), the keys
   and the windowing still working, as Mythwright's table does when a side peek narrows it.
   Then **58** (early, of the family of 33 and 45): prose's room round its blocks in a page as tokens, the defaults as
   today: about 30 px above a second heading (Prose has about 16), a quote boxed with room inside, code on a grey ground
   with no border, a table's rules in the text's ink, and the mark before a link that leaves offered as a small circle
   beside the arrow; and **57** the settings page: a section's main action at the right of its title (Secrets › Add a
   secret), and sections grouped under headings with icons.
4. **MessageList** (Mythwright client worker): windowed, older messages fetched on scroll up, merged by id as they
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

From the client's side by side at 0.49.0 (Mythwright client worker): **43** an outline's head and lines as options or
tokens (the head's title 14 px at 700, today 13 px at 600; its tools 24 px tall, today 22; a line 27 px tall, today
28, and a member's line 26 px with 12.5 px words; a `tag` drawn as faint words after the name rather than a boxed tag
at the right; the search's keys at 11 px; the keyboard's line not marked while the panel has no focus); **44** a board's
open columns by tokens, the defaults kept (a column's count at the head's right end at 13 px and 650, today after the
name at 11 px; the head's padding 10, 12 and 6; a card's padding 9 by 10 with a gap of 7, today 7 by 9 and 6; and a
menu beside a column's name, filled by the app through `app.menus`: the bot's rules, what is said of the column, its
own filter and sort); **45**
the line heights of Prose's code and table cells as tokens (Mythwright's 1.5 and 1.4): in 0.50.0.

Not to start until the coordinator says: forum parts (votes, post cards, polls, templates).

Near the tokens, from ArgoFab's hand-back: a size token that takes a length written in CSS (`clamp(18px, 3vw, 40px)`
for `page-margin`), checked for safety as every value is; the display type's constant as a token is in 0.47.0
(`display-base`).

## Notes for whoever is next

- **43** and **44** are small and token-shaped; they may ride with the next version, as 45, 49, 50 and 51 did.
- `demo/demo.css` is near the 1,000-line limit: a new page's styles go in a file of their own beside it (`demo/start.css`,
  imported by `demo.css`).
- A field whose value the app may change and a person types in: write the app's value in only as it changes, never in
  an effect run as it is first drawn (on a loaded page that effect comes after the first keys; `TitleField`, 0.52.0).
- A check typing into something just opened waits for it to have the keyboard first (decision 0050).
- A heavy browser run (a full suite, or a check in three copies) goes under the shared lock, one on the machine at a
  time: `flock /home/argrgic/mw-2/compare/target/browser-suite.lock /home/argrgic/mw-2/compare/target/capped.sh <command>`.

## How the last versions were landed

Each version was built in a tree of its own (the index checked out to a scratch folder, its files copied in, built
with `MOONGLASS_NODE_MODULES` pointing at Mythwright's client's modules, served on a port of its own), its checks run
there with the address given, and its files staged from that tree into the index. It keeps one version's changes from
another's when several are in hand at once.
