# A first app

For whoever writes an app on moon glass, agent or person: this page is enough to begin. It is made by a command, whole and
small, and changed into yours.

```sh
node moonglass/scripts/panel.mjs new stock-room --app --to src   # or --in apps, for apps/stock-room
node moonglass/scripts/panel.mjs look src                        # builds, types, tests, pictures: what is wrong, in 2 s
node moonglass/scripts/panel.mjs page src --out dist/index.html  # one page with everything in it, that opens by itself
node moonglass/scripts/parts.mjs --find "a chart of two series"  # which part does a thing: ask before you draw one
```

`look` before you change anything: it is a store room's items in a table, one open beside it, their levels in a chart,
kept in the browser, saved to a file, undone. Then change it file by file:

| File | What to make yours |
|---|---|
| `work.ts` | What the app holds and what may be done to it. No page in it, so `work.test.ts` holds it. Begin here. |
| `info.ts` | The panels, by id, title and `home`, and how they lie: `split`, `group`. The app's id and title. |
| `panels.tsx` | What each panel draws, from parts. It reads the work and is drawn again by `useHeard(work.listen)`. |
| `main.tsx` | Puts them together: the panels, every command with its key, the menus, what is kept. |
| `states.ts` | The states `look` pictures besides the opening: a word for each, and what brings the app to it. |
| `app.css` | Where your own parts stand. Colours, sizes and corners are tokens (`--mg-text`, `--mg-line`, `--mg-accent`). |

## What the frame does, so that you do not

`mountTemplate(yours, root)` draws the bar with your menus, the panels docked, dragged, closed and kept as the person left
them, the palette (Ctrl+K), the sheet of keys (`?`), dark and light and the system's (Alt+Shift+L), and a key for each panel
(Alt+1 to 9). The kit's own templates (a video editor, a spreadsheet) are mounted the same way: yours is one more, and needs
registering nowhere.

Options stand in `info.defaults`: `label: ''` says it is no prototype, `theme` names the look (`system` first), `density`
is `compact` or `comfortable`, no words are drawn under 12 px (`app.tokens.apply({ 'least-words': 10 })` lets a dense app go
lower), and `viewport: 'beside'` keeps panels beside each other, where `'over'` lays them over a
main one (a canvas, a stage).

## What is asked for most

| You want | It is |
|---|---|
| A command with a key | `app.commands.add({ id, name, run })`, then `bind({ 'mod+s': 'file.save' })`. `mod` is Ctrl, or ⌘ on a Mac. Keys that act on the work go in `bind({…}, 'not-typing')`. |
| A button that runs it | `<button class="mg-control mg-button" {...tooltip('Save', keysOf(app.bindings(), 'file.save', mac)[0])} onClick={() => app.run('file.save')}>` |
| Something said | `say('Saved')` for a moment at the foot; `app.toasts.add(words, { kind: 'error', action })` where it must be read. |
| A menu on a right click | `app.menus.add({ id, title, items: (context) => […] })` and `data-menu="id" data-menu-context={…}` on the thing. |
| A name, or “are you sure?” | `await askWords({ title, label, value, does, refuse })`, the words or null; `await askSure({ title, says, does: 'Remove', danger: true })`. |
| A dialog of your own | `<Dialog>`, or `app.dialogs.add({ id, title })` and its sections, opened by the command `dialog.<id>`. |
| Undo and redo | `History`: `push(state, 'What was done')`, `undo()`, `redo()`. |
| Work kept between visits | `keptStore()`: `read(key)`, `write(key, text)`. `lasting` is false where the browser keeps nothing, as in a sandboxed frame: say so. |
| A file saved or opened | `localFiles()`: the system's own dialogs, or a download and a file box where they are refused. |
| A long list | `TableView` over a `TableSource`: it asks only for the rows in sight. `rowsOf` in `panels.tsx` is one. |
| Play, pause and a place in time | `TransportBar` over a `TransportModel`, and `transportCommands(app, model)` for its keys. |
| What colours mean | `<Legend label="…" items={[{ name: 'Waits', tone: 8 }]} />`, beside any drawing. `Plot` has its own. |
| A line of code marked | `CodeView` with `marks` (the line being run) or `problems` (what is wrong, said under it). |
| An open panel | `app.openView('levels')`. What is chosen, for every panel: `app.selection.select('item:bolts')`. |

Every command is to have a key: `look` names those that have none.

## The keys that are taken

Anywhere in an app as it comes. Bound to something of yours, a key is yours, and the kit's command has none: the console and
`look` say which, once. `bind({…}, 'anywhere', { takes: true })` takes one on purpose.

| Keys | What they do |
|---|---|
| `?`, `Mod+K` | The keys there are; every command |
| `Alt+1` to `Alt+9`, `Alt+0` | Show or hide each panel; the layout as it began |
| `Alt+T`, `Alt+Shift+L` | The look's tier; dark, light or the system's |
| `Ctrl+Tab`, `Ctrl+Shift+Tab`, `Ctrl+PageDown`, `Ctrl+PageUp`, `Alt+PageDown`, `Alt+PageUp`, `Mod+W` | The tab after, before; close it |
| `Mod+\`, `F6`, `Shift+F6` | Fold the side panel; to the pane after, before |
| `Alt+Left`, `Alt+Right`, `Alt+Up`, `Alt+Shift+W` | Back, on and up, where an app has places; the next workspace |

In a table the arrows, Home, End, Enter, F2, Space, Tab and `Mod+A` are its own; on a canvas or a timeline `=`, `-`, `0`, `1`, `F`
and the arrows. Letters alone, and `Alt` or `Mod+Shift` with a letter, are yours but for the two above.

## Where nothing does it

`parts.mjs --find` says "No part is known to do this whole" and what is near. Then it is yours to draw:
[own-parts.md](own-parts.md) is the page for that, with a bench that shows its every state. What stands in for something
real (a device, a service, a server) goes in a file named as a stand-in, behind a function the app is given.

Check what works with [panel.mjs play](play.md). Each play gets its own page and a time limit.

The whole of the kit is [parts.md](parts.md), 2,500 lines: look a part up there by its name, and do not read it through.
