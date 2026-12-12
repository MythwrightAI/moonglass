import { test } from 'node:test';
import assert from 'node:assert/strict';
import { close, dock, group, groupOf, groups, known, move, open, reopen, resize, sized, split, views } from '../src/core/dock.ts';

const start = () => dock(split('s0', 'row', { firstPx: 240 }, group('side', ['tree']), group('main', ['viewport', 'stations', 'orders'])));

test("a tab dropped among another group's tabs joins that group where it was dropped, and shows", () => {
  const moved = move(start(), 'orders', 'side', 'center', 0);
  assert.deepEqual(groupOf(moved.root, 'orders'), group('side', ['orders', 'tree'], 'orders'));
  assert.deepEqual(groupOf(moved.root, 'viewport')!.tabs, ['viewport', 'stations']);
});

test("a tab dropped on a group's edge splits that group, the new group on that side", () => {
  const moved = move(start(), 'stations', 'main', 'bottom');
  const root = moved.root;
  assert.equal(root.kind, 'split');
  const right = root.kind === 'split' ? root.second : root;
  assert.equal(right.kind, 'split');
  if (right.kind !== 'split') return;
  assert.equal(right.dir, 'column');
  assert.deepEqual(right.first, group('main', ['viewport', 'orders'], 'viewport'));
  assert.deepEqual(right.second, group('g1', ['stations']));
  assert.equal(moved.next, 2);
});

test("a group's only tab dropped on its own edge stays where it was", () => {
  const state = start();
  assert.equal(move(state, 'tree', 'side', 'left'), state);
});

test("moving a group's last tab away takes the group away and gives its space back", () => {
  const moved = move(start(), 'tree', 'main', 'center');
  assert.deepEqual(groups(moved.root).map((one) => one.id), ['main']);
  assert.deepEqual(views(moved.root), ['viewport', 'stations', 'orders', 'tree']);
});

test('a closed view reopens in the group and at the place it was closed from', () => {
  const closed = close(start(), 'stations');
  assert.deepEqual(groupOf(closed.root, 'viewport')!.tabs, ['viewport', 'orders']);
  assert.equal(groupOf(closed.root, 'viewport')!.active, 'viewport');
  const back = reopen(closed);
  assert.deepEqual(groupOf(back.root, 'stations'), group('main', ['viewport', 'stations', 'orders'], 'stations'));
  assert.deepEqual(back.closed, []);
});

test('closing the showing tab shows the one that took its place', () => {
  const state = open(start(), 'stations');
  assert.equal(groupOf(close(state, 'stations').root, 'orders')!.active, 'orders');
});

test('a view closed from a group that has gone opens in the first group', () => {
  const gone = close(close(start(), 'tree'), 'orders');
  assert.deepEqual(groups(gone.root).map((one) => one.id), ['main']);
  assert.deepEqual(groupOf(open(gone, 'tree').root, 'tree')!.tabs, ['viewport', 'stations', 'tree']);
});

test('a layout keeps only the views the registry knows', () => {
  const kept = known(start(), (view) => view !== 'orders' && view !== 'tree');
  assert.deepEqual(views(kept.root), ['viewport', 'stations']);
  assert.equal(kept.root.kind, 'group');
});

test('a pinned side keeps its pixels as its split is resized, and a ratio stays a ratio', () => {
  assert.deepEqual(sized({ firstPx: 240 }, 300.4, 1000), { firstPx: 300 });
  assert.deepEqual(sized({ secondPx: 300 }, 600, 1000), { secondPx: 400 });
  assert.deepEqual(sized({ ratio: 0.5 }, 250, 1000), { ratio: 0.25 });
  assert.deepEqual(sized({ firstPx: 240 }, 10, 1000), { firstPx: 80 }, 'never narrower than the least');
  const resized = resize(start(), 's0', { firstPx: 320 });
  assert.deepEqual(resized.root.kind === 'split' && resized.root.sizing, { firstPx: 320 });
});
