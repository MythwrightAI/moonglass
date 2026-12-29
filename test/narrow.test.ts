// The dock in a narrow window (moonglass-172): the middle keeps its least, and the panels beside it give way.

import { test } from 'node:test';
import { MoonGlass } from '../src/core/app.ts';
import { panel } from '../src/core/immediate.ts';
import assert from 'node:assert/strict';
import { dock, fold, group, groupOf, move, open, openBeside, resize, split } from '../src/core/dock.ts';
import { afterMove, laidMiddle, narrowed, sizesOf } from '../src/core/narrow.ts';

const LEASTS = { middle: 360, panel: 200, strip: 34, edge: 8 };
// As the demo and most editors are: a panel at the left, the middle over a table, a column of two at the right.
const ROOT = split('left', 'row', { firstPx: 232 }, group('tree', ['tree']), split('right', 'row', { secondPx: 310 }, split('foot', 'column', { secondPx: 250 }, group('main', ['viewport']), group('table', ['table'])), split('side', 'column', { ratio: 0.5 }, group('upper', ['line']), group('lower', ['notes']))));
const middle = (width: number) => {
  const { widths, away } = narrowed(ROOT, width, LEASTS);
  const of = (id: string, px: number) => (away.has(id) ? LEASTS.strip : (widths.get(id) ?? px));
  return { room: width - 16 - of('left', 232) - of('right', 310), away: [...away.keys()], widths: Object.fromEntries(widths) };
};

test('in a window with the room for it, nothing gives way', () => {
  assert.deepEqual(middle(1440), { room: 882, away: [], widths: {} });
  assert.deepEqual(middle(918), { room: 360, away: [], widths: {} });
});

test('narrower, the panels give way by their share down to their least, and the middle keeps its own', () => {
  const now = middle(860);
  assert.deepEqual(now.away, []);
  assert.ok(Math.abs(now.room - 360) <= 1, JSON.stringify(now));
  assert.ok(now.widths.left! >= 200 && now.widths.right! >= 200 && now.widths.right! < 310);
});

test('narrower still, the right one is put away and then the left, and the one that stays has its width again', () => {
  const one = middle(700);
  assert.deepEqual(one.away, ['right']);
  assert.ok(one.room >= 360 && one.widths.left === undefined, JSON.stringify(one));
  const both = middle(560);
  assert.deepEqual(both.away, ['right', 'left']);
  assert.equal(both.room, 560 - 16 - 68);
});

test('at no width from a phone to a desk is the middle under its least while a panel could give way', () => {
  for (let width = 320; width <= 1600; width += 7) {
    const now = middle(width);
    assert.ok(now.room >= Math.min(359, width - 16 - 68), `${width}: ${JSON.stringify(now)}`);
  }
});

test('a panel the person folded is a strip already, and a least of nought leaves the dock as it was', () => {
  const folded = fold(dock(ROOT), 'tree', true).root;
  assert.deepEqual([...narrowed(folded, 780, LEASTS).away.keys()], []);
  assert.equal(narrowed(ROOT, 300, { ...LEASTS, middle: 0 }).away.size, 0);
});

test('each band of a dock split into rows gives way for itself', () => {
  const bands = split('rows', 'column', { secondPx: 300 }, split('top', 'row', { firstPx: 380 }, group('media', ['media']), split('viewer', 'row', { secondPx: 320 }, group('preview', ['preview']), group('side', ['inspector']))), split('bottom', 'row', { secondPx: 112 }, group('edit', ['timeline']), group('levels', ['meters'])));
  const now = narrowed(bands, 700, LEASTS);
  assert.ok(now.away.has('viewer') && !now.away.has('bottom') && !now.widths.has('bottom'), JSON.stringify([...now.away]));
});

test('the middle a person dragged an edge to is what the layout asks, and the least never undoes it', () => {
  assert.equal(laidMiddle(ROOT, 1440, 8), 882);
  assert.equal(laidMiddle(resize(dock(ROOT), 'right', { secondPx: 700 }).root, 1000, 8), 52);
  assert.notEqual(sizesOf(ROOT), sizesOf(resize(dock(ROOT), 'right', { secondPx: 700 }).root));
  assert.equal(sizesOf(ROOT), sizesOf(fold(dock(ROOT), 'tree', true).root), 'folding is no size given');
});

