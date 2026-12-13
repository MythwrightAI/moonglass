import { test } from 'node:test';
import assert from 'node:assert/strict';
import { activate, close, dock, group, groupOf, groups, known, move, open, openBeside, reopen, resize, sized, split, stripShown, views, withStrip } from '../src/core/dock.ts';

const start = () => dock(split('s0', 'row', { firstPx: 240 }, group('side', ['tree']), group('main', ['viewport', 'stations', 'orders'])));

test("a tab dropped among another group's tabs joins that group where it was dropped, and shows", () => {
  const moved = move(start(), 'orders', 'side', 'center', 0);
  assert.deepEqual(groupOf(moved.root, 'orders'), { ...group('side', ['orders', 'tree'], 'orders'), shown: ['tree'] });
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
  assert.deepEqual(groupOf(back.root, 'stations'), { ...group('main', ['viewport', 'stations', 'orders'], 'stations'), shown: ['viewport'] });
  assert.deepEqual(back.closed, []);
});

test('a view leaving its group shows the one shown before it, not the next', () => {
  const state = activate(open(start(), 'orders'), 'stations');
  assert.deepEqual(groupOf(state.root, 'stations')!.shown, ['viewport', 'orders']);
  const closed = close(state, 'stations');
  assert.equal(groupOf(closed.root, 'orders')!.active, 'orders');
  const again = close(closed, 'orders');
  assert.equal(groupOf(again.root, 'viewport')!.active, 'viewport');
  const moved = move(activate(start(), 'stations'), 'stations', 'side', 'center');
  assert.equal(groupOf(moved.root, 'viewport')!.active, 'viewport', 'moving it away does the same');
});

test('with nothing shown before, the view beside the one leaving is shown', () => {
  const state = start();
  assert.equal(groupOf(close(state, 'viewport').root, 'stations')!.active, 'stations');
});

test('a view opens as a split beside a group: moved there, or made there if it was closed', () => {
  const beside = openBeside(start(), 'orders', 'main', 'right', { secondPx: 300 });
  const right = beside.root.kind === 'split' ? beside.root.second : beside.root;
  assert.equal(right.kind, 'split');
  if (right.kind !== 'split') return;
  assert.deepEqual([right.dir, right.sizing], ['row', { secondPx: 300 }]);
  assert.deepEqual(right.second, group('g1', ['orders']));
  assert.deepEqual(groupOf(beside.root, 'viewport')!.tabs, ['viewport', 'stations']);
  const closed = openBeside(close(start(), 'tree'), 'tree', 'main', 'top');
  assert.deepEqual(groupOf(closed.root, 'tree'), group('g1', ['tree']));
  assert.deepEqual(closed.closed, []);
  const same = start();
  assert.equal(openBeside(same, 'tree', 'side', 'left'), same, "a group's only view beside itself stays");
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

test('a group may go without its tab strip, and back; the strip is drawn where nothing says otherwise (decision 0070)', () => {
  const state = dock(split('s', 'row', { firstPx: 240 }, group('side', ['tree']), group('main', ['a', 'b'])));
  assert.equal(stripShown(groups(state.root)[1]!), true);
  const bare = withStrip(state, 'main', false);
  assert.equal(groups(bare.root)[1]!.strip, false);
  assert.equal(stripShown(groups(bare.root)[1]!), false);
  assert.equal(stripShown(groups(bare.root)[0]!), true, 'another group keeps its strip');
  const gone = groups(activate(bare, 'b').root)[1]!;
  assert.ok(gone.active === 'b' && gone.strip === false, 'its views are still gone to, the strip still not drawn');
  assert.equal('strip' in groups(withStrip(bare, 'main', true).root)[1]!, false, 'back, nothing is said of it');
});
