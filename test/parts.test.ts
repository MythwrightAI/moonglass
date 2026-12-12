import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Selection, idOf, kindOf } from '../src/core/selection.ts';
import { linesOf, lineOf, treeKey, wayTo } from '../src/core/tree.ts';
import type { TreeNode } from '../src/core/tree.ts';
import { FrameScheduler } from '../src/core/frames.ts';
import { fitted, propertyGrid, rowsOf, scrubbed, shownNumber, stepped, typedNumber } from '../src/core/props.ts';
import { barsOf, linePath, nearest, niceTop, scaleOf, sparkPath } from '../src/core/charts.ts';
import { nextSpeed } from '../src/core/transport.ts';
import { followed, widened } from '../src/core/windowed.ts';

test('one selection is heard by every view, with who made it, and a pick names its kind', () => {
  const selection = new Selection();
  const heard: [string | null, string | undefined][] = [];
  selection.listen((now, from) => heard.push([now, from]));
  selection.select('station:paint', 'tree');
  selection.select('station:paint', 'viewport');
  selection.select(null);
  assert.deepEqual(heard, [['station:paint', 'tree'], [null, undefined]], 'the same pick again is not told');
  assert.deepEqual([kindOf('station:paint'), idOf('station:paint'), kindOf('factory')], ['station', 'paint', 'factory']);
});

const TREE: TreeNode[] = [
  {
    id: 'factory',
    name: 'Factory',
    children: [
      { id: 'lines', name: 'Lines', children: [{ id: 'body', name: 'Body line', pick: 'line:body', children: [{ id: 'paint', name: 'Paint', pick: 'station:paint' }] }] },
      { id: 'orders', name: 'Orders', pick: 'view:orders' },
    ],
  },
];

test("a tree shows the children of open lines, and under a filter every line that fits or holds one that does", () => {
  assert.deepEqual(linesOf(TREE, new Set(['factory'])).map((line) => line.node.id), ['factory', 'lines', 'orders']);
  assert.deepEqual(linesOf(TREE, new Set(), 'pai').map((line) => [line.node.id, line.depth]), [['factory', 0], ['lines', 1], ['body', 2], ['paint', 3]]);
});

test('a pick made elsewhere has a way to its line, to be opened', () => {
  assert.deepEqual(wayTo(TREE, 'station:paint'), ['factory', 'lines', 'body']);
  assert.equal(wayTo(TREE, 'car:7'), null);
  const lines = linesOf(TREE, new Set(wayTo(TREE, 'station:paint')));
  assert.equal(lineOf(lines, 'station:paint')?.node.id, 'paint');
});

test('the arrow keys move through a tree, open and shut its lines, and Enter chooses', () => {
  const lines = linesOf(TREE, new Set(['factory']));
  assert.deepEqual(treeKey(lines, 'factory', 'ArrowDown'), { focus: 'lines' });
  assert.deepEqual(treeKey(lines, 'lines', 'ArrowRight'), { toggle: 'lines', to: true });
  assert.deepEqual(treeKey(lines, 'lines', 'ArrowLeft'), { focus: 'factory' });
  assert.deepEqual(treeKey(lines, 'factory', 'ArrowLeft'), { toggle: 'factory', to: false });
  assert.deepEqual(treeKey(lines, 'orders', 'Enter'), { choose: 'orders' });
  assert.deepEqual(treeKey(lines, 'orders', 'End'), { focus: 'orders' });
  assert.equal(treeKey(lines, 'orders', 'x'), null);
});

/** A clock whose frames come when the test says. */
const clock = () => {
  const waiting: ((now: number) => void)[] = [];
  let now = 0;
  return {
    waiting,
    frame: (work: (now: number) => void) => waiting.push(work),
    cancel: () => void waiting.splice(0),
    run: (ms = 16) => {
      const due = waiting.splice(0);
      now += ms;
      for (const work of due) work(now);
      return due.length;
    },
  };
};

test('frames are drawn only when asked, and asking twice before one comes is one frame', () => {
  const time = clock();
  const frames = new FrameScheduler(time);
  let drawn = 0;
  frames.onFrame(() => void (drawn += 1));
  assert.equal(time.run(), 0, 'nothing asked, nothing drawn');
  frames.invalidate();
  frames.invalidate();
  assert.equal(time.run(), 1);
  assert.equal(time.run(), 0, 'and then it rests');
  assert.equal(drawn, 1);
});

