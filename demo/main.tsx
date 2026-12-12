// The vehicle factory demo: moon glass's registries filled by a package (this file), its dock drawn by the Preact
// binding, and a viewport on the graphics ladder showing cars down an assembly line.

import { render } from 'preact';
import { MoonGlass } from '../src/core/app.ts';
import type { Binding } from '../src/core/commands.ts';
import type { Dock } from '../src/core/dock.ts';
import { close, dock, group, groups, open, reopen, split } from '../src/core/dock.ts';
import { panel } from '../src/core/immediate.ts';
import type { Path, Theme, Tier } from '../src/core/tiers.ts';
import { applyTheme, applyTier, LEAST_HEADROOM, THEMES, TIERS, tierOf } from '../src/core/tiers.ts';
import { hearKeys, Palette, useHeard, Workbench } from '../src/preact/index.ts';
import { orders, stations as stationRows } from './data.ts';
import { STAGES, STATION_KINDS } from './line/scene.ts';
import type { StationKind } from './line/scene.ts';
import { lineSurface } from './line/surface.ts';
import { Rail, Resources, TopBar } from './shell.tsx';

const LAYOUT_KEY = 'moonglass-demo-layout-1';
const startLayout = (): Dock =>
  dock(
    split(
      's-side',
      'row',
      { firstPx: 232 },
      group('side', ['resources']),
      split('s-drawer', 'row', { secondPx: 300 }, split('s-bottom', 'column', { secondPx: 250 }, group('main', ['viewport', 'orders']), group('bottom', ['stations'])), group('drawer', ['line'])),
    ),
  );
const saved = (): Dock | null => {
  try {
    const kept = JSON.parse(localStorage.getItem(LAYOUT_KEY) ?? 'null') as Dock | null;
    return kept && kept.root && Array.isArray(kept.closed) ? kept : null;
  } catch {
    return null;
  }
};

const app = new MoonGlass(saved() ?? startLayout());
app.listen(() => localStorage.setItem(LAYOUT_KEY, JSON.stringify(app.dock)));

// What the line is and what it reports.
let kinds: StationKind[] = STATION_KINDS.slice(0, 5);
const calmQuery = matchMedia('(prefers-reduced-motion: reduce)');
const stats = { path: 'opening' as Path | 'opening', detail: '', frameMs: 0, headroom: 1, built: 0 };
let tier: Tier = 'full';

/** Times the speed was set and let go: what an editor would make an undo step of. */
let speedSettings = 0;
let slowHeld = false;

const line = panel('Line', (ui) => {
  ui.heading('Run');
  ui.toggle('paused', false);
  ui.slider('speed', 0, 10, { step: 0.1, init: 3 });
  if (ui.released('speed')) speedSettings += 1;
  ui.heading('Look');
  ui.choice('tier', ['auto', ...TIERS], 'auto');
  ui.choice('theme', THEMES, 'moon');
  ui.heading(`Stations · ${kinds.length}`);
  if (ui.button('Add station') && kinds.length < STATION_KINDS.length) kinds = STATION_KINDS.slice(0, kinds.length + 1);
  if (ui.button('Remove station') && kinds.length > 1) kinds = kinds.slice(0, -1);
  ui.heading('Now');
  ui.readout('graphics', stats.path === 'opening' ? 'opening…' : { webgpu: 'WebGPU', webgl2: 'WebGL2', canvas2d: 'Canvas 2D' }[stats.path]);
  ui.readout('tier drawn', short && line.state.get('tier', 'auto') === 'auto' ? `${tier} (frames ran short)` : tier);
  ui.readout('cars built', stats.built);
  ui.readout('speed set', `${speedSettings} ${speedSettings === 1 ? 'time' : 'times'}${slowHeld ? ' · slow (held)' : ''}`);
  ui.readout('frame cost (CPU)', `${stats.frameMs.toFixed(2)} ms`);
});