test('an edge changes only its band, until another move leaves at least the token', () => {
  const bottom = split('bottom', 'row', { firstPx: 400 }, group('a', ['a']), group('b', ['b']));
  const bands = split('bands', 'column', { ratio: 0.5 }, ROOT, bottom);
  const before = narrowed(bands, 700, LEASTS);
  const changed = resize(dock(bands), 'left', { firstPx: 430 }).root;
  const moves = afterMove(changed, 700, LEASTS, before, new Map(), 'left');
  const now = narrowed(changed, 700, LEASTS, moves);
  assert.equal(now.widths.get('bottom'), 332);
  assert.equal(now.widths.has('left'), false);
  assert.equal(now.away.get('right'), 'second');
  const reset = afterMove(bands, 1440, LEASTS, narrowed(changed, 1440, LEASTS, moves), moves, 'left');
  assert.deepEqual(narrowed(bands, 700, LEASTS, reset), before);
});

test('when both sides give way the moved panel keeps its visible width and its neighbour grows back', () => {
  const before = narrowed(ROOT, 860, LEASTS);
  const px = before.widths.get('right')! + 16;
  const changed = resize(dock(ROOT), 'right', { secondPx: px }).root;
  const moves = afterMove(changed, 860, LEASTS, before, new Map(), 'right');
  const back = narrowed(changed, 860, LEASTS, moves);
  assert.equal(back.widths.get('left'), before.widths.get('left'));
  assert.equal(back.widths.has('right'), false);
  assert.equal(narrowed(changed, 1440, LEASTS, moves).widths.size, 0);
});

test('a pull belongs to one layout, even when another has the same split ids and sizes', () => {
  const app = new MoonGlass(dock(ROOT));
  for (const id of ['tree', 'viewport', 'table', 'line', 'notes'])
    app.views.add({ id, title: id, body: { kind: 'immediate', panel: panel(id, () => {}) } });
  const layout = app.layoutRevision;
  app.setDock(was => resize(was, 'right', { secondPx: 470 }));
  app.setDock(was => fold(was, 'tree', true));
  app.setDock(was => fold(was, 'tree', false));
  app.toggleView('notes');
  app.toggleView('notes');
  app.setDock(was => move(was, 'notes', 'upper', 'center'));
  assert.equal(app.layoutRevision, layout);
  const saved = structuredClone(app.dock);
  app.setDock(() => saved);
  assert.notEqual(app.layoutRevision, layout);
});

function small() {
  const app = new MoonGlass(dock(ROOT));
  for (const id of ['tree', 'viewport', 'table', 'line', 'notes', 'steps'])
    app.views.add({ id, title: id, home: id === 'steps' ? 'tree' : undefined, body: { kind: 'immediate', panel: panel(id, () => {}) } });
  app.setAway(new Map([['tree', 'left'], ['line', 'right'], ['notes', 'right']]));
  return app;
}

test('opening a new tab shows its panel before the strip has its mark', () => {
  const app = small();
  app.openView('steps');
  assert.equal(app.shownAway, 'left');
  app.setAway(new Map());
  assert.equal(app.shownAway, null);
  assert.deepEqual(app.dock, open(dock(ROOT), 'steps', 'tree'));
});

test('a toggle shows a hidden tab first, then closes it, even before another draw', () => {
  const app = small();
  app.toggleView('notes');
  assert.equal(app.shownAway, 'right');
  app.toggleView('notes');
  assert.equal(app.dock.closed[0]?.view, 'notes');
  app.toggleView('steps');
  assert.equal(app.shownAway, 'left');
  app.toggleView('steps');
  assert.ok(app.dock.closed.some(one => one.view === 'steps'));
});

test('an address shows a tab in a panel put away', () => {
  const app = small();
  app.places.go('/steps');
  assert.equal(app.shownAway, 'left');
});

