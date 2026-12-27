// A starter for an editor on moon glass: copy this folder into a new app's repository, beside moonglass, and change
// every `../src/` below to `../moonglass/src/` (and `../starter/` in the build to your folder). What is wired:
//
// - the registries and the standard dock: a rail, an outliner, a viewport, an inspector, a bottom panel;
// - the browser keeps the dock under LAYOUT_KEY (change it to a name of your own when copying this folder).
//   To bring closed panels back at their starting sizes, run Reset the layout from Ctrl+K.
// - one selection followed by the outliner, the viewport, the inspector and the table;
// - the viewport on the frame scheduler, navigable with the keys and gestures every surface has (zoom, pan, fit,
//   drag what is selected, nudge it with the arrows, Esc to call a drag off);
// - a simulation clock driving a transport bar; a property grid with one undo step a change (`released`);
// - a menu: a drawer (`app.drawers`) from the left, Alt+M or the rail's button, the look switch at its foot;
// - the built-in keys, the kit's `view.open.*` commands with home groups, the palette (Ctrl+K), the shortcuts sheet
//   (?), and every command reachable by keyboard (`app.unreachable()` is empty; a check holds it so).
//
// It draws on a plain 2D canvas, the simplest surface; swap in `threeSurface` (src/three) or the graphics ladder
// (src/canvas/ladder.ts) for more.

import { render } from 'preact';
import { MoonGlass } from '../src/core/app.ts';
import type { Surface } from '../src/core/app.ts';
import { SimClock } from '../src/core/clock.ts';
import { keptStore } from '../src/core/kept.ts';
import { dock, group, split, views, type Dock, type DockNode } from '../src/core/dock.ts';
import { fitBox, panBy, toContent, zoomAbout } from '../src/core/navigate.ts';
import type { View2D } from '../src/core/navigate.ts';
import { propertyGrid } from '../src/core/props.ts';
import { idOf } from '../src/core/selection.ts';
import { applyTheme, applyTier } from '../src/core/tiers.ts';
import { transportCommands } from '../src/core/transport.ts';
import type { Row } from '../src/core/windowed.ts';
import { navigate } from '../src/nav/index.ts';
import { AppDrawer, AppearanceSwitch, hearKeys, Palette, Pill, Rail, SearchButton, ShortcutsSheet, TopBar, TransportBar, TreeView, useHeard, wearAppearance, Workbench } from '../src/preact/index.ts';

// The model: plain data, told when it changes.
interface Item {
  id: string;
  name: string;
  x: number;
  y: number;
  level: number;
}
const items: Item[] = Array.from({ length: 6 }, (_, i) => ({ id: `item${i + 1}`, name: `Item ${i + 1}`, x: 60 + (i % 3) * 180, y: 60 + Math.floor(i / 3) * 140, level: 0 }));
const heard = new Set<() => void>();
const tell = () => heard.forEach((one) => one());
const listen = (one: () => void) => (heard.add(one), () => void heard.delete(one));
const itemOf = (pick: string | null) => (pick ? items.find((one) => one.id === idOf(pick)) : undefined);
let ticks = 0;

// The app, and its dock: rail beside it, outliner left, viewport middle, inspector right, table below.
const LAYOUT_KEY = 'moonglass-starter-layout';
const storage = keptStore();
const startLayout = () => dock(split('s-left', 'row', { firstPx: 220 }, group('left', ['outliner']), split('s-right', 'row', { secondPx: 280 }, split('s-bottom', 'column', { secondPx: 200 }, group('main', ['viewport']), group('bottom', ['items'])), group('right', ['inspector']))));

