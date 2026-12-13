# What is queued in moon glass

The work asked of moon glass and not yet landed, in the order it is to be done, for whoever takes it up next. Each
item says its number in the list it came from and who asked. Every version keeps the discipline in `AGENTS.md`:
`./check`, its own browser check and a baseline looked at, every shot check in three copies at once, the other checks,
demo entries, a decision entry, `docs/parts.md` and the changelog. Versions stay below 1.0.

## Landed but not yet run in full

- None at the hand-off: 0.46.0 (compact prose, a page's contents, the app's marks, and the type tokens of gaps 18 and
  24) was run whole before it landed.

## Next, in order

1. **The look's text and controls, as tokens** (Mythwright client worker; first, as 0.46.0's type tokens were):
   **30** a line-height token for the look's text (Mythwright is 1.45 everywhere; the kit's root is the font's normal);
   **31** `.mg-button` at the look's control height, set by a token (it is a fixed 34 px; Mythwright's is 28 px, a red
   measurement in the client's side-by-side check). Keep the kit's pixels at the defaults where it can, and re-baseline
   only the shots meant to change.
2. **The outline, one version** (it touches one part twice; Mythwright's and ArgoFab's needs both stay working):
   - from the Mythwright client worker: **11** a panel head (a title, icon tools for collapse, expand, new folder, + and
     fold, then a search box with keys; in place of the outline's caps label and its Expand all / Collapse all words,
     as an option); **12** lines as Mythwright draws them (boxed folds ⊞ ⊟ with tree lines, an icon per line the app
     gives in place of the square dot, group names in bold);
   - from the ArgoFab worker (its step rail onto `Outline`): ← and → on a leaf left to the page (`sideKeys:
     'branches'`); the keyboard's cursor followed from outside (`cursor` and `onCursor`, or following focus); several
     states per line (`state` as a list, or `classes`); a `note` for screen readers and a visible `tag`; action lines
     (`kind: 'action'`, a quiet button with its key, running a command, skipped by open and recents); `current` as the
     autofocus target; `branchClick: 'toggle'`; branch lines drawn as section headings with the count at the right.
3. **The board** (Mythwright client worker): **21** columns as Mythwright draws them (no box round a column, the
   columns sharing the width, a sentence under a column's name from the app, a column's letter shown only after `m`);
   **22** a card's height set by its face, measured, the windowing still working (the fixed 76 px cuts a title to one
   line); **23** a board's head and views (its name and count of cards, view tabs, tools as icons), shared with the page
   head (`PageHead`, 0.44.0) where it can be.
4. **16** the composer's folding toolbar, drawn flush (Mythwright client worker; inventory row 5).
5. **MessageList** (Mythwright client worker): windowed, older messages fetched on scroll up, merged by id as they
   come, grouped by author within minutes, day dividers, a "new since you last read" line, a thread beside it, words
   by `Prose` (`compact`, `marks`), arrows between messages and Enter for the thread, a source whose changes answer
   by a promise and may be refused in a sentence.
6. **EmojiPicker and Reactions** (Mythwright client worker): searchable by name, recent first, the app's own emoji
   from the source (a name and a picture); reactions as chips with counts and who, one's own lit; a toggle answered
   later and maybe refused.
7. **A sign-in page part** (Mythwright client worker): a factory's sign-in screen, a one-time link, a refusal as a
   sentence, plain, square corners.
8. **How a canvas mixes HTML frames and GPU-drawn layers** (the coordinator): a small prototype of each, under
   `experiments/canvas-mix/`: (a) separate planes, HTML in one and the GPU in another, no interleaving; (b) a `<canvas>`
   for each GPU layer inside the HTML, interleaved by z-order, under the cap on contexts a page has; (c) one WebGPU
   device drawing into many canvases, interleaved with no cap, and what the WebGL2 rung can do; (d) a frame either web
   or art, never mixed. Measure each on pan and zoom with 50 frames, where the context cap bites in each engine, one
   selection, snapping and undo across both kinds, exporting a mixed frame, and the WebGL2 and 2D rungs. Written up with
   figures and a recommendation in `docs/canvas-mix.md`; `FrameCanvas` follows from it. Headless only.
9. **`FrameCanvas`** (decision 0068, the owner's word): frames as HTML on an endless board, pan and zoom, selection,
   moves, resizing, snapping with guides and rulers, a layers outline and an inspector, every change answered by the
   app. Mythwright's Design page as it looks today is the bar.

Also from the client's start page (Mythwright client worker), after the board: **27** the search of everything placed
in a page, not only as a dialog; **28** a boxed panel (a head, then rows, each a badge, a bold title over its words and
a button at the right); **29** a status badge (a word with a dot on a soft ground, in a tone: good, warn, error,
neutral). Gaps 25 and 26 (an avatar's initials and the switcher's tile, given by the app) and 18 and 24 (prose's and an
outline's type as tokens) are in 0.46.0.

Not to start until the coordinator says: forum parts (votes, post cards, polls, templates).

## How the last versions were landed

Each version was built in a tree of its own (the index checked out to a scratch folder, its files copied in, built
with `MOONGLASS_NODE_MODULES` pointing at Mythwright's client's modules, served on a port of its own), its checks run
there with the address given, and its files staged from that tree into the index. It keeps one version's changes from
another's when several are in hand at once.
