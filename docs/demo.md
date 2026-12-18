# What to try in the demo

Run `./serve`, then open <http://127.0.0.1:7791>.

1. **The viewport.** The badge in its corner says which graphics path it got (WebGPU, WebGL2 or Canvas 2D) and the
   tier drawn. Cars move down the line in eased steps; each station adds its part while the car dwells there.
2. **The Line panel** on the right drives it: pause, speed, the tier (auto, full, reduced, flat) and Add or Remove
   station. Watch the whole page change with the tier: glass and glows at full, plain at flat.
3. **Paused draws nothing.** Pause the line (the switch, `P`, or Space in the viewport); no frame is drawn until
   something changes, and at full the gradient behind the glass stops drifting, so a still screen is still.
4. **The dock.** Drag a tab to another group, or to a group's edge to split it. Drag the edges between groups
   (or focus one with Tab and use the arrow keys). Close a tab with its ×, and reopen it from the rail or with
   `Alt+Shift+T`. The layout is kept in the browser; *Reset the layout* in the palette puts it back.
5. **The palette and the sheet.** `Ctrl+K` lists every command with its keys; `?` shows every shortcut, grouped.
6. **The tables.** *Stations* holds 10,000 rows, *Orders* 2,400; scroll, or click in one and use the arrow keys,
   Page Up and Down, Home and End. *Parts* (`Alt+P`) edits: choose a cell, press Enter or type, Enter saves and goes
   down, Tab right, Esc leaves it; Space ticks *Checked*; *New part* at the end adds a row. Leave a part without a
   name, or give it the name of another, and the demo's data says no, with a sentence.
7. **Keys:** `Alt+1`…`Alt+0` open the views, `[` and `]` change the speed, `.` and `,` step, `Alt+=` and `Alt+-` add
   and remove a station, `T` cycles the tier, `L` the look. Hold `S` for slow motion; let go and it runs at speed.
8. **Tools:** the strip in the top bar, or `V` (select), `H` (pan), `I` (inspect). Inspecting brings the Inspector
   forward, opening it if it was closed.
9. **The look:** *theme* in the Line panel: system (neutral greys, a quiet accent), moon (glass and glow at full, the
   one the demo begins in), neutral (grey, no glow) or calm (slate, a soft depth), or Mythwright's grid iron, rosé pine
   and tokyo midnight; the viewports follow. Help and settings (F1)
   says light or dark and the look's size, density, corners and letters.
10. **The slider:** drag *speed* and let go (*speed set* counts each time it is let go); double-click it to reset.
11. **One selection:** pick a station or a car in the tree, in either viewport (click it), in the *Stations* table
    or the *Cars built* log; every other view follows, and the *Inspector* edits it (drag a number's label, or type,
    or use the arrow keys). Crew shows as dots on the gantry; *Lamp* turns its light off.
12. **The transport** in the bar: play and pause (`P`), step (`.` and `,`), speeds (`[`, `]`), and the timeline: drag
    it back and the line plays on from there. Opened in a frame with `?sim=<word>`, the line is also played by the page around it, by that
    page's messages in its word (`src/core/simbridge.ts`, decision 0007).
13. **3D:** the *Body line 3D* tab loads three.js only when first opened; drag to orbit, right-drag to pan, the wheel
    to zoom, click a car or a gantry to select it. Paused, it asks for no frames.
14. **Charts:** *Throughput* draws cars built, the frame's cost against 60 Hz, and crew by station, live.
15. **The dock:** *Open Throughput beside the viewport* in the palette splits it in; close a tab and the one shown
    before it comes back; `Alt+PgUp`/`Alt+PgDn` turn tabs (Ctrl+Tab, Ctrl+W and Ctrl+PgUp/PgDn in a desktop window,
    where the browser does not keep them). *tabs* in the Line panel switches to the compact density. Widen a table's
    column by dragging its header's right edge.
16. **Zoom, pan and drag, the same everywhere:** in the 2D line, the 3D view or the *Floor plan*: Ctrl+wheel or a
    pinch zooms, `Ctrl+=`/`Ctrl+-` too, `0` fits, `F` frames the selection, Space and a drag or a middle drag pans,
    the arrows pan. On the floor plan, drag a station card; Esc while dragging puts it back; select one and the arrows
    nudge it (Shift for ten).

17. **Effects** (`Alt+E`; its panel *Effect chain*, `Alt+Shift+E`): a test card through exposure, a blur and a
    vignette, built from `src/gpu`'s primitives. The badge says the rung and the tier, its title why that rung; drag
    the sliders and it draws once; at *flat* the blur is left out, at *reduced* it runs at half size.

18. **Files and extensions:** *Files* (`Alt+F`) opens a file from this computer (`Ctrl+O`) into a box; `Ctrl+S` saves it
    back. *Extensions* (`Alt+X`) offers Google Drive: give it your own OAuth client id (see
    [docs/extensions.md](extensions.md)), turn it on, and Drive appears in *Files*, with Connect.

19. **Motion** (`Alt+M`): each kind of presence toggled by its button, and a dialog and a drawer dismissed by Esc, a
    click outside or Close, each leaving before it goes. Change the tier: at reduced every kind fades, at flat nothing
    moves.
