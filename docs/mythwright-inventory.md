# What Mythwright's client needs from moon glass

**As it was read on 2026-12-13, and not kept up since**: much that it calls missing has been built.
`node scripts/parts.mjs --find "…"` says what there is today.

Mythwright's web client is to move onto moon glass piece by piece, each surface behind the client checks it already
has, which must pass unchanged. This page lists every visual capability that client uses: what moon glass has for it
today (the exact part), what is missing, and a size. It ends with a proposed order. It was read from Mythwright's
public repository (`ui/`, `docs/working/client*.md`, the client checks list) on 2026-12-13.

**Sizes** are the work in moon glass, as a kit, not the client's own lines: **S** under 500 lines, **M** 500 to
1,500, **L** 1,500 to 4,000, **XL** more. They are estimates, marked so; the client's own lines are measured.

## The client in figures

- About 183,000 lines of TypeScript and TSX in `ui/src` (508 view files), 173 stylesheets, 439 unit tests, and 488
  headless browser checks in `ui/scripts/`.
- Preact without compat, with `@preact/signals`; ProseMirror for the block editor, CodeMirror 6 for code, Mermaid and
  three.js loaded on demand. Everything else is written by hand: routing, widgets, drag and drop, windowed lists,
  toasts, menus, pickers, charts, graph layout, emoji data and diffs.
- The checks select by the client's class names and `data-` attributes (thousands of selectors). A moon glass part
  that replaces a client part must take the app's names (`names={…}`) and keep its `data-` states.

## The rules the client keeps, which a moon glass part must keep too

| Rule | moon glass today |
|---|---|
| Never poll: read once, then follow one event stream; merge what arrives during a read by id. | Parts are fed through sources (`TableSource`) and never fetch; the binding follows events. **Kept.** |
| Every action a command with an id and a context; keys rebindable in layers. | Commands, contexts, keymap layers (0005). **Kept.** |
| One focus ring, `:focus-visible` only, never the accent. | Focus is styled per part. **Check each part** against the client's ring token. |
| Dialogs trap Tab and give focus back; Esc closes one thing at a time. | Drawers, dialogs (0011, 0023). **Kept.** |
| Floating things are put on `body`, never clip, never push the layout. | Palette, sheet, menus, tooltip are fixed. **No general `Floating` yet** (see context menus). |
| Motion by `transform` and `opacity` only; one signal for reduced motion; leaving elements are inert copies. | Presence (0009) and calm motion. **Kept.** |
| Edges tell nobody until released; a drag writes once a frame. | Held edges, frame rules. **Kept.** |
| Rows windowed (tables, board columns). | Windowed table. **Kept for tables; board missing.** |
| Tooltips come from `title`, drawn by the client. | moon glass reads `data-tip` (0023). **Missing: reading `title` too.** |
| Light mode is a root attribute; font sizes, heights and corners through `--size`, `--tall`, `--round`. | Looks and tiers, radius tokens (0021). **Missing: the client's scale tokens as a look.** |
| No fonts fetched; heavy parts loaded on demand. | moon glass fetches nothing; three.js is optional. **Kept.** |
| Preact only, files under 1,000 lines, global class names chosen with care. | The same rules. **Kept.** |

## The inventory

