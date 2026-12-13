import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MoonGlass } from '../src/core/app.ts';
import { dock, group } from '../src/core/dock.ts';
import { closesOn, Drawers, focusAfter, NARROW_BELOW, sideFor, slideOf, trapStep } from '../src/core/drawer.ts';

test('a drawer slides in towards the middle from its edge', () => {
  assert.equal(slideOf('left'), 'slide-right');
  assert.equal(slideOf('right'), 'slide-left');
  assert.equal(slideOf('bottom'), 'slide-up');
});

test('it is on the left unless it says, and on its narrow side on a narrow screen', () => {
  assert.equal(sideFor({}, 1440), 'left');
  assert.equal(sideFor({ side: 'right' }, 1440), 'right');
  assert.equal(sideFor({ side: 'left', narrowSide: 'bottom' }, NARROW_BELOW - 1), 'bottom');
  assert.equal(sideFor({ side: 'left', narrowSide: 'bottom' }, NARROW_BELOW), 'left');
  assert.equal(sideFor({ side: 'right' }, 320), 'right');
});

test('opening takes the keyboard into it, wherever it was', () => {
  for (const at of ['inside', 'body', 'elsewhere'] as const) assert.equal(focusAfter({ open: true, wasOpen: false, at }), 'into');
  assert.equal(focusAfter({ open: true, wasOpen: true, at: 'inside' }), 'stay');
});

test('closing gives the keyboard back only after it was open, from inside it or from nowhere', () => {
  assert.equal(focusAfter({ open: false, wasOpen: true, at: 'inside' }), 'back');
  assert.equal(focusAfter({ open: false, wasOpen: true, at: 'body' }), 'back');
  assert.equal(focusAfter({ open: false, wasOpen: true, at: 'elsewhere' }), 'stay');
});

test('a page loading with its drawer shut puts the keyboard on nothing (no ring on the opener)', () => {
  for (const at of ['inside', 'body', 'elsewhere'] as const) assert.equal(focusAfter({ open: false, wasOpen: false, at }), 'stay');
});

test('Tab goes round inside a modal drawer: from the last to the first, and with Shift from the first to the last', () => {
  assert.equal(trapStep(4, 3, false), 0);
  assert.equal(trapStep(4, 0, true), 3);
  assert.equal(trapStep(4, 1, false), null);
  assert.equal(trapStep(4, 2, true), null);
  assert.equal(trapStep(4, -1, false), 0);
  assert.equal(trapStep(4, -1, true), 3);
  assert.equal(trapStep(0, -1, false), -1);
});

test('Esc, its key and the app always close it; a click on the scrim only where the scrim closes it', () => {
  for (const one of ['escape', 'toggle', 'app'] as const) assert.equal(closesOn(one, { scrimCloses: false }), true);
  assert.equal(closesOn('scrim', {}), true);
  assert.equal(closesOn('scrim', { scrimCloses: false }), false);
  assert.equal(closesOn('scrim', { modal: false }), false);
});

test('one drawer is open at a time: opening one closes the other, and whoever listens is told', () => {
  const drawers = new Drawers();
  drawers.add({ id: 'menu', title: 'Menu' });
  drawers.add({ id: 'details', title: 'Details', side: 'right' });
  let told = 0;
  drawers.listen(() => (told += 1));
  assert.equal(drawers.show('menu'), true);
  assert.equal(drawers.open, 'menu');
  drawers.show('details');
  assert.equal(drawers.isOpen('menu'), false);
  assert.equal(drawers.isOpen('details'), true);
  assert.equal(drawers.toggle('details'), true);
  assert.equal(drawers.open, null);
  assert.equal(told, 3);
  assert.equal(drawers.show('nothing'), false);
});

test('a drawer that must be answered stays open on a click of its scrim, and closes on Esc', () => {
  const drawers = new Drawers();
  drawers.add({ id: 'ask', title: 'Question', scrimCloses: false });
  drawers.show('ask');
  assert.equal(drawers.hide('ask', 'scrim'), false);
  assert.equal(drawers.isOpen('ask'), true);
  assert.equal(drawers.hide('ask', 'escape'), true);
});

test('a drawer taken away while open is closed', () => {
  const drawers = new Drawers();
  const remove = drawers.add({ id: 'menu', title: 'Menu' });
  drawers.show('menu');
  remove();
  assert.equal(drawers.open, null);
});

test('a registered drawer is given a command that opens and closes it, and its key, so it is never unreachable', () => {
  const app = new MoonGlass(dock(group('main', [])));
  app.drawers.add({ id: 'menu', title: 'Menu', key: 'alt+m' });
  assert.equal(app.commands.get('drawer.menu')?.name, 'Open or close the Menu');
  assert.ok(app.bindings().some((one) => one.command === 'drawer.menu' && one.keys === 'alt+m'));
  app.run('drawer.menu');
  assert.equal(app.drawers.isOpen('menu'), true);
  app.run('drawer.menu');
  assert.equal(app.drawers.isOpen('menu'), false);
  assert.deepEqual(app.unreachable().map((one) => one.id).filter((id) => id.startsWith('drawer.')), []);
  app.drawers.registry.remove('menu');
  assert.equal(app.commands.has('drawer.menu'), false);
});
