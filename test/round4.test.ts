import { test } from 'node:test';
import assert from 'node:assert/strict';
import { actualSize, fitBox, NAV_COMMANDS, Navigation, panBy, toContent, wheelZoom, zoomAbout } from '../src/core/navigate.ts';
import type { NavTarget } from '../src/core/navigate.ts';
import { SimClock } from '../src/core/clock.ts';
import { Eased, Easing } from '../src/core/easing.ts';
import { FrameScheduler } from '../src/core/frames.ts';
import { Path } from '../src/core/path.ts';
import { MoonGlass } from '../src/core/app.ts';
import { commandsWithoutKeys } from '../src/core/commands.ts';
import { close, dock, group, groupOf, split, toggle } from '../src/core/dock.ts';
import { panel } from '../src/core/immediate.ts';

const near = (a: number, b: number, eps = 1e-9) => Math.abs(a - b) < eps;

test('zooming about a point keeps the content under it where it was', () => {
  const view = { x: 10, y: 20, scale: 1 };
  const under = toContent(view, 100, 50);
  const zoomed = zoomAbout(view, 2, { x: 100, y: 50 });
  assert.equal(zoomed.scale, 2);
  const after = toContent(zoomed, 100, 50);
  assert.ok(near(after.x, under.x) && near(after.y, under.y));
  assert.equal(zoomAbout(view, 1000, { x: 0, y: 0 }, { min: 0.5, max: 4 }).scale, 4, 'held to its limits');
});

test('panning moves the content with the pointer, fit shows a box whole, and 100% keeps the centre', () => {
  assert.deepEqual(panBy({ x: 0, y: 0, scale: 2 }, 20, -10), { x: -10, y: 5, scale: 2 });
  const fit = fitBox({ x: 0, y: 0, width: 200, height: 100 }, 448, 448, 24);
  assert.equal(fit.scale, 2);
  assert.deepEqual([fit.x, fit.y], [100 - 112, 50 - 112]);
  const back = actualSize(fit, 448, 448);
  assert.equal(back.scale, 1);
  assert.ok(near(toContent(back, 224, 224).x, toContent(fit, 224, 224).x));
  assert.ok(wheelZoom(-100) > 1 && wheelZoom(100) < 1, 'the wheel up zooms in');
});

/** A surface that writes down what it was asked. */
const surface = (moves = true) => {
  const said: string[] = [];
  const target: NavTarget = {
    zoomBy: (k) => void said.push(`zoom ${k.toFixed(2)}`),
    panBy: (dx, dy) => void said.push(`pan ${dx} ${dy}`),
    fit: () => void said.push('fit'),
    nudge: (dx, dy) => (moves ? (said.push(`nudge ${dx} ${dy}`), true) : false),
  };
  return { said, target };
};

test('the arrow keys nudge what is selected, ten times as far with Shift, and pan where nothing moves', () => {
  const run = (id: string, target: NavTarget) => NAV_COMMANDS.find((one) => one.id === id)!.act(target);
  const moving = surface(true);
  run('nav.left', moving.target);
  run('nav.down.far', moving.target);
  run('nav.pan.right', moving.target);
  assert.deepEqual(moving.said, ['nudge -1 0', 'nudge 0 10', 'pan -40 0']);
  const still = surface(false);
  run('nav.up', still.target);
  assert.deepEqual(still.said, ['pan 0 40']);
});

test('every app is given the navigation keys in the built-in layer, acting on the surface the person is in', () => {
  const app = new MoonGlass(dock(group('main', [])));
  const one = surface(false);
  const key = {};
  const remove = app.navigation.add(key, one.target);
  const inSurface = { closest: (selector: string) => (selector === '[data-navigable]' ? {} : null) } as unknown as Element;
  assert.equal(app.press('0', inSurface), false, 'not until the person is in it');
  app.navigation.enter(key);
  assert.ok(app.press('0', inSurface));
  assert.ok(app.press('ctrl+=', inSurface));
  assert.deepEqual(one.said, ['fit', 'zoom 1.20']);
  assert.equal(app.press('0', null), false, 'outside a surface, 0 is free for others');
  app.keymaps.add({ id: 'mine', bindings: [{ keys: 'z', command: 'nav.fit', context: 'navigable', layer: 'own' }] });
  assert.ok(app.press('z', inSurface), 'and a person rebinds them in their own layer');
  remove();
  assert.equal(app.navigation.active, null);
  assert.ok(new Navigation().active === null);
});

test('the keys check names every command no key reaches, leaving out those marked palette-only', () => {
  const app = new MoonGlass(dock(group('main', [])));
  assert.deepEqual(app.unreachable().map((one) => one.id), [], "the kit's own commands all have keys");
  app.commands.add({ id: 'export', name: 'Export', run: () => {} });
  app.commands.add({ id: 'about', name: 'About', run: () => {}, paletteOnly: true });
  app.commands.add({ id: 'held.end', name: 'Let go', run: () => {}, shown: () => false });
  assert.deepEqual(app.unreachable().map((one) => one.id), ['export']);
  assert.deepEqual(commandsWithoutKeys(app.commands.list(), [...app.bindings(), { keys: 'mod+e', command: 'export', context: 'anywhere', layer: 'own' }]), []);
});

