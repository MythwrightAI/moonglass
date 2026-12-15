// Pinned comments as plain values: where a click puts a pin, the number it is given, which way its dialogue opens.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Pin } from '../src/core/pins.ts';
import { areaOf, cursorMoved, isArea, nextNumber, shownPins, sideOf, spotOf } from '../src/core/pins.ts';

const pin = (number: number, resolved = false): Pin => ({ id: `p${number}`, number, x: 0.5, y: 0.5, resolved, thread: [] });

test('a click is a spot in fractions of the surface, held inside it', () => {
  assert.deepEqual(spotOf(150, 75, { left: 100, top: 50, width: 200, height: 100 }), { x: 0.25, y: 0.25 });
  assert.deepEqual(spotOf(50, 500, { left: 100, top: 50, width: 200, height: 100 }), { x: 0, y: 1 });
  assert.deepEqual(spotOf(10, 10, { left: 0, top: 0, width: 0, height: 0 }), { x: 0, y: 0 });
});

test('a pin is numbered one past the highest, so a number is never given twice', () => {
  assert.equal(nextNumber([]), 1);
  assert.equal(nextNumber([pin(1), pin(4), pin(2)]), 5);
});

test('a dialogue opens away from the nearer edges', () => {
  assert.deepEqual(sideOf(0.1, 0.1), { across: 'right', down: 'down' });
  assert.deepEqual(sideOf(0.9, 0.9), { across: 'left', down: 'up' });
});

test('resolved pins are folded away unless asked for', () => {
  const pins = [pin(1), pin(2, true)];
  assert.deepEqual(shownPins(pins, false).map((one) => one.id), ['p1']);
  assert.deepEqual(shownPins(pins, true).map((one) => one.id), ['p1', 'p2']);
});

test('two corners make an area either way round, held inside the surface, and one too small is a spot', () => {
  const area = areaOf({ x: 0.6, y: 0.5 }, { x: 0.2, y: 1.4 });
  assert.deepEqual([area.x, area.y, area.h], [0.2, 0.5, 0.5]);
  assert.ok(Math.abs(area.w - 0.4) < 1e-12);
  assert.equal(isArea({ w: 0.2, h: 0.3 }), true);
  assert.equal(isArea({ w: 0.2, h: 0.005 }), false);
  assert.equal(isArea({}), false);
});

test('the keys move the cursor a fiftieth of the surface an arrow, never off it, and nothing else moves it', () => {
  assert.deepEqual(cursorMoved({ x: 0.5, y: 0.5 }, 'ArrowRight'), { x: 0.52, y: 0.5 });
  assert.deepEqual(cursorMoved({ x: 0.5, y: 0.01 }, 'ArrowUp'), { x: 0.5, y: 0 });
  assert.deepEqual(cursorMoved({ x: 0.5, y: 0.5 }, 'Enter'), { x: 0.5, y: 0.5 });
});
