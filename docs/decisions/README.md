# Architectural decisions

The ledger of the decisions that shape moon glass: each with the reasons it was made, the alternatives that lost
and what it costs. It is kept the way Mythwright and ArgoFab keep theirs, so that when a part of the design
is questioned again, the conversation already had is read first, and a change of mind is made in the open.

moon glass was first decided in ArgoFab's ledger (`argofab/docs/decisions/`, its 0008 and 0009, written when
ArgoFab was still called carmack-factory) and given a repository of its own by
that ledger's 0010. The first two entries here restate those decisions as moon glass's own, citing where they were
first recorded; ArgoFab's entries are not changed.

## Reading it

- Read the entries that touch an area before you propose new structure there.
- An **accepted** decision holds. A proposal that goes against one says so, names the entry, and argues for a new
  entry that supersedes it. A change that quietly undoes an accepted decision is a fault even when every check
  passes.
- A **proposed** decision is still being designed or reviewed. Nothing may rely on it yet.
- A **superseded** decision no longer holds. It stays, so the reasons it lost are still on record, and it links to
  the entry that replaced it.

## Adding one

1. Copy [template.md](template.md) to `NNNN-short-name.md`, with the next unused number, four digits, and a name of
   lowercase letters, digits and dashes.
2. Fill in every section. Keep it short. Write the reasons as they were given, and cite where (the owner's word with
   its date, the spec, a commit). A reason found later belongs in a new entry.
3. Add a row for it to the index below with the same status and date.

## Superseding one

A decision is never rewritten to say something it did not say, and its file is never deleted.

1. Write the new decision as a new entry. Say in its Context which entry it replaces and why.
2. In the old entry, change only the Status, to `superseded by [NNNN](NNNN-short-name.md)`.
3. Change the old entry's status in the index too.

## The format

Each entry has these sections, in this order: Status (`accepted`, `proposed`, or `superseded by
[NNNN](NNNN-short-name.md)`), Date (`YYYY-MM-DD`), Context, Decision, Reasons, Alternatives considered,
Consequences, Where it lives. `./check` (its `ledger` gate) holds every entry to them, a superseded entry to an entry
that exists, and this index to every entry with its status and date.

## Index