/** The tier drawn: the Line panel's choice, or what the path, the frames and reduced motion allow. */
// Once frames run short at full, auto stays a tier down: going back up would only run short again, and flicker.
let short = false;
const retier = () => {
  const path = stats.path === 'opening' ? 'webgpu' : stats.path;
  const chosen = line.state.get<Tier | 'auto'>('tier', 'auto');
  if (chosen === 'auto' && tier === 'full' && stats.headroom < LEAST_HEADROOM) short = true;
  tier = tierOf(chosen, { path, reducedMotion: calmQuery.matches, headroom: short ? 0 : 1 });
  applyTier(document.documentElement, tier, calmQuery.matches);
  applyTheme(document.documentElement, line.state.get<Theme>('theme', 'moon'));
  const moving = String(!line.state.get('paused', false) && line.state.get('speed', 3) > 0);
  if (document.documentElement.dataset.moving !== moving) document.documentElement.dataset.moving = moving;
};
line.state.listen(retier);
calmQuery.addEventListener('change', () => {
  retier();
  line.state.refresh();
});

// The line's time is kept here, not in its surface, so a viewport mounted again (its tab moved) carries on.
let lineTime = 0;
const surface = lineSurface({
  time: () => lineTime,
  advance: (by) => (lineTime += by),
  paused: () => line.state.get('paused', false),
  speed: () => line.state.get('speed', 3) * (slowHeld ? 0.2 : 1),
  stations: () => kinds,
  tier: () => tier,
  stage: () => STAGES[line.state.get<Theme>('theme', 'moon')],
  listen: (heard) => line.state.listen(heard),
  report(path, detail, frameMs, headroom, built) {
    const changed = path !== stats.path || built !== stats.built || Math.abs(frameMs - stats.frameMs) > 0.05;
    Object.assign(stats, { path, detail, frameMs, headroom, built });
    if (changed) {
      retier();
      line.state.refresh();
      shellHeard.forEach((one) => one());
    }
  },
});
const shellHeard = new Set<() => void>();

// The views, by name.
app.views.add({ id: 'resources', title: 'Resources', glyph: 'tree', body: { kind: 'custom', component: () => <Resources app={app} /> } });
app.views.add({ id: 'viewport', title: 'Body line', glyph: 'viewport', body: { kind: 'surface', mount: surface } });
app.views.add({ id: 'stations', title: 'Stations', glyph: 'stations', body: { kind: 'table', source: stationRows }, forward: ['inspect'] });
app.views.add({ id: 'orders', title: 'Orders', glyph: 'orders', body: { kind: 'table', source: orders } });
app.views.add({ id: 'line', title: 'Line', glyph: 'line', body: { kind: 'immediate', panel: line } });

// Where the keyboard is: a context a provider names, how narrow it is and when it applies.
app.contexts.add({ id: 'viewport', name: 'In the viewport', depth: 2, applies: (at) => Boolean(at?.closest('[data-view="viewport"]')) });
app.contexts.add({ id: 'table', name: 'In a table', depth: 2, applies: (at) => Boolean(at?.closest('.mg-table')) });