test('frames keep coming while something says to, and a burst owes a few more, then the loop rests', () => {
  const time = clock();
  const frames = new FrameScheduler(time);
  let playing = true;
  const dts: number[] = [];
  frames.onFrame((dt) => dts.push(dt));
  frames.keepGoing(() => playing);
  for (let i = 0; i < 5; i++) time.run(20);
  assert.equal(dts.length, 5);
  assert.ok(Math.abs(dts[1]! - 0.02) < 1e-9, 'the time since the frame before');
  playing = false;
  time.run(20);
  assert.equal(time.run(20), 0, 'rested');
  frames.burst(3);
  let more = 0;
  while (time.run(1000)) more += 1;
  assert.equal(more, 3);
  assert.ok(Math.abs(dts.at(-3)! - 1 / 60) < 1e-9, 'a frame after a rest counts as a sixtieth of a second');
});

test('a property grid reads its values from the model each time, and sets them held to range and step', () => {
  const station = { crew: 3, lamp: true, used: 41 };
  const grid = propertyGrid('Station', (g) => {
    g.section('Crew');
    g.number('Crew', () => station.crew, (v) => (station.crew = v), { min: 1, max: 6, step: 1 });
    g.toggle('Lamp', () => station.lamp, (on) => (station.lamp = on));
    g.read('Parts used', () => station.used);
  });
  const rows = rowsOf(grid);
  assert.deepEqual(rows.map((row) => [row.kind, 'value' in row ? row.value : null]), [['section', null], ['number', 3], ['toggle', true], ['read', '41']]);
  const crew = rows[1]!;
  if (crew.kind === 'number') crew.set(9.4);
  assert.equal(station.crew, 6);
  station.used = 42;
  assert.equal(rowsOf(grid)[3]!.kind === 'read' && rowsOf(grid)[3]!.kind && (rowsOf(grid)[3] as { value: string }).value, '42', 'what the model says now');
});

test('a number row is typed, scrubbed and stepped by its step', () => {
  assert.equal(fitted(3.14159, 0, 10, 0.01), 3.14);
  assert.equal(shownNumber(0.255, 0.001, true), '25.5');
  assert.equal(shownNumber(0.255, 0.01, true), '26', 'a step of one percent shows whole percents');
  assert.equal(shownNumber(12, 1), '12');
  assert.equal(typedNumber('2,5'), 2.5);
  assert.equal(typedNumber('40%', true), 0.4);
  assert.equal(typedNumber('lots'), null);
  assert.equal(scrubbed(10, 41, 0, 100, 1), 20, 'a step for every four pixels');
  assert.equal(scrubbed(10, -400, 0, 100, 1), 0);
  assert.equal(stepped(5, true, 0, 100, 1, true), 15);
});

test('a chart scale rounds its top, and its paths leave gaps where a sample is missing', () => {
  assert.deepEqual([niceTop(7.3), niceTop(130), niceTop(0)], [10, 200, 1]);
  const box = { width: 100, height: 50, left: 0, right: 0, top: 0, bottom: 0 };
  const scale = scaleOf([0, 5, 10], 3, box, 1);
  assert.deepEqual([scale.top, scale.x(2), scale.y(10), scale.y(0)], [10, 100, 0, 50]);
  assert.equal(linePath([0, NaN, 10], scale), 'M0.0,50.0M100.0,0.0');
  assert.equal(barsOf([0, 5], scale, box).length, 1, 'no bar for nothing');
  assert.equal(nearest(60, 3, box), 1);
  assert.ok(sparkPath([1, 2, 3], 60, 16).startsWith('M1.0,'));
});

test('speeds step up and down through those offered, held to the ends', () => {
  const speeds = [0.5, 1, 2, 4];
  assert.equal(nextSpeed(speeds, 1, true), 2);
  assert.equal(nextSpeed(speeds, 1, false), 0.5);
  assert.equal(nextSpeed(speeds, 4, true), 4);
  assert.equal(nextSpeed(speeds, 3, false), 2, 'from between two speeds');
});

test('a table at its end follows new rows, and one scrolled up stays where it is', () => {
  assert.equal(followed(720, 280, 28, 36, 40), 40 * 28 - 280);
  assert.equal(followed(0, 280, 28, 36, 40), null);
  assert.deepEqual(widened([100, 80], 1, -50), [100, 48]);
});
