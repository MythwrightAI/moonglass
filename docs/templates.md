# Editor templates

A template is a playable editor of a known kind: a dock of panels, menus, keys for every command, and placeholder
content that behaves. You start a prototype from one and change its options, not its code. Decision
[0017](decisions/0017-editor-templates-playable-from-the-first-description.md) says why.

**An app may hand in a template of its own.** A template is plain data and one function, and `mountTemplate` draws the same
frame round yours as round these: menus, docked panels, the palette, keys, dark and light. It is registered nowhere.
[first-app.md](first-app.md) is the page to read, and `node scripts/panel.mjs new <name> --app` makes a small whole one.

| id | What it is |
|---|---|
| `video-editor` | Media library, preview with transport, inspector, a timeline of tracks to cut on, audio meters. |
| `image-editor` | Canvas with zoom and pan, tools chosen from twelve (lasso, magic wand, crop, text, shapes…), layers, adjustments chosen from eleven, history. |
| `spreadsheet` | A virtualised grid, a formula bar, sheet tabs, formulas that evaluate, formats, a chart of the selection. |
| `content-editor` | Banners, messages and switches as items of fields, the page previewed as drafted or live, changes asked, approved and published. |
| `simulation` | A player for a simulation model: its stage with a transport to play, step and seek, its parameters and seed, its measures charted. |
| `messaging` | One box on an empty page, and from the first words on a conversation with one agent: the channels and boards of the others in a list, and what is made opened beside it. No bar and no menus. |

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
  "theme": "system",
  "tier": "reduced",
  "density": "compact",
  "label": "Prototype",
  "viewport": "over"
}
```

- `panels`: the panels shown at the start. The others start closed and reopen from the Window menu, or by Alt and
  their number. Any panel may be left out (an image editor of `["canvas", "layers"]` has no Adjustments, History or
  Properties until they are opened).

A list option (`tools`, `adjustments`, `effects`, …) keeps the names it knows in the order given. Each name it does not
know is said as a problem, as an option it does not have is, and the editor still opens.
- `commands`: things the prototype shows but does not do. Each is listed in its menu, the palette and the `?` sheet,
  and says it is a label when used. Without a `key` it is reached from the palette.
- `theme`: `system` (the first: the system's own greys and a quiet accent), `moon`, `neutral`, `calm`, `grid-iron`,
  `rose-pine` or `tokyo-midnight`, each dark and light. `tier`: `full`, `reduced` or `flat` (Alt+T changes it).
- When the menu names no longer fit across the bar, one Menu button opens all their commands grouped by menu.
- Every template has the look switch in its View menu: Dark, Light and Follow the system (the first look), Alt+Shift+L
  going round them; the choice is kept for every template where the browser lets the page keep anything.
- `label`: the small mark that says this is a prototype; `""` for none.
- A guided tour (decision 0165): every template answers a tour in the word `moonglass` (`TEMPLATE_TOUR_WORD`). A page
  that frames one plays a tour over it with `framedTourPage(frame, TEMPLATE_TOUR_WORD)` and `TourPlayer`.
- A tour shows what it points at (decision 0229): it opens a folded panel, a tab, a closed view, a panel put away or a
  closed section, and scrolls a list to the target. A step may name the panel (`"within": "history"`, a view's id); without
  it the page tries its panels in turn, which is seen for a moment. A host of prototypes made with an older moon glass
  writes today's side into the page with `withTourScript(html, word)`, which puts it ahead of the page's own scripts (also
  where the word is the template's own), and may take out any unfolding it did itself before each step. An app of the kit
  that is not a template gives its side the app: `bridgeTour(word, app)` or `ownTourPage(word, app)`.
- `viewport`: how the panels lie against the main viewport (decision 0164). With `over`, the default, the image
  editor's canvas, the video editor's monitor and the simulation's stage lie under the whole dock. Resizing, folding,
  opening or closing a panel never rescales or moves them, and Fit (0) fits into the room no panel covers. With
  `beside` they take only the room the panels leave, and refit as it changes. The spreadsheet and the content editor
  have no main viewport: their grid and page keep the room left.

## Each template's own options

**video-editor**: `tracks` (`{ "video": 2, "audio": 2 }`), `fps` (25), `ripple` (false), `snapping` (true),
`sequence` (its name), `sample` (lay the sample cut on the timeline), and `media`, the library:

```json
{ "media": [{ "name": "Drone pass", "kind": "video", "seconds": 12, "bin": "Aerials", "look": "city" }] }
```

`kind` is `video`, `audio` or `graphic`; `look` is `bars`, `gradient`, `city`, `waves`, `countdown`, `title` or
`tone`. Given media replace the sample, and the timeline starts empty.

The Effects panel lists what `effects` and `transitions` name, in their order; `[]` lists none and hides the section.

- `effects`, of `mono` (black and white), `warm`, `cool`, `blur`, `vignette`, `sepia`, `punch`, `faded`, `brighten`
  and `invert`. The first five are the default.
- `transitions`, of `dissolve`, `dip-black`, `dip-white`, `wipe` and `slide`, each bringing a clip in over its first
  `transitionSeconds` (1). The default is `dissolve`, `dip-black` and `wipe`.

```json
{ "effects": ["warm", "punch", "faded"], "transitions": ["dissolve", "dip-black"], "transitionSeconds": 0.5 }
```

**image-editor**: `document` (`{ "name": "poster", "width": 1600, "height": 1000 }`), `swatches` (colours beside
the brush), `sample` (the sample picture's layers, or one blank layer), and three lists:

- `tools`: the rail, in order, each with the key image editors give it. `move` (V), `marquee` (M), `lasso` (L, a
  freehand selection), `wand` (W, the magic wand: like colours round a click, `{` and `}` change its tolerance),
  `crop` (C: handles, Enter applies and gives back the tool before it, Esc cancels, Alt+Shift+C takes the crop away), `brush` (B), `eraser` (E),
  `shapes` (U), `text` (T: a click places a text layer, typed in place), `eyedropper` (I), `hand` (H) and `zoom` (Z).
  All twelve by default; a tool left out has no key either.
- `adjustments`: the sliders the Adjustments panel shows, in order, of `brightness`, `contrast`, `exposure`,
  `saturation`, `hue`, `temperature`, `vibrance`, `levels` (black and white points), `curves` (a simple midtone
  curve), `blur` and `vignette`. The default is `exposure`, `contrast`, `saturation`, `hue`, `temperature`, `blur`
  and `vignette`; `[]` shows none.
- `shapes`: what the Shapes tool draws, of `rectangle`, `ellipse` and `line`.

```json
{ "tools": ["move", "lasso", "wand", "crop", "brush", "text"], "adjustments": ["brightness", "contrast", "levels", "curves"], "panels": ["canvas", "layers", "adjustments"] }
```

A selection from the marquee, the lasso or the wand is cleared from the active layer with Delete. The lasso, the
wand's fill and the crop's handles are pure functions in `src/core/selecting.ts`, with tests.

**spreadsheet**: `rows` (1000), `cols` (26), `fills` (the Format panel's fills, as
`[{ "name": "brand", "colour": "#ffd76a" }]`, after `none`), `charts` (the chart's kinds, of `bars` and `line`, the
first shown first), and `sheets`. Given sheets replace the sample:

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

**content-editor**: `items` (what is live to begin with; the sample's where empty), `kinds` (of `banner`, `message`
and `switch`), `audiences` (who an item is shown to, the first the usual), `approval` (true: changes are published only
once approved), `approvers` (the first stands in for the app's approver in a prototype), `page` (the previewed page's
`title` and `words`) and `now` (the time the preview is drawn at, for a message's From and Until).

```json
{
  "items": [{ "id": "banner-1", "kind": "banner", "values": { "title": "Planned work tonight", "body": "Ordering pauses at 22:00.", "tone": "warn", "on": true, "audience": "Everyone" } }],
  "kinds": ["banner", "switch"],
  "approvers": ["Rowan"]
}
```

A banner has a title, words, a tone (`info`, `good`, `warn`, `error`), on, who it is shown to and a link; a message
the same with From and Until (`2026-12-14 18:00`) for a link; a switch a name, what it does, on and who it is for. The
changes are asked to be approved (Ctrl+Shift+A), approved or sent back by the approver, and published (Ctrl+Shift+Enter)
only once approved; one written after that is asked again. In an app, publishing is its `ContentSource`
(`src/core/content.ts`), which may refuse in a sentence.

**simulation**: `params` (the parameters to begin with, by name; one that does not fit is said and its default
kept), `seed` (the seed a run begins with), `at` (the step it opens at, 120), `steps` (a run's length, 400),
`stepWord` (one unit, as in `"minute"` for “Minute 8”, “One minute forward” and “Measures by minute”,
with the usual step for empty, blank or non-text values), `rate`
(steps a second at 1×), `speeds`, `charts` (the measures charted, Waiting and Busy) and `word` (a host's word for its
messages, where the page around it plays the run; none by default).
The host plays, steps, steps back (`back`), gives a seed (`seed` with its value) and sets a parameter (`set` with `name`
and `to`) by those messages. Each state it is told carries the run (`run`): its step, length, seed, parameters with their
values, and its measures now (`core/simbridge.ts`).

```json
{ "params": { "Bays": 3, "Arrivals": 0.6 }, "seed": 7, "steps": 1000, "charts": ["Waiting", "Served"] }
```

A model keeps to the contract in `src/core/simulation.ts`: `meta` (its parameters and measures), `init(params, seed)`,
`step(state)` and `measures(state)`, plain values with no clock, no screen and no randomness but its seed (`drawn`), so
the same seed replays exactly. A step back or a seek replays from the start. The prototype's model is a station's queue
(`src/core/simqueue.ts`). Space plays and pauses, `.` and `,` step, `[` and `]` change the speed, Home and End go to the
start and the end, N takes another seed, and Ctrl+G goes to the parameters.

**A model and a stage of the app's own** (decision 0124) are handed in by code, beside the options:

```ts
import { simulation } from '../moonglass/src/templates/simulation/index.tsx';
import { mountTemplate } from '../moonglass/src/templates/kit.tsx';