test("views get open commands made by the kit, opening into their home group, and the app's own are kept", () => {
  const app = new MoonGlass(dock(split('s', 'row', { ratio: 0.5 }, group('left', ['a']), group('right', ['b']))));
  for (const id of ['a', 'b']) app.views.add({ id, title: id.toUpperCase(), body: { kind: 'immediate', panel: panel(id, () => {}) } });
  app.views.add({ id: 'debug', title: 'Debug', home: 'right', body: { kind: 'immediate', panel: panel('d', () => {}) } });
  assert.ok(app.commands.has('view.open.debug'));
  app.run('view.open.debug');
  assert.deepEqual(groupOf(app.dock.root, 'debug')!.id, 'right');
  app.toggleView('debug');
  assert.equal(groupOf(app.dock.root, 'debug'), null);
  let mine = 0;
  app.commands.add({ id: 'view.open.a', name: 'Mine', run: () => void (mine += 1) });
  app.run('view.open.a');
  assert.equal(mine, 1);
  const state = dock(group('g', ['x', 'y']));
  assert.deepEqual(groupOf(toggle(toggle(state, 'y'), 'y', 'g').root, 'y')!.tabs, ['x', 'y']);
  assert.equal(groupOf(toggle(state, 'y').root, 'y'), null);
  assert.ok(close(state, 'x'));
});

test('the tab keys turn the tabs of a group and close the one showing', () => {
  const app = new MoonGlass(dock(group('main', ['a', 'b', 'c'])));
  for (const id of ['a', 'b', 'c']) app.views.add({ id, title: id, body: { kind: 'immediate', panel: panel(id, () => {}) } });
  app.press('ctrl+tab', null);
  assert.equal(groupOf(app.dock.root, 'a')!.active, 'b');
  app.press('ctrl+shift+tab', null);
  app.press('ctrl+shift+tab', null);
  assert.equal(groupOf(app.dock.root, 'a')!.active, 'c');
  app.press('ctrl+w', null);
  assert.deepEqual(groupOf(app.dock.root, 'a')!.tabs, ['a', 'b']);
});

test('a simulation clock takes whole fixed steps of real time times speed, carries the rest, and caps a frame', () => {
  let stepped = 0;
  const clock = new SimClock((n) => void (stepped += n), { rate: 10, most: 50, speeds: [1, 10], tellEvery: 100 });
  let told = 0;
  clock.listen(() => void (told += 1));
  clock.frame(1, 0);
  assert.equal(stepped, 0, 'paused, nothing');
  clock.play(true);
  told = 0;
  // Frames a second after it was played, which it notes by the real clock: a time written here may be before that on a slow machine.
  const at = performance.now() + 1000;
  clock.frame(0.25, at);
  clock.frame(0.25, at + 16);
  assert.equal(stepped, 5, 'two and a half steps, then five: the half carried');
  assert.equal(told, 1, 'panels told at most each tenth of a second');
  clock.frame(0.05, at + 200);
  assert.equal(told, 2);
  clock.setSpeed(10);
  clock.frame(1, at + 1000);
  assert.equal(stepped, 5 + 0 + 50, 'a slow frame is capped');
  clock.step(3);
  assert.equal(clock.playing, false);
  assert.equal(stepped, 58);
});

test('an eased value closes on its target and arrives, and frames keep coming until it does', () => {
  const eased = new Eased(0, 10, 0.01);
  eased.set(1);
  let steps = 0;
  while (eased.step(1 / 60)) steps += 1;
  assert.equal(eased.value, 1);
  assert.ok(steps > 10 && steps < 60);
  const waiting: ((now: number) => void)[] = [];
  const frames = new FrameScheduler({ frame: (work) => waiting.push(work), cancel: () => {} });
  const easing = new Easing(frames);
  const camera = easing.value(0, 20, 0.01);
  waiting.splice(0).forEach((work) => work(0));
  easing.to(camera, 5);
  let drawn = 0;
  for (let now = 16; waiting.length && drawn < 500; now += 16) {
    waiting.splice(0).forEach((work) => work(now));
    drawn += 1;
  }
  assert.equal(camera.value, 5);
  assert.equal(waiting.length, 0, 'and then the loop rests');
  assert.ok(drawn > 5);
});

test('a path of straights and arcs gives the point and heading at any distance along it', () => {
  const u = new Path().straight(10).arc(5, Math.PI).straight(10);
  assert.ok(near(u.length, 20 + 5 * Math.PI));
  const a = u.pointAt(5);
  assert.deepEqual([a.x, a.y, a.heading, a.piece], [5, 0, 0, 0]);
  const top = u.pointAt(10 + (5 * Math.PI) / 2);
  assert.ok(near(top.x, 15) && near(top.y, 5) && near(top.heading, Math.PI / 2), 'half way round the bend');
  const end = u.pointAt(999);
  assert.ok(near(end.x, 0, 1e-6) && near(end.y, 10, 1e-6) && near(end.heading, Math.PI), 'held to its end, coming back');
});
