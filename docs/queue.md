# What is queued in moon glass

**History, kept up to 0.161.0.** What is asked for now is on the factory board of project moonglass, and what each version
since did is in `CHANGELOG.md`. Where this page says to read in `mythwright-app/ui`, that was Mythwright's old client, which
left that repository on 2026-12-17.

The work asked of moon glass, in the order it was to be done. Each
item says its number in the list it came from and who asked. Every version keeps the discipline in `AGENTS.md`:
`./check`, its own browser check and a baseline looked at, every shot check in three copies at once, the other checks,
demo entries, a decision entry, `docs/parts.md` and the changelog. Versions stay below 1.0.

## Landed and run

- The whole suite on 0.161.0's tree (52beb9e), the batch 0.159.0 to 0.161.0: 146 of 149 passed. `graph` went round six
  looks, now seven (its count raised); `system` and `shots` took the system look and the switch's new order in their
  shots (`system-page`, `starter-1280x760`, taken again and looked at). After, `graph` passed in three copies at once and
  `system` and `shots` on their tree.
- 0.161.0 (moonglass-109 to 112 and 114, gaps 290 to 293 and 295, decision 0160): `visuals.mjs` passed in three copies
  at once; `played`, `pagewriting`, `writer`, `framedpages` and `framedcolours` on its tree. Gap 294 (moonglass-113, a
  decide choice 60.4 px wide against 48.7) is left: the client's CSS says 12 px in at each side, as the kit's, so the
  difference wants a measurement beside today's client before a value is changed.
- 0.160.0 (moonglass-100 and 103, decision 0159): `swatches.mjs` passed in three copies at once (its shot taken again
  once the picker had settled); `templates` (the image template's shots with the pair's swap and reset), `fields`,
  `smallfields`, `framedcolours` and `designside` on its tree.
- 0.159.0 (moonglass-104, decision 0158): `appearance.mjs` passed in three copies at once; `templates`, `simulation`,
  `simwood` (every template's shots taken again, now in the system look, light as the check's browser says),
  `quietwords` and `kit` (shots taken again), `gallery`, `sandboxed`, `looks`, `grounds`, `settings`, `menus`,
  `signin` and `drawer` on its tree. The demo starts dark (`init`): following the system, every check of the demo
  drawn in moon's look would have turned light.
- 0.158.0 (moonglass-102, decision 0157): `framedcolours.mjs` passed in three copies at once; `played`, `fields`,
  `sandboxed` and `templates` on its tree.
- 0.157.0 (moonglass-97, 98 and 99, decision 0156): `played.mjs` passed in three copies at once; `framedpages`,
  `simulation`, `simwood`, `kit` and `sandboxed` on its tree.