| # | Capability | Client (lines) | moon glass today | Missing | Size |
|---|---|---|---|---|---|
| 1 | Context menus, dropdowns, popovers | ~2,100 | The composer's + menu, the tab list menu, the template menus (`src/templates/kit.tsx`) | A general menu: one at a time on `body`, submenus with pointer grace, arrows and typeahead, Shift+F10 and long press, `data-current`, focus back on Esc; an anchored `Floating` | M |
| 2 | Toasts and status overlays | ~400 of ~3,500 | `kit.say` in the templates (one line) | Toasts at a corner by presence, 3.5 s or 7 s with Undo, stacked; a "waiting for the server" dim | S |
| 3 | Tooltips | (in `tips.ts`) | `tooltip()`, `Tips`, `tipPlace` (0023) | Reading the native `title` as well (the client's rule) behind an option | S |
| 4 | Form fields and pickers | ~4,600 | `PropertyView` rows (text, number, choice, toggle), immediate panels, the cell editor (`celledit.tsx`) | A `Field` with its refusal sentence beside it, a select that looks like a field, a tag box, a date picker, a colour picker, a disabled fieldset; a form builder stays the app's | M |
| 5 | The composer and sending | ~4,800 with channels | `Composer`: grows, + menu, chips, drop and paste, Enter, `look="glass"` (0023) | `@` and `/` autocomplete beside the caret, Up to recall, a folding toolbar, "Sending…" drawn faint, the words back on a refusal, a typing indicator | M |
| 6 | Tables and table views | ~17,500 | Windowed table, cells edited in place, a chosen row, following new rows, column widths (`table.tsx`, `windowed.ts`, `cells.ts`) | Filter (nested and/or chips), sort, group bands, conditional colour; view tabs with private views and shared-view drafts; the column head menu (icon, rename, retype, hide, reorder by drag); row choosing with a bulk bar; paging; list, gallery, calendar and order layouts; narrow tables as cards | L |
| 7 | Boards and cards | ~8,100 | Nothing (ArgoFab and the templates draw their own) | `src/core/board.ts` (columns, a window of cards per column, where a drop lands, moves by keys) and `Board` with a `BoardSource`, drag between columns, moves by others animated, `m` plus a column letter; the card face and drawer stay the app's | L |
| 8 | The graph | ~3,400 | `navigate`, `ZoomArea`, `threeSurface`, the GPU ladder | A graph surface: force layout in a worker, a 2D canvas drawing, labels that avoid each other, neighbours lit, arrows to the nearest linked node, filters; 3D through `src/three`; 8,000 nodes | L |
| 9 | Comments, discussions, mentions | ~5,100 | Pins: comments at a spot, numbered, threaded, resolved (`pins.ts`, `pins.tsx`) | Threaded replies folded past three, comments in a margin beside chosen words, `@` people and agents, the sending state | M |
| 10 | Keymaps, the shortcut sheet, Vim | ~3,500 | Keymap layers, contexts, held keys, the `?` sheet, the palette | A Hotkeys page part (rebind, clashes, JSON); F6 round the panes; Vim mode (Normal, Insert, Visual, counts, operators, text objects, registers, a status line) | L |
| 11 | The command palette and search | ~2,200 | `Palette` (commands with their keys, fuzzy) | Recently used first; a search-everything box with filters typed among the words (the search itself is the app's) | S |
| 12 | Side panel: trees and outline | ~10,600 | `TreeView` (`tree.ts`: lines, keys, filter), `Rail`, held edges | Toggle and mark columns, fold styles, Collapse/Expand all, row buttons that fade in, drag and Alt+arrows to rearrange, a slide to fold the panel, Pinned and Recents sections | M |
| 13 | Drag and drop | ~2,500 spread | Tab drag (`tabdrag.ts`), held edges, file drop on the composer, `ZoomArea` items | One drag primitive: list and tree reorder with a drop line, between containers, by keys as well, Esc to cancel, nothing under the pointer as it begins; file drop zones | M |
| 14 | Routing and tabs | ~6,400 | The dock: groups, splits, tab strip, tab drag, overflow list, layout as JSON (`dock.ts`, `TabStrip`) | An address for every view and its grammar; in-place browsing with history (no tab strip in a browser); tab sets per workspace; a tab restored exactly as left; a breadcrumb in the same tab; unsaved-changes prompt | M |
| 15 | The drawer (side peek) | (in the frame) | Drawers (0011) | A drawer belonging to a tab with its own back trail; "one thing at a time at the right" | S |
| 16 | Inbox and notices | ~3,500 | Nothing specific | A line list that holds still under the pointer, read on sight, save and put away; the inbox's content stays the app's | S |
| 17 | Charts | ~5,200 | `Chart` (bars, line), `Sparkline`, `StatTile` (`charts.ts`) | Scatter and stacked, several series with a legend and point shapes, a log scale, range zoom, a tip near a mark, panels per unit, eight categorical colours per theme | M |
| 18 | Attachments and viewers | ~4,700 | The composer's chips and thumbnails; `threeSurface` for 3D | A preview before sending (pictures, CSV as a table, text, PDF), a gallery and carousel (fit, 100%, previous and next), video and audio, upload progress | M |
| 19 | Emoji and reactions | ~1,500 | Nothing | A picker (recent first, a custom section), `:shortcode` offers, reaction pills with counts that toggle; the emoji list is data the app gives | S |
| 20 | Themes and looks | ~3,100 | Looks (glow, neutral, calm), tiers, radius tokens, `data-theme` | The client's look as a moon glass look, the same at every tier: themes from eight chosen colours with the rest derived, a light variant, readability checked, the `--size`, `--tall`, `--round`, `--density` scales, a person's own stylesheet | M |
| 21 | Prose, markdown and code display | ~4,700 | Nothing | A Markdown renderer, code blocks with Copy, a diff view, a JSON tree; Mermaid stays an on-demand add-on | M |
| 22 | Desktop window chrome | ~2,200 Rust, ~500 client | The tab strip | A title bar drawn by the page (drag region, window buttons over IPC the app wires); the tab strip as the title bar | S |
| 23 | Live pages and visuals | ~1,200 | `simbridge.ts` (the frame protocol), the sandboxed template export | Nothing more for the kit; the pages themselves are the app's | S |
| 24 | Settings | ~3,200 | Dialogs with sections (0023), the settings registry | A settings page laid out as a section list (the dialog's list, full page) | S |
| 25 | The design canvas | ~13,400 | `navigate`, `ZoomArea`, selection, history, the templates' canvases | ~~The canvas stays the app's (frames rendered as HTML); the kit can give snapping, a layers tree and an inspector from parts it has~~ Superseded by [decision 0068](decisions/0068-the-design-canvas-is-a-moon-glass-part.md): `FrameCanvas` is a moon glass part, frames drawn as HTML, every change answered by the app | XL |
| 26 | Rich text with live collaboration | ~11,700 | Nothing | A block editor (ProseMirror today, Markdown kept byte for byte), the `/` menu, block handles, a bubble bar, comments in the margin, carets of others, OT with the server as authority; the client's editor stays the app's until the last step | XL |

## Proposed order

Biggest leverage and lowest risk first: the small shared parts every surface uses, then the surfaces Mythwright's own
migration plan names (the composer as the pilot, then the board, the table, the graph, pins and the keymap), then the
frame, and rich text last as the largest. Each step lands with its checks passing unchanged in the client.

| Step | What | Why here | Size |
|---|---|---|---|
| 1 | Menus and `Floating` (1), toasts (2), `title` tooltips (3) | Every later surface uses them; small, no data | M |
| 2 | Fields and pickers (4) | Forms, table cells and settings all need them | M |
| 3 | The composer's sending state and autocomplete (5), emoji and reactions (19) | The pilot surface; ArgoFab needs the same | M |
| 4 | Boards (7), with the drag primitive (13) | The surface ArgoFab also draws today; drag is shared with trees and tables | L |
| 5 | Table views (6) | The largest leverage: every table, and a board laid out as a table | L |
| 6 | The graph (8) | One surface, well bounded, shared with ArgoFab's plan | L |
| 7 | Comments and mentions (9), attachments and viewers (18), charts (17) | Built on menus, fields and the composer | M each |
| 8 | Keymaps page and Vim (10), palette additions (11) | Self-contained, and keyboard-first throughout | L |
| 9 | The frame: side panel (12), routing and tabs (14), drawer per tab (15), inbox lines (16), settings page (24), desktop chrome (22) | Last of the frame, once its views have moved | M each |
| 10 | Themes and looks (20), prose display (21) | The client's look carried over, so its pictures do not change | M |
| 11 | The design canvas (25) | A moon glass part since decision 0068 | XL |
| 12 | Rich text with collaboration (26) | The largest; stays the app's until here | XL |

## In one line

moon glass has the frame's bones (dock, tabs, commands and keys, drawers, dialogs, the windowed table, the composer,
pins, presence, tiers); what is missing is, by size, table views, the board, the graph and rich text, with a dozen
small shared parts in front of them.