| Number | Title | Status | Date |
|---|---|---|---|
| [0001](0001-the-look-degrades-on-purpose.md) | moon glass degrades the look on purpose; the canvas falls back between technologies | superseded by [0008](0008-gpu-primitives-on-a-ladder-and-native-shaders.md) | 2026-12-11 |
| [0002](0002-panels-are-html-viewports-are-canvas.md) | Panels are HTML; viewports are canvas | accepted | 2026-12-11 |
| [0003](0003-a-pure-core-a-thin-binding-and-the-docks-contract.md) | A pure core, a thin binding, and the dock's contract | proposed | 2026-12-11 |
| [0004](0004-looks-apart-from-tiers-and-an-optional-three-module.md) | Looks apart from the tiers, and an optional three.js module | proposed | 2026-12-11 |
| [0005](0005-every-app-has-keys-and-one-navigation.md) | Every app has keys for everything, and one way to zoom, pan and drag | accepted | 2026-12-11 |
| [0006](0006-extensions-through-the-registries.md) | Extensions add to an app through its registries, off until the person turns them on | proposed | 2026-12-11 |
| [0007](0007-a-host-plays-a-transport-by-its-own-protocol.md) | A host page plays a transport by its own protocol, through an optional bridge, its word given as data | proposed | 2026-12-12 |
| [0008](0008-gpu-primitives-on-a-ladder-and-native-shaders.md) | moon glass provides the visual layer: GPU primitives on a ladder, native shaders, and the tiers | accepted | 2026-12-12 |
| [0009](0009-presence-one-primitive-for-appearing-and-leaving.md) | Presence: one primitive for appearing and leaving, decided by the tier and the motion | accepted | 2026-12-12 |
| [0010](0010-a-backdrop-layer-with-scenes-on-the-ladder.md) | A backdrop layer behind the page, with scenes drawn on the ladder, and bubbles the first | accepted | 2026-12-12 |
| [0011](0011-drawers-a-side-menu-every-app-gets.md) | Drawers: a side menu or sheet every app gets, sliding by presence, registered by name | accepted | 2026-12-12 |
| [0012](0012-the-flow-goes-round-the-content.md) | A backdrop's flow goes round the page's content, as obstacles in a curl-noise field | accepted | 2026-12-12 |
| [0013](0013-a-passer-now-and-then.md) | A passer now and then drifts behind the content | accepted | 2026-12-12 |
| [0014](0014-bubbles-that-wobble-and-stream.md) | Bubbles that wobble and whose film streams | accepted | 2026-12-12 |
| [0015](0015-flowers-the-second-scene.md) | Flowers, the second backdrop scene | accepted | 2026-12-12 |
| [0016](0016-inspecting-a-backdrops-things.md) | Inspecting a backdrop's things: a targeting display of the model's own figures | superseded by [0018](0018-inspecting-by-a-click-the-label-kept-off-the-content.md) | 2026-12-12 |
| [0017](0017-editor-templates-playable-from-the-first-description.md) | Editor templates: playable layouts an agent starts a prototype from, as data and parts, exported as one file | accepted | 2026-12-12 |
| [0018](0018-inspecting-by-a-click-the-label-kept-off-the-content.md) | Inspecting by a click, with the label kept off the content and a grey leader | accepted | 2026-12-12 |
| [0019](0019-places-change-smoothly-and-eviction-is-gentle.md) | The places kept clear change smoothly, and a bubble is moved out gently and one way | superseded by [0033](0033-a-way-out-leads-out-and-a-resting-layer-keeps-clear.md) | 2026-12-12 |
| [0020](0020-a-bubble-moved-out-stays-out.md) | A bubble moved out stays out, and a long frame is not one leap | superseded by [0025](0025-eviction-goes-by-the-clock.md) | 2026-12-13 |
| [0021](0021-corners-nearly-square.md) | Corners nearly square | accepted | 2026-12-13 |
| [0022](0022-no-chatter-at-the-edge.md) | No chatter at the edge, and a read off by a fraction is no change | accepted | 2026-12-13 |
| [0023](0023-the-visual-layer-lifted-from-argofab.md) | The visual layer ArgoFab built is lifted into moon glass | accepted | 2026-12-13 |
| [0024](0024-shots-held-to-baselines.md) | Every shot is held to a baseline | superseded by [0026](0026-what-moves-is-hidden-for-a-shot.md) | 2026-12-13 |
| [0025](0025-eviction-goes-by-the-clock.md) | Eviction goes by the clock, and a bubble moved out stays out | accepted | 2026-12-13 |
| [0026](0026-what-moves-is-hidden-for-a-shot.md) | What moves is hidden for a shot, not painted over | accepted | 2026-12-13 |
| [0027](0027-menus-and-toasts.md) | Menus and toasts are the kit's, and a native title is the kit's tooltip | accepted | 2026-12-13 |
| [0028](0028-fields-and-pickers.md) | Fields and pickers are the kit's | accepted | 2026-12-13 |
| [0029](0029-the-composer-sends-as-a-conversation-does.md) | The composer sends as a conversation does | accepted | 2026-12-13 |
| [0030](0030-a-board-and-the-drag-primitive.md) | A board fed through a source, and one drag primitive | accepted | 2026-12-13 |
| [0031](0031-a-tables-views.md) | A table's views are data, shared ones drafted | accepted | 2026-12-13 |
| [0032](0032-a-graph-laid-out-in-the-frames.md) | A graph fed through a source, laid out in the app's frames | superseded by [0035](0035-a-graph-laid-out-in-a-worker.md) | 2026-12-13 |
| [0033](0033-a-way-out-leads-out-and-a-resting-layer-keeps-clear.md) | A way out leads out, and a resting layer still keeps content clear | accepted | 2026-12-13 |
| [0034](0034-rows-chosen-and-rows-fetched.md) | Rows are chosen as a person expects, acted on through the app's actions, and fetched a page at a time | accepted | 2026-12-13 |
| [0035](0035-a-graph-laid-out-in-a-worker.md) | A graph is laid out in a worker, to the same places as on the page | accepted | 2026-12-13 |
| [0036](0036-a-views-layouts-and-colours.md) | A view shows its rows as a table, a gallery, a list or a calendar, coloured by rules | accepted | 2026-12-13 |
| [0037](0037-comments-on-a-text.md) | Comments stand in a margin beside the words they are on, fed through a source | accepted | 2026-12-13 |
| [0038](0038-attachments-and-the-viewer.md) | Attachments are chips that open one viewer, before and after they are sent | accepted | 2026-12-13 |
| [0039](0039-charts-of-several-series.md) | Charts of several series, each told by colour and shape, zoomed and walked by the keys | accepted | 2026-12-13 |
| [0040](0040-a-persons-own-keys.md) | A person changes any key on the Hotkeys page, told first what it would clash with, and F6 goes round the panes | accepted | 2026-12-13 |
| [0041](0041-vim-mode.md) | Vim mode in the boxes written in, off until a person turns it on | accepted | 2026-12-13 |
| [0042](0042-vim-search-and-parity.md) | Vim mode searches, and has what Mythwright's Vim has | accepted | 2026-12-13 |
| [0043](0043-recent-commands-and-search-everything.md) | The palette puts commands used lately first, and one box searches everything the app registers | accepted | 2026-12-13 |
| [0044](0044-a-side-panels-outline-and-a-folded-panel.md) | A side panel is an outline a person rearranges, and a panel folds to a strip at its edge | accepted | 2026-12-13 |
| [0045](0045-a-backdrop-put-up-again-draws-again.md) | A backdrop put up again draws again: a failed or soon-lost device takes the rung below, and the person's presence wakes a rest | accepted | 2026-12-13 |
| [0046](0046-addresses-walks-and-sets-of-tabs.md) | Every view has an address; a tab walks back and forth in place under a breadcrumb, is shown again as it was left, and asks before unsaved changes go; each workspace has its own tabs | accepted | 2026-12-13 |
| [0047](0047-the-chosen-ones-mark-glides-by-default.md) | The chosen one's mark glides by default in every tab and section list, as Mythwright's does | accepted | 2026-12-13 |
| [0048](0048-motion-has-one-source-an-app-can-say.md) | Motion has one source an app can say: system, on or off, read by every part | accepted | 2026-12-13 |
| [0049](0049-a-desktop-window-every-app-can-run-in.md) | A desktop window every app can run in, whose top the page draws | accepted | 2026-12-13 |
| [0050](0050-a-check-waits-for-what-it-names.md) | A check waits for what it names, timed from the page's own press and frames | accepted | 2026-12-13 |
| [0051](0051-a-layer-keeps-the-gpu-at-most-two-frames-behind.md) | A layer gives the GPU no frame while two of its own are unfinished, and lets a device go once its frames are done | accepted | 2026-12-13 |
| [0052](0052-layout-tokens-applied-while-the-app-runs.md) | Layout tokens are data an app applies while it runs: checked one by one, the last good kept, read by the stage, fitted text, display type and backdrop | accepted | 2026-12-13 |
| [0053](0053-an-outline-an-app-keeps.md) | An outline an app keeps: its open branches, its sections, and each line's mark, count and state | accepted | 2026-12-13 |
| [0054](0054-a-still-demo-is-still-and-no-tip-under-a-held-button.md) | A still demo is still from its first frame, and no tooltip comes up while a button is held | accepted | 2026-12-13 |
| [0055](0055-inbox-lines.md) | Inbox lines: read on sight, saved, put away or done, and a list that holds still while pointed at | accepted | 2026-12-13 |
| [0056](0056-a-focus-asked-for-earlier-never-takes-the-keyboard.md) | A focus asked for a frame ago is given only where the keyboard has not gone since, and never out of a modal | accepted | 2026-12-13 |
| [0057](0057-tokens-of-words.md) | Tokens of words: a line, a list of lines and a choice, through the same apply, refusal and last good value as the numbers | accepted | 2026-12-13 |
| [0058](0058-a-side-peek-for-each-tab.md) | A side peek for each tab: one thing more at its right, with a trail of its own | accepted | 2026-12-13 |
| [0059](0059-a-framed-stage-measured-from-the-page.md) | A framed stage measured from the page: the first line from above it, the foot held, the nav between, a page-wide foot and margin | accepted | 2026-12-13 |
| [0060](0060-a-settings-page-beside-the-dialog.md) | A settings page beside the dialog: the same sections as a whole page, each at its own address | accepted | 2026-12-13 |
| [0061](0061-mythwrights-looks-and-a-looks-scales.md) | Mythwright's looks as moon glass looks, and a look's scales as layout tokens | accepted | 2026-12-13 |
| [0062](0062-prose-drawn-from-plain-values.md) | Prose is Markdown read into plain values and drawn element by element, never as HTML | accepted | 2026-12-13 |
| [0063](0063-a-calendars-week-and-day.md) | A calendar's week and day, a row moved by a drag or the keys and asked of the source | accepted | 2026-12-13 |
| [0064](0064-a-view-the-server-shows.md) | A view the server shows: its filter, sorts, group and words asked of a paged source | accepted | 2026-12-13 |
| [0065](0065-an-inbox-change-answered-later.md) | An inbox change may be answered later, the line drawn as it will be and put back if refused | accepted | 2026-12-13 |
| [0066](0066-one-error-ink.md) | One error ink, said by every look | accepted | 2026-12-13 |
| [0067](0067-an-outlines-lazy-children.md) | An outline's lazy children: fetched as a branch is first opened, a loading line then the children or the refusal | accepted | 2026-12-13 |
| [0068](0068-the-design-canvas-is-a-moon-glass-part.md) | The design canvas is a moon glass part: `FrameCanvas`, an endless board of frames drawn as HTML | accepted | 2026-12-13 |
| [0069](0069-avatars-a-switcher-and-a-page-head.md) | Avatars, a workspace switcher and a page head are the kit's | accepted | 2026-12-13 |
| [0070](0070-a-group-with-no-strip-and-rail-items.md) | A dock group may go without its tab strip, and a rail item may run a command and carry a badge | accepted | 2026-12-13 |
| [0071](0071-prose-for-messages-contents-and-the-apps-marks.md) | Prose for messages, a page's contents, and marks the app draws in the words | accepted | 2026-12-13 |
| [0072](0072-the-looks-text-buttons-and-a-pages-type-as-tokens.md) | The look's text, its buttons and a page's type, as tokens | accepted | 2026-12-13 |
| [0073](0073-one-outline-for-a-side-panel-and-a-step-rail.md) | One outline for a side panel and a step rail | accepted | 2026-12-13 |
| [0074](0074-a-board-with-open-columns-and-cards-sized-by-their-face.md) | A board with open columns, and cards as tall as their face | accepted | 2026-12-13 |
| [0075](0075-a-compact-page-head-and-views-as-icons.md) | A compact page head, and a thing's views and tools as icons | accepted | 2026-12-13 |
| [0076](0076-a-tables-look-as-options.md) | A table's look as options: a grid and a list in columns | accepted | 2026-12-13 |
| [0077](0077-a-view-the-app-draws-and-a-field-as-a-form-draws-it.md) | A view the app draws, and a field as a form draws it | accepted | 2026-12-13 |
| [0078](0078-search-placed-in-a-page-a-boxed-panel-badges-and-tags.md) | The search placed in a page, a boxed panel, a status badge and tags in tones | accepted | 2026-12-13 |
| [0079](0079-a-pages-top-row-and-its-pages-as-blocks.md) | A page's top row, its type as a look sets it, and the pages under it as blocks | accepted | 2026-12-13 |
| [0080](0080-the-composers-folding-toolbar.md) | The composer's formatting toolbar, folding, and the composer drawn flush | accepted | 2026-12-13 |
| [0081](0081-rows-under-a-band-a-table-as-cards-and-a-rows-tools.md) | The app's rows under a band, a narrow table as cards, and a row's tools | accepted | 2026-12-13 |
| [0082](0082-a-message-list-laid-out-by-measured-heights.md) | A message list, laid out by measured heights and kept where it is read | accepted | 2026-12-13 |
| [0083](0083-the-frames-measures-and-a-menus-quiet-lines.md) | The frame's measures as tokens, a thin edge between panels, and a menu's quiet lines | accepted | 2026-12-13 |
| [0084](0084-a-log-that-follows-a-stream.md) | A log that follows a stream, and a message list's parts and reveal | accepted | 2026-12-13 |
| [0085](0085-a-runs-steps-as-boxes-and-as-a-graph-in-run-order.md) | A run's steps as a row of boxes and as a graph laid out in the order they ran | accepted | 2026-12-13 |
| [0086](0086-a-value-raw-or-as-a-tree-and-a-value-diff.md) | A value raw or as a tree, and two values' differences as one tree | accepted | 2026-12-13 |
| [0087](0087-a-diff-view-and-a-code-view-drawn-a-row-at-a-time.md) | A diff view, and a code view and editor, drawn a row at a time with no outside editor | accepted | 2026-12-13 |
| [0088](0088-a-graph-drawn-as-mythwrights-and-in-three-dimensions.md) | A graph drawn as Mythwright's, and in three dimensions through a painter the app hands it | accepted | 2026-12-13 |
| [0089](0089-a-charts-options-and-a-table-of-figures.md) | A chart's options for another's look, and a table of figures | accepted | 2026-12-13 |
| [0090](0090-settings-lines-and-a-grids-tools-held-at-its-edge.md) | Settings lines, and a grid's tools held at its edge | accepted | 2026-12-13 |
| [0091](0091-a-size-token-written-in-css-and-a-rail-drawn-flat.md) | A size token written in CSS, and an outline drawn as a flat rail | accepted | 2026-12-13 |
| [0092](0092-an-emoji-picker-and-reactions.md) | An emoji picker and reactions | accepted | 2026-12-13 |
| [0093](0093-a-peeks-width-per-opening-and-inks-as-a-looks-tokens.md) | A peek's width per opening, and inks as a look's tokens | accepted | 2026-12-13 |
| [0094](0094-a-document-drawn-as-its-published-page.md) | A document drawn as its published page | accepted | 2026-12-13 |
| [0095](0095-a-charts-own-bar-and-its-zoom.md) | A chart's own bar, its zoom kept as a range, and points coloured by a column | accepted | 2026-12-13 |
| [0096](0096-a-dialogs-width-and-the-deep-graph-stage.md) | A dialog's width the app sets, and the 3D graph stage as Mythwright's | accepted | 2026-12-13 |
| [0097](0097-a-sign-in-page-its-ways-the-apps.md) | A sign-in page, its ways the app's | accepted | 2026-12-13 |
| [0098](0098-a-views-parts-opened-from-outside-and-a-lines-choices.md) | A view's parts opened from outside its bar, and a settings line's own choices | accepted | 2026-12-13 |
| [0099](0099-an-outlines-search-by-every-word-offering-the-search-of-everything.md) | An outline's search by every word, offering the search of everything | accepted | 2026-12-13 |
| [0100](0100-the-composers-bar-as-mythwrights.md) | The composer's bar as Mythwright's | accepted | 2026-12-13 |
| [0101](0101-comments-in-the-margin-of-a-drawn-page.md) | Comments in the margin of a drawn page, found by their quote | accepted | 2026-12-13 |
| [0102](0102-a-choices-options-and-a-line-chosen-by-a-box.md) | A choice's options as a list of tags, and a settings line chosen by a box | accepted | 2026-12-13 |
| [0103](0103-replies-drawn-as-a-tree.md) | Replies drawn as a tree | accepted | 2026-12-13 |
| [0104](0104-a-filter-builder-of-rules-in-groups.md) | A filter builder of rules joined by and or or, in groups | accepted | 2026-12-13 |
| [0105](0105-send-lit-while-empty-and-a-column-of-times.md) | Send lit while nothing is written, and a column of times | accepted | 2026-12-14 |
| [0106](0106-a-block-editors-parts-for-the-apps-own-editor.md) | A block editor's parts, for the app's own editor | accepted | 2026-12-14 |
| [0107](0107-a-design-canvass-marks-and-snapping.md) | A design canvas's marks, and snapping | accepted | 2026-12-14 |
| [0108](0108-a-design-canvass-frame-layers-and-inspector.md) | A design canvas's frame, layers and inspector | accepted | 2026-12-14 |
| [0109](0109-the-bars-menus-a-blocks-lines-and-live-faces.md) | The bar's menus and link box, a block's lines, and the faces at a page's head | accepted | 2026-12-14 |
| [0110](0110-five-parts-drawn-as-mythwrights.md) | Five parts drawn as Mythwright's, as options of the kit's | accepted | 2026-12-14 |
| [0111](0111-frame-canvas-layers-drawn-by-one-device.md) | FrameCanvas's GPU layers are canvases in the frames, drawn by one device | proposed | 2026-12-14 |
| [0112](0112-an-icon-picker-and-a-pages-icon.md) | An icon picker and a page's icon over its title | accepted | 2026-12-14 |
| [0113](0113-a-records-properties-as-a-details-list.md) | A record's properties as a details list, and a row's Open in its first cell | accepted | 2026-12-14 |
| [0114](0114-a-plain-dialog-a-box-of-pills-and-button-lines.md) | A plain dialog, a box of pills put in order, and lines that open what they name | accepted | 2026-12-14 |
| [0115](0115-an-inspectors-own-fields-under-no-heading.md) | An inspector's own fields under no heading, and lines of words among fields | accepted | 2026-12-14 |
| [0116](0116-a-content-editor-template.md) | A content editor template, its changes published once approved | accepted | 2026-12-14 |
| [0117](0117-a-columns-icon-and-a-lines-icon-changed-in-place.md) | A column's icon from its menu, and a line's icon a button of its own | accepted | 2026-12-14 |
| [0118](0118-a-tools-panels-tabs-and-docs-groups.md) | A tools panel's row of tabs, and an outline's groups as Mythwright's Docs | accepted | 2026-12-14 |
| [0119](0119-a-tone-mark-and-a-choice-of-tones.md) | A tone's mark on its own, and a choice of the nine tones | accepted | 2026-12-14 |
| [0120](0120-a-canvas-frame-across-the-whole-frame.md) | A design canvas's frame with its board across the whole frame | accepted | 2026-12-14 |
| [0121](0121-a-simulation-template.md) | A Simulation template, a player for a model of the simulation contract | accepted | 2026-12-14 |
| [0122](0122-a-lists-lines-a-small-heading-and-a-files-acts.md) | A list's lines, a small heading, a link a button tall, and a file's own acts | accepted | 2026-12-14 |
| [0123](0123-a-design-tokens-value-drawn-by-its-kind.md) | A design token's value drawn by its kind | accepted | 2026-12-14 |
| [0124](0124-a-simulations-own-model-and-stage.md) | A simulation's own model and stage, handed in by code | accepted | 2026-12-14 |
| [0125](0125-a-templates-picture-by-its-frames-measures.md) | A template's picture drawn by its frame's own measures, and a frame kept inside its window | accepted | 2026-12-14 |
| [0126](0126-a-files-head-and-text-as-a-page.md) | A file's head and its text filling the page | accepted | 2026-12-14 |
| [0127](0127-a-settings-page-as-a-system-page.md) | A settings page as Mythwright's System page | accepted | 2026-12-14 |
| [0128](0128-inbox-lines-as-a-side-panel-draws-them.md) | Inbox lines as Mythwright's side panel draws its inbox and Saved | accepted | 2026-12-14 |
| [0129](0129-a-switcher-at-a-panels-foot-and-a-menus-width.md) | The workspace switcher at a side panel's foot, and a menu's own width | accepted | 2026-12-14 |
| [0130](0130-overlays-measured-by-a-looks-variables.md) | The palette, the search, the keys' sheet, a dialog's place and a toast by a look's variables | accepted | 2026-12-14 |
| [0131](0131-a-gallery-and-a-month-as-a-tables-layouts.md) | A gallery's cards and a month placed by a moment, as Mythwright's table layouts | accepted | 2026-12-14 |
| [0132](0132-a-property-grid-as-a-settings-sections-lines.md) | A property grid as a settings section's lines | accepted | 2026-12-14 |
| [0133](0133-a-lines-more-button.md) | A line's ⋯, and an outline's line menu | accepted | 2026-12-14 |
| [0134](0134-the-leaving-question-in-an-apps-words.md) | The leaving question in an app's words | accepted | 2026-12-14 |
| [0135](0135-a-menus-look-and-head.md) | A menu's look, its marks and its head | accepted | 2026-12-14 |
| [0136](0136-an-emoji-picker-in-groups.md) | An emoji picker in groups | accepted | 2026-12-14 |
| [0137](0137-replies-as-a-cards-comments.md) | Replies as a card's comments | accepted | 2026-12-14 |
| [0138](0138-a-gallery-of-the-apps-pictures.md) | A gallery of the app's pictures | accepted | 2026-12-14 |
| [0139](0139-a-path-of-steps.md) | A path of steps | accepted | 2026-12-14 |
| [0140](0140-keys-as-caps.md) | Keys as caps, and a line bare until pointed at | accepted | 2026-12-14 |
| [0141](0141-the-page-ground-and-quieter-inks.md) | The page's own ground, and quieter inks a look says | accepted | 2026-12-14 |
| [0142](0142-one-device-many-canvases.md) | One device acquired once, and each canvas's surface configured from it (amends 0008) | accepted | 2026-12-14 |
| [0143](0143-a-messages-files.md) | A message's files, and the viewer's plain look | accepted | 2026-12-14 |
| [0144](0144-a-list-of-whom-it-is-to.md) | A list of whom something is to, as a look of the tag box | accepted | 2026-12-14 |
| [0145](0145-themes-drawn-in-their-own-colours.md) | Themes to choose from, each drawn in its own colours | accepted | 2026-12-14 |
| [0146](0146-comments-listed-in-a-narrow-place.md) | Comments on a page listed after its words in a narrow place | accepted | 2026-12-14 |
| [0147](0147-a-switch-before-its-words-and-why-it-may-not-be-turned.md) | A switch before its words, and why it may not be turned | accepted | 2026-12-14 |
| [0148](0148-a-page-to-the-windows-edge-and-an-emoji-added-in-place.md) | A page to the window's edge, and an emoji added in the picker's place | accepted | 2026-12-14 |
| [0149](0149-pages-in-frames-full-screen-and-files-as-they-come.md) | Pages in frames of no origin, a box in full screen, and files as they come | accepted | 2026-12-14 |
| [0150](0150-a-settings-sections-own-marks-words-and-panels.md) | A settings section's own marks, words beside its title, and several panels | accepted | 2026-12-14 |
| [0151](0151-a-loading-screen-colours-of-ones-own-and-the-clients-last-small-parts.md) | A loading screen, colours of one's own, and Mythwright's last small parts as options | accepted | 2026-12-14 |
| [0152](0152-a-list-of-many-choices.md) | A list of many choices, in groups, with a find box | accepted | 2026-12-14 |
| [0153](0153-the-row-of-tools-over-a-page-being-written.md) | The row of tools over a page being written | accepted | 2026-12-14 |
| [0154](0154-a-page-being-written.md) | A page being written: the app's Comment, a page's line, the grip alone, sides as written | accepted | 2026-12-14 |
| [0155](0155-the-targeting-display-in-the-looks-own-colours.md) | The targeting display in the look's own colours | accepted | 2026-12-14 |
| [0156](0156-a-page-played-in-a-frame-and-what-stands-while-it-is-made.md) | A page played in a frame, a frame from an address, and what stands while a thing is made | accepted | 2026-12-14 |
| [0157](0157-a-framed-pages-palette.md) | A framed page's palette, said by the page and changed by the host | accepted | 2026-12-14 |
| [0158](0158-the-system-look-and-the-look-switch.md) | The system look and the look switch | accepted | 2026-12-14 |
| [0159](0159-a-colours-transparency-and-the-one-swatch.md) | A colour's transparency, and the one swatch | accepted | 2026-12-14 |
| [0160](0160-a-frames-leave-a-visuals-older-tongue-and-a-sketch.md) | A frame's leave, a visual's older tongue and library, no grip against the words, and a sketch | accepted | 2026-12-14 |
| [0161](0161-a-colour-chosen-where-its-swatch-is.md) | A colour chosen where its swatch is, the bar unchanged | accepted | 2026-12-14 |
| [0162](0162-keyboard-focus-a-glow-that-glides-with-the-mark.md) | Keyboard focus is a soft glow, and glides with a row's mark | accepted | 2026-12-14 |
| [0163](0163-a-sketch-canvas.md) | A sketch canvas | accepted | 2026-12-14 |
| [0164](0164-panels-lie-over-the-main-viewport.md) | Panels lie over the main viewport | accepted | 2026-12-14 |
| [0165](0165-a-guided-tour-played-inside-its-frame.md) | A guided tour played inside its frame | accepted | 2026-12-14 |
| [0166](0166-petals-pass-behind-what-is-read.md) | Petals pass behind what is read | accepted | 2026-12-14 |
| [0167](0167-snow-and-rain.md) | Snow and rain | accepted | 2026-12-14 |
| [0168](0168-a-mention-as-mythwrights.md) | A mention as Mythwright's | accepted | 2026-12-15 |
| [0169](0169-a-pages-blocks-in-columns.md) | A page's blocks in columns | accepted | 2026-12-15 |
| [0170](0170-a-block-of-code-run-by-the-app.md) | A block of code run by the app | accepted | 2026-12-15 |
| [0171](0171-a-diagram-the-app-reads-and-the-kit-lays-out.md) | A diagram the app reads and the kit lays out | accepted | 2026-12-15 |
| [0172](0172-a-3d-model-on-its-stage.md) | A 3D model on its stage | accepted | 2026-12-15 |
| [0173](0173-a-pin-on-an-area.md) | A pin on an area | accepted | 2026-12-15 |
| [0174](0174-what-opened-it-closes-it.md) | What opened it closes it | accepted | 2026-12-15 |
| [0175](0175-a-drawer-slides-from-its-edge.md) | A drawer slides from its edge, and a drawer over a view | accepted | 2026-12-15 |
| [0176](0176-petals-curved-and-fluttering.md) | Petals curved in three dimensions, fluttering | accepted | 2026-12-15 |
| [0177](0177-a-preview-box-and-a-choice-with-it.md) | A preview box, and a choice with a live preview beside it | accepted | 2026-12-15 |
| [0178](0178-a-tour-waits-for-next.md) | A tour waits for Next | accepted | 2026-12-15 |
| [0179](0179-the-backdrops-controls.md) | The backdrop's controls, opened by a key no list says | accepted | 2026-12-15 |
| [0180](0180-one-list-of-every-part.md) | One list of every part, written from the code | accepted | 2026-12-15 |
| [0181](0181-a-bench-for-parts-of-ones-own.md) | A bench for parts of one's own | accepted | 2026-12-15 |
| [0182](0182-a-first-app-is-one-page-and-one-command.md) | A first app is one page and one command | accepted | 2026-12-15 |
| [0183](0183-a-timeline-of-tracks.md) | A timeline of tracks | accepted | 2026-12-15 |
| [0184](0184-no-words-under-twelve-pixels.md) | No words under twelve pixels, as an app comes | accepted | 2026-12-15 |
| [0185](0185-a-written-table-seen-as-a-chart.md) | A table in somebody's words is seen as a chart by its reader, and the app keeps that | accepted | 2026-12-15 |
| [0186](0186-the-middle-of-the-dock-keeps-a-least.md) | In a narrow window the middle of the dock keeps a least, and the panels beside it are put away | accepted | 2026-12-16 |
| [0187](0187-a-document-written-in-markdown.md) | A document written in Markdown is a MarkdownEditor, beside the app's own editor | accepted | 2026-12-16 |
| [0188](0188-a-map-of-places-fetches-nothing.md) | A map of places fetches nothing: its tiles are the app's to name | accepted | 2026-12-16 |
| [0189](0189-what-holds-a-live-canvas-has-a-plain-ring.md) | What holds a canvas that draws has a plain ring, not the glow | accepted | 2026-12-16 |
| [0190](0190-a-button-that-removes-is-plain-at-rest.md) | A button that removes is plain at rest, in the error ink only pointed at or with the keyboard | accepted | 2026-12-16 |
| [0191](0191-a-map-of-frames-opened-in-place.md) | A map of frames that hold things is laid out by the kit and opened in place | accepted | 2026-12-16 |
| [0192](0192-frame-canvas-the-board-and-its-answers.md) | FrameCanvas's board: frames as the app's HTML, every change answered, its rules pure | proposed | 2026-12-17 |
| [0193](0193-layers-in-a-frame-drawn-by-the-boards-one-device.md) | Layers in a frame are drawn by the board's one engine, which the app hands in | proposed | 2026-12-17 |
| [0194](0194-a-grip-in-a-margin-no-wider-than-itself.md) | A block's grip is drawn in a margin no wider than itself, its room before the words what is left over | proposed | 2026-12-18 |
| [0195](0195-a-link-alone-on-its-line-as-a-card.md) | A link alone on its line as a card | proposed | 2026-12-18 |
| [0196](0196-loading-is-never-shown-as-empty.md) | Loading is never shown as empty | proposed | 2026-12-18 |
| [0197](0197-the-button-that-deletes-for-good-is-red.md) | The button that deletes for good is red, in the question that asks first (amends 0190) | proposed | 2026-12-18 |
| [0198](0198-a-name-that-opens-is-underlined.md) | A name that opens its thing is underlined as it is pointed at, with nothing behind it (amends 0168) | proposed | 2026-12-18 |
| [0200](0200-what-a-version-asks-of-an-app.md) | What a version asks of an app is notes a program reads, looked for and not edited | proposed | 2026-12-18 |
| [0203](0203-several-lines-of-an-outline-chosen-at-once.md) | Several lines of an outline chosen at once, and moved together | proposed | 2026-12-22 |
| [0207](0207-an-outlines-folds-move-and-a-line-stands-for-what-it-opens.md) | An outline's folds move, a name cut short is said whole, and a line stands for what it opens | proposed | 2026-12-23 |
| [0208](0208-the-docks-tabs-as-a-browsers.md) | The dock's tabs as a browser's, the chosen one cut out of the band | proposed | 2026-12-23 |
| [0209](0209-an-agent-line-over-a-composer.md) | An agent line over a composer, fed by plain values | proposed | 2026-12-23 |
| [0210](0210-room-below-the-last-line-of-code.md) | Room below the last line of code, real lines kept out of the text | proposed | 2026-12-23 |
| [0211](0211-rows-a-finger-can-press.md) | Rows a finger can press, and a frame as tall as the browser shows | proposed | 2026-12-24 |
| [0212](0212-scene.md) | A stage of keyed marks | accepted | 2026-12-19 |
| [0213](0213-command-lists.md) | List commands where the app has what they need | proposed | 2026-12-26 |
| [0214](0214-going.md) | A removal warning lasts through the last day | proposed | 2026-12-26 |
| [0215](0215-numbered-pages.md) | Optional numbered pages for tables | proposed | 2026-12-26 |
| [0216](0216-a-plain-arrow-ends-a-choice-of-several.md) | A plain arrow ends a choice of several lines of an outline | accepted | 2026-12-27 |
| [0217](0217-typed-letters-stay.md) | Letters typed stay when somebody else writes the field, where the app says which thing it is | accepted | 2026-12-27 |
| [0218](0218-a-panel-that-stays-is-moved.md) | A panel that stays is kept and moved, not made anew | accepted | 2026-12-29 |
| [0219](0219-a-letter-lower-or-higher.md) | A letter lower or higher, written `<sub>` and `<sup>` | accepted | 2026-12-29 |
| [0220](0220-a-hidden-panel-is-kept.md) | A panel folded or put away is hidden, not taken down | accepted | 2026-12-29 |
| [0221](0221-a-drawer-once-open-stays-shut.md) | The dock's drawer, once open, stays on the page shut | accepted | 2026-12-29 |
| [0222](0222-a-graph-may-stand-where-the-app-puts-it.md) | A graph may stand where the app puts it, as boxes of one size on the screen | accepted | 2026-12-30 |
| [0223](0223-a-picture-in-a-graphs-box-played-once.md) | A box in a graph may hold a picture, played once in the chosen one | accepted | 2026-12-30 |
| [0224](0224-a-large-graph-draws-what-is-in-sight.md) | A very large graph draws and asks for only what is in sight | accepted | 2026-12-30 |
| [0225](0225-a-mark-may-come-out-of-another.md) | A mark may come out of another, and stands turned where it says so | accepted | 2026-12-30 |
| [0226](0226-the-playback-bar-under-a-finger.md) | The playback bar under a finger | accepted | 2026-12-30 |
| [0227](0227-a-graphs-picture-size-and-the-rest-kept-lit.md) | A graph's pictures have one size the app says, and the rest may stay lit | accepted | 2026-12-30 |
| [0228](0228-title-lines-and-an-apps-order-for-the-arrows.md) | A box's title may take several lines, and an app may give the arrows its own order | accepted | 2026-12-30 |
| [0229](0229-a-tour-shows-what-it-points-at.md) | A guided tour shows what it points at | accepted | 2026-12-30 |
| [0230](0230-a-box-may-stand-beside-its-place.md) | A box in a graph may stand beside its place, and a picture may have a size of its own | accepted | 2026-12-30 |
| [0231](0231-a-new-line-of-code-starts-under-the-one-before.md) | A new line of code starts under the one before, where the app says a step | accepted | 2026-12-30 |
| [0232](0232-a-messaging-template.md) | A messaging template: one box, and from the first words on a conversation with one agent | accepted | 2026-12-30 |
| [0233](0233-empty-space-is-a-fifth-backdrop.md) | Empty space is a fifth backdrop: few stars, a slow drift forward | accepted | 2026-12-30 |
| [0234](0234-comments-under-their-words.md) | In a narrow place, comments stand under the words they are about | accepted | 2026-12-31 |
| [0235](0235-a-timeline-holds-moments.md) | A timeline holds moments beside its spans | accepted | 2026-12-31 |
| [0236](0236-named-colours-tied-by-id.md) | An app's named colours are tied by their id, told one way, and asked about before they go | accepted | 2026-12-31 |
| [0237](0237-picking-on-any-stage-is-a-part-laid-over-it.md) | Picking on any stage is one part laid over it, not one more stage | accepted | 2026-12-31 |
| [0238](0238-a-tall-message-is-seen-from-its-top.md) | A message taller than the list is seen from its top as it comes | accepted | 2027-01-01 |
| [0239](0239-an-outline-may-bend-into-the-next.md) | An outline may bend into the next, where it says so | accepted | 2027-01-01 |
