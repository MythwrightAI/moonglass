# moon glass: a guide for agents

How to work on this repository. It holds itself to the discipline Mythwright holds itself to; Mythwright's own
`AGENTS.md` (Part 2, in the application's repository) is the long form of every rule here. Read
[README.md](README.md) for what moon glass is, and the spec, the factory page @-topics-1272 (ArgoFab's),
*Settled*.

## The gate

```sh
./check               # every gate; it passes before work is called done
./check --fast        # the gates that build nothing
./check --no-desktop  # every gate but the window's, for a copy whose card leaves desktop/ alone
```

Python's standard library, git and node, with TypeScript from the repository's own `node_modules` as the README says.
It runs:

- **ledger**: every entry of `docs/decisions/` has the template's sections and a status of `accepted`, `proposed` or
  `superseded by` an entry that exists, and the README's index lists every entry with its status and date;
- **sizes**: a source file stays under 1,000 lines. Split before you add;
- **budget**: the last line of `docs/build-history.csv` within `build-budget.toml`. Nothing is measured yet, and the
  gate says so;
- **version**: the version is written once, in `package.json` (three numbers), and `CHANGELOG.md`'s newest heading says
  the same. Applications built on moon glass record the version they were checked with (ArgoFab's check fails on
  another), so a change they build on raises the version and says what changed at the top of the changelog. The
  version stays below 1.0 until the owner says otherwise (2026-12-12): after 0.9 come 0.10, 0.11 and on, and the gate
  refuses a major version of 1 or more; lifting it is a decision entry with the owner's word and removing that line;
- **types**: `tsc --noEmit` over `src/`, `demo/`, `examples/`, `starter/` and `test/`, strict;
- **outside**: `src/` and a page that uses it (`test/outside/`) typed as an app outside this repository types them: it knows a
  browser and has none of Node's types, so the kit's source may name nothing of Node's;
- **parts**: `docs/parts.json`, the list of every part that an agent searches (0180), is what the code says. A component
  exported from `src/preact/index.ts` has a line over its function saying what it is for, in the words a person would ask
  by, and is used once at the head of its file, in `docs/parts.md` or in the demo. `@panel` there says that it stands as a
  whole panel, `@also` gives everyday words for it, `@not` what it might be taken to do and does not, `@helper` that it is
  only a piece of other parts. Then `node scripts/parts.mjs` writes the list again; commit it;
- **tests**: `node --test test/*.test.ts`, the core's tests (node strips the types itself), the files that compile two
  at once beside the rest, with half the count each; as many compilers as the memory carries (`MOONGLASS_COMPILERS=2` asks for fewer), and one the
  system stops is run again with fewer beside it, which the gate's line counts (`scripts/atonce.mjs`);
- **notes**: every note in `updates/` run as `scripts/update.mjs` runs it, on lines kept from an app of 0.202.0: each finds its own
  lines and no other, and with all their lines put in at once nothing is left but what a person decides (0200);
- **options**: each option new since the commit `updates/alarms.json` names, and each changed default detected as described in `updates/README.md`, is answered
  there: does an app that does not give it get what it got before? `as before`, or the id of its note;
- **old app**: that commit's unit tests and demo on the source as it stands; one that fails is named there with its note;
- **window**: the desktop window's crate (`desktop/`): `cargo fmt --check`, clippy with every warning an error, and its
  tests, offline. Where there is no cargo, it says so and passes.

Several lanes work at once, each with a port of its own (`./serve --port 7793`, then the check given
`http://127.0.0.1:7793`); a check stops on a page not built from its own folder as it stands, unless `--any-page` (moonglass-387).

The browser is checked apart, since it needs one: `./serve`, then `node test/frames.mjs` (frames, tiers, keys,
navigation, the three.js view at rest), `node test/cells.mjs` (the demo's Parts table edited by the keys; where the keyboard is in grid iron, grey at every tier on the cell, its row and the lit line of each short list, a ticked row in the accent; switches in a row in grid iron, dark and light, turned at once by a press and
by Space, refused and put back, no row opened, one that may not be turned faint; the shots `cell-switches` and `cell-switches-light`),
`node test/duration.mjs` (duration cells, a unit deleted and asked about, sorting and totals, a filter and its chip, Esc back to the chip, a group
keeping its exact length, a colour rule and invalid lengths refused),
`node test/extensions.mjs` (an extension turned on, a file opened and saved
through it, against a stand-in, with every request off the machine refused), `node test/adapter.mjs` (WebGPU adapter facts on SwiftShader and misses without the flags, no server needed), `node test/effects.mjs` (the GPU
primitives on WebGPU, WebGL2 and the 2D canvas: the rung and its reason, the effect chain's pixel table on each, a
lost WebGL2 context rebuilt, the WebGL2 surface whole under a solid bar), `node test/presence.mjs` (appearing and leaving: each kind's phases, every way of
dismissing, the reduced and flat tiers and reduced motion), `node test/backdrop.mjs` (the backdrop layer's bubbles on
every rung, the tiers, reduced motion, a hidden tab and a window left, and what it costs at rest; `--shots` writes its
shots), `node test/flowers.mjs` (the flowers scene on every rung, its petals curved and fluttering (0176), the near ones kept off the content and the rest passing
behind it veiled, over 30 s no band round the question or the composer more than twice as dense as the rest, the tiers,
none with reduced motion, and the scene picker; `--shots` writes its shots), `node test/weather.mjs` (the snow and the rain on every rung: drawn, passing behind the content veiled, 30 frames a
second, flat off, reduced fewer, none with reduced motion, a hidden tab resting them, the scene picker and Settings, a
flake read out, the cost at rest beside the flowers; the shots `weather-snow`, `weather-rain` and `weather-snow-light`),
`node test/space.mjs` (empty space on every rung: a plain ground, stars veiled behind what is read with its words as
clear, 30 frames a second at no more than the snow's cost, a rush; what is sent turning it quiet, a mouse, flat, reduced,
a hidden tab, stars standing with reduced motion and drawn again as something changes, a light ground both ways;
pictures to `test/out/space/`; the shot `space-conversation`),
`node test/inspect.mjs` (a click on a bubble or a petal: the targeting display in the look's greys, its readout,
following, the dismissals, the composer keeping the keyboard, a control of each widget role over a bubble hearing
its press, the label off the content, RUPTURE, nothing on the reduced
tier; `--shots`), `node test/drawer.mjs` (the demo's and the starter's menus: opened and closed by key and pointer, the
keyboard's way in and back, Tab kept inside, a click on the scrim never falling through, instant with reduced motion,
solid at flat), `node test/tiers.mjs` (the tier key in six copies at once: auto settles without a flash of full, and
`t` holds), `node test/shared.mjs` (the first app in two windows and a panel opened alone, selection, edits, appearance and layout), `node test/templates.mjs` (each editor template's interactions by key and pointer, its menus, a panel's
key, the layout's round trip and the flat tier; `--shots` writes their shots), `node test/gallery.mjs` (the templates' gallery beside each template's own page at the gallery's three widths: a row's
cards as tall as each other, each picture filling its card, each group drawn where the page draws it to the pixel, and
the page at 800 and 420 px inside the window; the shot `templates-gallery-two`), `node test/sandboxed.mjs` (each
template exported as one file and run in a frame under ArgoFab's prototype policy: nothing fetched, storage refused,
keys and the layout messages working; it needs no server), `node test/answered.mjs` (ArgoFab's answer in many copies
at once: a hold, the next question just inside a bubble's room, a long frame; no bubble turns back or goes away, and
it fails where too few pages drew enough to judge), `node
test/composer.mjs` (the composer's field at a device ratio of 1.25 with lines of fractional height, never scrolling; its + and Send
round at rest, hovered and focused; Tab from the field to a Send with nothing to send, which gives the keyboard back; a hint
too long for a box 360 px wide on one line ending in "…", whole in its tip but never while somebody writes, wrapped where the empty box holds two lines; the
shot `composer-round`), `node test/remount.mjs` (the
backdrop put up again on every rung, three times, after calm and the flat tier, from inside a dialog, after a device lost
at once or one that cannot build the scene, and with no focus said: drawing again within a second each time),
`node test/resting.mjs` (a bubble and a petal resting against the content for 10 s while it is read a fraction off:
no chatter, no nudge), `node test/colorspace.mjs` (a GPU surface asking for the screen's colour space: display-p3 on WebGPU, WebGL2 and the 2D canvas on a screen made display-p3, as each context says it, and sRGB on a plain screen), `node test/onedevice.mjs` (six canvases over the page configured from one device on each rung, premultiplied so what lies under them shows, three unconfigured and configured again with their devices given back), `node test/messagefiles.mjs` (the Message files in grid iron: a picture drawn as itself 242 by 162, a file a chip 30 px tall at 12.5 px with its paper clip and Add to project… beside it, the picture opened in a plain viewer 620 px wide 12vh down over a line 28 px tall, Esc, Enter, Add to project… in the line, Tab going round inside the plain look; the shot `message-files`), `node test/writingto.mjs` (the Writing to in grid iron: whom a conversation is to as Mythwright's To, chips 24 px tall at 12.5 px, everyone else listed under the box 28 px a line with what each is faint at 11 px, ↓ and Enter, a press, Backspace and a ×; the shot `writing-to`), `node test/themes.mjs` (the Themes in grid iron: cards in their own colours on the dark page, 116.2 px tall with a bar of six dots and Use it a badge at 11 px, acts a button tall, a group under a heading at 12 px, one stop of Tab, → into the next group, Enter, End, Withdraw; the shot `theme-samples`), `node test/commentedlist.mjs` (the Spec, narrow in grid iron: the threads listed after the words under a rule and a heading at 14 px, a line each 28 px of its quote and count, a press holding the thread at the foot, Esc, Enter; the shot `commented-list`), `node test/systemswitches.mjs` (the Section switches in grid iron: each switch before its words at 12 px and 400 on a 24 px line, one refused faded and saying why, a checkbox before its words on a line of 17.4, a press, Space; the shot `system-switches`), `node test/sessions.mjs` (Sessions beside the chat and in a narrow drawer, local and cross-app search, opening with keys, rename, put away and New; the shots `session-list` and `session-drawer`), `node test/plainrows.mjs` (the Plain rows in grid iron: tokens a row 32 px with a 28 px value in its middle, variables a list of 28 px lines with no heads or rules, the name taking the room and the rest 8 px apart, Remove; the shot `plain-rows`), `node test/kit.mjs` (the tooltip, following its words as they change, the gliding Segmented, a dialog and the slide stage on the
demo; `--shots`), `node test/menus.mjs` (a tab's menu by pointer and keys, a toast with Undo, the page waiting, a
native title drawn by the kit), `node test/fields.mjs` (New order: each field and picker by keys and pointer, a
refusal under its field), `node test/sending.mjs` (Notes: offers after @ and /, faint sending, recall, a refusal's
words back, typing), `node test/board.mjs` (the orders' board: windowed columns, keys, moves refused, a drag and Esc; a
press on a card cut at an edge opening it with nothing scrolled, a key bringing its card whole into sight, one card always drawn for Tab to reach; the Lanes' open
columns and cards as tall as their face, still windowed; the shots `board-lanes` and `card-opened`),
`node test/views.mjs` (the Orders' views: rules, search, a column's menu, bands, drafts, rename and duplicate),
`node test/graph.mjs` (the supply graph: laid out in a worker then still, to the same places on the page, the arrows
along links, F, a click and a drag, Enter, kinds and search; `--measure` times 2,000 and 8,000 things),
`node test/graphsight.mjs` (a very large graph, 100,000 things of which an app hands over what is in sight: the view
told as it is moved by the keys, the wheel and a drag, everything in sight there once it rests, the pixels of handing
over all, blocks that stand for many opened, the chosen one away and back, a late answer, nothing at rest; it needs
`./build` and no server; `--measure` says the time of a frame, `--before` with everything drawn; the shot `graph-many`),
`node test/graphplaces.mjs` (a graph whose places the app gives, as boxes, on a page of its own: each thing where it was put,
one added moving neither the others nor the view, a box pressed to its corners, the arrows and a line pressed, an arrowhead
and a dashed line, a choice from the app glided to, a zoom across alone, no frame at rest and 5,000 things timed; it needs
`./build` and no server; the shots `graph-places`, `graph-places-light` and `graph-places-out`), `node test/graphtitles.mjs`
(titles of up to three lines in a graph's boxes, read from the pixels, and the arrows in an app's own order, on pages of their
own; it needs `./build` and no server, `--shots` writes one graph with one line and with three),
`node test/graphbeside.mjs` (boxes beside their places, on pages of their own, read from the pixels: the distance at three
zooms and across alone, dot and stem, pressing and pointing, lines from dot to dot, the fit, a graph handed over in part,
the arrows and F, an offset changed and in a glide, two picture sizes; it needs `./build` and no server, `--shots` writes
one graph with its boxes on their places and beside them), `node test/folds.mjs` (folding table groups, heading and row keys, range selection, searches, pages, printing and New), `node test/tablepages.mjs` (moonglass-227, decision 0215, numbered pages on Orders and Ledger views with ?pages, selection, groups and keys), `node test/rows.mjs` (rows chosen by pointer and keys, the bar's actions, a grouped view's numbers, a table that follows its end kept there
as a box under it is written in, with totals and a foot,
the Ledger read a page at a time), `node test/layouts.mjs` (the Orders as a gallery, a list and a calendar by keys and
pointer, a colour by a rule), `node test/tagcards.mjs` (cards with their choices, labels, people and links as tags: measured, wrapped and as
tall as the tallest beside them, each heard after its column, a link by Tab and Enter, 2,400 orders windowed, what is read kept still as
a card above is measured or the rows change; it needs `./build` and no server), `node test/comments.mjs` (the Spec's threads beside their words, folded, written with an
`@` offer, refused, resolved), `node test/attached.mjs` (the viewer over each kind of file, by keys and pointer, the
progress of each as it is sent, the composer's chip previewed, Tab and Shift+Tab going round inside the window with each
kind of file and the keyboard kept as → takes the picture away), `node test/charts.mjs` (panels by unit, a legend's
toggles, a tip, the labels walked by the keys, a zoom, stacked bars, a logarithmic scatter), `node test/hotkeys.mjs`
(a key changed by pressing it, a clash said, Put back, Export and Import, kept across a reload, F6 round the panes),
`node test/vim.mjs` (Vim mode turned on and off, Normal, Insert and Visual, operators, u and ., registers shared by the
boxes, Enter sending only in Insert, a search), `node test/search.mjs` (the palette's recently used, the search of
everything with filters offered and read, opened by Enter), `node test/outline.mjs` (the Pages outline: Expand and
Collapse all, Pinned and Recents, moves by Alt and the arrows and by a drag, columns, a panel folded with a slide),
`node test/motion.mjs` (the app's motion, `system`,
`on` and `off`, with the system's reduced motion emulated), `node test/glides.mjs` (the chosen one's mark gliding
in the tab strip, a dialog's sections and the view tabs, at once on first paint and with calm motion; the keyboard
drawn on the sections' mark and gliding with it by ↓, at once with reduced motion, a ring at flat), `node
test/pointers.mjs` (the hand over controls in the demo and starter, closed while carrying a tab or outline row),
`node test/focusglow.mjs` (keyboard focus as a glow: everything Tab reaches on the demo glowing or with a mark of its own,
none left as at rest, a shadow of its own kept with the glow; a plain ring at flat and in forced colours; a plain ring and no
blur round a canvas that draws, the glow round a picture's; the glow in a light look; a button pointed at with a soft light in the app's accent and no line, a primary one brighter alone), `node test/places.mjs` (the Dealers: a dealer and an order in the same tab under a breadcrumb, Back and Forward by keys
and the browser's, each place shown again as it was left, the question before unsaved notes go, an address opened,
two workspaces, and in place with a crumb opened apart),
`node test/tokens.mjs` (the layout tokens applied while the page runs: the column, the first line, ‹ and ›, the field's
gap, the display type, a slide's time, the lines of a long and a fitted text, a refusal, a whole look by Ctrl+Enter, the
backdrop's density, with no reload; the shot `tokens-layout`), `node test/words.mjs` (tokens of words: a line, a list
and a choice applied by the app and by the keys, each refused in a sentence with its last good value kept, the bubbles
page's backdrop chosen by its token; the shot `tokens-words`),
`node test/steps.mjs` (an outline the app keeps: its open branches folded once by the app and then the person's, no
tools or sections, each line's mark, count and state, a dot on a folded group holding the step now; the shot
`steps-outline`),
`node test/framed.mjs` (the framed stage's room: the first line under an element above or at a share of the window,
the foot held, ‹ and › between the first line and the foot, a page-wide foot and the page's margin, a fitted question
drawn anew, a grid's arrows kept from the stage, the display type's tokens; the shot `framed-stage`),
`node test/settings.mjs` (Help and settings as a page: the dialog's sections in its order, ↑ ↓ Home End along them,
each at its own address with Back and Forward, an address opened by itself, a section added later; the shot
`settings-page`), `node test/peek.mjs` (a tab's side peek: a dealer beside the list, an order a step of the peek's own trail, Alt and
the arrows along it, each tab its own, Esc giving the keyboard back, Ctrl+Enter as a tab, a close-only head's way
back, a way up where nothing came before, a width per opening, nothing scrolled to show it, the edge dragged and moved by keys, Esc and reset; the shots `peek-open`, `peek-narrow` and `peek-wide`),
`node test/inbox.mjs` (inbox lines: read on sight, the keys along and on a line, Save, Put away and Done with Undo, a
refusal, the list holding still while pointed at with what came counted; the shot `inbox-lines`),
`node test/looks.mjs` (Mythwright's looks from the palette, dark, light and as the system says, the look's words worn
through the tokens: a row's height laid out by number, the Ledger's window a thousand rows down, corners, letters,
the Help dialog's look settings; the shots `looks-rose-pine` and `looks-grid-iron-light`),
`node test/prose.mjs` (the Readme's Markdown: anchors, a link in the page followed without the address changing, a
link that would run and HTML kept as words, a picture resolved and one not, nothing fetched, the highlighter's marks,
Copy and a task by the keys, a footnote and back, its numbered contents with Hide, folded by an app too, a compact message with the app's
marks, a letter lower or higher in every look with no line moved; the shots `prose-readme`, `prose-code`, `prose-message`,
`prose-letters` and `prose-letters-light`),
`node test/published.mjs` (the Readme as its published page: the page's ground light and dark as the system says or
held, its room, column and type, code with no head, the page's accent, square corners or soft, by tokens; the shot
`prose-published`),
`node test/calendar.mjs` (the Deliveries' week: each at its time and side by side, a day's strip, the keys along the
days and into a day's rows, Alt and the arrows moving one, a Sunday refused, a drag landing on the quarter hour, one
taken back by Esc, a drop in a strip, the span by M, W and D; the shot `calendar-week`),
`node test/serverviews.mjs` (the Ledger views: a million rows whose views a stand-in server works out, the page asking
only for the count and the pages in sight, a filter and sort kept to, far down one page more, bands, words searched,
the server down said and back; the shot `serverviews`),
`node test/outlines.mjs` (the Workspace's head, icon tools and search with its keys, boxed folds and a tree's lines, the
app's icons, a tag as words, members as lesser lines, the measures as tokens; the Rail's cursor told, ← → left to the page, several states, a note, a tag, an action line by Enter and its
keys, a section opened by a click; every word typed found, nothing said where none is, the search of everything offered
and handed the words; the shots `outline-workspace` and `outline-rail`),
`node test/outlineseveral.mjs` (the Lessons: several lines chosen by Ctrl, Shift and their keys, Ctrl+A and Esc, on the second
grey and never the accent, moved together by Alt and the arrows and by a drag whose ghost counts them, the source told once,
one refused, a chosen line's menu for them all, Enter opening the one; the shot `outline-several`),
`node test/outlinedrop.mjs` (a line dragged lands where it is aimed, on a page of its own: the tree scrolling under a head that
stays, the outline and a box of the app’s scrolling, group heads, small lines and two rows, a wheel turned while holding,
over and under what is in sight, several carried, and a table’s sorts while their popover scrolls; the sentence a move is
refused with held in sight in each layout, put away by a press or a drag; it needs `./build` and no server),
`node test/hiddenlines.mjs` (the lines only a screen reader reads, low in a long page with scroll bars that take room: code with a
marked line, a plain list of values, page numbers, a list of steps, a moving picture, messages and a very low timeline, each giving the
panel and the page nothing to scroll to, moving nothing and read out as before; it needs `./build` and no server, `--shots <folder>`
writes code with a marked line),
`node test/lazy.mjs` (the Archive's lazy branches: a loading line then the months, asked once, a month in turn,
nothing asked again, a refusal in its place in the error ink and asked again by Enter; 135 lines opened at once on a page of
their own, drawn fewer than 12 times as they are answered, one late, one refused, the keyboard kept on its line, the outline
taken away meanwhile; the shot `lazy-outline`),
`node test/avatars.mjs` (the Handbook: a page head's title and buttons, the body scrolling under it, Follow by the keys,
a stack with "+4", avatars in sizes and shapes, the workspace switcher's menu by the keys; the shot `page-head`),
`node test/faces.mjs` (the Faces in grid iron, dark and light: a person's, an agent's and a bot's face told by its ground and after
its name, alone, in a stack where none is seen through, in a message at the size an app says and in a reply; each as a box in a list
of members, pressed anywhere and by Enter with the act in it its own; the shots `face-kinds` and `member-boxes`),
`node test/channellook.mjs` (the Channel look in grid iron, a channel and its thread as Mythwright's classic client draws them: 7 px
over and under what a message holds and 6 to the next whoever said it, faces 30 px, no Today over the first, "3 replies" over a
line, a table with no uprights, code in one ink, what may be done beside the name with Reply first, nothing moving as a message
is pointed at, Save filled, the emoji picker at its own button by a press and by Enter, a reaction's tip; the shot
`channel-look`),
`node test/liststates.mjs` (the List states in grid iron, dark and light: a side panel, a table, a gallery, a board, messages,
an inbox, a log and a menu held back, filled, emptied and refused: none empty before it is known, faint lines read out once, what
comes within a pixel of where they stood, none shown where it comes at once, why not with Try again by a press and by Enter; the
shots `lists-held`, `lists-here`, `lists-empty` and `lists-refused`, and each `-light`),
`node test/heads.mjs` (the Inspections' compact head: the title, the path above it, what is said beside it, quiet words
and icon buttons, going under the title where a narrow page leaves no room, Follow and the gear by the keys; its views as icons, + by layout, a layout from a tab's menu, Sort,
Filter, the magnifier's search and New; two tables' menus kept apart; the Lanes' board head; each kind of new view over what it is for; a lock after a view of one's own, and the view's menu with its signs, Copy link and Settings; the
shots `view-pointed`, `head-compact`, `view-kinds` and `view-menu`),
`node test/grids.mjs` (a table's looks: the Inspections' grid with no numbers, heads with their kind's icon, the first
field bold, the width filled, + at the end, a foot adding a row, one begun by the app far down and where a gallery has none, the keys still moving; the Crew's list with bands apart,
the name in the link's ink, the app's cell, rows of two lines as tall as they measure, the app's rows under a band, each
line's icon buttons and menu by pointer and keys; the shots `table-grid` and `table-list`),
`node test/forms.mjs` (the Inspections' Ask: a view the app draws among the tabs with its own icon, the rows' tools gone
while it shows, a form's title as words until it has the keyboard, kept, put back and refused, questions with the
label at 600, the kit's mark where one is to be answered, help above the control, a box of two lines, a row sent; the
shot `form-view`), `node test/start.mjs` (the Start: the search placed in the page, what it finds with its kind, title,
where and marks, ↓ and Enter, a filter by Tab, Esc; a boxed panel's head and lines, badges in their tones; tags from
their names and in the tones chosen; the shot `start-page`), `node test/pages.mjs` (the Guide: a page's top row, where
it is, its icon and title, staying as the page scrolls; its pages as blocks opened by pointer and keys, New page; the
row's inset, a third heading's weight and a mark before a link that leaves as tokens; the shot `page-top`),
`node test/toolbar.mjs` (the Guide's comment: the composer flush, its tools over the words, Bold by its key and a
press, a list begun, a narrow row folding under "…" offered by the keys, a comment sent; the shot `composer-tools`),
`node test/cards.mjs` (a narrow table as cards: the Crew, the Inspections and the Orders below the app's width of their
own room, a line a field said by its name, a menu at the corner, the heads out of sight, wide again as before, the keys
and editing, 2,400 orders still windowed; the shot `table-cards`),
`node test/messages.mjs` (the Channel: opened at the first unread message, counted and reached by key, at its end kept there as pictures load, only the lines in sight drawn, carried on, days and the
new line, older messages fetched with what is read kept still, the keys from message to message, a thread by Enter and
Esc, an action refused in a sentence, a message sent faint until it is, the app's initials and parts, a message
revealed, a link card the app draws, one's own message brought into sight from further up, one taller than the room come to the end seen from its top, the place kept at the very top as older ones come; the shots `message-unread` and `message-list`), `node test/logs.mjs` (the Run log: opened at its foot, monospace with times and
levels quiet, lines written followed and, read above, kept still and counted, earlier lines down to the start let go
of, a search by Ctrl+F with Enter and Shift+Enter, Copy, one row a line; the shot `log-view`), `node test/runs.mjs`
(the Run: the row of boxes lit by state with its keys, the graph in the order the run ran, a node and the list each
choosing in the others, the canvas fitted, panned and fitted again, a run laid out by its needs; the shot `run-views`),
`node test/values.mjs` (the Values: raw a row at a time, Tree by the switch with its keys and a press, a search opening
what it finds, Copy, a difference marked and folded; the shot `value-views`), `node test/changes.mjs` (the Changes:
a difference in one column and side by side, words marked, a fold opened, n and p; code coloured and numbered, a
search, edited with Tab and undo, a line too long fading where it is cut and its number never, after Esc Tab, Shift+Tab
and Enter past the box and back into it; the shot `changes-views`),
`node test/atlas.mjs` (the Atlas, a graph drawn as Mythwright's: the kit's tools hidden for the page's head, its filter
and kinds, the boxed stage and its status line, round dots sized by their links with titles under them, laid out tight, a
click, Enter and Esc, 3D through the three module with the arrows, its stage as Mythwright's (the stage's ground, titles
under the dots, no tier said, the app's mark at the foot), and back; its head as Mythwright's, the tools beside the title
and the kinds chips 26 px tall; the shot `graph-atlas`),
`node test/measures.mjs` (the charts batch on the Measures: tiles on the panel's ground, a trend with no head the box's
width, views as bars with viewers as dots, a chart following its box with its labels thinned, a scatter along a time
with settings over it, a table of figures with bars and grouped heads; the shot `chart-measures`),
`node test/trials.mjs` (charts batch 2 on the Trials: a chart filling its page, points coloured by a column, a scatter
along a time, its own bar measured as Mythwright's, a box zoomed, kept and let go, zoom by the keys and a level typed, a
pan, points chosen and copied as CSV, saved as a drawing and a picture, a log scale, the bar folded, bars zoomed by
whole places, a group said "not measured", a dialog as wide as the app gives it; the shot `chart-trials`),
`node test/workshops.mjs` (the Workshops: a grid's tools held at its right edge as it scrolls sideways, a row opened by
Enter and a double press, a workshop's settings as lines along the keys, a part opened in the list's place and back;
the columns fading before the held tools, and each cell the keys reach seen whole beside them; the shot `settings-lines`),
`node test/repo.mjs` (the Repository: a boxed panel headed by crumbs at its title's tokens, files' sizes and times in
columns of words, the Objectives as a flat rail: one left edge, marks drawn and not read, the app's words on a folded
heading's dot, the keyboard's line unfilled, a tag in the accent; the shot `outline-repo`),
`node test/requests.mjs` (the Requests: a title renamed at the head's size, methods as marks, a label beside its box,
a box, a button's words and a group's room by tokens, a ghost button, a group with no box under a heading, a compact
head's and a top row's title by tokens; the shot `requests-page`),
`node test/reactions.mjs` (the Reactions: chips with counts and who, the reader's own lit, turned at once, one refused
and put back with its sentence, the picker under its +, found by name with the recent first, its grid by the keys, Esc,
an app's own emoji as its picture; the shot `reactions-picker`),
`node test/signin.mjs` (the Sign in: a box on the bare ground measured as Mythwright's, the first field given the
keyboard, a wrong password refused in a sentence with what was written kept, the ways by the keys, an invitation
refused then let in, a spent link in the bar refused, the box by tokens; the shot `signin-page`),
`node test/viewparts.mjs` (a view's parts from the Inspections' gear: Property visibility counted as Mythwright's, a
property hidden, a filter's chip, a sort and a group; the Workshops' Rows written by: its menu as wide as the line, the
check at the right, by a press and the keys; the shot `line-choices`),
`node test/composerbar.mjs` (the Channel's composer as Mythwright's: its bar measured, underline by its key, the kind
of line by a press and the keys, the emoji from its button and by `:` and a name, the tools dropping under "…" in
Mythwright's order as it narrows and "…" by the keys, Widen with Enter and Ctrl+Enter, a second send beside Send, Send lit while nothing is written, every
tool in sight in a thread's width; the shots `composer-bar` and `composer-thread`),
`node test/commentedpage.mjs` (the Spec page: comments in the margin of a page drawn by Prose, their words found by
their quote and marked by highlights, a passage over two items, Comment on words chosen by the pointer, a press on marked
words, the page written again with a thread following its words and one standing under the rest, boxes where a browser
has no highlights; the shot `commented-page`),
`node test/properties.mjs` (the Properties: a choice's options measured as Mythwright's, moved by a drag and Alt and
the arrows, renamed, coloured with what it means, added, a removal refused; History's lines chosen by a box at their left
by a press and the keys; the shot `options-list`),
`node test/discussion.mjs` (the Discussion: replies as a tree measured as Mythwright's page discussion, what answered
the page over them and marked, a chain of seven folded past its third reply, the keys along the tree with → opening a
fold, a box under a reply by Enter, a refusal with the words kept, Esc, no reply deeper than eight, another marked, one
said on the page; the shots `reply-tree` and `reply-box`),
`node test/rules.mjs` (the Rules: a filter builder measured as Mythwright's, three boxes a rule, the orders kept
counted, the join by the keys, a rule and a group added with the keys in them, none deeper than three, a value refused,
a line removed with the keys in its place, the orders kept newest first by a column of times; the shot `filter-builder`),
`node test/writer.mjs` (the Writer: the `/` menu measured as Mythwright's under the caret's line, blocks found by the
words typed, a line turned by the keys and by a press, Esc leaving the words, the bar over chosen words measured, Bold
pressed, Alt+F10 into the bar and Esc back and away, a block's handle measured, + with the menu open, the grip carried,
pressed and stepped, another writer's caret and words; the shot `block-menu`),
`node test/barmenus.mjs` (the Writer's bar in grid iron: Text colour's menu measured as Mythwright's, a colour chosen
and said, Background by the keys, Turn into by Enter and Esc and by a press, Link's box made and left, a block's menu's
lines under its grip and Duplicate, the faces at the head; the shot `bar-menus`),
`node test/design.mjs` (the Design: a design canvas's marks measured as Mythwright's, a box pointed at and chosen with
its name and handles, carried onto an edge within six pixels with its guide and the room to its neighbours, resized from
a handle onto an edge, the arrows and Esc, the same on the screen at 200%, a row's box landing at a line; the shot
`canvas-marks`),
`node test/packages.mjs` (the Packages in grid iron: an outline line of two rows with its dot and an Install button at
its end, a page laid as a document, About's panel with its count, a project's tile, rows with their switches by a press
and the keys, each measured as Mythwright's; the shot `packages-parts`),
`node test/designside.mjs` (the Design's frame, layers, Insert and inspector measured as Mythwright's: the bar and
columns, a layer's line and level, chosen by a press and along the keys, Insert's tiles, a node's own fields under no heading, a field's label and box, a pair,
a swatch and a suffix, a width written, refused and put back by Esc, a choice, an opacity, an override and Reset, a box
put in, the columns stacked at a phone's width; the shot `canvas-frame`),
`node test/icons.mjs` (the Icons in grid iron: a page's icon over its title and the picker it opens measured as
Mythwright's, a tint and an icon by presses, one found by its words and chosen by Enter, an app's own emoji under Custom
by the keys, Remove, Add icon shown as the title is pointed at, Esc, a column's picker with Tab round it, 40 px cells
under a finger; the shot `icon-picker`),
`node test/library.mjs` (the Library in grid iron: a page's icon a button of its own in the Pages tree, measured as
Mythwright's, opening the picker under it with the page not opened, `i` on a line and Esc, a page read only; a column's
menu with Choose icon… over the kit's lines, the picker under the head, the icon drawn in the head and Remove; the shot
`library-icons`),
`node test/tools.mjs` (the Tools in grid iron: a tools panel's row of tabs measured as Mythwright's beside a channel, a
tab's × shown as it is pointed at, a tab taken away by its × and by Delete, + and the wheel, » folding it; the Docs'
group heads, a fold pressed anywhere and Enter, Add a document at the head's right, lines of two rows and their room; a
pinned page's marks before and after its name and Pinned counted; the shot `tools-docs`),
`node test/paneloutlines.mjs` (the Panel outlines in grid iron: what a group is for under its head, read out with it, put away as it
is folded by a press and by Enter, there where the group has nothing in it; an act in plain words at the head's right, its ground
only as it is pointed at; the line shown filled with the keyboard nowhere, on it and on another, pointed at, a channel, a page and a
project alike, dark and light; each group's head with the boxed mark, an empty one folding its words away; an open button on the third grey
with no frame; the shots `outline-words`, `outline-shown` and `open-button`),
`node test/tones.mjs` (the Tools' Board tab in grid iron: card types each a tone's mark beside its name measured as
Mythwright's, the nine swatches of New type's colour, one chosen by a press and by the arrows, Home and End, one stop of
Tab, a type made in it; the shot `tone-choice`),
`node test/designwhole.mjs` (the Design library: a canvas frame's Library and Site across the whole frame under its bar
with no layers or side, Canvas with its three columns, a switch by the keys, a phone's width; the shot `canvas-whole`),
`node test/transportfit.mjs` (playback in a flex row, a fitted box, the editors and a frame, narrowed and widened, with keys and dragging),
`node test/transporttouch.mjs` (playback under a finger on a phone's sizes: each control 44 px tall and whole in every place that
draws the bar, a scroll over the timeline telling nothing, a tap, a drag and a touch broken off, in a framed player too; `--shots`
writes pictures and a moving PNG),
`node test/stepword.mjs` (a step called by the app's word in the Simulation template, its menu, buttons, tips and notices, and as ever without one;
a notice's whole words by the pointer and by Tab, the notice held meanwhile),
`node test/simulation.mjs` (the Simulation template: played and paused, stepped on and back to the same measures, End
and Home, a seed replaying the same run and another not, a parameter changed and one refused, the Run menu, options, a
host's page playing it by its messages; the shots `template-simulation` and its flat one),
`node test/simwood.mjs` (the wood an app hands the Simulation template on its example page: its own model played, its
2D stage drawing the field at the stage's size and pixel ratio in the look's colours, nothing at rest, a step back
replaying to the same pixels, a choice beginning the run again, another look drawn, the stage said in words, and with
`?stage=3d` a three scene drawn as it steps and still after; the shot `template-simulation-wood`),
`node test/messaging.mjs` (the messaging template: one box on an empty page, gliding to the foot as the first words are sent and at
once with reduced motion; home, the list, a thread and back by the keys, a link to the message it came from, one thing opened at a
time and closed by Esc, × and Back, who is at work, a board, a question answered, the search to a card, the settings; a phone's
screens, each press a finger tall, a tapped message's acts in a row under its words and over none, one message's at a time, and the box over its keyboard; the shots `messaging-first`, `-app`, `-document`, `-settings` and
others, at 1280 and 400, dark and light; `--pictures` takes them alone),
`node test/messagingapp.mjs` (an app's own source in it, on its example page: none of the sample's words, a line and a card of its
own, comments beside a document, a message refused and one that may have arrived, a day far up a channel, a message's link, the
archive, nothing left once nobody is signed in, the line under the first screen's box with none, one and several things to press, and what a conversation is for read whole
where its line is cut short, and what was opened closed at three widths with the keyboard back on what it was opened from; a line of its own taller than the room come at home seen from its first words; how many things wait on the reader not
known, and then found out, wide and under a finger; the shots `messaging-own`, `messaging-quiet-two` and `messaging-about`),
`node test/messagingboard.mjs` (a board of the app's own kind in the messaging template's list, at 1280, 900 and 400 under a
finger: in the middle with its foot, a card opened and closed with the keyboard back on it, drawn anew or not, as it was
after another conversation, by an address, the search and F6, a kind nobody draws, the keyboard on each way to a board or
a channel, from the list at 400 by the keys too, back to a card that moved to the other column of the kit's board or of the app's own, signed out; the shots
`messaging-board-own` and `messaging-board-own-400`),
`node test/records.mjs` (the Records in grid iron: Open in a row's first cell as the row is pointed at, a row's
properties as Mythwright's details list measured, a value a box only while written in, a count refused and put back by
Esc then written, the stamps, a choice, a row opened by Enter; the shot `record-details`),
`node test/columns.mjs` (the Columns in grid iron: a plain dialog, a box of pills and its options measured as
Mythwright's, a column made by typing, moved by Alt and an arrow and by its grip, let go by its ×, refused, Backspace, Esc
for the options then the dialog, Apply; What's new's lines; the shot `pill-box`),
`node test/cardparts.mjs` (the Card parts in grid iron: card types as Mythwright's settings list lines them, Times and a
release's Cards under small headings in capitals, a release's cards links a button tall, each measured; a message's
files with Add to project… beside each that is no project's file, by a press and the keys, and a project's file saying
where it is and opened the app's way; the shot `card-parts`),
`node test/designtokens.mjs` (the Design tokens in grid iron: each token's value drawn by its kind as Mythwright's
tokens table, a colour's swatch, a length's bar, a radius's corner, a family and a weight in themselves, a type style's
sample, a shadow, a curve, a reference as a chip, each measured; Dark only where it differs; a value pressed and by
Enter; the shot `token-values`),
`node test/filepage.mjs` (the Project file in grid iron: a file's head where it is and its name on one line at 15 px,
what is said in the faint ink, the file filling the page at 12.5 px on 1.55 with its gutter ruled, each measured as
Mythwright's; Ctrl+F's search floating at the top right, Esc and Esc again; edited with the text box on the words; the
shot `file-page`),
`node test/system.mjs` (the System in grid iron: a settings page as Mythwright's, its title over a list 200 px wide of
lines 28.8 px tall with their glyphs, a group's heading, the chosen section boxed under its title at 15 px with its
action, each measured; ↓ and Home along it at its addresses, the action pressed; in a short window each line as tall and
the list scrolling; the shot `system-page`),
`node test/inboxside.mjs` (the Side inbox in grid iron: inbox lines as Mythwright's side panel draws them, the panel's
name, what waits with Mark all as read, a line's sender and when over its words on two lines, the unread dot; Saved
under its way back with where each was said, each measured; a search and Saved between the name and the lines, what
is typed narrowing them; Mark all as read, ↓ and Enter, the way back; a line pointed at and by the keys with its bookmark and ×
and nothing of a short or a long when left under them, all it says in a tip beside it, its bookmark filled once pressed; the shots
`inbox-side` and `inbox-pointed`),
`node test/switcherfoot.mjs` (the Side inbox's foot in grid iron: the workspace switcher as Mythwright's side panel's
foot, as wide as its room and 36 px tall, its name and tile measured; its menu 256 px wide, Esc, another workspace by
the keys; the shot `switcher-foot`),
`node test/overlays.mjs` (the overlays as Mythwright's looks draw them: the palette and Search everything 780 px wide
12vh down with their field and lines measured, the keys' sheet 620 px, a short dialog 12vh from the top, a toast 380 px
wide 40 px from the right and 60 from the foot, and the palette as the kit's own look draws it; Tab and Shift+Tab
staying in the commands' box and going round the sheet of keys, Esc giving the keyboard back; the shot
`overlays-palette`, `overlays-sheet` and `overlays-sheet-light`),
`node test/notebook.mjs` (the Notebook in grid iron: a gallery's cards as Mythwright's, no Titled by, 96 px at least,
20 px from the edges and 12 apart, on the panel's ground; a month placed by the moment each note was made, its name and
dates measured, no Placed by or spans; a note opened from its day; the tabs 12 px under the head and the tools 30 px, as
Mythwright's table head, and 13 with no rim, where they stood in the window; the shot `notebook-month`),
`node test/linesettings.mjs` (the Line settings in grid iron: switch settings as Mythwright's settings sections, the
label in the words' ink at 12 px and 600 on 17.4, the switch 30 by 18 px at the line's end with its knob 14, on in the
words' ink and off on the look's third grey, each measured; turned by a press and by Space; the shot `switch-setting`),
`node test/sidelines.mjs` (the Side lines in grid iron: a line's ⋯ as Mythwright's side panel draws it, 22 px at the line's
end 8 px in from the panel's edge, seen as the line is pointed at or holds the keyboard; its menu by a press, Shift+F10
and a right press, the keyboard coming back; a table's rows ending in the same ⋯, by Tab and Enter; the shot
`line-more`),
`node test/tiles.mjs` (the Small parts' tiles in grid iron: a tile on the panel's ground with a line round it, its label
at 13 px, its figure at 22 px in the sans, 99.6 px tall, tiles in a row as tall; the shot `tiles-panel`, the part
alone),
`node test/leaving.mjs` (the Dealers in grid iron asking in the app's words: a plain dialog 420 px wide, the title over the
words in the muted ink, Stay, Discard them and Save and go with the keyboard, closing's own words, Esc, the kit's words
again once turned off; the shot `leaving-plain`),
`node test/needskey.mjs` (the Small parts' agents in grid iron: a line under one row across it, the row taller by it and
the rows under laid on after, "Needs a key" in the warn ink with no ground, Set 24 px pressed without choosing the row,
a line of words under another row as tall as it is, none over another, the keys along the rows; the shot `row-under`, the
part alone),
`node test/pair.mjs` (the Small parts' two-way choice in grid iron: a Segmented of its own height, 26 px options in a
32 px box, by a press and the arrows, its mark under the one chosen; the shot `choice-pair`, the part alone),
`node test/capsfield.mjs` (the Small parts' fields in grid iron: a label in small capitals at 11 px on 15.95 in the faint
ink, 4 px over its box, a press on it giving the box the keyboard; the shot `field-caps`, the part alone),
`node test/figurerows.mjs` (the Small parts' grants and flags in grid iron: rows as tall as what they hold, 7 px in at the
top with a Withdraw 43 px and a long line wrapping, 6 px in the middle with on and off 41 px, a panel 12 by 14 px in with
no rule under its head, a flag turned by a press and by Space; the shot `rows-fit`, the parts alone),
`node test/reading.mjs` (the Reading in grid iron: a card's members each a line boxed on the page's ground, 47.5 px, what
they are at 11.5 px; an article beside the list with Open in browser on the peek's head line, its words at 13 on 20.8 and
headings at 18 and 16 with no rule, Esc; the shot `reading-peek`),
`node test/detailsbox.mjs` (the Reading's Details in grid iron, the box a card is described in as the classic client's: nine tools and
¶ in one row 360 px wide by its names, 27 px apart with rules of 16, closer before any goes as it narrows, Bold by a press; the shot
`details-box`),
`node test/cardcomments.mjs` (the Reading's comments in grid iron as Mythwright's card draws them: the box to say
something 64 px with Public and a plain Say, each comment boxed on the raised ground with its face, the name and "said ·
the time" at 11 px, its words at 13 and its reactions, a reply a step in by a 2 px rule, Reply under the thread by a
press and by Enter, Esc, Say; the shot `card-comments`),
`node test/sketches.mjs` (the Sketches in grid iron: a gallery of the app's pictures as Mythwright's mockups under the
table's views, cards 322 by 228 with no box, the picture 202 tall on white and dashed for a variant, a line of 20 under
it, 4 px down, 20 in and 14 apart; a press on a picture, → and Enter; the shot `cover-cards`),
`node test/pathsteps.mjs` (the Reading's path in grid iron as Mythwright's Stages draw a card's: boxes past, now and
ahead measured, a branch under its box 22 px in, the words of each turn; Home and ↓, Enter opening what happened there in
place with the steps after moved clear, Esc, a press and again; the shot `path-steps`),
`node test/halfpixel.mjs` (the Viewers in grid iron: a table's rows 33.2 px where the app gives that height, each 33.2
under the one before, ↓ along them; a field's label at 12.5 px on 18.125 by its variable and 12 elsewhere; the shot
`half-pixel`, the part alone),
`node test/launch.mjs` (the Launch in grid iron: lines bare until pointed at, 32 px, their keys a cap a key with a +
between and presses apart, the ground as pointed at and the edge with the keyboard, Enter; small headings with the
app's class and part; a board searched, each column "1 of 2", the words found marked, whole again once cleared; the
shot `launch-parts`),
`node test/pagelist.mjs` (the Page list in grid iron: New page a quiet button at 13 px, 28 tall and as wide as its words,
a page added; a project's menu in the row look as wide as its lines from 168 px with a mark before each, ↓ and Enter;
the shot `page-list`),
`node test/emojigroups.mjs` (the Small parts' reactions in grid iron: the picker grouped as Mythwright's, 320 px, its box
298 by 32 and cells 35.5 by 32, the app's own under Custom with Add emoji and "None yet", the rest under Emoji, the count
at the foot, the arrows across the groups, Enter, Add emoji pressed; the picker turned into the app's form and back
with the one added found, who added it and Remove at the foot; the shot `emoji-groups`, the picker alone),
`node test/menulooks.mjs` (the Menus in grid iron: a lane's menu as Mythwright's row menu with its heading, marks, a
rule's words and the check at the end; who takes part, names over what they are with the app's letters; a column's menu
by a press on its head, 252 px, headed by its mark and its name renamed in place and refused, what it is for, Shift+Tab
and Esc; a pencil, a bin that says why it cannot be pressed, a sun and a moon; the shots `menu-row`, `menu-people` and
`menu-column`),
`node test/quietwords.mjs` (the Quiet words in grid iron: who is typing as a line of its own 16 px tall with three dots
before the words at 11.5 px, its room kept with nobody typing; an empty log said bold at 14 px, centred 48 px down; the
look's settings as a section's lines, names in small capitals at 11.5 px 64 px wide beside choices 24 px in a 30 px row,
chosen by a press and the arrows; the shot `quiet-words`),
`node test/smallfields.mjs` (the Small fields in grid iron: a token's editor's boxes, select and colour 28 px tall at 12
px; the select's list headed where its choices' group changes, ↓ passing over a heading, a press on one choosing nothing,
End and Enter; the shot `small-fields`),
`node test/grounds.mjs` (the demo with its main group on the page's ground in grid iron: the group of pages on the
page's ground and its panels on the panel's, a side panel's line dim at rest and in the words' ink pointed at, a
column's count faint and a card's edge the line's, a table's heads dim with its head and rows on the page's ground, a
bot's name in the app's ink, code on the third grey in light; the shot `page-ground`),
`node test/pinnedlines.mjs` (the Pinned lines in grid iron: Pinned listing what is no line of the tree after what is,
each pinned line's ⋯ shown as it is pointed at with the line's menu, a ⋯ only where a line has a menu, the tree's lines
30 px, a pinned thing that is no line opened by the app; the shot `pinned-lines`),
`node test/yardsettings.mjs` (the Yard settings in grid iron, a settings page as Mythwright's System: the app's own marks
before the sections' names, 14 px; words beside a section's title and a panel's in the dim ink taking the room; a section
of three panels each under its own head 20 px apart; ↓ along them at their addresses; the shot `yard-settings`),
`node test/framedpages.mjs` (the Framed pages in grid iron: a page in a frame of no origin as tall as it says up to its
tallest, told the reader's colours, one that could not be read said so; a box in full screen with Exit over its corner
and Esc; a page in place in a message, its foot at 12 px, opened larger in the plain viewer; a hand-back the app draws in
the viewer; a place to drop files 76.8 px tall, files chosen and dropped; a composer asking about three files as they
come; Tab going through a page opened larger and out of it into the window again, round the window with its buttons
folded, and closing More actions; the shot `framed-pages`),
`node test/drawertabs.mjs` (the Running page's Settings and details in grid iron: the peek's head saying no title, a
drawer's row of tabs 30 px tall 6 px in and together, the one shown at 600 over the accent's line, each as wide chosen as
not, a count "(3)" faint, nothing behind one pointed at, a press and Enter; the shot `drawer-tabs`),
`node test/windowtabs.mjs` (the dock's tabs all one width as Mythwright's window in grid iron: 220 px, 32 tall, 5 under
the row's top, 2 apart, narrower together down to 76, a + 1 px after the last tab opening the Start, a tab's menu with the
app's line first; as a browser's, the band darker than the page with the chosen tab cut out of it, its shoulders and corners
read from the pixels, following the tab chosen next; as they were once turned off; the shots `window-tabs` and
`window-tabs-browser`),
`node test/study.mjs` (the Study in grid iron: an outline's folds shrinking and growing over frames, the line below moving with
them, at once with motion off; the folder that opens a lesson the current line; a name cut short said whole in its tip; a code's
room below, three numbered lines reached by a press and ↓, a line written there the text's with one undo, Backspace a step; the
agent over the box, its dot, its pickers by a press, ↓ and the app's key, a model, an agent and Disconnect told; the shot `study`),
`node test/linkedcells.mjs` (the Stones in grid iron: a link column's rows as chips by their titles, 21 px at 12.5, on the
faint ink with an edge of it, an id with no title said as itself, a press opening the row; a day in words; the shot `linked-cells`),
`node test/ordertable.mjs` (the Order table in grid iron, as the classic client draws a table: the title the widest, one too long
ending in three dots at any width, totals in the words' letters from the left, a stage a tag in the classic's tones in the cell, in
its list by a press and the keys and in the row opened, Insert left and Insert right putting a column where they say; the shots
`order-table`, `order-tags` and `order-insert`),
`node test/columnlines.mjs` (the Stones' column menu with Mythwright's lines: the head's mark a button, the kit's lines in
the app's order among its own, what a line holds at its end faint at 12 px before its ›, a quiet line and words at the
foot, End passing the words by, Calculate by the keys; the shot `column-lines`),
`node test/owncolours.mjs` (colours of one's own over grid iron: Moss worn on the root, its panel and line worked out, the
words' ink and a chosen row's ground its own, an unreadable theme refused in its sentence, the look's own again once off;
the shot `own-colours`),
`node test/booting.mjs` (the loading screen with `?booting`: unseen at first, then over everything on the page's ground
with the mark 36 px faint, its lines one at a time, a fade taking no press once the first view is drawn, gone with its
sheet; nothing of it without; the shot `booting-screen`),
`node test/findoffers.mjs` (the Running page's + in grid iron: a find box over grouped offers in a popover 340 px wide,
the box with the keyboard, quiet heads at 11.5, offers two rows 45.5 px, narrowed as words are typed, ↓ and Enter, nothing
found said, Esc back to the +; the shot `find-offers`),
`node test/cardrules.mjs` (the Mockups in grid iron: a gallery grouped by the page each is of, the groups the app's with no
"Grouped by" among the chips, a rule 1 px in the line's
colour 18 px under a group and 18 over the next, none over the first, ↓ from one group to the next; the shot `card-rules`),
`node test/longchoices.mjs` (the Long choices in grid iron: a ChoiceList measured beside Mythwright's decide grid, a row
of pills 24 px tall, eight in two columns 704 px wide with their numbers, forty in five groups folded past six with "2
more" and several chosen, sixty with a find box narrowing them, the arrows across the groups, Enter, the numbers, Esc,
one that may not be pressed, nothing found said, alike at every tier; the shot `long-choices`),
`node test/writingrow.mjs` (the Writing row in grid iron: the row of tools over a page being written measured beside
Mythwright's, tools 26 px tall in runs with rules 1 px 6 px from them, ¶ 36 px opening the kinds of line with the one
the caret is in checked, ↓ and Enter, Esc back to ¶, a to-do list, Comment 30 px at 12.5 on 18.125; the shot
`writing-row`),
`node test/pagewriting.mjs` (the Spec with a bar and the Narrow margin in grid iron: no Comment of the page's own beside
words chosen, the bar's Comment beginning a thread on them through the page's handle and none with nothing chosen; the
handle the grip alone 18 by 24 px 6 px clear of the words in a margin of 30 px, pressed for the block's menu, and in
the Tight margin of 18 px against the words and inside the margin, pressed too; the shots `grip-alone` and `grip-tight`),
`node test/played.mjs` (the Played page in grid iron: a page loaded from its address into a frame of no origin, a new
address a new frame and the same one kept; played by its messages, the hello answered, play, a speed and a seek asked and
said back, a state from anything but its frame unheard, Full screen; what stands while a visual is made 10 by 12 px in a
dashed edge at 13 on 18.85, its stages, its own clock, Stop, and failed a solid edge; the shot `standing`),
`node test/framedcolours.mjs` (the Framed colours page: a framed page's palette as a swatch each with its name over
it, a press, Enter or a double press opening its picker under it by its box with the other swatches and the app's tool
in place, the one chosen marked only by its words, the frame taking the colour as it moves and as hex is typed, a
six-digit colour keeping the variable's transparency, Esc putting it back with the keys on the swatch, a press outside
keeping it, Reset, no bar for a page that says none, nothing fetched and nothing heard but its parent; the shot
`colour-bar`),
`node test/appearance.mjs` (the look switch: a template fresh in the system look following the system live, Dark,
Light and Follow the system in every template's View menu with the one chosen checked, Alt+Shift+L round them, kept
across a reload and for the other templates, every look dark and light with its ground read, the starter's menu foot and
the demo's palette; the shot `system-light`),
`node test/swatches.mjs` (the Swatches and the image template: a colour field's transparency strip over a checkerboard,
`#rrggbbaa` and rgba given back as written, a solid hex as it was; a swatch's single press the app's, a double press,
Enter or Space opening the picker beside it live, Enter keeping and Esc putting back; one that only shows; a pair's
swap and reset; the image template's colours so, X and D still; no swatch in a template outside the part; the shot
`swatch-picker`),
`node test/visuals.mjs` (the Visuals: a visual of the older tongue played, Play and Pause told it in its words, framed
from its HTML under the app's policy; a mockup let send its form and open a dialog, of no origin still; a sketch, the
plan's sentences as boxes 4 by 3 in a dashed edge, then what is written in a frame that runs no script; a visual heard
though the page listens late; the shot `visual-sketch`),
`node test/sketchcanvas.mjs` (the Sketch canvas: two boxes and a text drawn by dragging, the words written in place, a
box carried onto the other's edge with its guide, undo and redo by the keys and the row, a handle's resize meeting an
edge, the fill by its swatch, the shapes list matching what is drawn; by the keys alone a box, a picture and a line
drawn with the arrows and Enter, Tab along the shapes and out, moved, resized, Delete and undo, the grid; a seed and a
refusal; the slate as a PNG with nothing fetched; nothing eased; the shot `sketch-canvas`),
`node test/viewport.mjs` (the image editor's canvas under the panels over the whole dock: an edge dragged 200 px, a panel
folded by the keys and one closed and opened changing nothing in it, Fit and F into the room no panel covers, at full,
reduced and flat with reduced motion; `beside` as before; the video editor's monitor kept as the timeline grows; the shot
`viewport-over`),
`node test/tour.mjs` (the demo's Tour: a guided tour over the image editor in a frame of no origin, through its messages:
the card's count with the keyboard on it, waiting there, → Enter Space ← and Esc, Autoplay ticked, waiting under the pointer, going on and unticked, the tools lit where the page says they stand, a tool
and a tab pressed in the page, a step waiting for the page and holding, the panels' edge dragged, words typed into the
search, left and done told to the app, at full, reduced and flat with reduced motion, by the pointer to the end, a page
with no answer refused, nothing fetched; a step lighting the panel its tab opens, two things at once, a part nearly as
large as the window with the card off its heading, in a narrow window too, the card moved by hand and by the keys; the shot `tour-step`),
`node test/fences.mjs` (the Fences: a fenced block drawn by the app in its place as elements, one it draws nothing for
left as Prose's code with Copy, one whose drawing throws left as code with the failure said; the shot `prose-fences`),
`node test/mentions.mjs` (the Mentions in grid iron: a person and an agent as their words underlined 1 px 0.2em
under them, a page and a card as chips 5 px in with a 14 px icon 4 px before a title at 500 over a 1 px rule, measured as
Mythwright's, in a message's words and a field's value alike; who they are shown as one is pointed at or has the
keyboard and put away by Esc, a chip opened by a press, Enter and Space, a link the app draws as a chip with no `@` left or
with a library's mark, alike at flat; the shot `mention-chips`),
`node test/linkcards.mjs` (the Link cards in grid iron, dark and light: a link alone on its line as Mythwright's card
measured, one with the least to say, one whose icon and picture fail, a long headline, an address no page may follow; at 460 px
its picture over its words; the feed two to a line at 640 px and one at 639, the one left alone half the width; in a page and a
column; Tab, Enter and a plain press told to the app, Ctrl and the middle button the browser's, nothing asked of any other
machine, alike at flat; the shots `link-cards` and `link-cards-narrow`),
`node test/pagecolumns.mjs` (the Page columns in grid iron: a page's blocks in columns as Mythwright's page lays them, 10 px
over and under, 20 px apart and as wide as each other, a column's blocks 8 px apart, three even, one over another in a box
under 560 px with no handle; the handle dragged 100 px with the app told once as it is let go, Esc putting it back, → 2%,
Shift+→ 8% and Home by the keys, alike at flat; the shot `page-columns`),
`node test/tabsblock.mjs` (the Tabs block in grid iron: a page's tabs as Mythwright's page draws them, a row of tabs 32 px
tall at 14 px on 23.52 over a rule across the block, the one open at 600 in the words' ink with a line of it under it, the rest
dim; → and Enter; F2 and a double press naming a tab over it, Enter and Esc; + adding one named as it comes; Alt and ← and a
tab carried moving one; a right press's Rename, Move right, the app's own line and Remove, each with its key, one holding
words asked of first; by the keys alone Tab to +, Shift+F10, Delete and the app's line; the shot `tabs-block`),
`node test/coderuns.mjs` (the Code runs in grid iron: a block's Run as Mythwright's under its code, at 12.5 px with a bar
28 px tall, how it ended in the words' ink or the error ink, what it printed in a box 6 by 10 px in at most 260 px tall,
the hidden tests; Run by Enter and Space keeping the keyboard, a question asked first with the keyboard on Run it and Esc
back to Run, a refusal said, Run not this reader's doing nothing, No Run saying why, alike at flat; the shot `code-runs`),
`node test/diagrams.mjs` (the Diagrams in grid iron: a diagram the app read and the kit laid out in layers, measured as
Mythwright's: 8 px over and under, things on the third grey or in the eight hues, links in the dim ink, one wider than its
column scrolled, Open, Full screen and Code at its foot 22 px tall at 12 px, one with a link to nothing left as its code
with why; no box over the words on an arrow, the edge it is cut at faded; Code by Enter and Space, opened whole by Enter and by a press, = and 0 in it, Esc back to Open, alike at flat;
dark and light, across and down, fitted and natural, the same picture after ten reloads and a change of column width; the shot `diagrams`),
`node test/model.mjs` (the Model in grid iron: a 3D model's stage as Mythwright's, a bar 6 by 10 px in over a line with
Reset view, Fit and Floor and how large it is and its triangles at 12 px, the model drawn by the three module and asking
for no frame at rest, = nearer and 0 as first seen by the keys, Floor by Space, a stage reading and one that cannot draw
saying so, alike at flat, the model whole under a solid bar over its foot or head; the shot `model-stage`),
`node test/pins.mjs` (the Pins: a pin's thread opened by a press and by Enter and closed by Esc, an Esc in the same instant
as the press that opens a thread or places a draft closing it; a pin on an area its box, faint, its marker at its corner,
lit as pointed at; in comment mode a drag drawing an area and its draft with the keyboard in its composer, a click still
a spot, the arrows and Enter drawing one and Esc leaving it, a press held called off by Esc placing nothing; a resolved
pin folded away until Show resolved, alike at
flat),
`node test/doing.mjs` (the Doing: what an agent is doing as one line beside its name, opened by a press, Enter and Space and
closed by Esc; a line's state by its mark's shape and its word, a long one folded, the one being done in view, how long
it has stood in minutes; a change slid in and read out once, nothing running at rest, none with motion off, nothing for
an empty list; the shot `doing`),
`node test/preview.mjs` (the Previews: the first choice's page previewed and not chosen, a page that draws late in a part
that hides it and one wider than the box each whole in it, each loaded once and kept; the pointer previewing what it rests
on and not what it crosses, a press, the numbers and the keys, one or several; a page's colours changed and kept, one that
cannot be loaded, a picture, seen large and back with no page loaded anew, over its choices in a narrow window; the box
alone with none, being made and a next version; the shot `preview-choice`),
`node test/edges.mjs` (what comes in from an edge, every registered drawer, the starter's menu, a side peek and the Card
drawer's, its place sampled each frame: from past its edge, as large from its first frame, shifting nothing, and out
again; at reduced too, at once at flat and with motion off; turned round from where it is; the drawer over a view with
another card, the same one again, its width, Esc and a narrow view; the shot `view-drawer`),
`node test/backdropcontrols.mjs` (the backdrop's controls: Alt+Shift+B opens and shuts them and no list says so, what is
offered goes by the scene, a change at once on the layer and kept across a reload, Reset, moved and kept in the window,
nothing while a field has the keyboard, no backdrop or motion off said and turned on; the shot `backdrop-controls`),
`node test/commentfiles.mjs` (files with a comment: a picture pasted into a reply and a file alone drawn in the thread, none
offered and one refused in a sentence where the source takes none; a thread opened by its id from the app's own list,
in view, its words lit and the keyboard in its reply, a resolved one shown again),
`node test/commentstores.mjs` (comments given another store while they stay drawn, on a page of its own: nothing written
or on its way for the last shown under the new one, and the first given back has its words; it needs `./build` and no server),
`node test/storage.mjs` (the Storage: a bar in parts named in its own order, nearly full and full said in words, the
breakdown opened and walked by the keys with its sizes lined up, what is ticked summed and freed, going, done and refused,
counted, counting, never and failed, in a narrow room and at flat; the shots `storage-section` and `storage-free`),
`node test/background.mjs` (the Background work: no mark with nothing running, one as work begins saying what, its dot
moving only while something runs; the panel of what runs with how much it takes, the three choices and a pause's length
by the keys, Esc and a press again, the app's details; still at flat and with motion off; the shot `background-panel`),
`node test/bench.mjs` (the bench for parts of one's own, 0181: a new panel with nothing wrong as it comes, nine faults each
told by its name and where it is seen, a look in under 5 s, its code drawn anew as it is saved with what it holds kept),
`node test/play.mjs` (two plays needing each other, separate data and addresses, a scripted agent, timing alone, changed paths and two deadlines),
`node test/firstapp.mjs` (a first app made by one command: nothing wrong as it comes, its keys, Undo, kept and saved, the
states it names pictured, no words under 12 px, a key of the kit's taken told once, `not-typing` leaving a button its Space),
`node test/pressedbeside.mjs` (a press released outside each list leaves the keyboard on the line it began on, without opening or choosing it),
`node test/pressed.mjs` (a press ending on what it began on, though the lines under it are drawn anew: menus, tables, cards),
`node test/timeline.mjs` (a timeline of tracks by the pointer and the keys, two thousand spans drawing only those in sight;
its moments by the pointer, a finger and the keys, at a job's edge, on a locked lane and two thousand of them; the shots
`timeline` and `timeline-moments`),
`node test/numberbox.mjs` (a number held to its limits, stepped by the arrows and by its − and +),
`node test/totals.mjs` (totals under a table's columns, following a search, on a shared view a draft to save for everyone;
the shot `totals`),
`node test/assembly.mjs` (assembly and shell words in their own colours in a code view and in prose),
`node test/twowriters.mjs` (two writers alternating letters in code, Markdown, plain text, details, an option’s About,
a title, the list and inbox searches and a filter’s value (moonglass-323),
a backward selection, scrolling, room below, refused input, opening and reopening, interrupted composition and undo),
`node test/savedwhile.mjs` (a thing's details written in while the change before is being saved, the app's answers and news
let go by hand: letters kept on one line, many lines and a day in every order, refusals and throws, Esc, Enter and leaving,
an undo still shown, a colour dragged; and the same in a title, an option's About, a day, a number, a written colour, tags,
a list chosen in order and a table's cell, moonglass-383),
`node test/sentwhile.mjs` (writing on while a message is being sent, in a Composer and a reply's box, the answers let go
by hand: typed on then taken or refused, the sent words changed, a file added, gone to another box, a dialog opened, a
word being put together, a promise thrown out; a phone's uncommitted word with Send pressed by script; a reply's file
answered late; and a reply's, comment's or pin's box written in since kept open, moonglass-389),
`node test/lateanswer.mjs` (a cell's or a new row's save answered late: the keyboard left in the box gone to, outside the
table or in a line under a row, the next cell chosen; the table's again where it had it still or nobody did; a new row
asked for from a dialog that closes written in; moonglass-388),
`node test/othersaved.mjs` (somebody else writing the field one is typing in, where the box is told which thing it shows:
the letters stay and a line says theirs, Enter or leaving keeps one's own, Esc takes theirs, another thing takes nothing
over; `--shots` writes the line, dark and light, moonglass-384),
`node test/codeproblems.mjs` (what is wrong marked on lines of code, gone to by F8; the shot `code-problems`),
`node test/plotlimits.mjs` (a chart's limits behind its series at their values; the shot `plot-limits`),
`node test/asked.mjs` (the line being run marked in code, a name and "are you sure?" asked in a line of code, its Remove plain at rest and in the error ink pointed at or with
the keyboard, what is deleted for good asked with a red button read in every look and the keyboard on Keep it, a legend beside
a drawing of the app's own; the shots `line-marked`, `asked-words`, `asked-sure`, `asked-forever`, `asked-forever-light` and `legend`),
`node test/least.mjs` (no words under 12 px as an app comes: every view of the demo, the starter, the first pages and every
template, a drawing's words measured as they are drawn; and a chart's numbers clear of one another),
`node test/written.mjs` (a table in words seen as a chart by its reader and back, by the pointer and Enter, kept by the app; the same room
over a table and under it in a page, a message, a channel and a narrow panel, its button in that room with nothing moving; the shots
`written-table`, `written-chart` and `table-room`),
`node test/cellgrid.mjs` (grids of cells in colours: each as strong as its value in either look, what it says beside it, the
arrows and Enter, a narrow room; the shot `cell-grids`),
`node test/curve.mjs` (a curve's point dragged and the app told once as it is let go, never past the point beside it, Esc, a double
press adding and taking away, the arrows, Shift, + and Delete said, Tab along the points, the shape, ends held; the shot `curve-editor`),
`node test/markdowneditor.mjs` (a document in Markdown beside how it reads: written and kept, Bold by its keys and one undo, a
list going on by Enter and ended, a heading from ¶, a task ticked where it reads, Write, Both and Read, a narrow room; the shot
`markdown-editor`),
`node test/print.mjs` (the stock printed as it is seen and nothing round it, on A4 turned and on Letter, gone once printed; labels on
sheets of A4 at their size, printed a sheet a page in the light look; a canvas printed with what it shows; each read from a PDF;
the shot `print-labels`),
`node test/placemap.mjs` (a map of the dealers: all in sight as it opens on lines of latitude and longitude, a mark's name and a
press, the arrows from dealer to dealer read out with Enter, Alt and an arrow panning, = the wheel and 0, a drag, tiles the app
names under the marks with whose they are, nothing asked of anywhere; the shot `place-map`),
`node test/buttons.mjs` (every kit button in every view of the demo, the starter and every template drawn by the kit with
`mg-control` or not, never the browser's grey ground and rounded box; a quiet one bare at rest in the dim ink and with a ground
pointed at),
`node test/framemap.mjs` (a map of frames that hold things on the Build plan: the big blocks whole in sight with one arrow each
way and a count, the next level grown out of them with the frames where the blocks stood and the arrows at their edges, a part's
own lit as it is pointed at, a block opened alone by Enter with the others beside it, the arrows, Esc, = and 0, at once with
motion off, three hundred cards opened and panned, their frames held to sixty a second with `--measure`; the shot `frame-map`),
`node test/framecanvas.mjs` (the Boards: an endless board of frames drawn as their own HTML, only those in sight, a press
choosing one with its handles and a field in it keeping its press, a frame carried onto another's edge with the guide and
kept once the app answers, one put left of the edge refused in the app's sentence and gone back, a resize from a handle, a
locked frame not moved, the arrows, Shift, Tab and Esc, 0 showing the whole board, the rulers; the shot `frame-canvas`),
`node test/framelayers.mjs` (layers drawn on the GPU in the Boards' frames, on WebGPU and the 2D canvas: the cloth's colours
read from the page, a button of the page's over it dyeing it, drawn again at its size once a zoom has rested, only those in
sight holding pixels, the board's 201 at once, no frame asked for at rest),
`node test/frozen.mjs` (a table frozen up to a column: what stays and what passes under it unseen, widened, by the keys, in a
narrow room, undone; the shot `frozen-columns`),
`node test/narrow.mjs` (the dock from 1440 to 600 px: the middle's least, panels giving way and put away, shown over it by a mark
or as a view is opened, and as it was once wide; the shot `dock-narrow`),
`node test/narrowroom.mjs` (all five templates and the starter opened at 400, 600, 700 and 900 px beside a window narrowed
from 1440 px, including the room kept under the panels and the positions of the image and video),
`node test/liveparts.mjs` (a part put into the running demo, its changed code in its place with what it held, code that
throws never put in, one from another address refused),
`node test/keyboardkept.mjs` (32 places that give the keyboard a frame later, each reaching its target when left alone
and leaving a letter in a box reached first, two quick presses along lists, and pickers and menus over a dialog),
`node test/signs.mjs` (each button holding only a sign, in every view of the demo, the starter and every template, its painted
sign under 1 px from its middle on both axes, hover-only ones shown), `node test/layout-upgrade.mjs` (a layout saved with 0.202.0
in each editor template reopened as it was saved, saved again, reloaded, and another template's refused; it needs `./build`),
`node test/stays.mjs` (one panel kept open by pointer and keys, its menus, and the commands by name in that app,
the demo and all five templates, with `--before --any-page` for the old build; a card that adds a view to the demo adds it to
`test/stays-after.json` and runs it),
`node test/templateframe.mjs` (the frame at four text sizes, the single scrolling line of tool options and its faded edges,
Search and the menu names giving way as the bar narrows, the keys through Menu and focus as it changes over),
`node test/templatekeys.mjs` (the same keys in each editor template: a menu, typing and undo, Space on a button, a key after a
slider, play and pause, a clip chosen),
`node test/openers.mjs` (everything that opens something, in every view of the demo, the starter and every template,
pressed twice and ending as it began, by Enter again and by Esc too, saying `aria-expanded`; a double press, a menu
opened from another button, a right press elsewhere, a menu bar's names; a part added later in it by itself),
`node test/openrow.mjs` (a row open beside its table in grid iron, dark and light: on grey once opened, sorted and with a row come above it; its
day typed, refused, put back and chosen in a calendar by a press and the keys; the column of the + at the right edge, its line through every row, as the
others are scrolled under it and over none at the end, fading before it; each cell the keys reach seen whole beside it, a
double press on a cut cell taking that cell and no other; the shots `row-open` and `row-open-light`),
`node test/detailslines.mjs` (a text of many lines among a thing's details in grid iron, dark and light: none, one line and ten as tall as their
words, its name level with the first, growing by the line and never short on the way, Enter a line, Ctrl+Enter and leaving it writing it, Esc, a
refusal with the words kept, one only read; headings over the parts that ask for one, a line over each but the first; the shots `details-lines`,
`details-headed` and each `-light`),
`node test/names.mjs` (names that open their thing in grid iron, dark and light: each kind pointed at with the pointer, underlined and nothing behind
it changed, as before once left, with the keyboard a line round it, and one that opens nothing showing nothing; the shots `names-pointed` and
`names-pointed-light`),
`node test/picklines.mjs` (two or three ways to go on in a plain dialog in grid iron, measured as the classic client's: a sign, a title, a
sentence and an arrow a line, a ground as one is pointed at, the keys along them, Enter and a press, one that cannot be picked saying
why, whole in a narrow room; the shots `pick-lines` and `pick-lines-light`),
`node test/agentlist.mjs` (a list of agents in a panel in grid iron as wide as the classic's and beside a panel of 400 px: the columns closer with
all of them and the ⋯ in sight, one pulled wider kept, scrolled in less room with the ⋯ at the edge, how each stands a dot before quiet
words; the shots `agents-wide`, `agents-beside` and `agents-beside-light`),
`node test/fieldwords.mjs` (a field's name with a note fainter than it, in grid iron dark and light, read out whole and pressed for its box, a
link in a hint, a refusal in its place; the shots `field-words` and `field-words-light`),
`node test/typedwords.mjs` (words typed in a box of tags and not added: taken with Apply on the demo's Columns, kept as the box is left, one
refused said why and kept, by Enter too, a box that tells nobody as ever; the shot `typed-words`),
`node test/messageover.mjs` ("Pinned by" over a message's words in grid iron, dark and light: measured, no room where there is none, nothing
read moving as one above is pinned, the foot kept; the shots `message-over` and `message-over-light`),
`node test/cardtags.mjs` (a card's parent and children in grid iron, each a tag of a faint number, its title and its column: measured on their
drawing, found by number and title, a title typed whole the card it names and a new one made, one parent at most, opened and taken off
by the keys, a long title cut with the rest whole in a narrow box; the shot `card-tags`),
`node test/viewpick.mjs` (Filter and Sort on the Order table in grid iron, beginning with the column as the classic's: a list of them 260 px
wide under a box to type in, a rule, a group and a way by the keys, Esc back a step and then away, a group on a chip that opens it, thirty
columns inside the window, each kind of column's ways and only those an app says, a condition of the app's own said over the rows, values
ticked, words and days given after a pause, several sorts put in order by a drag and by Alt and the arrows, at 390 px too; the shots
`pick-filter`, `pick-rule`, `pick-group`, `pick-sort`, `pick-sorts`, `pick-ways` and `own-condition`),
`node test/notpressed.mjs` (what removes but may not be pressed, in grid iron dark and light: a settings line, a menu's line and a button as
faint as any other, pointed at too, saying why and passed by the keys, and a menu's red words read in light, at rest and lit; the shots `not-pressed` and
`menu-red-light`),
`node test/switches.mjs` (the kit's switches in every light look: one that is off with an edge and a knob that stand out by three to one or
more, read off the screen, one that is on and those in the dark as they were; a slider's line, knob, a row of choices and a playback bar's speeds seen there too and
drawn in the dark as they were; the shots `switches-light` and `controls-light`),
`node test/docspictures.mjs` (the Docs with pictures in grid iron: a channel's pictures as square tiles as the classic's, three across and two
in a narrow panel with none cut, a × over each corner, a file and a picture that does not come as lines; opened by a press and Enter, the
arrows from picture to picture and on to the next group; the shot `docs-pictures`),
`node test/widths.mjs` (a view's own column widths, on a table whose views an app keeps: an edge pulled told as a change of the view, each
view its own, somebody else's seen at once, a draft in a shared view with the rows chosen kept, put back by two presses and by the
column's menu),
`node test/colours.mjs` (the Coloured orders in grid iron, dark and light: a rule colouring one cell with its thin bar or a whole row from end to
end, in the classic's colours as read off the screen, on cards, a list and a month too; the app's own answers; a rule made for a cell
from a view's menu and taken away; the shot `cell-colours`),
`node test/smalllooks.mjs` (the Small looks in grid iron: a row of tabs fading where it is cut, as it is scrolled and as it is given room,
a form's boxes to tick 16 px, a link to a website with the site's icon or a globe and nothing asked of any site, a page's table ruled and
its code in one ink, its contents measured; the Lanes' mark beside a column's name and what a column does said whole in its menu; the
shots `small-looks` and `column-mark`),
`node test/spelling.mjs` (no red lines under words: in every view of the demo, the starter and every template no box asks the browser to
check its spelling, and a composer, a reply's box, a field and the writer do where an app asks),
`node test/unlit.mjs` (nothing lit before somebody gets there: menus opened by a press, the first ↓ lighting the first line and
Shift+F10 too, a table with no row marked until Tab reaches it, a card pressed on the board with no mark and one the arrows go
to with it),
`node test/frame.mjs` (the demo with no strip on its main group, Search among the rail's places, panels meeting on one line, with no rim
a page to the dock's edges, and the Inbox's count gone once read; the shots `frame-bare` and `rail-foot`),
`node test/desktop.mjs` (the frame's desktop chrome as the desktop window frames the demo: nothing in a browser, the
top claimed, the three buttons flush with the corner and no Tab stops, the palette's commands for them, drag regions, edges, maximised, macOS's room kept; and what the window adds to the page: links handed outside by a press alone, full screen and a file saved said, with the folder the person chose or that it stayed in Downloads) and
`node test/shots.mjs` (the tabs in every look and the starter, into `docs/shots/`; look at them, and commit them),
`node test/noheight.mjs` (a board, channel, log, file page and session list with no height, the board resized,
scrolled, moved through by key, dragged and printed, a chosen card taller than its column, a channel following its foot and opening at unread messages; with scroll bars that take room, a column of pictures just too tall without its bar at rest, and channels with pictures and link cards).
`node test/changenotes.mjs` (threads under changed and kept lines, wrapped and scrolled, a reply kept through folds, resizing and scrolling, the keys and both layouts, shots `change-notes` and `change-notes-side`).
`node test/deepquotes.mjs` (very many quotes and lists in each other, on a page of its own: eight deep in every look of
prose drawn as before, the ninth and further standing where the eighth does, ten messages of thousands of marks each under
2,000 px at 600 px wide with nothing sideways and the last in sight after End; it needs `./build` and no server,
`--shots <folder>` writes the list with and without the rules).
`node test/composerstill.mjs` (what stands over a box being written in standing still, moonglass-401: letters and lines taken away
and added under a message list, a log, a table that follows its end, a plain scroller and a whole page, at the foot and above it,
places read after the frame).
`node test/dockkept.mjs` (a panel that stays kept as a view beside it opens in a group of its own, is folded, dragged and closed:
the keyboard, caret, marked words, scroll, a frame's page and a view's state as they were, no typed letter lost, with and without
`moveBefore`; a panel folded, or put away in a narrow window by each way there is, shown again as it was left and out of
every key's reach while hidden; at 390 px the browser's undo going on in it, its drawer on the page shut, in
`test/dockkeptundo.mjs`; the dock's elements in each other in the demo, the starter and the templates).
`node test/newline.mjs` (a new line of code under the one before, on a page of its own: a Python function written by the keys
with no space typed, each new line and step back one Ctrl+Z, with room below and without; a new line with no key, a word
being put together, an app's offers, Tab, and a box with no step as before; it needs no server).
`node test/commentedunder.mjs` (the Spec, under: in a narrow place each thread folded under its block or list item, what
its line says seen and heard, opened and folded by the pointer, the keys and a finger with nothing above moving, the page
written again with an answer half written; the shot `commented-under`).
`node test/commentedstill.mjs` (comments beside a page or listed after it, on a page of its own: what is read stays in place
as a new version comes in, the line of the list too, a comment kept beside its words, the browser's anchoring given back,
each layout to each; a plain text with comments likewise, by its lines; it needs no server).
`node test/ownwords.mjs` (Ctrl+A marking the words one is reading and not the page, each case by the keys and read from the
clipboard: a menu's words, a code block, a table and printed words, a file and a dialog, a document, an app's own pane, the
messaging template's line and what it opens; a box, a table of rows, a list that chooses, the image template and the page
as before),
`node test/namedcolours.mjs` (the Named colours: an app's own colours with how often each is used, one changed with every shape
of it following as the hand moves and kept as one step of Undo however its picker is closed, Esc leaving none; renamed, added,
put in order by a drag and by Alt and the arrows, pressed to paint; one that is used asked about before it goes; every refusal at
once and late, what Esc and a refusal put back while an answer is out, uses not known, 200 of them with one dragged to an end
out of sight, a long name; the picker offering them by name, a field tied to one and following it, let go by hand, each choice
told one way, Esc back to a tie, 200 in a short window; by a finger, at flat, in the light; the shot `named-colours`),
`node test/stagepicks.mjs` (the Stage: a thing of a playing scene picked where it is, held while the rest plays and
carried on; moved, pulled and nudged by the pointer, a finger and the keys alone; on an SVG in a field of small numbers,
snapped, turned, locked, refused at once and late, Esc, dropped on; inside a `ZoomArea` at 50% and 200%; made larger
and smaller by Ctrl or ⌘ and the arrows, each press one step of Undo, while it plays too; nothing asked at rest; the
shot `stage-picks`),
All two hundred and sixty-seven use `src/check/browser.mjs`.

**Shots are held to baselines** (0026): every shot a check takes is compared with its baseline in
`docs/shots/baseline/` as a person sees it (anti-aliasing forgiven, canvases and running figures hidden), and the
check fails on a real change, writing `test/out/<name>.new.png` and `.diff.png`. **Every changed shot is looked at before any is
accepted**: `node scripts/shotsheet.mjs` lays each beside its baseline, six a sheet. One change meant for many shots hides
another in one of them. If the change is meant, run the check again with `--accept` and commit the baselines with it.

**When a card adds an icon to the picker**, run both `node test/icons.mjs` and `node test/library.mjs`.
An insertion can move every icon after it. Compare `icon-picker` and `library-icons` with their baselines, check that
the new icon and the resulting shifts explain the differences, and include both changed baselines in the same card.

## The decisions ledger

[docs/decisions/](docs/decisions/README.md) records each architectural decision with its reasons, the alternatives
that lost, and the owner's word with its date. Read the entries that touch an area **before you propose new
structure** there. An accepted decision holds; a proposal against one names it and argues for a new entry. A
reversal is a **new entry that supersedes the old**, whose Status alone changes: never an edit of what it said,
never a deletion.

## How the code is written

- **A box that saves by itself takes nothing from what comes next** (moonglass-382, 383): it keeps what it sent with
  `useSentText` (the rule in `core/textchange.ts`), so that news of its own change leaves the letters typed since and a
  next choice is made from the last; a table's own keys wait while a cell is saved
  (`useCellKeys`), and once the answer comes the table takes the keyboard only where its `mayTake` says (moonglass-388);
  and a box with something of its own for Esc to do keeps it from a dialog round it (`useKeptEsc`). A box told
  which thing it shows (`thing`) leaves typed letters to somebody else's value and says it (`meet`, 0217); one used alone for
  one thing after another takes a `key`. A box that sends a message (the composer, a reply's) is not locked meanwhile:
  only what was sent leaves it (`core/sentwhile.ts`), it takes the keyboard back only by `mayTakeBack`, and what puts it
  away once taken does so in `onTaken`, where nothing is left. Only a change of words over something typed since waits
  for a word being put together (`useSettling`), never Send, a refusal or the files (moonglass-389).
- **A box leaves function keys to the app** unless it answers them with `preventDefault()`.
  Every app has `not-typing`. It skips text boxes, selects and keys the focused control uses itself, such as Space on a button.
  A dialog shortcut is held back only for F1 through F24 with no modifier or Shift alone while typing in a box with another modal open.
  F6 and Shift+F6 leave the keyboard in an open modal.
- **Warn before removing a feature.** Give it a `going` note first, then a `gone` note naming the target. Try apps with `node scripts/tryapps.mjs <folder>...` (0214).
- **List a command where the app has what it needs** (0213), by `shown`, leaving its keys and calls by id alone.

- **A change an app has to act on, or that it sees, has its note** in `updates/<version>.json` (moonglass-250): a name gone or moved, an option
  that means something else, another default. The compiler says nothing of most of them. Where the demo or the starter has to change to go on
  working, every app has to. `updates/README.md` says how one is written; what moves a control, the keyboard's place or what can be
  pressed is a `choice`, and only what is for the eye alone is `looks` (0200).
- `node scripts/update.mjs <app> --write` applies plain moves and renames after a trial compile. Without
  `--write` it only looks. See `updates/README.md`.
- **A first app is one page and one command** (0182): `docs/first-app.md` under 1,100 words, and `scripts/panel/app/`, which
  builds, is typed, tested and has nothing wrong. What an app calls and no component draws has `@part` over it, with
  `@use` last, so that the list finds it.
- **No words under 12 px, as an app comes** (0184): a smaller size in a sheet is written `max(var(--mg-least, 12px), …)`, and
  words on a canvas ask `leastWords`; the demo sets the token to 0 and is measured as it was.
- **A part no list has is made at the bench** (0181): `scripts/panel.mjs new`, then `look` after each change; the two examples in
  `scripts/panel/` are what every agent starts from, so they are kept small, whole and with nothing wrong.
- **The core is plain TypeScript with no framework** (0002, 0003): state and rules live in `src/core/`, as pure
  functions with tests; the binding (`src/preact/`) draws and listens and keeps no rule of its own.
- **Registries first.** Something new an editor has (a view, a widget, a tool, a command, keys, a context) is
  registered by name, never written into the frame.
- **Tiers on everything** (0008, 0004): a component's costly look is a token `src/styles/tiered.css` draws at `full` only, set by a look;
  calm motion (`data-motion="calm"`) makes every change instant on any tier.
- **A dialog is registered** (0023): `app.dialogs` with its sections, drawn by `Workbench`, or `Dialog` for state the
  app keeps; its sections as a whole page are `addSettingsPage` (0060), as Mythwright's System with `look: 'page'` (0127), a section's own `mark`, words beside its title `said` and several `panels` its data (0150). Colours of one's own are worn by `wearOwnColours` over the look in use, a loading screen is `.mg-booting` in the page and `booted()`, a find box over grouped offers is `FindOffers`, the dock's tabs one width by `tab-sizing` with a + where the app registers `tabs.new` and its lines in every tab's menu by `app.tabLines`, a column's menu's lines the app's by `columnMenu.lines`, a linked row a chip by a field's `kind: 'link'` (0151), a flag a switch by its `tickAs` (moonglass-247), a list's columns closer in less room down to a field's `least` (`gives`, moonglass-248). A view is printed as it is seen by `printElement`, and labels several to a sheet are a `LabelSheet` (moonglass-165). **A map of places is a `PlaceMap`**, fetching nothing: its tiles only those the app names, with whose they are (0188). **Things on a stage the app draws are picked, carried and pulled by `StagePicks`** laid over it, its rules in `core/stagepicks.ts`, a `SceneView`'s things its `places` (0237). **A map of frames that hold things is a `FrameMap`** of what `layLevel` or `layAlone` laid, opened in place, its faces the app's (0191). **An endless board of frames, each the app's own HTML, is a `FrameCanvas`**, every change told the app and answered by it, its rules in `core/frameboard.ts` (0068, 0192); what a frame draws on the GPU is a `FrameLayer` in its HTML, drawn by the one engine `boardLayers` makes for the board (0193). **A thing is named by `tooltip()`** (a native `title` is drawn by the kit too); a row of choices glides
  with `Glide` (every tab and section list has one mark that glides, 0047; `useGlide` for a row of a part's own), the
  keyboard drawn on the mark with `focus` where the choice follows the keys (0162). **Keyboard focus is a glow**,
  `--mg-focus-glow` (`--mg-focus-glow-inset` inside a box), a plain ring at flat and in forced colours; a part with a
  shadow of its own adds the glow to it (0162). What holds a canvas that draws has a plain ring and no glow, and a canvas that is a picture says `data-still` (0189). A part's own focus mark is drawn in `var(--mg-focus-ink, var(--mg-accent))`, which a look may say, and what scrolls and fills its room has a line inside it (moonglass-201). **A menu is registered** in `app.menus` and opened by `data-menu`, a width of its own its `width` (0129), drawn as Mythwright's by its `look`, an item's `mark` and its `head` (0135), a table's column menu so by `columnMenu`; **a toast** is `app.toasts.add` (0027).
  **A form is made of `Field`s** with the kit's pickers (a list of whom something is to `TagBox look="people"`, 0144), a refusal given to its field as a sentence (0028), a note beside its name in `.mg-field-aside` (moonglass-228), a tag that stands for a card its number, title and column (`TagBox face`, `CardTag`, moonglass-235), drawn as a
  form draws it with `look="form"` (0077), its label in small capitals with `look="caps"`. **A board
  is fed through a `BoardSource`**, its columns open and its cards sized by their face as options (0074), and anything dragged uses `src/core/drag.ts` (0030). **A table's views are data**,
  drawn by `TableViews` over the windowed table (0031), its look options (`look="grid"`, `"list"`, 0076), a line of the app's under one row its `under`, a view's
  body the app's where it names one (`bodies`, 0077). **A page's head is `PageHead`**, compact as a table's
  with `look="compact"` (its tools beside the title with `actionsAt="title"`, a kind's toggle a `mg-button chip`), a page's top row with `look="top"` (0079) or a file's with `look="path"` over a `CodeView look="page"` (0126), its buttons `IconButton`s, and a thing's views and tools `ViewTabs` and `ViewTools` (0075). **A graph is fed through a `GraphSource`**, laid out in
  a worker from the kit's own text, or on the page where none can be had, and still at rest (0035); its look, its forces
  and three dimensions (a painter the app hands it, the three module's `graphIn3d`) are its options (0088), as are places the app gives (`places="given"`), things as boxes (`marks="boxes"`) and the app's `chosen` (0222), and a box's `picture`, still but for the chosen one's (0223), of one size the app says (`pictureSize`), the rest kept lit while one thing is chosen with `rest="lit"` (0227); a very large one hands over what is in sight, told by `onView`, with the source's `extent` and things that stand for `many` (0224). **Rows chosen are acted on through `app.rowActions`**, and a big source is
  read a page at a time with `pagedSource` (0034), its views shown by the server where it takes them (`view`, 0064). **A view's layout and colours are its data** (0036), a rule's colour on its row or only its cell, or the app's answer by `tint` (moonglass-218), its columns' widths its data too (`widths`, moonglass-219), how a gallery and a month are laid out its `layoutLook` (the app's pictures over its cards with `cover`, 0138, a gallery's groups the app's with `card.bandOf`, moonglass-105), and a moment places a row on its day (0131). **Comments on words are
  fed through a `CommentSource`** and stand in a margin beside them (0037), beside a page the app draws with `CommentedProse`, found by their quote (0101), listed after its words in a narrow place with `layout="list"` (0146); **a page's replies are `Replies`**, a tree from plain values, its folds and the answer Mythwright's (0103), a card's comments with `look="card"` (0137); **rules joined by and or or are a `FilterBuilder`**, a rule's boxes the app's or `RuleBoxes` (0104); **a block editor's parts are `BlockMenu`, `FormatBar`, `BlockHandle` and `LiveCarets`**, the editor the app's (0106), the bar's menus and link box, a block's lines (`blockMenuItems`) and `LiveFaces` with them (0109); the row of tools over a page being written is
  `ComposerTools` with `groups` and `kinds`, its Comment an `IconButton look="worded"` (0153); the app's own Comment
  begins one through `CommentedProse onReady`, a page's line and New page are `PageLine` and `NewPage`, a grip alone
  `BlockHandle room`, and sides as written `ChoiceCards look="written"` (0154). **A design canvas's marks are `CanvasMarks`** on its plane, and what moves snaps by the core's `snapped`, `gaps` and `placeAmong` (0107); **its frame, layers and inspector are `CanvasFrame`, `LayersTree`, `InsertTiles` and `Inspector`**, every write the app's (0108), the board across the whole frame with `whole` (0120), a part with no title and a line among fields standing a node's own fields first (0115), and a record's properties the inspector's `look="details"`, a row opened from its first cell by a table's `openButton` (0113) and marked while it is open by `openRow` (moonglass-226); a text of many lines there is a field's `kind: 'lines'`, its height its own words' and never measured (moonglass-244), and a part's heading there its `headed` (moonglass-245). **A file is seen in the one `Viewer`**, drawn
  on the page's body (0038), a message's files with `Attachments look="message"` opening it plain (0143), what the kit does not show the app's `drawn`; **a page that is not the app's is a `PageFrame`** of no origin, put into full screen by a `FullBox`, in place in a message a `ShownPage`, and files are dropped on `DropFiles` or told as they come to a composer's `onFiles` (0149); one from an address is
  `PageFrame src`, a page's simulation in one is played by `FramedPlayer`, and what stands while a thing is made is
  `Standing` (0156), an agent's page or a choice's previewed whole a `PreviewBox` or a `PreviewChoice` (0177), what an agent is doing a `Doing` (its list alone a `DoingList`, moonglass-143), what runs in the background a `BackgroundWork` in the status line (moonglass-139), what is used of a whole an `AmountBar` with its `Breakdown` and `FreeUp`, or the three as a `StorageSection` (moonglass-138), what a framed page may do beyond its scripts `PageFrame may`, the older tongue heard by `FramedPlayer`, and a visual's sketch `Sketch` (0160); **a slate to sketch on is a `SketchCanvas`**, its shapes a plain list the app is told and seeds it with, its keys through `sketchKeys` and a picture of it `sketchPicture` (0163); a framed page's colours are its palette, said by `bridgePalette` and changed through
  `useFramePalette` and `PaletteBar` (0157). **A chart of several series is a `Plot`**, its colours the look's eight (0039), another's look its options, its own bar and a zoom kept as a range its options too (0095), a grid of cells in colours a `CellGrid` and a curve with points to drag a `CurveEditor` (moonglass-165), and **a table of figures a `FigureTable`** (0089), its rows as tall as they hold with `rowsAs` (at least 32 with `least`, a plain list with `list`). **A thing's settings or details are `SettingsLines`**, what a line opens the app's (0090), a line's own choices under it (0098); **a property grid as a settings section's lines is `PropertyView look="setting"`** (0132), its switches before their words with `look="system"` and a toggle refused with why (0147); **a line's ⋯ is `IconButton look="more"`**, and an outline's lines open the app's menu by `lineMenu` (0133), a function of the line where only some have one, Pinned's lines too, with what is no line of the tree in Pinned by `pinnedOthers`; **a view's parts are opened from outside its bar, and a new row begun, through a `ViewEditing`** (0098, moonglass-225). **Emoji are chosen in the `EmojiPicker`** (in groups with `look="grouped"`, 0136) and **put on what was said with `Reactions`**, the app answering each (0092). **An icon is chosen in an `IconPicker`**, the app's icons and how they are drawn its own, and **a page's icon stands over its title in a `PageIconHead`** (0112); a column's menu takes the app's lines (`columnLines`) and a line's icon is a button of its own (`onIcon`, 0117); a tools panel's tabs are `ViewTabs look="tools"` and a channel's Docs an `Outline` with `sections="group"` and `two="plain"` (0118); **a tone alone is a `ToneMark`, and a choice of one a `ToneChoice`** (0119). **A settings list's line is `PanelLine look="list"`, a part's small heading in capitals a `SmallHeading`**, a button drawn as a link `mg-button link`, and the app's acts on a file attached `Attachments`' `acts` (0122). **A colour shown is a `Swatch`** (a pair a `SwatchPair`), its picker by a double press or the keys, by a single press too with `pressOpens` where a press has no other job, as the colours of `PaletteBar` (0161), and a colour's transparency `ColourField alpha` (0159); **an app's own colours with names are a `SwatchList`**, what uses one holding its id, a change shown by `onShow` and kept once by `onChange`, offered by name among any picker's `swatches` and tied by `named` and `onNamed` (0236), its grip and order `orderedlines.tsx`'s, as `OptionsList`'s. **Themes to choose from are `ThemeSamples`**, each card in the colours the app gives it (0145). **A design token's value is a `TokenValue`**, drawn by its kind from CSS the app gives (0123). **A small dialog as Mythwright's is `look="plain"`, a choice of several put in order a `PillBox`**, what stands typed in it or in a `TagBox` told by `onTyped` so that no Apply loses it (moonglass-230), and lines that open what they name `mg-button-line` buttons (0114), bare until pointed at with their keys as `KeyCaps` (0140). **A sign-in page is `SignIn`**, its ways in the app's data and every answer the app's (0097). **A composer as Mythwright's channels draw it is `layout="bar"`**, its order and what drops first plain values (0100). **A choice's options are an `OptionsList`**, each change the app's (0102), and **many choices to choose from a
  `ChoiceList`**, in the app's groups with a find box past a count (0152), two or three ways to go on, each with its sentence, `PickLines` (moonglass-246). **A person's
  keys are the own layer** (`app.setOwnKeys`), changed on the `HotkeysPage` (0040). **Vim mode is `hearVim`**, off
  until a person turns it on (0041). **What the search of everything looks through is registered** in `app.searches` (0043), and the search placed in a
  page is `SearchInPage` (0078); **a boxed panel is `Panel`**, a state a `Badge`, a tag a `Pill` with its `tag` (0078); About's panel, a two-row outline line, a page laid as a document (`DocumentPage`), a project's tile and rows with switches are options of the kit's parts (0110). **Inbox lines are `InboxLines`** fed by an `InboxSource` (0055), as Mythwright's side panel with `look="side"` (0128), its search and a line of the panel over them `seek` and `entry`. **A list of messages is a `MessageList`** fed by a `MessageSource`, laid out by measured heights (0082), the app's own under a message's words its `parts` and the one line over them its `over` (moonglass-191), and **a log a `LogView`** fed by a `LogSource`, following its foot (0084); **a run's steps are a `StepRow` and a `RunGraph`**, laid out in the order they ran (0085), and **a path of steps (where it has been, is and is expected to go) a `PathSteps`** laid out by `layPath` (0139); **a value is a `ValueView`**, raw or as a tree, and two values' differences a `ValueDiff` (0086); **two texts' difference is a `DiffView`**, the pieces of one file inside `DiffPieces`, and **code a `CodeView`**, read only or edited through the browser's own text box (0087). **A
  side panel is an `Outline`** fed through an `OutlineSource`, its open branches the app's where it keeps them (0053), its lazy branches fetched as first opened (`load`, 0067), a side panel's head, boxed folds and a step rail's lines its options (0073), a rail drawn flat and columns of words too (0091), several lines chosen and moved together with `several`, `onChosen` and the source's `moveSeveral` (0203), a thing with a `picture` a tile among its lines (moonglass-217), its folds moving with `foldMotion`, a name cut short said whole in a tip, and a line standing for what it opens by a node's `opens` (0207); a panel folds with `app.foldGroup` (0044). **The dock's tabs as a browser's** are `tab-look: browser`, the chosen tab cut out of a band by the gliding mark (0208); **the agent over a composer is an `AgentLine`**, its words and choices the app's (0209); code's room under its last line is `CodeView roomBelow` (0210); and a scroller whose bar keeps out of sight at rest says `mg-quiet-scroll`, a part whose scrollers all do `mg-quiet-scrolls`; where the pointer is a finger, outline lines and menu items are a finger tall (0211), and so is the playback bar, whose
timeline tells nothing until a finger goes along it or lifts (0226, the rule `fingerSlide`). **Every view has an
  address** through `app.places.routes`; a place goes on in its tab with `placeLink` or `app.places.go`, keeps what it
  would lose with `useKept`, says it is unsaved with `useUnsaved` (the question in the app's words by `app.places.leavingWords`, 0134), and a tab is closed with `app.closeTab` (0046). **One thing more beside a tab is its side peek**: `peekLink`, kept per tab in
  `app.peeks`, with a trail of its own (0058), its head holding a route's `headActs`, and no title where the route is `untitled` (its own row of tabs `ViewTabs look="drawer"`, 0151). **A focus given a frame later goes through `focusLater`** (0056), with `over` for what a button in a dialog opens on the page's body and `then` for words chosen or a caret put once it is given (moonglass-182). **A
  value tuned by eye is a layout token** (`app.tokens`, 0052), read from its CSS variable with the default as fallback;
  words an app tunes (a line, examples, a choice of backdrop) are tokens of words (0057), read with `text`, `lines` and
  `choice`; a size that says `lengths` takes a length written in CSS, checked piece by piece (0091). **A size of text is written times `--mg-size`**, a row's or control's height times `--mg-tall` and its
  padding times `--mg-density`, and rows laid out by number read `useRowHeight` (0061); the text's line height is the
  `line` token, a kit button's height `button-height`, and prose's page type tokens (0072); an overlay's measures (the palette, the search, the keys' sheet, a dialog's place, a toast) are variables a look sets (0130); a person's look is
  `wearLooks`, dark, light or following the system by `wearAppearance`, every look both and `system` the first (0158),
  the switch's words and order the app's by `order` and `names` (moonglass-124); **a refusal or an error is drawn in `var(--mg-error)`** (0066), a button is `mg-button`, drawn by the kit with or without `mg-control`, `quiet` or `ghost` bare until pointed at (moonglass-157), and a button that removes is `mg-button danger`, plain at rest and in that ink only pointed at or with the keyboard (0190), but for the one that deletes for good in the question that asks first, red with white words, `mg-button danger filled` (`askSure` with `forever`, 0197). **Markdown is drawn by `Prose`** from plain values, never as HTML, and written in a `MarkdownEditor` beside how it reads (0187); an image only through the app's
  `resolveImage` (0062), a fenced block of a language the app knows by its `fences` (moonglass-125), a table seen as a chart by its reader with `charts` (0185); a link the app draws by `links`, a mention written `@[words](address)` among them, and in a message's words by `MessageList links` (gap 310); a mention of a person, agent, page or
  card a `MentionChip`, drawn through a mark or in a field, who it is and what it opens the app's (0168); a link alone on its line a `LinkCard`, a run of them a `LinkFeed`, a page's so by
  `linkCards`, what each says the app's (0195); a page's tabs a `TabsBlock`, written where they stand with `edit`, the app's own lines in a tab's menu its `lines` (gap 309); a page's blocks in columns a `LayoutColumns`, its widths the
  app's as shares, moved by a handle or the keys and stacked when narrow (0169); a block of code's Run a `CodeRun` under
  Prose's own code through a fence's `code`, the app running it, asking first or refusing (0170); a diagram a `DiagramView` of what the app
  read its text into, laid out by `layDiagram`, opened whole with the keys of every surface (0171); a 3D model a `ModelStage`
  round the three module's `modelIn3d` of what the app read, its acts and line Mythwright's (0172); a comment pinned on a spot or an
  area of any surface `Pins`, the area drawn by a drag or the keys (0173); a page under it as a block where the app names it (`pageBlock`, 0079).
- **The desktop window is `moonglass-window`** (0049): an app runs in it unchanged; what it knows of the window is
  `src/core/desktop.ts` (`isDesktop()`), and its top is drawn by `desktopChrome()` (the kit's `TopBar` draws it), with
  `data-drag-region` on what moves the window; where a file the page saves goes is `askWhereToSave`, as the person
  chooses (moonglass-156). The window's crate keeps Mythwright's rules: no `unsafe`, clippy
  denies all, one test binary (`tests/suite`), offline with cached crates only. `desktop/README.md` says the rest.
- **A side menu or sheet is a drawer** (0011): registered in `app.drawers` (its command and key come with it) and
  drawn by `AppDrawer`, or `Drawer` for state the app keeps; never a panel of an app's own with its own focus rules.
  One thing's details over a view is a `ViewDrawer`, its size the app's to keep (0175); all slide by the `drawer` kind.
- **A line has a key of its own, never its place** (moonglass-168): lines come and go under a pointer, and a press ends on what
  it began on (`src/preact/heldpress.ts`) only where that line's element stays. Nothing open is made again to draw it anew.
- **A table that follows its end stands at its very end after each draw** (moonglass-243), until somebody scrolls it away: a scroll its own box
  made is told from a person's by `heldByItsBox`.
- **A list that follows its foot is kept there by `keepPlace`** (moonglass-216): whether it was there is asked before its box changes
  height, never after, and a box out of sight changes nothing. A scroll that a box written in under it makes as it is measured is no
  person's (`heldByItsBox`).
- **Whatever a view does to its rows is said over them** (moonglass-223): every part of its filter, a group and a condition of the
  app's own too (`OwnRule`, moonglass-234), is a chip, and a change to one leaves the others as they were (`withPart`, `withoutPart`).
- **A filter offers only what can be done** (moonglass-237): the ways of a column come from `waysOf` alone, its kind's or those the app says
  (`Field.ways`), and a rule that holds another already keeps it.
- **Loading is never shown as empty** (0196): a source says how its list stands (`stands`: `'reading'`, `'here'` or why not), a part
  that shows a list draws `listShows` and `ListStanding` in its place, and says it is empty only where that says so.
- **Nothing is lit before somebody gets there** (moonglass-208): a list opened by the pointer lights no line until one is pointed at
  or a key pressed, the first arrow lighting the first; reached by the keys, the first is lit. What was opened keeps no mark.
- **Sections fold by the boxed plus and minus, and an open button has one ground and no frame** (moonglass-204): `foldMarkOf`, and
  `src/styles/openbutton.css`, where a new kind of button that opens something is added.
- **A choice is a coloured tag, the same wherever it is drawn** (moonglass-209): `ChoiceTag`, chosen from a `TagSelect`, its tone
  `choiceTone`'s. Words that may be longer than their room end in three dots, in an element of their own inside a flex box.
- **The browser checks no spelling unless an app asks** (moonglass-220): every box that takes words says `spellcheck={false}`, or hands on the
  app's `spellcheck`, off by default; `test/spelling.test.ts` fails on one that says nothing.
- **A line nobody sees gives nothing to scroll to** (moonglass-421): taken out of the flow and clipped away, it has `overflow: hidden`, and
  `top: 0; left: 0` or an element of its part round it that is positioned, named in `test/hiddenlines.test.ts`.
- **A row that scrolls sideways says so** (moonglass-212): it fades at the edge it is cut at, by `useCutEdges`, and nowhere where it fits; code and a diagram too, a line of code
  by itself and its number never (moonglass-322).
- **A name that opens its thing is underlined as it is pointed at, with nothing behind it** (0198): a new kind goes in `src/styles/names.css` and
  `test/names.test.ts`; a line of an app's list that is a title says `named`. A button with a word of its own keeps its ground.
- **Words that warn are in the look's red, and it can be read** (moonglass-233): `var(--mg-error)` and never a red of a part's own, 4.5 to one
  or more on every ground of the look's, worked out in `test/errorink.test.ts`.
  Green words (`--mg-go` and `--mg-good`) meet the same contrast in `test/errorink.test.ts`, including on added lines and badges.
- **What tells a control stands out by three to one** (moonglass-221), in every look, dark and light: worked out from the looks' own colours in a
  test (`test/switches.test.ts`), never judged by eye. A new switch is added to `src/styles/switches.css`.
- **What opened it closes it** (0174): a part that opens something is put away through `usePutAway` (`src/preact/opener.ts`),
  `Popover` or `app.menus`, never by a listener of its own, and its button says `aria-haspopup` and `aria-expanded`.
- **What opens and closes goes through presence** (0009): never `return null` the moment it is closed; wrap it in
  `<Presence>` (or `usePresence`), so it leaves softly and the tier and the motion decide whether it moves.
- **Frame rules** as Mythwright keeps them: a drag writes at most once a frame and tells its owner on release; a
  list draws only the rows in sight; a viewport draws nothing while nothing moves.
- **Keys for everything** (0005): a new command is bound in a keymap or marked `paletteOnly`; a surface that zooms or
  pans uses `navigate` (or `ZoomArea`, or `threeSurface` with `app`), so it has the keys and gestures every app has.
  The browser checks hold the demo and the starter to `app.unreachable()` being empty.
- **Read the graphics card without a device or canvas** with `gpuAdapterInfo()` from `src/gpu`. Pass its answer to
  `gpuAdapterGrid` for a `PropertyView` of the facts or the reason WebGPU offered none (moonglass-317).
- **GPU work is built from `src/gpu`** (0008): primitives, not an engine. A device comes from `acquire` (the ladder,
  with its reason shown), or for many canvases from `acquireDevice` once, each canvas configured from it and
  unconfigured as it leaves sight (0142), in the colour space asked (`colorSpace`: sRGB, display-p3 or the screen's, moonglass-174); only textures, a full-screen pass, targets and read-back are shared, everything else is the
  rung's own through `raw`; a shader is the app's own forms (WGSL, GLSL ES 3.0, a 2D form), never translated, never
  taken from another project; it draws in `app.frames`, never a loop of its own. A shader in the kit or an example
  claims a rung only if it meets the same pixel table there (`examples/effects/expect.ts`).
- **A backdrop is a scene on the layer** (0010; bubbles, flowers whose petals the core lays out as triangles, 0176, and snow, rain and empty space drawn by one sprite painter a rung,
  0167, 0233), its targeting display in the look's colours (`--mg-hud-*`, 0155): its model pure in `src/core/` with tests, a painter for each rung it
  draws on, its pace from the manners (`src/core/backdrop.ts`), never a loop or a rate of its own. **What a person changes
  of it is `BackdropControls`** (0179), laid over what the app says; its command is the one no list says (`UNLISTED`), and
  whatever lists commands asks `isListed`.
- **The dock's main viewport lies under its panels** (0164): `Workbench`'s `main` names it and `viewport` (or the
  token) says `over` or `beside`; a surface fits into `roomOf` and draws what stays put in `keptOf`.
- **Playback keeps its keys and timeline** in narrow panels (moonglass-345). Run `node test/transportfit.mjs` for the folding order, speed picker, drag and TopBar.
- **The middle of the dock keeps a least** (0186), `dock-middle`: in a narrow window the panels beside it give way and are put away to a
  strip (`src/core/narrow.ts`), never by changing the layout kept.
- **A panel folded or put away is hidden and kept** (0220), a view built as it is first shown; `putAway: 'down'` is for one that is not.
- **A guided tour is data** (0165): `readTour`'s steps, each lighting its target or its `light` (moonglass-144), waiting for Next unless Autoplay is ticked (0178), played by `TourPlayer` over a page, in a frame of no origin
  through `framedTourPage` and the page's `bridgeTour` (a template's in `TEMPLATE_TOUR_WORD`), or over its own page.
- **An editor template is data plus parts** (0017): its panels, dock and options as data (`info.ts`, pure, tested
  in `test/templates.test.ts`), its parts registering views, commands, keys and menus; the common changes go through
  its options, never its code. It keeps the kit's rules, and comes with its checks and shots. See
  [docs/templates.md](docs/templates.md). The content editor's publishing waits on an approval the app names, its rules
  in `src/core/content.ts` (0116). A simulation's model keeps to the contract in `src/core/simulation.ts`, played by
  the `simulation` template (0121); an app hands in its own model and stage by code (`mountTemplate`'s `code`), each
  checked as it comes, a 2D stage drawn only as the step, size or look changes, a three scene through `simIn3d` (0124).
  A messaging app is the `messaging` template (0232), fed by the app's `MessagingSource`; it fills the frame itself (`chrome.bare`),
  so each of its commands has a key or is in the palette.
- **A service is an extension** (0006): one module under `src/extensions/`, adding only through `on` (the
  registries), off until the person turns it on, reaching only the origins it declares, tested against a stand-in
  server. [docs/extensions.md](docs/extensions.md) is the guide, with Google Drive worked through.
- Tests are the specification; a test's name is a sentence that says what is true.
- **A browser check waits for what it names** (0050), never a fixed while: a part that moves in frames is timed from the
  press as the page heard it to the frame its state is seen in, allowed its duration and two of the longest frame gaps.
  A check that opens a view waits out the frame the view is given the keyboard in with `viewOpened` before it presses,
  reads or lets go of the keyboard (moonglass-130).
- Errors are sentences for the person reading them, and say what to do next.

## Security

- **moon glass holds no authority.** Mythwright is the only authority across the repositories (the owner, 2026-12-13):
  the kit keeps no keys, sessions or permissions, decides nothing about who may do what, and asks the app, which asks
  its server. A part that seems to need a rule of who may is an app's source answering yes or no with a sentence.
- **It draws untrusted text.** Prose is drawn from plain values, never as HTML (0062); a link goes only where `safeHref`
  lets it; an image is fetched only through the app's `resolveImage`. Nothing in `src/` makes markup from a string
  (`innerHTML`, `outerHTML`, `insertAdjacentHTML`, `dangerouslySetInnerHTML`): `test/markup.test.ts` fails on one,
  but where it is listed with why only the kit's own text can reach it. The list is empty.
- **The desktop window holds to its app** (0.47.1): it serves only what is inside its folder once links are followed,
  with a content policy and `nosniff`; its top goes only to the app's origin or a blank page; it hands out only whole
  `http`, `https` and `mailto` addresses; each app's web view store and cookies are its own, by its id. Each has a
  test that tries the way round it.
- **An embedded part runs in a frame of no origin**: a template exported as one file runs under ArgoFab's prototype
  policy, nothing fetched and storage refused, which `node test/sandboxed.mjs` holds.

## Rules of the repository

- Never download or install anything without the owner's word. The tools are this repository's own (moonglass-180):
  declared in `package.json` at one version each, locked in `package-lock.json`, read from `./node_modules`, which
  `npm ci` fills where downloading is allowed and `node scripts/fill-node-modules.mjs <folder>` fills by copying from a
  `node_modules` that holds them. Nothing reaches another repository's `node_modules` (`test/ownmodules.test.ts`).
- **A check copy builds the desktop window only when its card touches `desktop/`**: otherwise `./check --no-desktop`. A build leaves over
  1 GB in the copy, so where one is needed, that copy's `desktop/target` is removed as the check ends, and nothing else of the copy.
- No CI of GitHub's: pipelines are run through Mythwright's own events.
- Written as if public: nothing personal in a commit or a file. Keys go in `~/.config`, never here.
- Ideas are ported from Mythwright's client and Argo (read only) as contracts, without their history.
