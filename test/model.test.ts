import { test } from 'node:test';
import assert from 'node:assert/strict';
import { figureSaid, floorOf, modelSizeSaid, wholeDistance } from '../src/core/model.ts';

test('a model is said by its box to three places and its triangles, as Mythwright says it', () => {
  assert.equal(modelSizeSaid([2.4567, 1, 0.000123456], 12345), '2.46 × 1 × 0.000123 m · 12,345 triangles');
  assert.equal(modelSizeSaid([0, 0, 0], 1, 'units'), '0 × 0 × 0 units · 1 triangle');
  assert.equal(figureSaid(1234567), '1,230,000');
});

test('it is fitted far enough off to be seen whole in the narrower way of its room', () => {
  const wide = wholeDistance(1, 45, 2);
  const tall = wholeDistance(1, 45, 0.5);
  assert.ok(Math.abs(wide - 1.08 / Math.sin((22.5 * Math.PI) / 180)) < 1e-9);
  assert.ok(tall > wide, 'a tall room sees it from further off');
});

test('its floor is a round number of lines, as wide as twice it, under its middle at its foot', () => {
  const floor = floorOf([-1, 0, -0.5], [1, 2, 0.5], 1.5);
  assert.deepEqual(floor.at, [0, 0, 0]);
  assert.equal(floor.lines % 2, 0);
  assert.ok(floor.width >= 4 && floor.width <= 4.5, `${floor.width}`);
});