// A saved layout must account for every panel exactly once, open or closed. A panel of yours that startLayout() leaves
// out has to be named in `panels` below, or the layout is begun anew at each reload once it has been opened.
function savedLayout(): Dock | null {
  try {
    const kept = JSON.parse(storage.read(LAYOUT_KEY) ?? 'null') as Dock | null;
    if (!kept || !Number.isSafeInteger(kept.next) || kept.next < 1 || !Array.isArray(kept.closed)) return null;
    const panels = views(startLayout().root);
    const valid = (node: DockNode): boolean => {
      if (!node || typeof node.id !== 'string') return false;
      if (node.kind === 'group') {
        return Array.isArray(node.tabs) && node.tabs.every(id => panels.includes(id)) &&
          (node.tabs.length ? node.active !== null && node.tabs.includes(node.active) : node.active === null) &&
          (node.shown === undefined || (Array.isArray(node.shown) && node.shown.every(id => node.tabs.includes(id))));
      }
      if (node.kind !== 'split' || !['row', 'column'].includes(node.dir)) return false;
      const size = node.sizing;
      const amount = 'ratio' in size ? size.ratio : 'firstPx' in size ? size.firstPx : size.secondPx;
      return Number.isFinite(amount) && amount >= 0 && (!('ratio' in size) || amount <= 1) && valid(node.first) && valid(node.second);
    };
    if (!valid(kept.root) || (kept.places !== undefined && !valid(kept.places))) return null;
    if (!kept.closed.every(one => typeof one.group === 'string' && Number.isInteger(one.index) && one.index >= 0)) return null;
    const ids = [...views(kept.root), ...kept.closed.map(one => one.view)];
    return ids.length === panels.length && panels.every(id => ids.includes(id)) ? kept : null;
  } catch {
    return null;
  }
}

const app = new MoonGlass(savedLayout() ?? startLayout());
app.listen(() => storage.write(LAYOUT_KEY, JSON.stringify(app.dock)));
app.commands.add({ id: 'layout.reset', name: 'Reset the layout', paletteOnly: true, run: () => app.setDock(startLayout) });
const clock = new SimClock(
  (steps) => {
    ticks += steps;
    for (const one of items) one.level = (one.level + steps) % 100;
  },
  { rate: 10, speeds: [1, 2, 5, 10] },
);
clock.drive(app.frames);
clock.listen(tell);
const transport = clock.transport();
transportCommands(app, transport);

// The viewport: items drawn on a 2D canvas through a view that zooms and pans; a selected item is dragged.
const viewport = (into: HTMLElement): Surface => {
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'display:block;width:100%;height:100%';
  into.append(canvas);
  const g = canvas.getContext('2d')!;
  let size = { width: 1, height: 1, ratio: 1 };
  let view: View2D = { x: 0, y: 0, scale: 1 };
  let dragging: { item: Item; from: { x: number; y: number } } | null = null;
  const look = (next: View2D) => ((view = next), app.frames.invalidate());
  const hit = (at: { x: number; y: number }) => {
    const p = toContent(view, at.x, at.y);
    return items.find((one) => p.x >= one.x && p.x <= one.x + 140 && p.y >= one.y && p.y <= one.y + 90);
  };
  const draw = () => {
    g.setTransform(size.ratio, 0, 0, size.ratio, 0, 0);
    g.fillStyle = getComputedStyle(into).getPropertyValue('--mg-bg') || '#111';
    g.fillRect(0, 0, size.width, size.height);
    g.setTransform(size.ratio * view.scale, 0, 0, size.ratio * view.scale, -view.x * size.ratio * view.scale, -view.y * size.ratio * view.scale);
    for (const one of items) {
      const chosen = app.selection.is(`item:${one.id}`);
      g.fillStyle = chosen ? '#2a5d86' : '#232a35';
      g.fillRect(one.x, one.y, 140, 90);
      g.fillStyle = '#6ea8fe';
      g.fillRect(one.x, one.y + 86, (140 * one.level) / 100, 4);
      g.fillStyle = '#e6ebf2';
      g.font = '14px system-ui';
      g.fillText(one.name, one.x + 12, one.y + 26);
    }
  };
  const unframe = app.frames.onFrame(draw);
  const unlisten = listen(app.frames.invalidate);
  const unselect = app.selection.listen(app.frames.invalidate);
  const unnavigate = navigate(app, into, {
    zoomBy: (factor, at) => look(zoomAbout(view, factor, at ?? { x: size.width / 2, y: size.height / 2 })),
    panBy: (dx, dy) => look(panBy(view, dx, dy)),
    fit: () => look(fitBox({ x: 40, y: 40, width: 560, height: 330 }, size.width, size.height)),
    actualSize: () => look({ ...view, scale: 1 }),
    frameSelection: () => {
      const one = itemOf(app.selection.current);
      if (one) look(fitBox({ x: one.x - 140, y: one.y - 90, width: 420, height: 270 }, size.width, size.height));
    },
    nudge: (dx, dy) => {
      const one = itemOf(app.selection.current);
      if (!one) return false;
      Object.assign(one, { x: one.x + dx, y: one.y + dy });
      tell();
      return true;
    },
    dragStart: (at) => {
      const one = hit(at);
      app.selection.select(one ? `item:${one.id}` : null, 'viewport');
      dragging = one ? { item: one, from: { x: one.x, y: one.y } } : null;
      return Boolean(one);
    },
    dragMove: (dx, dy) => {
      if (!dragging) return;
      dragging.item.x += dx / view.scale;
      dragging.item.y += dy / view.scale;
      tell();
    },
    dragEnd: () => (dragging = null),
    dragCancel: () => {
      if (dragging) Object.assign(dragging.item, dragging.from);
      dragging = null;
      tell();
    },
  });
  return {
    resize(width, height, ratio) {
      size = { width, height, ratio };
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      app.frames.invalidate();
    },
    shown: (now) => now && app.frames.invalidate(),
    dispose() {
      unframe();
      unlisten();
      unselect();
      unnavigate();
      into.replaceChildren();
    },
  };
};

