# Editor templates

A template is a playable editor of a known kind: a dock of panels, menus, keys for every command, and placeholder
content that behaves. You start a prototype from one and change its options, not its code. Decision
[0017](decisions/0017-editor-templates-playable-from-the-first-description.md) says why.

| id | What it is |
|---|---|
| `video-editor` | Media library, preview with transport, inspector, a timeline of tracks to cut on, audio meters. |
| `image-editor` | Canvas with zoom and pan, tools, layers, adjustments that change the picture, history. |
| `spreadsheet` | A virtualised grid, a formula bar, sheet tabs, formulas that evaluate, formats, a chart of the selection. |

## Start a prototype in one command

```sh
node scripts/template.mjs video-editor --out prototype.html --title "Trailer cut"
argofab prototype write prototype.html
```

The file holds everything: script, styles, options and layout. It fetches nothing, so it runs in ArgoFab's sandboxed
frame. It takes about a tenth of a second.

- `--options options.json` (or the JSON itself, `'{"tracks":{"video":3}}'`): the template's options, below.
- `--layout layout.json`: a layout kept from an earlier session (`layout()`, below).
- `--title`, `--accent`: shortcuts for those two options.
- `--list`: every template with its panels and its options at their defaults.
- `--find "an NLE for trailers"`: which templates fit a description, the best first.

An option that does not fit is named in a sentence and left out; the editor still opens.

To see them all, `./serve` and open `/templates/`. One opens whole with `/templates/?t=video-editor`, and with options
as `&options={"title":"Promo"}`.

## Options every template takes

```json
{
  "title": "Trailer cut",
  "accent": "#ff6b4a",
  "panels": ["preview", "timeline", "inspector"],
  "commands": [{ "name": "Publish", "key": "mod+shift+p", "menu": "File" }],
  "theme": "moon",
  "tier": "reduced",
  "density": "compact",
  "label": "Prototype"
}
```

- `panels`: the panels shown at the start. The others start closed and reopen from the Window menu, or by Alt and
  their number.
- `commands`: things the prototype shows but does not do. Each is listed in its menu, the palette and the `?` sheet,
  and says it is a label when used. Without a `key` it is reached from the palette.
- `theme`: `moon`, `neutral` or `calm`. `tier`: `full`, `reduced` or `flat` (Alt+T changes it).
- `label`: the small mark that says this is a prototype; `""` for none.

## Each template's own options

**video-editor**: `tracks` (`{ "video": 2, "audio": 2 }`), `fps` (25), `ripple` (false), `snapping` (true),
`sequence` (its name), `sample` (lay the sample cut on the timeline), and `media`, the library:

```json
{ "media": [{ "name": "Drone pass", "kind": "video", "seconds": 12, "bin": "Aerials", "look": "city" }] }
```

`kind` is `video`, `audio` or `graphic`; `look` is `bars`, `gradient`, `city`, `waves`, `countdown`, `title` or
`tone`. Given media replace the sample, and the timeline starts empty.

**image-editor**: `document` (`{ "name": "poster.psd", "width": 1600, "height": 1000 }`), `tools` (any of `move`,
`marquee`, `brush`, `eraser`, `eyedropper`, `hand`, `zoom`, in order), `swatches` (colours beside the brush), and
`sample` (the sample picture's layers, or one blank layer).

**spreadsheet**: `rows` (1000), `cols` (26), and `sheets`. Given sheets replace the sample:

```json
{
  "sheets": [{
    "name": "Sales",
    "cells": { "A1": "Month", "B1": "Revenue", "A2": "Jan", "B2": "1200", "B3": "=SUM(B2:B2)" },
    "formats": { "B2:B3": "currency" },
    "bold": ["A1:B1"],
    "widths": { "A": 120 }
  }]
}
```

Formulas: `+ - * / ^ & %`, comparisons, references (`B3`, `$B$3`, `Sheet2!B3`, `'Q1 plan'!B3`), ranges, and `SUM`,
`AVERAGE`, `MIN`, `MAX`, `MEDIAN`, `COUNT`, `COUNTA`, `PRODUCT`, `ROUND`, `ABS`, `SQRT`, `IF`, `AND`, `OR`, `NOT`,
`CONCAT`, `LEN`, `UPPER`, `LOWER`. Errors show as `#DIV/0!`, `#REF!`, `#NAME?`, `#VALUE!`, `#CIRC!` and `#ERROR!`.

## The layout: what the person changed

Panels are dragged by their tabs, docked on an edge, resized, hidden and shown. The layout is plain JSON:

```js
const handle = window.moonglassTemplate;
const layout = handle.layout();   // { template, version, dock }
handle.apply(layout);             // a mistake is thrown as a sentence and changes nothing
handle.reset();                   // the layout the template starts with
handle.listen((layout) => save(layout));
```

A template in a frame tells the page round it each change, and answers it:

- it posts `{ type: 'moonglass:layout', template, layout }` on each change;
- send it `{ type: 'moonglass:layout?' }` and it posts the same;
- send it `{ type: 'moonglass:apply', layout }` and it takes the layout, or posts `{ type: 'moonglass:problem', problem }`.

Where the browser lets a page keep anything, the layout is kept between visits; in a sandboxed frame it lives as long
as the page.

## In code

```ts
import { templates, mountTemplate, findTemplates } from '../moonglass/src/templates/index.ts';

const handle = mountTemplate(templates.get('spreadsheet')!, document.getElementById('root')!, { options: { rows: 200 } });
findTemplates(templates.list(), 'a budget spreadsheet');   // the spreadsheet first
```

A template is its data (`info.ts`: panels, dock, defaults) and its `parts(app, options, kit)`, which registers views,
commands, keys and menus. A new one copies the shape of the three, and comes with a browser check and shots.

## The next ones worth having

- **DAW**: tracks of clips and MIDI regions on a beat grid, a piano roll, a mixer of channel strips, transport with
  tempo and loop.
- **Code editor**: a file tree, tabs of editors with syntax colouring, a problems list, a terminal panel, command
  palette and go to file.
- **3D scene**: a viewport on `threeSurface` with the orbit camera, an outliner of objects, transform gizmos by key,
  a properties panel and an asset shelf.
- **Diagram or whiteboard**: an infinite canvas on `ZoomArea`, shapes, connectors that follow, sticky notes,
  alignment guides and a minimap.
- **Document**: a page of rich text with headings and lists, an outline, comments in the margin and a word count.
- **Node graph**: nodes with typed ports, wires dragged between them, a node library to search, and a preview of the
  selected node's output.

## Checks

`node test/templates.mjs` (after `./serve`) runs each template's interactions by key and pointer, the menus, a
panel's key, the layout's round trip and the flat tier; `--shots` writes `docs/shots/template-*.png`.
`node test/sandboxed.mjs` exports each one and runs it in a frame under ArgoFab's prototype policy.