test('a group put back by opening is shown at its first measurement', () => {
  const app = small();
  app.openView('tree');
  app.toggleView('tree');
  app.setAway(new Map([['line', 'right'], ['notes', 'right']]));
  app.toggleView('tree');
  app.setAway(new Map([['tree', 'left'], ['line', 'right'], ['notes', 'right']]));
  assert.equal(app.shownAway, 'left');
});

test('a toggle brings an inactive tab forward in the overlay and a staying tab never closes', () => {
  const app = small();
  app.views.add({ id: 'fixed', title: 'Fixed', home: 'tree', stays: true, body: { kind: 'immediate', panel: panel('fixed', () => {}) } });
  app.toggleView('fixed');
  app.toggleView('tree');
  assert.equal(app.shownAway, 'left');
  assert.equal(app.dock.closed.length, 0);
  app.showAway(null);
  app.toggleView('fixed');
  app.toggleView('fixed');
  assert.equal(app.shownAway, 'left');
  assert.equal(app.dock.closed.length, 0);
});

// The panel at the right is put away and shown over the middle; `tree` at the left is put away too and not shown.
const AWAY = new Map([['tree', 'left'], ['line', 'right'], ['notes', 'right']]);
function over() {
  const app = small();
  app.views.add({ id: 'log', title: 'log', home: 'main', body: { kind: 'immediate', panel: panel('log', () => {}) } });
  app.places.routes.add({ id: 'dealers', path: '/dealers', title: () => 'Dealers', view: 'viewport' });
  app.places.routes.add({ id: 'dealer', path: '/dealers/:dealer', title: () => 'A dealer', make: () => ({ kind: 'immediate', panel: panel('dealer', () => {}) }) });
  app.showAway('right');
  return app;
}
/** What a drawing of the dock says: `Workbench` calls it after each one. */
const drawn = (app: MoonGlass, away = AWAY) => app.setAway(new Map(away));

test('opening something in the middle puts the panel over it away, by every way of opening', () => {
  const ways: [string, (app: MoonGlass) => void][] = [
    ['openView, a view that is there', app => app.openView('viewport')],
    ['openView, a view back into its group', app => app.openView('log')],
    ['toggleView, where it opens', app => app.toggleView('log')],
    ['places.go in a tab', app => app.places.go('/dealers', 'tab')],
    ['places.go in place', app => { app.places.mode = 'in-place'; app.places.group = 'main'; app.places.go('/dealers'); }],
    ['places.go in place to what already shows', app => app.places.go('/viewport', 'here')],
    ['an address the browser comes to, in tabs', app => app.places.arrived('/dealers', null)],
    ['an address the browser comes to, in place', app => { app.places.mode = 'in-place'; app.places.group = 'main'; app.places.arrived('/dealers/oslo', null); }],
  ];
  for (const [name, way] of ways) {
    const app = over();
    way(app);
    drawn(app);
    assert.equal(app.shownAway, null, name);
  }
});

test('a step Back or Forward puts the panel over the middle away', () => {
  const app = over();
  app.places.mode = 'in-place';
  app.places.group = 'main';
  app.places.go('/dealers');
  app.places.go('/dealers/oslo');
  for (const way of [-1, 1] as const) {
    app.showAway('right');
    drawn(app);
    assert.equal(app.places.step(way), true);
    drawn(app);
    assert.equal(app.shownAway, null, `step ${way}`);
  }
});

test('a view that comes back into a closed group of the middle puts the panel away', () => {
  const app = over();
  app.toggleView('table');
  app.views.add({ id: 'table', title: 'table', body: { kind: 'immediate', panel: panel('table', () => {}) } });
  app.openView('table');
  app.toggleView('table');
  app.showAway('right');
  app.openView('table');
  drawn(app);
  assert.equal(app.shownAway, null);
});

test('opening a view of another panel put away shows that panel in its place', () => {
  const app = over();
  app.openView('tree');
  drawn(app);
  assert.equal(app.shownAway, 'left');
});

