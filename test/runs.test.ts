// A run's rules (decision 0085): states said, the keys along a row, how long a step took, and its steps laid out left to
// right in the order they ran, by what they need where that is said.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { RunStep } from '../src/core/runs.ts';
import { clipWords, edgePath, isQuiet, layOutRun, NODE_SIZE, nodeAt, runExtent, stateSaid, stepAlong, tookOf, tookSaid } from '../src/core/runs.ts';

const step = (id: string, started: number | null, ended: number | null = started === null ? null : started + 10, extra: Partial<RunStep> = {}): RunStep => ({ id, state: started === null ? 'not-run' : 'done', started, ended, ...extra });
const columns = (steps: RunStep[], needs = [] as { from: string; to: string }[], now = 1000) => Object.fromEntries(layOutRun(steps, needs, now).placed.map((one) => [one.id, `${one.column}.${one.row}`]));

test('each state is said in a word, and what never ran or was let be is quiet', () => {
  assert.equal(stateSaid('not-run'), 'Not run');
  assert.equal(stateSaid('done'), 'Done');
  assert.equal(isQuiet('skipped'), true);
  assert.equal(isQuiet('failed'), false);
});

test('the keys go along a row without going round; Home and End to the ends', () => {
  assert.equal(stepAlong(4, 1, 'ArrowRight'), 2);
  assert.equal(stepAlong(4, 3, 'ArrowRight'), null);
  assert.equal(stepAlong(4, 0, 'ArrowLeft'), null);
  assert.equal(stepAlong(4, 2, 'k'), 1);
  assert.equal(stepAlong(4, null, 'ArrowDown'), 0);
  assert.equal(stepAlong(4, null, 'ArrowUp'), 3);
  assert.equal(stepAlong(4, 2, 'End'), 3);
  assert.equal(stepAlong(4, 2, 'Home'), 0);
  assert.equal(stepAlong(0, null, 'Home'), null);
  assert.equal(stepAlong(4, 1, 'x'), null);
});

test('a step took from its beginning to its end, or to now while it runs, in words', () => {
  assert.equal(tookOf({ started: 100, ended: 400 }, 1000), 300);
  assert.equal(tookOf({ started: 100, ended: null }, 1000), 900);
  assert.equal(tookOf({ started: null }, 1000), null);
  assert.equal(tookSaid(840), '840 ms');
  assert.equal(tookSaid(12_400), '12 s');
  assert.equal(tookSaid(4_250), '4.3 s');
  assert.equal(tookSaid(185_000), '3 m 05 s');
  assert.equal(tookSaid(3_720_000), '1 h 02 m');
  assert.equal(tookSaid(null), '');
});

test('steps run one after another stand a column each, left to right', () => {
  assert.deepEqual(columns([step('a', 0), step('b', 20), step('c', 40)]), { a: '0.0', b: '1.0', c: '2.0' });
});

test('a step begun before the column before it had ended ran beside it, in one column, the first begun on top', () => {
  const steps = [step('a', 0), step('c', 21, 60), step('b', 20, 50), step('d', 70)];
  assert.deepEqual(columns(steps), { a: '0.0', b: '1.0', c: '1.1', d: '2.0' });
  const layout = layOutRun(steps, [], 1000);
  assert.equal(layout.columns, 3);
  assert.equal(layout.rows, 2);
  // With nothing said of needs, each column's steps are joined to the next's.
  assert.deepEqual(
    layout.edges.map((one) => `${one.from}>${one.to}`),
    ['a>c', 'a>b', 'c>d', 'b>d'],
  );
});

test('a step that never began stands beside the next that did, or a column of its own at the end', () => {
  assert.deepEqual(columns([step('a', 0), step('skipped', null), step('b', 20), step('never', null)]), { a: '0.0', skipped: '1.1', b: '1.0', never: '2.0' });
});

test('a step still running holds its column open to now', () => {
  assert.deepEqual(columns([step('a', 0, null), step('b', 500)], [], 1000), { a: '0.0', b: '0.1' });
});

test('where needs are said, a step stands one column past the furthest it needs, whatever the times', () => {
  const steps = [step('checkout', 0), step('lint', 5), step('unit', 5), step('browser', null), step('package', 50)];
  const needs = [
    { from: 'checkout', to: 'lint' },
    { from: 'checkout', to: 'unit' },
    { from: 'unit', to: 'browser' },
    { from: 'lint', to: 'package' },
    { from: 'browser', to: 'package' },
  ];
  assert.deepEqual(columns(steps, needs), { checkout: '0.0', lint: '1.0', unit: '1.1', browser: '2.0', package: '3.0' });
  assert.equal(layOutRun(steps, needs, 0).edges.length, 5);
});

test('a loop in what is said, or a need of a step not in the run, never hangs the layout', () => {
  const steps = [step('a', 0), step('b', 5)];
  const layout = layOutRun(
    steps,
    [
      { from: 'a', to: 'b' },
      { from: 'b', to: 'a' },
      { from: 'gone', to: 'a' },
    ],
    0,
  );
  assert.equal(layout.placed.length, 2);
  assert.ok(layout.columns <= 2);
});

test("a node's place centres a column's nodes about the graph's middle, and an edge bends halfway between", () => {
  assert.deepEqual(nodeAt({ column: 0, row: 0 }, 1, 1), { x: 0, y: 0 });
  assert.deepEqual(nodeAt({ column: 1, row: 0 }, 1, 3), { x: NODE_SIZE.width + NODE_SIZE.across, y: NODE_SIZE.height + NODE_SIZE.down });
  assert.deepEqual(runExtent({ columns: 2, rows: 1 }), { width: 2 * NODE_SIZE.width + NODE_SIZE.across, height: NODE_SIZE.height });
  assert.equal(edgePath({ x: 0, y: 0 }, { x: 242, y: 0 }), 'M 190 30 C 216 30, 216 30, 242 30');
  assert.equal(clipWords('Check the paint booths now', 10), 'Check the…');
  assert.equal(clipWords('short', 10), 'short');
});