mountTemplate(simulation, root, { options: { title: 'A wood' }, code: { model: woodModel, stage: woodStage } });
```

- `model` keeps to the contract. It is checked as it is handed in: its meta, then twelve steps from its defaults run
  twice. A step that changes the state it was given, a measure that is no number, or the same seed playing otherwise is
  said in a sentence, and the sample is played instead.
- `stage` draws a state: `{ kind: '2d', draw(context, state, view) }` on a canvas kept at the stage's size and pixel
  ratio, `view` its size, the step and the look's colours (`SimLook`: the ground, inks, the eight series colours and
  the named tints). It is drawn only as the step, the size or the look changes. `says(state)` puts it in words.
- A scene takes `{ kind: 'scene', marks(state) }` (0212). On any page use
  `<SceneView app={app} label="Queue" marks={marks} />` in a box with a height.
  Give it a new array of [marks](../src/core/scene.ts) for each change. Each has a unique string key,
  spoken words, kind, size and optional tone. Centres use a 1000 × 600 field fitted to the box.
  A link names its ends by key and uses size for line width. A dot names its link and gives
  `at` from 0 to 1. Set effect to pulse, spin, shake or light for one transition, then clear it
  before repeating. A mark with a place may say `angle`, in radians: it stands so, and glides to a new one by the number,
  so 2π more is a whole turn and less turns it back; `spin` turns once on top of it. It may say `from`, the key of the
  mark it comes out of: as it arrives it begins at that one's place, size and angle, and as it leaves while that one is in
  the new list it goes back into it, so a run stepped back shows the same way backwards. A mark that others come out of
  and that is gone itself is no longer drawn; a link and a dot fade as ever. A `path` may say `bends: true`: its outline then goes
  point by point from the old one to the new as its place does, so that an arm and the stick in its hand move as one. Both
  outlines are written with the same letters and as many numbers, and with no arc (`A`); any other changes at once, as
  without the word. Arrow keys walk the list. For a drawing by itself, in a drawer for one, `glide={{ ms: 900, ease:
  'in-out' }}` says how long the glide to new marks takes (180 ms) and how it goes (`linear`, `in`, `out` or `in-out`;
  `linear` where not said), and `still` makes it a picture and nothing else: said by its label (hidden from a screen
  reader where that is empty), no Tab stop and no keys, new marks there at once. Try Queue, Network, Rally and Split in Parameters at
  `/examples/simulation/?stage=scenes` ([source](../examples/simulation/scenes.ts)).
- A three scene is the three module's `simIn3d({ build(scene, look), show(made, state, look), centre, span })`,
  turned by a drag and zoomed by the wheel, loaded only where the app wants it.
- With no stage, the measures stand large on the stage. A drawing that fails is said over the stage; the run goes on.

`examples/simulation/` is a wood handed in this way: a field of trees, fire and lightning (`wood.ts`), drawn on the 2D
canvas (`stage.ts`) or as a three scene (`deep.ts`). `./serve`, then `/examples/simulation/` and `?stage=3d`. To export
a prototype with it, `node scripts/template.mjs simulation --code examples/simulation/code.ts --out wood.html`; the
module's default export is bundled into the file.

**messaging** (decision [0232](decisions/0232-a-messaging-template.md)): one box on an empty page, and from the first words on
the conversation with one main agent, which is home, with the channels and boards where the others work listed under it.

- `question` and `hint`: over the box of the first screen, and in it while it is empty. `label`: a quiet word at the list's
  foot, `Prototype` unless you say another; empty for none.
- `first`: false opens the app, begun with `words`. `space` and `spaces`: its name, and the others its menu lists.
- `main`, `agents` and `people`: each a `name`, what they do in `says`, and `here` (`here`, `working`, `away` or `off`).
  Somebody in `people` has a line for direct messages.
- `channels`: a `name`, `about`, `members`, what was `said` (`from`, `text`, and an `id` that a link names), how many of the
  last are `unread`, and `archived`. `about` says what the channel is for, in one line beside its name. Where the line is cut
  short it is said whole in a tip and, pressed, opens whole under it; home (`says`), a board (`about`) and a talk with one
  person do the same. Beside a long name the line keeps 44 px and the name gives way.
- `answer` and `made`: what the main agent says first, and what it then makes, each a card with what it `said`. A list of
  `tasks` is a board of the list too. `work`: what the others are at (`who`, `in`, `steps`).
- `sections` of the settings (`look`, `people`, `security`, `where`), `pace` (0 answers at once), `now` (the time it stands at, for
  pictures that stay the same, with a source of your own too; left out, it is the clock's).

- `backdrop`: `space`, as it comes, or `none`. With `space` empty space lies behind the whole app
  (decision [0233](decisions/0233-empty-space-is-a-fifth-backdrop.md)): bright on the first screen, going forward once as the reader's first words begin
  the conversation, and faint behind what is read (`quiet` 0.8), veiled round each thing there is to read. Its ground is
  the page's in the look worn; over a light ground no stars are drawn. Settings, under Look, has a line **Stars**, On and
  Off, kept between visits where the look is; in the light look it says "Seen in the dark look." With `none` nothing is
  mounted, there is no such line and the page is its plain ground.

A link in any words goes to a place in the app: `[#pages](#/in/pages#sold-asked)` is a message in a channel. The other
options are the sample's: with a source of your own only `question`, `hint`, `label`, `sections` and `backdrop` are read.

Keys: Alt+M goes to the box, Alt+H home, Alt+L to the list, Alt+Shift+M to the messages (Enter opens a thread), Alt+U to the
next conversation with something unread, Alt+Shift+↑ and ↓ along them, Alt+J shows who is at work, Alt+D goes to a day,
Ctrl+Shift+F searches everything, Alt+S opens the space's menu, Alt+Shift+S the settings, Alt+A who answers on the first screen
where there are several, F6 goes round the parts and Esc closes what is open.

**An app's own** is handed in by code:

```ts
import { messaging } from '../moonglass/src/templates/messaging/index.tsx';
import { mountTemplate } from '../moonglass/src/templates/kit.tsx';

mountTemplate(messaging, root, { options: { label: '' }, code: { source, sections, things } });
```

- `source` is a `MessagingSource` (`src/core/messagingsource.ts`), read as the app draws and again each time `listen` tells.
  It must have `space`, `me`, `main` (the agent whose conversation is home), `home`, `people`, `rooms`, `waiting`, `work`,
  `messages`, `thread`, `send`, `made`, `thing` and `listen`; where one lacks something the page stays empty and says what, and the sample is never shown in its place.
- The first screen shows while `home()` is known to hold nothing. `stands()`, and `home().stands()`, say how the lists stand:
  until they are known, the app is not shown as empty. `quiet()` is the line under the first screen's box: what it
  `says`, what may be pressed and a second sentence, `then`. `press` is one thing to press or a list of them, drawn in that
  order, each with a label of its own: after a refusal, one to choose somebody else and one to see why.
- `closed()` puts a sentence in the box's place, with one press. With `nobody: true` nobody is signed in: the page is emptied
  at once, of the words not sent too. It may begin so: `main` then answers an empty `id` and `name`.
- `send` and `answer` answer yes, or no with a sentence; the words of a message refused go back to the box. One that may have
  arrived is a yes, and its message says so with `unsure`.
- What the app does not know it says so: `unread: null` is a `?` in the list, and somebody with no `here` is "not known
  whether here". Where `waiting()` answers null, which is not none, home's line has a `?` read out as "how many wait on you
  is not known", and so has a phone's way back to the list; nothing is marked, and a press on the line goes home.
- What is made is a `document` (Markdown), a list of `tasks`, a `question` with its `acts`, somebody who `joined`, or a kind
  of the app's own, `app:invoice`. Any may have `facts`, lines of a name and a value on its card, and `acts`, pressed at the
  foot of what is opened. `things['app:invoice']` says how a kind is drawn: its `glyph`, its `card` if the small one will not
  do, what is `opened` at the right and its `foot`. With nothing said it has the small card and opens nothing.
- **A board of the app's own** is one of `boards()` whose `thing` of the same id is of the app's kind. `board` draws it in
  the middle, and `opened` does where no `board` is given; with neither, or for a kind nobody registered, it is the thing's
  `says`, else its title. Its `foot`, else its acts, stands under it and the board scrolls over that. `mark` is the card an
  address asks for (`#/board/shed#spade`), to bring into sight. A card opens beside the board by `hands.open`, and carries
  `data-thing` with the id of what it opens, on itself or round its press: by it the keyboard finds the card again once
  that is closed, though the board has drawn it anew. A card of the kit's `Board` needs no `data-thing` for this: it is
  found by its own id, in whatever column it then stands, and brought into sight there.

  ```tsx
  things['app:shed'] = {
    board: (shed, hands, { mark }) =>
      toolsOf(shed.id).map((tool) => (
        <button key={tool.id} type="button" data-thing={tool.id} aria-current={mark === tool.id} onClick={() => hands.open({ kind: 'thing', id: tool.id })}>
          {tool.name}
        </button>
      )),
  };
  ```
- `lines(where)` are lines of the app's own at their place in time, which nobody said; `comments(thing)` a `CommentSource`
  beside a document's words, each thread drawn folded under the words it is about (`layout="under"`). A comment half
  written there is kept while the document is closed, as a conversation's box keeps its words, and let go of once nobody
  is signed in.
- `find`, `day` and `archive` bring the search, the day to go to and the archive; without one, its command is not there.
  `find` answers with each thing's address (`addressOfMessaging`), and `day` the id of a message, which may be an older one
  not fetched yet.
- `sections` are the settings' sections after Look, each an `id`, a `title` and a `body`. The template's sample sections are
  then left out. Roles and security are the app's: the kit decides nothing about who may do what.

`examples/messaging/` is a small app handed in this way; `./serve`, then `/examples/messaging/`.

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

## Sharing work between windows

Pass the same store to the frame and to the parts that read and change the work.

```ts
import { keptStore, mountTemplate } from '../moonglass/src/templates/index.ts';

const shared = keptStore();
const stop = shared.listen((key, value) => {
  if (key === 'shop.items') showItems(value);
});
const handle = mountTemplate(shop, root, { shared });
```

On opening, read the initial text with `shared.read('shop.items')`. On a local edit, update the view and call
`shared.write('shop.items', text)`. Validate incoming text and refresh the view without saving it back.
Call `stop()` when disposing of the parts. Each write replaces a whole value. Concurrent edits to one key
need an app's own merge rules.

Full windows share the saved layout and appearance. **Open in new window** on a panel's tab opens the same
address with `mg-panel` set to its id. That window shares the work and appearance and keeps its single panel
out of the saved layout. The menu is available on top-level pages with lasting storage.

For a server use `keptStore(stream)`. The app supplies a `KeptStream` with a synchronous `read(key)` of its
snapshot, `write(key, value, from)` and `listen(heard)` returning an unsubscribe function. Update the snapshot
before calling `heard(key, value, from)`. Return the sender stamp unchanged so the writing window ignores its
own messages. In a browser without a stream the store uses local storage events. Where storage is refused
the work stays in that page alone.

## In code

```ts
import { templates, mountTemplate, findTemplates } from '../moonglass/src/templates/index.ts';

const handle = mountTemplate(templates.get('spreadsheet')!, document.getElementById('root')!, { options: { rows: 200 } });
findTemplates(templates.list(), 'a budget spreadsheet');   // the spreadsheet first
```

A template is its data (`info.ts`: panels, dock, defaults) and its `parts(app, options, kit)`, which registers views,
commands, keys and menus. An app's own is mounted the same way, with no registry: `mountTemplate(yours, root)`. One that is to
ship with the kit copies the shape of the six, and comes with a browser check and shots.

Set `stays: true` on a panel in `panels` to keep its tab and title. The person can move it, and a narrow window can
put it on a strip until there is room. Its group cannot be folded by hand. Window and Alt with its number go to it.
Even a saved layout or an `options.panels` list that omits it opens it. Pass the panel definitions to `readLayout`
to apply this rule outside the frame. For a plain app, set `stays` on the view. See [Notebook](../examples/stays/main.tsx).

To call the panel menu Widgets and show just the panel titles beside their checks, pass `panelMenu` when mounting.

```ts
mountTemplate(yours, root, { panelMenu: { name: 'Widgets', label: panel => panel.title } });
```

Omit `name` to keep Window or `label` to keep “Show or hide …”. The palette and shortcut list always use the full
command name. Reset the layout appears below the panels unless the only panel stays. View holds Next look tier (Alt+T) with the other look commands.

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
`node test/simulation.mjs` plays the simulation: its keys, a replay to the same measures, parameters refused, options
and a host's messages. `node test/simwood.mjs` plays the wood an app hands in, on its 2D stage and in three dimensions.
`node test/messaging.mjs` goes from the first words to a thread and back by the keys, through what is opened, the settings
and a phone; `node test/messagingapp.mjs` an app's own source, and `node test/messagingboard.mjs` a board of an app's own
kind in the list. `node test/gallery.mjs` holds the gallery's
pictures to each template's own page, and the page inside the window at the gallery's three widths. `node test/sandboxed.mjs` exports each one and runs it in a frame under ArgoFab's prototype policy.