// The commands.
const set = (label: string, value: unknown) => line.state.set(label, value);
const focusView = (id: string) => requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-view="${id}"] [tabindex="0"], [data-view="${id}"] button, [data-view="${id}"] .mg-surface`)?.focus());
const activeView = () => {
  const at = document.activeElement?.closest<HTMLElement>('[data-view]')?.dataset.view;
  return at ?? groups(app.dock.root).find((one) => one.id === 'main')?.active ?? null;
};
for (const view of app.views.list()) {
  app.commands.add({ id: `view.open.${view.id}`, name: `Open view: ${view.title}`, run: () => {
      app.setDock((was) => open(was, view.id, 'main'));
      focusView(view.id);
    },
  });
}
app.commands.add({ id: 'view.close', name: 'Close the view that has the keyboard', run: () => {
    const view = activeView();
    if (!view) return false;
    app.setDock((was) => close(was, view));
  },
});
app.commands.add({ id: 'view.reopen', name: 'Reopen the view closed last', run: () => app.setDock(reopen) });
app.commands.add({ id: 'layout.reset', name: 'Reset the layout', run: () => app.setDock(() => startLayout()) });
app.commands.add({ id: 'line.pause', name: 'Pause or run the line', context: 'anywhere', run: () => set('paused', !line.state.get('paused', false)) });
app.commands.add({ id: 'line.faster', name: 'Run the line faster', run: () => set('speed', Math.min(10, Math.round((line.state.get('speed', 3) + 0.5) * 10) / 10)) });
app.commands.add({ id: 'line.slower', name: 'Run the line slower', run: () => set('speed', Math.max(0, Math.round((line.state.get('speed', 3) - 0.5) * 10) / 10)) });
app.commands.add({ id: 'station.add', name: 'Add a station', run: () => line.state.press('Add station') });
app.commands.add({ id: 'station.remove', name: 'Remove a station', run: () => line.state.press('Remove station') });
const tierChoices = ['auto', ...TIERS] as const;
app.commands.add({
  id: 'tier.next',
  name: 'Next tier (auto, full, reduced, flat)',
  run: () => set('tier', tierChoices[(tierChoices.indexOf(line.state.get('tier', 'auto')) + 1) % tierChoices.length]),
});
for (const one of tierChoices) app.commands.add({ id: `tier.${one}`, name: `Tier: ${one}`, run: () => set('tier', one) });

// The tools: each is given its `tool.<id>` command and key by the registry. Inspecting is a context the app enters,
// which brings the Stations table forward (its view names it).
app.tools.add({ id: 'select', name: 'Select', key: 'v', glyph: 'select' });
app.tools.add({ id: 'pan', name: 'Pan', key: 'h', glyph: 'pan' });
app.tools.add({ id: 'inspect', name: 'Inspect parts', key: 'i', glyph: 'inspect' });
app.useTool('select');
app.listen(() => {
  if (app.tool === 'inspect') app.enter('inspect');
  else app.leave('inspect');
  document.documentElement.dataset.tool = app.tool ?? '';
});

// A held key: the line runs at a fifth of its speed while `.` is held.
const slow = (on: boolean) => () => {
  slowHeld = on;
  line.state.refresh();
};
app.commands.add({ id: 'line.slow', name: 'Slow motion while held', run: slow(true) });
app.commands.add({ id: 'line.slow.end', name: 'End slow motion', run: slow(false), shown: () => false });

// The keymaps, in their layers: moon glass's own, then this package's. A person's own would come last and win.
const bind = (layer: Binding['layer'], context: string, pairs: Record<string, string | null>): Binding[] => Object.entries(pairs).map(([keys, command]) => ({ keys, command, context, layer }));
app.keymaps.add({ id: 'moonglass', bindings: bind('builtin', 'anywhere', { 'mod+k': 'palette.open', 'mod+shift+p': 'palette.open', 'alt+w': 'view.close', 'alt+shift+t': 'view.reopen' }) });
app.keymaps.add({
  id: 'vehicle-factory',
  bindings: [
    ...bind('package', 'anywhere', {
      'alt+1': 'view.open.resources',
      'alt+2': 'view.open.viewport',
      'alt+3': 'view.open.stations',
      'alt+4': 'view.open.orders',
      'alt+5': 'view.open.line',
      p: 'line.pause',
      ']': 'line.faster',
      '[': 'line.slower',
      t: 'tier.next',
      '=': 'station.add',
      '-': 'station.remove',
    }),
    ...bind('package', 'viewport', { space: 'line.pause' }),
    { keys: '.', command: 'line.slow', up: 'line.slow.end', context: 'anywhere', layer: 'package' },
  ],
});

/** The bar across the top, drawn again only when what it shows changed. */
function Bar() {
  useHeard((heard) => {
    shellHeard.add(heard);
    const unlisten = line.state.listen(heard);
    return () => {
      shellHeard.delete(heard);
      unlisten();
    };
  });
  return <TopBar app={app} status={() => ({ path: stats.path === 'opening' ? 'opening…' : { webgpu: 'WebGPU', webgl2: 'WebGL2', canvas2d: 'Canvas 2D' }[stats.path], tier, built: stats.built })} />;
}

function Shell() {
  return (
    <div class="shell">
      <Rail app={app} />
      <div class="shell-main">
        <Bar />
        <Workbench app={app} />
      </div>
      <Palette app={app} />
    </div>
  );
}

retier();
hearKeys(app);
render(<Shell />, document.getElementById('root')!);