- 0.156.0 (moonglass-91, 93, 94, 95 and 101, decisions 0154 and 0155): `pagewriting`, `writingrow` and `inspect` passed
  in three copies at once; `writer`, `commentedpage`, `commentedlist`, `comments`, `prose`, `pages`, `published`,
  `tokens`, `kit`, `frames`, `templates`, `pagelist`, `barmenus`, `flowers`, `resting`, `backdrop` and `answered` on its tree, and `fields` in
  three copies (it failed once in a run of fourteen, on its select's letter, and not again).
- 0.155.0 (moonglass-90 and 92, decision 0153): `writingrow.mjs` passed in three copies at once; `toolbar`,
  `composerbar`, `composer` and `sending` in three copies on its tree.
- 0.154.0 (moonglass-89, decision 0152): `longchoices.mjs` passed in three copies at once.
- The whole suite on 0.142.0's tree (8bc48a9), the batch's end, covering 0.136.0 to 0.142.0: 129 of 130 passed; `system`
  failed once on the palette offering the demo's System switches before System (their names began alike). Renamed
  Section switches in 0.143.0, after which `system`, `systemswitches` and `emojigroups` passed in three copies at once.
- The whole suite on 0.149.0's tree, the batch 0.144.0 to 0.149.0: 132 of 133 passed; `cardparts` failed on
  its shot in each of four runs: 0.146.0's words beside a Panel's title had taken a PanelLine's class (`mg-boxed-said`).
  Renamed `mg-boxed-head-said` in 0.150.0, after which `cardparts`, `reading`, `yardsettings`, `packages`, `start` and
  `figurerows` passed.
- 0.150.0 (gap 199 and the fix above): `inboxside`, `cardparts`, `yardsettings` and `switcherfoot` passed in three
  copies at once (the shots `inbox-side` and `switcher-foot` taken again, the Side inbox having a third panel); `inbox`
  on its tree.
- 0.149.0 (gaps 238, 239 and 245): `launch`, `tools` and `halfpixel` passed in three copies at once (shots
  `launch-parts` and `tools-docs` taken again); `hotkeys` and `overlays` on its tree.
- 0.148.0 (gaps 184, 211 and 214): `pinnedlines.mjs` passed in three copies at once; `outline`, `sidelines`,
  `outlines`, `library`, `tools`, `repo`, `lazy`, `steps` and `inboxside` on its tree.
- 0.147.0 (gaps 270, 271, 280 to 283): `themes`, `systemswitches`, `emojigroups` and `pair` passed in three copies at
  once (shots `theme-samples`, `system-switches` and `emoji-groups` taken again); `linesettings`, `signin`, `heads`,
  `filepage`, `kit`, `glides`, `quietwords` and `properties` on its tree.
- 0.146.0 (gaps 196, 197, 198 and 272): `yardsettings.mjs` passed in three copies at once; `system`, `settings`,
  `systemswitches`, `themes`, `start`, `packages`, `figurerows`, `quietwords` and `hotkeys` on its tree.
- 0.145.0 (gaps 137, 138, 141, 186, 194 and 195): `framedpages.mjs` passed in three copies at once; `attached`,
  `messagefiles`, `composer`, `sending`, `composerbar`, `toolbar` and `cardparts` on its tree.
- 0.144.0 (gaps 227, 230's rest and 232): `frame.mjs`, `emojigroups.mjs` and `menulooks.mjs` passed in three copies at
  once (`menu-row` and `menu-people` taken again at the half pixel); `tiles`, `needskey`, `pair`, `capsfield`,
  `figurerows`, `plainrows`, `reactions`, `composerbar`, `heads`, `viewparts`, `barmenus` and `grounds` on its tree.
- 0.143.0 (part of gap 230, moonglass-78): `emojigroups.mjs` passed in three copies at once (its shot taken again).
- 0.142.0 (gaps 228 and 229, moonglass-77): `plainrows.mjs` passed in three copies at once; `figurerows`, `measures`,
  `trials` and `designtokens` on its tree.
- 0.141.0 (gaps 183, 200, 210 and 215, moonglass-76): `commentedlist.mjs` and `systemswitches.mjs` passed in three copies
  at once; `filepage`, `needskey` (shots taken again), `commentedpage`, `comments`, `linesettings`, `properties`, `grids`,
  `heads`, `pages` and `requests` on its tree.
- 0.140.0 (gaps 145 and 188, moonglass-75): `themes.mjs` passed in three copies at once.
- 0.139.0 (gap 192, moonglass-74): `writingto.mjs` passed in three copies at once; `fields`, `forms` and `smallfields` on
  its tree.
- 0.138.0 (gap 204, moonglass-73): `signin.mjs` passed in three copies at once.
- 0.137.0 (gap 203, moonglass-72): `messagefiles.mjs` passed in three copies at once; `attached`, `cardparts` and
  `composer` on its tree.
- 0.136.0 (moonglass-70, decision 0142): `onedevice.mjs` passed in three copies at once; `effects`, `backdrop`, `remount`,
  `flowers`, `templates` and `frames` on its tree.
- 0.71.0 (moonglass-18 with 96, 89's rest and 91): its own checks and those its faults touched passed in three copies
  on its tree; the whole suite passed on the tree before its last two fixes (views, failing there, was the popover
  fault those fixes mend). 0.72.0 (gap 90): its own check in three copies, and the whole suite on its tree, 72 of 72
  passed (52265e5 but for the changelog's words). 0.71.0's own changes are under that run too.
- 0.73.0 (moonglass-19, charts batch 2): its check `test/trials.mjs` passed in three copies at once; `charts.mjs` and
  `measures.mjs` passed on its tree with their baselines unchanged. The whole suite is run at the end of the batch.
- 0.74.0 (gaps 98 and 97): `trials.mjs` and `atlas.mjs` passed in three copies at once, `kit.mjs` and `fields.mjs` on
  its tree.
- 0.75.0 (moonglass-10): `signin.mjs` passed in three copies at once.
- The whole suite on 0.75.0's tree (853cc43), the batch's end: 74 of 74 passed.
- 0.76.0 (gaps 102 and 103): `viewparts.mjs` passed in three copies at once; `workshops`, `heads`, `grids`, `menus`,
  `views` and `forms` on its tree.
- 0.77.0 (gap 99): `outlines.mjs` passed in three copies at once.
- The whole suite on 0.77.0's tree (2e92e92): 75 of 75 passed.
- 0.78.0 (gap 100): `composerbar.mjs` passed in three copies at once; `messages` (its shot `message-list` taking the bar),
  `composer`, `toolbar`, `prose`, `sending`, `comments`, `reactions` and `attached` on its tree.
- 0.79.0 (gap 101): `commentedpage.mjs` passed in three copies at once; `comments`, `prose`, `published` and `avatars`
  on its tree.
- 0.80.0 (gaps 104 and 107): `properties.mjs` passed in three copies at once; `workshops` and `viewparts` on its tree.
- The whole suite on 0.80.0's tree (dfc46dc), the batch's end: 78 of 78 passed.
- 0.81.0 (gap 106): `discussion.mjs` passed in three copies at once.
- 0.82.0 (gap 105): `rules.mjs` passed in three copies at once.
- 0.83.0 (gaps 108 and 109): `rules.mjs` and `composerbar.mjs` passed in three copies at once; `messages` on its tree.
- 0.84.0 (step 9's parts: the `/` menu, the bar over chosen words, a block's handle, the carets of others): `writer.mjs`
  passed in three copies at once.
- The whole suite on 0.84.0's tree (277c400), the batch's end: 81 of 81 passed.
- 0.85.0 (step 10's first part, moonglass-21: snapping and a design canvas's marks): `design.mjs` passed in three copies
  at once.
- 0.86.0 (step 10's frame, layers and inspector, gap 111, moonglass-22): `design.mjs` and `designside.mjs` passed in
  three copies at once.
- 0.87.0 (step 9's remaining parts, gap 110, moonglass-23): `barmenus.mjs` and `writer.mjs` passed in three copies at once.
- 0.88.0 (moonglass-20, an outline line's left room by the stylesheet): `outline.mjs` passed in three copies at once;
  `outlines`, `lazy`, `repo`, `steps` and `tokens` on its tree.
- 0.89.0 (gaps 113 to 117, moonglass-24): `packages.mjs` passed in three copies at once; `outline`, `outlines`, `repo`,
  `steps`, `lazy`, `measures`, `start`, `workshops`, `viewparts`, `properties` and `avatars` on its tree.
- The whole suite on 0.89.0's tree (9c3f0b5), the batch's end: 85 of 85 passed.
- 0.90.0 (gap 112, moonglass-25): `icons.mjs` passed in three copies at once; `start` and `reactions` on its tree.
- 0.91.0 (gap 118, moonglass-26): `records.mjs` passed in three copies at once; `designside`, `grids`, `workshops` and
  `cards` on its tree.
- 0.92.0 (gap 119, moonglass-27): `columns.mjs` passed in three copies at once; `kit`, `trials`, `settings`, `drawer` and
  `glides` on its tree.
- The whole suite on 0.95.0's tree (1c57986), the batch's end: 88 of 88 passed.
- The whole suite on 0.101.0's tree (22d0018), the batch's end, covering 0.96.0 to 0.101.0: 93 of 93 passed.
- The whole suite on 0.105.0's tree, the batch's end, covering 0.102.0 to 0.105.0: 97 of 97 passed.
- The whole suite on 0.111.0's tree (5de677f), the batch's end, covering 0.106.0 to 0.111.0: 102 of 103 passed;
  `changes` failed on 0.106.0's find field taking the keyboard a frame late, mended in 0.111.1, after which `changes` passed
  in six copies and `filepage` and `logs` in three.
- The whole suite on 0.111.1's tree (fc964ee), the batch's end, covering 0.106.0 to 0.111.1: 103 of 103 passed.
- The whole suite on 0.124.0's tree (befdcc6), the batch's end, covering 0.118.0 to 0.124.0: 114 of 114 passed.
- The whole suite on 0.135.0's tree (0871ddd), the batch's end, covering 0.131.0 to 0.135.0: 122 of 123 passed;
  `properties` failed on a grip's tip in its shot: the view gave the grip the keyboard after the check let it go, and
  its baseline had been taken with the grip holding it. The check now lets the view's keyboard come before letting it
  go, its shot taken again with nothing holding it; it passed in three copies at once.
- 0.135.0 (moonglass-69): `messages.mjs` passed in three copies at once; `sending` and `composerbar` on its tree.
- 0.134.0 (moonglass-68): `grounds.mjs` passed in three copies at once. The whole suite on its tree: 117 of 123 passed, the six others (`halfpixel`, `launch`, `packages`, `records`, `sidelines`, `tools`) failing only on their shots taking the quieter inks, taken again and passed.
- 0.133.0 (moonglass-67): `smallfields.mjs` passed in three copies at once; `fields`, `designside`, `forms` and `columns` on its tree.
- 0.132.0 (moonglass-66): `quietwords.mjs` passed in three copies at once; `looks`, `logs`, `sending` and `settings` on its tree.
- 0.131.0 (moonglass-65): `icons` and `library` took their shots again and passed in three copies at once.
- The whole suite on 0.130.0's tree (fb8a2fc), the batch's end, covering 0.125.0 to 0.130.0: 120 of 120 passed.
- 0.125.0 to 0.130.0 (moonglass-58 and 60 to 64): each new check (`cardcomments`, `sketches`, `pathsteps`,
  `halfpixel`, `launch`, `pagelist`) and `notebook` changed passed in three copies at once; the checks each version
  touched passed on its tree (`sidelines` and `notebook` took their shots again).
- 0.119.0 to 0.124.0 (moonglass-52 to 57): each new check (`menulooks`, `figurerows`, `emojigroups`, `reading`) and
  `tools` changed passed in three copies at once; the checks each version touched passed on its tree.
- 0.118.0 (gap 162, moonglass-51): `capsfield.mjs` passed in three copies at once; `fields`, `forms`, `tiles`, `pair`
  and `needskey` on its tree.
- The whole suite on 0.117.0's tree (e32aea1), the batch's end, covering 0.112.0 to 0.117.0: 109 of 109 passed.
- 0.117.0 (gap 160, moonglass-50): `pair.mjs` and `needskey.mjs` passed in three copies at once (a first round failed
  two of three on the keyboard the view gives landing after the picture's moment, mended by letting it settle and go);
  `kit`, `glides` and `tiles` on its tree.
- 0.116.0 (gaps 134 and 135, moonglass-49): `needskey.mjs` passed in three copies at once; `grids`, `rows`, `cards`,
  `tiles`, `start` and `serverviews` on its tree.
- 0.115.0 (gap 136, moonglass-48): `leaving.mjs` passed in three copies at once; `places`, `kit` and `columns` on its tree.
- 0.114.0 (gap 157, moonglass-47): `tiles.mjs` passed in three copies at once; `packages` and `measures` on its tree.
- 0.113.0 (gaps 166 and 173, moonglass-46): `sidelines.mjs` passed in three copies at once; `outline`, `outlines`,
  `heads`, `repo`, `tools`, `library`, `designtokens` and `views` on its tree.
- 0.112.0 (gap 177, moonglass-45): `linesettings.mjs` passed in three copies at once; `templates` and `kit` on its tree.
- 0.111.0 (gaps 175 and 176, moonglass-44): `notebook.mjs` passed in three copies at once; `layouts`, `calendar`,
  `cards`, `views`, `grids`, `heads`, `rows`, `records` and `looks` on its tree.
- 0.110.0 (gaps 152, 153, 180 and 181, moonglass-43): `overlays.mjs` passed in three copies at once; every check in
  Mythwright's looks, `search`, `frames`, `menus`, `trials`, `hotkeys` and `settings` on its tree (`columns` took its shot `pill-box` again: the dialog 12vh down).
- 0.109.0 (gap 179, moonglass-42): `switcherfoot.mjs` passed in three copies at once; `inboxside` (its shot taken
  again with the foot), `avatars`, `menus`, `views` and `kit` on its tree.
- 0.108.0 (gaps 154 and 174, moonglass-41): `inboxside.mjs` passed in three copies at once; `inbox` and `frame` on its
  tree.
- 0.107.0 (gap 155, moonglass-40): `system.mjs` passed in three copies at once; `settings`, `glides` and `looks` on its
  tree.
- 0.106.0 (gap 159, moonglass-39): `filepage.mjs` passed in three copies at once; `changes`, `pages`, `heads` and
  `requests` on its tree.
- 0.105.0 (the gallery beside each template's own page, moonglass-38): `gallery.mjs` passed in three copies at once;
  `templates` (its gallery shot taken again) on its tree.
- 0.104.0 (the Simulation's step 2, moonglass-37): `simwood.mjs` passed in three copies at once; `simulation`,
  `templates` and `sandboxed` on its tree.
- 0.103.0 (gap 130, moonglass-36): `designtokens.mjs` passed in three copies at once; `cardparts`, `measures` and `trials`
  on its tree.
- 0.102.0 (gaps 131 to 133, moonglass-35): `cardparts.mjs` passed in three copies at once; `attached`, `start`, `packages`
  and `tones` on its tree.
- 0.101.0 (moonglass-17, the Simulation template): `simulation.mjs` passed in three copies at once; `templates` (its
  gallery shot taken again with five) and `sandboxed` on its tree.
- 0.100.0 (gap 129, moonglass-34): `designwhole.mjs` passed in three copies at once; `design` and `designside` on its
  tree.
- 0.99.0 (gap 128, moonglass-33): `tones.mjs` passed in three copies at once; `tools`, `icons`, `start`, `columns` and
  `properties` on its tree.
- 0.98.0 (gaps 125 to 127, moonglass-32): `tools.mjs` passed in three copies at once; `outline`, `outlines`, `packages`,
  `steps`, `repo`, `heads`, `views` and `glides` on its tree.
- 0.97.0 (gaps 123 and 124, moonglass-31): `library.mjs` passed in three copies at once; `icons`, `views`, `outline` and
  `outlines` on its tree.
- 0.96.0 (gap 122, moonglass-30): `icons.mjs` passed in three copies at once.
- 0.95.0 (moonglass-16, the content editor template): `templates.mjs` passed in three copies at once (its gallery shot
  taken again with four templates), `sandboxed.mjs`
  on its tree.
- 0.94.0 (gap 121, moonglass-29): `records.mjs` passed in three copies at once.
- 0.93.0 (gap 120, moonglass-28): `designside.mjs` and `design.mjs` passed in three copies at once (their shots taken
  again: the inspector says the node's own fields first); `records` on its tree.

## Next, in order

The coordinator's order on 2026-12-13, after 0.72.0:

A. **Charts batch 2**, in 0.73.0 (moonglass-19, from the client's chart view and comparisons). `Plot`: filling its page (height
   as well as width, `height: 'fill'`); its own toolbar; colour by a column (points coloured by a column's values, with
   a legend of them); a scatter along a time (the x axis a time; `xSaid` exists, see what the client still lacks); a
   range dragged over it to choose (a box kept as the view's range, Mythwright's Keep range). `FigureTable`: a cell
   that spans its whole group, for "not measured" (Mythwright's `views/metrics.tsx`, a `colSpan` over a way's
   figures). The reference is Mythwright's client: `views/chartbar.tsx` (the bar over the panels while pointed at or
   holding the keyboard: what a drag does, zoom, pan, choose points; the axes zoomed; zoom in, out, Reset and the zoom as
   a percentage; a log scale; each series; the points in range as CSV; the chart saved as a picture or a drawing; full
   screen; folded under More below 560 px), `views/charted.tsx`, `views/chartrange.tsx`, `views/chartmarks.tsx`,
   `views/chartlevel.tsx`, `views/chartlayout.tsx`, `chartcommands.ts`, `chartzoom.ts`, `chartsaved.ts`; and the new
   client's `ui/chartview.tsx`, whose head says what it still wants. Every command bound in a keymap (0005).
A2. **Two small gaps from the client**, in 0.74.0 (the coordinator, 2026-12-13, after A and before B). **98**: a dialog's width the
   app sets, as a token or an option: Mythwright's "Add a council" dialog is 600 px where the kit's medium is 400;
   measured against the client's dialog. **97**: the 3D graph stage as Mythwright's draws it: its ground the panel's
   (the kit's is a darker grey), titles under the dots (the kit's stand above them), no tier said at the top right
   (the kit's painter says "WebGL2 · reduced"), and Mythwright's small button at the right of the foot. Measured
   against Mythwright's 3D graph (`mythwright-app/ui`).
A3. **Five more gaps from the client** (the coordinator, 2026-12-13, after 97 and 98; the client's `docs/parity.md`
   says each in full; measured against `mythwright-app/ui` as the others). **102 and 103 first**: the client's Settings
   wait on them.
   - **102** (in 0.76.0): `TableViews` keeps its view editors (Filter, Sort, Property visibility, Group…) inside its bar, so an app
     cannot open one from its Settings: make each openable on its own. Property visibility counts the layout's own
     columns too: Mythwright says "0 of 4 shown" for a table of one field.
   - **103** (in 0.76.0): a settings line carries choices of its own: the menu under it as wide as Mythwright's, its check at the
     right, and the line a down chevron.
   - **99** (in 0.77.0): an `Outline`'s search matches every word typed, says "Nothing listed here says …", and offers "Search
     everything for …", opened by Enter or Ctrl+K.
   - **100** (in 0.78.0): the composer's bar: Mythwright's emoji button and `:name` emoji, underline, the kind of line, and Widen; its
     order and the order tools fold under "…" as Mythwright's; a second send beside Send ("Ask them to discuss").
   - **101** (in 0.79.0): `CommentedText` draws its own plain text with positions in it, so a page drawn by `Prose` cannot be
     commented on in its margin: find the commented words by their quote, as Mythwright does.
A4. **Four more gaps from the client** (the coordinator, 2026-12-13, after 100 and 101 and before canvas-mix; the client's
   `docs/parity.md` says each in full; measured against `mythwright-app/ui` as the others).
   - **104** (in 0.80.0): a choice's options as Mythwright's list of tags put in order: a row an option drawn as a tag in its colour,
     a grip at its left to drag it (or Alt and an arrow), Rename and Remove at its right, its colour and what it means
     opened from a button beside it, a line at its foot to add one. The client uses a `TagBox` meanwhile.
   - **105** (in 0.82.0): a filter builder of rules joined by and or or, in groups, as Mythwright's (`filtergroup.tsx`): a rule
     three boxes (a field, how it is held, a value) the app gives; an automation's If is the same builder.
   - **106** (in 0.81.0): replies drawn as a tree, a part of the kit: each reply under the one it answers, a step in with a line at
     its left, no deeper than eight, face, name and time over its words, Reply opening a box under it, a long chain folded
     past its third reply saying how many are under the fold, and a reply marked as what answered the page.
   - **107** (in 0.80.0): a settings line chosen by a box at its left, as Mythwright's History picks two revisions to compare, the
     line itself still opening what it is.
A5. **Two more gaps from the client** (the coordinator, 2026-12-14, after 106 and 105): **108** (in 0.83.0) Send in the
   accent while nothing is written, as Mythwright's, or the app's choice; **109** (in 0.83.0) a field kind for times,
   sorted by the time and shown in Mythwright's words.
A6. **What the client's road steps 9 and 10 wait on** (the coordinator, 2026-12-14: Mythwright 0.6 needs the client whole
   first, so these go ahead of canvas-mix, FrameCanvas and the templates; the client's `docs/parity.md`, *Road to 0.6*,
   and inventory 25 and 26 in `docs/mythwright-inventory.md`):
   - **Step 9, writing pages: a block editor with live editing** (inventory 26, the largest): Markdown kept byte for
     byte, blocks with handles to move them, the `/` menu to make one, a bubble bar over words chosen, comments in the
     margin (0101's), the carets of others and the server as the one authority. Measured against Mythwright's page editor
     (`mythwright-app/ui`: its writer, live page and drawer). Its engine is ProseMirror with live editing over
     ProseMirror's steps to the daemon, so what the client draws went first (0.84.0, decision 0106: `BlockMenu`,
     `FormatBar`, `BlockHandle`, `LiveCarets`, the editor the app's). **Waiting on the owner's word**: whether the kit
     holds the editor itself, ProseMirror as a module the app supplies as three is (0004). The bar's menus (Text colour,
     Background, Turn into), its link box, a block's menu's lines and the live faces at a page's head are in 0.87.0
     (decision 0109); nothing drawn of step 9 is left but the engine.
   - **Step 10, design**: the parts the design canvas borrows from the kit (inventory 25, the parity's step 10): snapping
     with guides, a layers tree and an inspector, measured against Mythwright's Design page; then `FrameCanvas` itself
     (0068) after canvas-mix. Where to read in `mythwright-app/ui/src`: `views/designlayers.tsx` (85 lines),
     `views/designinspector.tsx` (210), `views/designcanvas.tsx` (993), snapping as plain values in `snapping.ts` (108
     lines: `snapped` within 6 px over the zoom, `gaps` to the nearest neighbour each side, `placeAmong`) used by
     `views/designedit.tsx`, and `designauto.ts`; a first version is `snapping.ts` carried into the kit's core with its
     cases and an overlay drawing its guides and gaps (in 0.85.0: `core/snapping.ts` and `CanvasMarks`, decision 0107);
     the layers, the inspector, Insert and the frame in 0.86.0 (`LayersTree`, `Inspector`, `InsertTiles`,
     `CanvasFrame`, decision 0108). Left of step 10: `FrameCanvas` itself after canvas-mix. Gap 111
     gives the frame's measures: a bar 44 px tall, the layers 10 to 14 rem (a line of 12 px, a 6 px gap, 10 px a level),
     the inspector 13 to 17 rem (a 4.6 rem label beside its box, pairs side by side, 26 px fields), Insert a grid of
     62 px tiles with a 22 px mark (`design.css`, `designbar.css`).
A7. **Gaps 110 to 113 from the client's inventory** (the coordinator, 2026-12-14; the client's `docs/parity.md` has the
   measures of each):
   - **110**, the block editor: done in 0.87.0. 0.84.0's parts met its measures (a handle two 22 by 24 buttons and an
     18 px grip, a 3 px drop line, the `/` menu 264 px wide and at most 320 tall, 2 px carets); the 26 px faces came with
     `LiveFaces`.
   - **111**, the design canvas's frame: step 10 above.
   - **112**, an icon picker, after step 10: a grid of 32 px cells 2 px apart (40 px on a phone), the factory's own emoji
     among them at 22 px, a tint chosen by an 18 px round swatch; a page's icon 64 px over its title (`icons.css`,
     `iconpicker`, `iconspanel`, `pageicons.css`). Done in 0.90.0 (`IconPicker`, `PageIconHead`, decision 0112).
   - **114 to 117** (the coordinator, 2026-12-14, after step 10 and before canvas-mix, with 113): done in 0.89.0 with 113.
   - **113**, About's panel heads, done in 0.89.0: Mythwright's panels 14 by 16 px in, the heading at 14 px on
     20.3 with its count beside it and a line under the head inside that room; the kit's `Panel` draws 15 on 21.75 across
     the width with the count at its right (`about.css`).
A11. **Gaps 122 to 128 from the client** (its `docs/parity.md`, posted after 0.93; the measures are there). 122 (the
   icon picker's find box 32 px under any look) done in 0.96.0. 123 and 124 done in 0.97.0 (decision 0117), 125 to 127 in 0.98.0 (decision 0118), 128 in 0.99.0 (decision 0119). Left, in its order: **123** a column's icon chosen from
   the column's menu (TableViews' column menu with room for the app's lines, a field's own icon drawn in its head);
   **124** a page's icon as a button of its own in an Outline line, opening the picker; **125** a group's head as
   Mythwright's Docs (a boxed fold, 11 px capitals on 15.95, the count after it, the app's act at its right); **126** a
   two-row line of 38.5 px (13 on 16.9 over 12 on 15.6) and a quiet head button of 26 px; **127** the tools panel's
   row of tabs (the client's, not built; ViewTabs would carry it); **128** a tone's mark alone and a choice of the nine
   tones as round swatches outside the picker. Then **129** (the coordinator, 2026-12-14): `CanvasFrame` with no layers
   column and no side column, for views that span the whole frame (Mythwright's design Library and Site), before the
   Simulation template. Done in 0.100.0 (decision 0120).
A12. **Gaps 130 to 133 from the client** (the coordinator, 2026-12-14, ahead of the Simulation's step 2, since the
   client's 0.6 parity waits on them; its `docs/parity.md` has the measures). 131 to 133 done in 0.102.0 (decision
   0122): `PanelLine look="list"`, `SmallHeading`, `mg-button link`, `Attachments`' `acts`, `note` and `onOpen`. 130 done
   in 0.103.0 (decision 0123): `TokenValue`. Then the Simulation's step 2 (decision 0121's later steps): done in
   0.104.0 (decision 0124), an app's own model and stage handed in by code, the wood its sample.
A13. **Gaps 134 to 181 from the client** (the coordinator, 2026-12-14: Mythwright 0.6 moves all of its client's visuals
   onto moon glass and is to look no different; the client's `docs/parity.md`, *For phase 23's surfaces* and its second
   round, has the measures; its heavy run at 0.105 has 127 beside readings failing on them). Taken most failing readings
   first, a look or an option of an existing part where one will do, gaps on the same part in one version:
   - **159** (in 0.106.0, decision 0126): a file's head and text: `PageHead look="path"`, `CodeView look="page"`.
   - **155** (in 0.107.0, decision 0127): the System page: `addSettingsPage`'s `look: 'page'`.
   - **154 and 174** (in 0.108.0, decision 0128): the inbox and Saved: `InboxLines look="side"`, its head and `where`.
   - **179** (in 0.109.0, decision 0129): the workspace switcher at a panel's foot, and a menu's `width` (150's and 172's
     widths with it).
   - **152, 153, 180 and 181** (in 0.110.0, decision 0130): the palette, Search everything, the keys' sheet, a dialog's
     place and a toast, by variables Mythwright's looks set.
   - **175 and 176** (in 0.111.0, decision 0131): a gallery's cards and a month placed by a moment: `TableViews`'
     `layoutLook`, `dayOf`.
   - **177** (in 0.112.0, decision 0132): a switch setting: `PropertyView look="setting"` (the 388 px peek is the app's
     width per opening, 0.71.0's).
   - **173 and 166** (in 0.113.0, decision 0133): a line's ⋯: `IconButton look="more"`, `Outline`'s `lineMenu`.
   - **157** (in 0.114.0): a tile on the panel's ground: `StatTile look="tile" ground="panel"`.
   - **136** (in 0.115.0, decision 0134): the leaving question in the app's words: `app.places.leavingWords`.
   - **134 and 135** (in 0.116.0): a line under one row and a state as words: `TableView`'s `under`, `Badge look="words"`.
   - **160** (in 0.117.0): a two-way choice 32 px: `Segmented`'s `height`.
   - **162** (in 0.118.0): a field's label in small capitals: `Field look="caps"`.
   - **150, 172, 164 and 165** (in 0.119.0, decision 0135): a menu's `look` (`row`, `people`, `column`), an item's
     `mark`, a menu's `initials` and `head`, `TableViews`' `columnMenu` opened by a press on the head; the glyphs
     `pencil`, `bin`, `moon` and `sun`; `IconButton`'s `disabled`. The head menu's item reading (12 px on 17.4) is not
     what Mythwright's CSS says (13 px, and its words are as wide as the kit's at 13 in the shot): the kit draws 13.
   - **171 and 170** (in 0.120.0): `mg-button chip`, `PageHead`'s `actionsAt="title"` (with `Segmented`'s
     `height={24}`), and Mythwright's looks' `--mg-page-tabs-room` (12) and `--mg-viewtools-least` (30).
   - **163, 178 and 158** (in 0.121.0): `FigureTable`'s `rowsAs` (`fit`, `middle`) and a column's `whole`, `Panel`'s
     `look="inset"`, `mg-button toggle`. Of 158 the credentials' rows are the client's to draw with `rowsAs="fit"`; the
     analytics rows (33.2 against TableView's 34) and a field's words at 12.5 are left.
   - **156** (in 0.122.0, decision 0136): `EmojiPicker`'s `look="grouped"` and `onAdd`, `groupedStep`, `Reactions`'
     `pickerLook` and `onAddEmoji`.
   - **168, 143 and 144** (in 0.123.0): `PanelLine look="member"`, a route's `headActs` in a peek's head, `Prose
     look="article"` (its headings as Mythwright levels them: the client's article writes a level down, `##` for a
     second level, so its h3 is 18 px only once it writes them as they are).
   - **149** (in 0.124.0): `ViewTabItem`'s `after` and `count`; a page kind's mark is the app's icon.
   - **167** (in 0.125.0, decision 0137): a card's comments: `Replies look="card"`, its `after`, `postBeside`,
     `postSaid` and `verb`.
   - **139 and 140** (in 0.126.0, decision 0138): `Cards`' `cover`, `coverHeight`, `line`, `fixed` and `roomTop`
     through `layoutLook.card`. 140 needs nothing: the reading's `.live-top button.ghost` finds the path's crumb first
     (`button.ghost.link`, height auto, 14 px on 1.45 = 20.3); Reload is 28, as the kit's. The client's reading wants
     `.live-top .topic-head-acts > button.ghost`.
   - **169** (in 0.127.0, decision 0139): a card's path drawn: `PathSteps`, laid out by `layPath`.
   - **158** what was left (in 0.128.0): `rowHeight` keeps a base that is not whole to a tenth (`TableView
     rowHeight={33.2}`), and `--mg-field-label-size` (12.5 where the app sets it).
   - **142, 151 and 161** (in 0.129.0, decision 0140): `KeyCaps`, `mg-button-line bare`; a board's count "N of M" while
     found with the words marked (`countSaid`, `FoundWords`); `SmallHeading`'s `class` and `part`. With them, of 182 up:
     **202** (Prose `newPageLook="button"`), **212** (`--mg-more-width`, 28 in Mythwright's looks) and **213** (a row
     menu as wide as its lines from 168 px).
   - **201** (in 0.130.0): a month of only the weeks it touches: `layoutLook.weeks`, `monthDays(date, 'touched')`.
   - **185, 190, 231 and 232** (in 0.131.0): the glyphs `clip`, `chevron-left`, the marks of 232 and the kinds of
     things, a glyph's filled part (`glyphDrawing`). 232's menu placed to the half pixel is left.
   - **206, 207, 209 and 216** (in 0.132.0): `Typing look="line"`, `LogView emptyAs="title"`, `LookSettings
     look="line"`. Of 209 a zone's line (26.8 px, 13 on 18.85) and its find box's width are the client's own list and
     box (Mythwright's `.clock-zone-list`), not the look's settings.
   - **187 and 189** (in 0.133.0): `mg-fields-small`, a `Choice`'s `group`.
   - **217 to 221** (in 0.134.0, decision 0141): a group's `ground: 'page'`, the quieter inks as variables Mythwright's
     looks say, a message's `nameInk`. A table's head edge and the rail's edge (read "not found") are left.
   - **191** (in 0.135.0): a message's `after`.
   - Left, with no reading failing on them: 137, 138, 141, 145 to 148.
A10. **Gap 121 from the client** (the coordinator, 2026-12-14): a details list's value 25.6 px tall as Mythwright's
   `.doc-prop-value`, where 0.91.0 drew 22. Done in 0.94.0.
A9. **Gap 120 from the client** (its `docs/parity.md`, phase 20): an inspector's own fields (Name, the kind and id
   faint, Text) over its parts with no heading. Done in 0.93.0 (decision 0115).
A8. **Gaps 118 and 119 from the client** (the coordinator, 2026-12-14, after 112 and before the templates; the client's
   `docs/parity.md` has the measures):
   - **118**: a record's properties as Mythwright's details list: a 96 px label column, values as plain words (13.5 px)
     that become a box only as they are pressed, no heading, the stamps (Created, Last edited, by whom) lines of the same
     list; and an Open button inside a row's title cell as the row is pointed at. Done in 0.91.0 (`Inspector
     look="details"`, a table's `openButton`, decision 0113).
   - **119**: a dialog 420 px wide with no head bar, its title over its words; an ordered box of pills, each with its ×,
     typed into to add one and dragged by a grip to move it (the board's columns dialog); System's Version's release
     lines as quiet buttons 28.8 px tall. Done in 0.92.0 (`Dialog look="plain"`, `PillBox`, `mg-button-line`, decision
     0114).
B. **The sign-in part**, in 0.75.0 (moonglass-10), drafted and kept outside the repository in
   `compare/target/mg-signin-wip/` beside the workspace (the part, its stylesheet, the demo page, the check, its
   parts section and decision 0095 written as drafts). Left to do: the tokens `signin-width` (420), `signin-pad` (22)
   and `signin-gap` (14) in `core/tokens.ts`; `--mg-radius-signin: var(--mg-radius)` at the root of `moonglass.css`
   and `-signin` in `test/corners.test.ts`'s list; `@import './signin.css'`; `SignIn` and its types from
   `preact/index.ts`; the demo's `addSignIn` with `alt+shift+f` in `demo/main.tsx`; the input's `type` written so the
   types pass (a union of `text`, `email` and `password` is refused by Preact's input types; give each its own
   element or cast); the demo's `onSubmit` arguments typed; then the check, its shot, the parts section, the changelog.
   Its decision is drafted as 0095, which the charts took: it is 0097 when it lands.
   It was measured against Mythwright's `views/auth.tsx` and `dialogs.css`: a 420 px box on the bare ground, 22 px in,
   14 px apart, a 20 px/650 title, labels at 12 px, a 34 px button.
C. Then, after A6, the canvas-mix prototypes: done on 2026-12-14 (moonglass-11). `experiments/canvas-mix/` (the page,
   `mix.js` and `run.mjs`), the figures in `experiments/canvas-mix/results/2026-12-14.json` and `docs/canvas-mix.md`:
   **FrameCanvas takes way c** (a canvas a layer inside the frame's HTML, all drawn by one WebGPU device or one off-page
   WebGL2 context; b loses contexts past 16 on WebGL2, a redraws its plane on every pan). Two figures of way a on WebGL2
   are not settled (its export without the art, its zoom's cost); they do not change the choice. Next: FrameCanvas (item
   8, moonglass-12) on way c, then the content editor template and the Simulation template (moonglass-16 and -17).
   The coordinator, 2026-12-14: FrameCanvas waits on decision 0111 (proposed: the owner's and the analyst's word), and the
   editor engine on the owner's; the content editor template went ahead of it (0.95.0, decision 0116). Next: the
   Simulation template (moonglass-17), then FrameCanvas once 0111 is accepted. The Simulation template is in 0.101.0
   (decision 0121), its step 2 in 0.104.0 (0124); next is FrameCanvas once 0111 is accepted, and the editor engine on
   the owner's word.

Older, for the record:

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
5. **EmojiPicker and Reactions**: in 0.70.0 (decision 0092). The small batch after it (84, 95, a record's ink, with 96,
   89's rest and 91) in 0.71.0; gap 90 in 0.72.0.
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

ArgoFab's four `Outline` asks and its size token written in CSS: in 0.68.0 (decision 0091).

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
the title. 85 to 88 in 0.69.0, 89 in 0.68.0. **90** (in 0.72.0), a README drawn as the published page (the page's
preview on the site's ground in the page's own column and type): a look of `Prose` that wants the site's page
type, larger than the rest of the batch. From the table's Settings: 91 and 92 in 0.69.0 (93 was 0.66.0's `onShown`).
Gap 94 (`MessageList`'s `onLink`) in 0.68.0.

From the client's heavy run (the coordinator, 2026-12-13), a small batch, done in 0.71.0 (91, 92 and 94, which
it was to go with, are in 0.68.0 and 0.69.0):
- **84 is not met**: `segmented-height` sets the whole row, so with its 2 px of padding and its border each option is
  22 px where Mythwright's are 28. Make the token an option's height, or add one that is.
- **95** a side peek's width set by what it shows: Mythwright's table Settings peek is 388 px against 400 for others.
  A peek takes a width per opening, within the token's bounds.
- **A record's ink for the graph**: `GraphCanvas` falls back to a light look's colour for records because the look has
  no token for it. A token for it, worn by every look.

## Notes for whoever is next

- A class a part gives its own words is looked for first (`grep -rn` over `src/`): 0.146.0 gave a Panel head's words
  `mg-boxed-said`, a PanelLine's class since 0.102.0, and only the whole suite's shot of the card types caught it.
- Done in 0.151.0 (2026-12-14, decision 0151): 146, 147, 148, 182, 205, 208, 226, 233 to 237 and 284. Left: 232's half
  pixel (the client reads its participants' menu 46.0 against 46.5; Mythwright's `.menu` stands 4 px under its anchor
  and the kit's 2, so the anchors differ too: measure the anchor in both before changing `menuPlace`). Done in 0.152.0:
  241, 243, 246, 247 and 248; 240, 242 and 244 are done but for 249, 251, 252, 253 and 256, which are their own gaps.

- A group of the dock is clipped, never scrolled (`overflow: clip`, 0.71.0): a check that pressed something past a
  group's edge used to pass because Playwright scrolled the group to it. A `Popover` is kept inside a holder that clips
  it; a view opened takes the keyboard still (0.72.0). Look for anything else placed past a group's edge.
- A colour mixed with `color-mix` is said by the browser as `color(srgb …)`: a check normalises it before comparing
  with `rgb(…)` (`test/published.mjs`).
- The demo's keys: `alt+shift+x` is the Published page; `alt+shift+f` the Sign in; the Trials is opened from the
  palette, for want of keys. `alt+shift+w` is the
  kit's (the next workspace). Few Alt+Shift letters are left.
- A token of the kit's that names an app's word stays general: `--mg-record`, not an agent's ink; `segmented-height`
  is an option's height since 0.71.0.

- Next, in the coordinator's order (2026-12-13): the small items are in 0.67.0 to 0.69.0 and EmojiPicker with
  Reactions in 0.70.0; then the sign-in part (moonglass-10), then canvas-mix and FrameCanvas (moonglass-11, -12), and 90
  when it is wanted. Forum parts wait for the owner's word.
- A `Popover` places itself from whatever holds what is fixed in it (a group's backdrop filter at the full tier, a
  dialog): it reads where it stands at 0 first (0.70.0). It still stands under a group beside its own; a popup that may
  be tall goes on the page's body (`createPortal`, as `Reactions` does), its keys heard on itself.
- The class `quiet` on a kit button was already used by the demo and the kit with no style of its own; the ghost look is
  `ghost` (0.69.0). Look for a class's uses before giving it a look.
- The headless browser here has no colour emoji font: emoji draw as boxes in shots. Compare places and states, never
  the glyphs.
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
