# What is queued in moon glass

The work asked of moon glass and not yet landed, in the order it is to be done, for whoever takes it up next. Each
item says its number in the list it came from and who asked. Every version keeps the discipline in `AGENTS.md`:
`./check`, its own browser check and a baseline looked at, every shot check in three copies at once, the other checks,
demo entries, a decision entry, `docs/parts.md` and the changelog. Versions stay below 1.0.

## Landed but not yet run in full

- None: 0.50.0 was run whole (every shot check in three copies, and the others).

## Next, in order

1. **Heads and tables** (Mythwright client worker; 35, 36 and 23 are in 0.50.0, with 45): **37** the table's grid as
   an option (no row-number column; a field's head with its kind's icon, in normal case at 12.5 px, today 11 px
   capitals; the first field bold; columns filling the width with "+" at the end; rows of 34 px, today 28, the cells on
   the text's line height of gap 30; a foot with "+ New <thing>" and the count).
   And from the client's forms: **38** `TableViews` holding a view the app draws (a view kind whose body the app gives,
   a form, among the tabs like any other with its own icon); **39** `Field` as a form draws it, as an option (the label
   at weight 600 in the text's ink; a required mark the kit draws, not words passed in; help above the control at
   13 px; a box of several lines at 64 px; a title edited in place, drawn as words with no box until it has the
   keyboard).
   **41** a list in columns as Mythwright draws it, with 37 (no number column; band heads in capitals with the count
   set apart; the name bold in the link's ink; a dot cell; a menu at the line's end; lines of 36 px, where the table
   draws 28).
2. **16** the composer's folding toolbar, drawn flush (Mythwright client worker; inventory row 5).
3. **MessageList** (Mythwright client worker): windowed, older messages fetched on scroll up, merged by id as they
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
4. **EmojiPicker and Reactions** (Mythwright client worker): searchable by name, recent first, the app's own emoji
   from the source (a name and a picture); reactions as chips with counts and who, one's own lit; a toggle answered
   later and maybe refused.
5. **A sign-in page part** (Mythwright client worker): a factory's sign-in screen, a one-time link, a refusal as a
   sentence, plain, square corners.
6. **How a canvas mixes HTML frames and GPU-drawn layers** (the coordinator): a small prototype of each, under
   `experiments/canvas-mix/`: (a) separate planes, HTML in one and the GPU in another, no interleaving; (b) a `<canvas>`
   for each GPU layer inside the HTML, interleaved by z-order, under the cap on contexts a page has; (c) one WebGPU
   device drawing into many canvases, interleaved with no cap, and what the WebGL2 rung can do; (d) a frame either web
   or art, never mixed. Measure each on pan and zoom with 50 frames, where the context cap bites in each engine, one
   selection, snapping and undo across both kinds, exporting a mixed frame, and the WebGL2 and 2D rungs. Written up with
   figures and a recommendation in `docs/canvas-mix.md`; `FrameCanvas` follows from it. Headless only.
7. **`FrameCanvas`** (decision 0068, the owner's word): frames as HTML on an endless board, pan and zoom, selection,
   moves, resizing, snapping with guides and rulers, a layers outline and an inspector, every change answered by the
   app. Mythwright's Design page as it looks today is the bar.

Also from the client's start page (Mythwright client worker), after the board: **27** the search of everything placed
in a page, not only as a dialog; **28** a boxed panel (a head, then rows, each a badge, a bold title over its words and
a button at the right); **29** a status badge (a word with a dot on a soft ground, in a tone: good, warn, error,
neutral). Then three more from the same worker's side by side, after 27 to 29 (33 early, as a theming job): **32** a
page's top row (where it is, as a path, then the title; at the right its icon, a Design button, the link and a gear),
shared with `PageHead` where it fits; **33** prose's page type as a look sets it, by tokens or a page variant and never
by the app's CSS, measured against Mythwright's words at 15 px on 1.68: h2 1.45 times the words, weight 700, no rule
under it; h3 1.18 times, faint ink, capitals; 10.5 px after a paragraph and 3 px after a list item; code blocks at the
words' size, their language head and Copy each optional; tables the full width at 0.94 times, row lines only; links in
the words' colour, underlined; the Contents title 11.5 px with its lines in dim ink; the defaults as they are; **34**
a sub-page's block in prose (a line with the page's icon and title that opens it) and a "+ New page" line the app
handles. Gaps 25 and 26 (an avatar's initials and the switcher's tile, given by the app) and 18 and 24 (prose's and an
outline's type as tokens) are in 0.46.0.

From the client's side by side at 0.49.0 (Mythwright client worker): **43** an outline's head and lines as options or
tokens (the head's title 14 px at 700, today 13 px at 600; its tools 24 px tall, today 22; a line 27 px tall, today
28, and a member's line 26 px with 12.5 px words; a `tag` drawn as faint words after the name rather than a boxed tag
at the right; the search's keys at 11 px; the keyboard's line not marked while the panel has no focus); **44** a board's
open columns by tokens, the defaults kept (a column's count at the head's right end at 13 px and 650, today after the
name at 11 px; the head's padding 10, 12 and 6; a card's padding 9 by 10 with a gap of 7, today 7 by 9 and 6); **45**
the line heights of Prose's code and table cells as tokens (Mythwright's 1.5 and 1.4): in 0.50.0.

Not to start until the coordinator says: forum parts (votes, post cards, polls, templates).

Near the tokens, from ArgoFab's hand-back: a size token that takes a length written in CSS (`clamp(18px, 3vw, 40px)`
for `page-margin`), checked for safety as every value is; the display type's constant as a token is in 0.47.0
(`display-base`).

## How the last versions were landed

Each version was built in a tree of its own (the index checked out to a scratch folder, its files copied in, built
with `MOONGLASS_NODE_MODULES` pointing at Mythwright's client's modules, served on a port of its own), its checks run
there with the address given, and its files staged from that tree into the index. It keeps one version's changes from
another's when several are in hand at once.