test('a change of only how the thing showing is shown leaves the panel over it', () => {
  for (const mode of ['tabs', 'in-place'] as const) {
    const app = over();
    app.places.mode = mode;
    app.places.group = 'main';
    app.places.go('/dealers');
    drawn(app);
    for (const [name, way] of [
      ['go', () => app.places.go('/dealers#list', 'here')],
      ['arrived', () => app.places.arrived('/dealers#map', null)],
      ['step', () => app.places.step(-1)],
    ] as [string, () => void][]) {
      app.showAway('right');
      drawn(app);
      way();
      drawn(app);
      assert.equal(app.shownAway, 'right', `${mode}: ${name}`);
    }
  }
});

test('the panel over the middle stays where nobody opened anything', () => {
  const ways: [string, (app: MoonGlass) => void][] = [
    ['setDock', app => app.setDock(was => ({ ...was }))],
    ['openBeside', app => app.setDock(was => openBeside(was, 'log', 'main', 'bottom'))],
    ['an edge', app => app.setDock(was => resize(was, 'right', { secondPx: 320 }))],
    ['a fold', app => app.foldGroup('table', true)],
    ['a view closed', app => app.closeTab('table')],
    ['a resize', () => {}],
  ];
  for (const [name, way] of ways) {
    const app = over();
    app.views.add({ id: 'table', title: 'table', body: { kind: 'immediate', panel: panel('table', () => {}) } });
    way(app);
    drawn(app);
    assert.equal(app.shownAway, 'right', name);
  }
});

test('a toggle of a view covered by the panel shows it first and closes it next', () => {
  const app = over();
  app.toggleView('viewport');
  assert.ok(groupOf(app.dock.root, 'viewport'), 'the first press closes nothing');
  drawn(app);
  assert.equal(app.shownAway, null);
  app.toggleView('viewport');
  assert.equal(groupOf(app.dock.root, 'viewport'), null);
});

test('opened behind, a view is chosen where it belongs and the panel over the middle stays', () => {
  const app = over();
  app.openView('log', { behind: true });
  drawn(app);
  assert.equal(app.shownAway, 'right');
  assert.equal(groupOf(app.dock.root, 'log')?.active, 'log');
  app.openView('tree', { behind: true });
  drawn(app);
  assert.equal(app.shownAway, 'right', 'a view put away is not shown over');
  app.places.mode = 'in-place';
  app.places.group = 'main';
  app.views.add({ id: 'late', title: 'late', body: { kind: 'immediate', panel: panel('late', () => {}) } });
  app.openView('late', { behind: true });
  drawn(app);
  assert.equal(app.shownAway, 'right', 'in place');
  assert.equal(groupOf(app.dock.root, 'late')?.active, 'late');
});

test('opened behind in the very group that has the keyboard, a view is a tab there and what is written in stays', () => {
  const app = over();
  app.openView('viewport');
  const page = globalThis as { document?: unknown };
  const had = page.document;
  // The keyboard is in the view of the middle, as the page would say it.
  page.document = { activeElement: { closest: () => ({ dataset: { view: 'viewport' } }) } };
  try {
    app.openView('log', { behind: true });
  } finally {
    if (had === undefined) delete page.document;
    else page.document = had;
  }
  const holder = groupOf(app.dock.root, 'log');
  assert.equal(holder, groupOf(app.dock.root, 'viewport'));
  assert.equal(holder?.active, 'viewport');
});

test('going to an address unfolds its panel, and a reload leaves it as the person folded it', () => {
  const app = new MoonGlass(dock(ROOT));
  for (const id of ['tree', 'viewport', 'table', 'line', 'notes'])
    app.views.add({ id, title: id, body: { kind: 'immediate', panel: panel(id, () => {}) } });
  const folded = () => groupOf(app.dock.root, 'tree')?.folded === true;
  app.setDock(was => fold(was, groupOf(was.root, 'tree')!.id, true));
  app.places.go('/tree');
  assert.equal(folded(), false);
  app.setDock(was => fold(was, groupOf(was.root, 'tree')!.id, true));
  app.places.arrived('/tree', null);
  assert.equal(folded(), true);
});