// The views, each with its home group; the kit makes `view.open.<id>` for each.
app.views.add({ id: 'outliner', title: 'Outliner', home: 'left', body: { kind: 'custom', component: Outliner } });
app.views.add({ id: 'viewport', title: 'Viewport', home: 'main', body: { kind: 'surface', mount: viewport } });
app.views.add({
  id: 'items',
  title: 'Items',
  home: 'bottom',
  body: {
    kind: 'table',
    source: {
      fields: [
        { id: 'name', name: 'Name', width: 140 },
        { id: 'x', name: 'X', width: 70, kind: 'number' },
        { id: 'y', name: 'Y', width: 70, kind: 'number' },
        { id: 'level', name: 'Level', width: 70, kind: 'number' },
      ],
      count: () => items.length,
      stands: () => 'here',
      read: (from, to) => items.slice(from, to).map((one): Row => ({ name: one.name, x: Math.round(one.x), y: Math.round(one.y), level: one.level })),
      listen,
    },
    onChoose: (index) => app.selection.select(`item:${items[index]!.id}`, 'table'),
    chosen: () => {
      const at = items.indexOf(itemOf(app.selection.current)!);
      return at < 0 ? null : at;
    },
  },
});
app.views.add({
  id: 'inspector',
  title: 'Inspector',
  home: 'right',
  body: {
    kind: 'props',
    grid: propertyGrid(
      'Inspector',
      (g) => {
        const one = itemOf(app.selection.current);
        if (!one) return g.empty('Select an item: in the outliner, the viewport or the table.');
        g.section(one.name);
        g.text('Name', () => one.name, (name) => ((one.name = name), tell()));
        g.number('X', () => one.x, (x) => ((one.x = x), tell()), { step: 1, released: () => console.info('one undo step') });
        g.number('Y', () => one.y, (y) => ((one.y = y), tell()), { step: 1 });
        g.read('Level', () => one.level);
      },
      {
        listen: (heard) => {
          const a = listen(heard);
          const b = app.selection.listen(heard);
          return () => (a(), b());
        },
      },
    ),
  },
});

