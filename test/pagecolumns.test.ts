import { test } from 'node:test';
import assert from 'node:assert/strict';
import { edgeSaid, evenShares, gridOf, LEAST_SHARE, movedEdge, sharesOf, stacked } from '../src/core/pagecolumns.ts';

const near = (a: readonly number[], b: readonly number[]) => a.length === b.length && a.every((one, i) => Math.abs(one - b[i]!) < 1e-9);

test('columns are even unless the app kept shares that fit, two to four of them', () => {
  assert.ok(near(evenShares(2), [0.5, 0.5]));
  assert.ok(near(evenShares(3), [1 / 3, 1 / 3, 1 / 3]));
  assert.equal(evenShares(9).length, 4);
  assert.equal(evenShares(1).length, 2);
  assert.ok(near(sharesOf([2, 1, 1], 3), [0.5, 0.25, 0.25]), 'kept shares are made to add up to one');
  assert.ok(near(sharesOf([0.5, 0.5], 3), evenShares(3)), 'kept for another count, they are even');
  assert.ok(near(sharesOf([0.5, -1], 2), evenShares(2)));
  assert.ok(near(sharesOf(null, 2), evenShares(2)));
});

test('an edge moved grows the column before it as the one after shrinks, neither past the least, the rest kept', () => {
  assert.ok(near(movedEdge([0.5, 0.5], 0, 0.1), [0.6, 0.4]));
  assert.ok(near(movedEdge([0.5, 0.5], 0, 1), [1 - LEAST_SHARE, LEAST_SHARE]));
  assert.ok(near(movedEdge([0.5, 0.5], 0, -1), [LEAST_SHARE, 1 - LEAST_SHARE]));
  assert.ok(near(movedEdge([0.25, 0.25, 0.5], 1, 0.1), [0.25, 0.35, 0.4]));
  assert.ok(near(movedEdge([0.5, 0.5], 1, 0.1), [0.5, 0.5]), 'there is no edge after the last');
  const moved = movedEdge([0.3, 0.3, 0.4], 0, 0.2);
  assert.ok(Math.abs(moved.reduce((a, b) => a + b, 0) - 1) < 1e-9);
});

test('a row narrower than 560 px stands its columns one over another', () => {
  assert.equal(stacked(559), true);
  assert.equal(stacked(560), false);
  assert.equal(stacked(0), false, 'a row not yet measured is laid side by side');
});

test("the grid's columns and the edge's words follow the shares", () => {
  assert.equal(gridOf([0.4, 0.6]), 'minmax(0, 40fr) minmax(0, 60fr)');
  assert.equal(edgeSaid([0.4, 0.6], 0), 'Columns at 40% and 60%');
});
