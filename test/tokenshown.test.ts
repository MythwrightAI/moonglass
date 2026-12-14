import { test } from 'node:test';
import assert from 'node:assert/strict';
import { barWidth, curveOf, curvePath } from '../src/core/tokenshown.ts';

test('a curve is four numbers whose first and third are from 0 to 1', () => {
  assert.deepEqual(curveOf([0.2, 0, 0, 1]), [0.2, 0, 0, 1]);
  assert.deepEqual(curveOf(['0.4', '1.6', '0.6', '1']), [0.4, 1.6, 0.6, 1]);
  assert.equal(curveOf([0.2, 0, 1]), null);
  assert.equal(curveOf([1.2, 0, 0, 1]), null);
  assert.equal(curveOf([0.2, 'fast', 0, 1]), null);
  assert.equal(curveOf('ease'), null);
});

test("a curve's path runs from the box's foot at its left to its head at its right", () => {
  assert.equal(curvePath([0.2, 0, 0, 1]), 'M0 1C0.2 1 0 0 1 0');
  assert.equal(curvePath([1 / 3, 0.5, 2 / 3, 1.2]), 'M0 1C0.333 0.5 0.667 -0.2 1 0');
});

test("a length's bar is no longer than its most", () => {
  assert.equal(barWidth('12px'), 'min(12px, 96px)');
  assert.equal(barWidth('var(--dt-space-4)', 60), 'min(var(--dt-space-4), 60px)');
});