function Outliner() {
  useHeard(listen);
  const nodes = [{ id: 'all', name: 'Items', children: items.map((one) => ({ id: one.id, name: one.name, kind: 'item', pick: `item:${one.id}` })) }];
  return <TreeView nodes={nodes} selection={app.selection} label="Outliner" open={['all']} onActivate={() => app.run('nav.frame')} />;
}

// The keys: the kit gives zoom, pan, nudge, the tab keys and `?`; the app binds its own in the package layer.
app.commands.add({ id: 'select.none', name: 'Select nothing', run: () => (app.selection.current ? app.selection.select(null) : false) });
app.keymaps.add({
  id: 'starter',
  bindings: Object.entries({
    'mod+k': 'palette.open',
    'alt+1': 'view.open.outliner',
    'alt+2': 'view.open.viewport',
    'alt+3': 'view.open.items',
    'alt+4': 'view.open.inspector',
    p: 'transport.play',
    '.': 'transport.step',
    ']': 'transport.faster',
    '[': 'transport.slower',
    escape: 'select.none',
  }).map(([keys, command]) => ({ keys, command, context: 'anywhere', layer: 'package' as const })),
});

// The menu: a drawer from the left (from below on a phone), Alt+M or the rail's button; its items close it as they run.
app.drawers.add({ id: 'menu', title: 'Menu', key: 'alt+m', narrowSide: 'bottom' });
const menuItems: [string, string][] = [
  ['view.open.outliner', 'Outliner'],
  ['view.open.viewport', 'Viewport'],
  ['view.open.items', 'Items'],
  ['view.open.inspector', 'Inspector'],
  ['help.shortcuts', 'Keyboard shortcuts'],
];
function Menu() {
  return (
    <AppDrawer drawers={app.drawers} id="menu" header={<h2>Starter</h2>} footer={<AppearanceSwitch app={app} />}>
      {menuItems.map(([command, label]) => (
        <button key={command} type="button" class="mg-drawer-item" onClick={() => (app.drawers.hide('menu'), app.run(command))}>
          {label}
        </button>
      ))}
    </AppDrawer>
  );
}

function Shell() {
  useHeard(listen);
  return (
    <div class="starter">
      <Rail app={app} items={[{ view: 'outliner', icon: 'dot', name: 'Outliner' }, { view: 'viewport', icon: 'dot', name: 'Viewport' }, { view: 'items', icon: 'dot', name: 'Items' }, { view: 'inspector', icon: 'dot', name: 'Inspector' }]} end={[
          { command: 'drawer.menu', icon: 'menu', name: 'Menu' },
          { command: 'help.shortcuts', icon: 'palette', name: 'Keyboard shortcuts' },
        ]} />
      <div class="starter-main">
        <TopBar
          name="Starter"
          sub="an editor on moon glass"
          end={
            <>
              <Pill>{ticks} ticks</Pill>
              <SearchButton app={app} />
            </>
          }
        >
          <TransportBar model={transport} app={app} />
        </TopBar>
        <Workbench app={app} />
      </div>
      <Menu />
      <Palette app={app} />
      <ShortcutsSheet app={app} />
    </div>
  );
}

applyTier(document.documentElement, 'reduced', matchMedia('(prefers-reduced-motion: reduce)').matches);
// The system look, dark, light or following the system (Alt+Shift+L, or the menu's foot), kept between visits.
applyTheme(document.documentElement, 'system');
// `?appearance=app` says the switch in an app's own words and order, as Mythwright's client says them (moonglass-124).
const ownWords = new URLSearchParams(location.search).get('appearance') === 'app';
wearAppearance(app, { keys: 'alt+shift+l', ...(ownWords ? { order: ['system', 'light', 'dark'] as const, names: { system: 'Automatic' } } : {}) });
hearKeys(app);
render(<Shell />, document.getElementById('root')!);
(window as unknown as { moonglassDemo: { app: MoonGlass } }).moonglassDemo = { app };
