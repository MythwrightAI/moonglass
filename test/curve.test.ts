// A curve with points to drag (moonglass-165).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addedPoint, curveAt, pathThrough, curveTicks, keyMoved, movedPoints, onAxis, placePoint, pointBeside, pointSaid, removedPoint } from '../src/core/curve.ts';

const HOURS = { min: 0, max: 24, step: 0.25 };
const HEAT = { min: 10, max: 30, step: 0.5 };
const DAY = [
  { x: 0, y: 16 },
  { x: 6, y: 21 },
  { x: 9, y: 18 },
  { x: 17, y: 21 },
  { x: 24, y: 16 },
];

test('a value lands inside its axis on a whole step', () => {
  assert.equal(onAxis(6.13, HOURS), 6.25);
  assert.equal(onAxis(-3, HOURS), 0);
  assert.equal(onAxis(31, HEAT), 30);
  assert.equal(onAxis(0.1 + 0.2, { min: 0, max: 1 }), 0.3);
});

test('a point dragged stays inside the axes and never passes the points beside it', () => {
  assert.deepEqual(placePoint(DAY, 1, { x: 7.1, y: 22.2 }, HOURS, HEAT), { x: 7, y: 22 });
  assert.deepEqual(placePoint(DAY, 1, { x: 12, y: 40 }, HOURS, HEAT), { x: 8.75, y: 30 });
  assert.deepEqual(placePoint(DAY, 1, { x: -5, y: 0 }, HOURS, HEAT), { x: 0.25, y: 10 });
  // The ends go to the ends of the axis, or, held, keep there.
  assert.deepEqual(placePoint(DAY, 4, { x: 30, y: 20 }, HOURS, HEAT), { x: 24, y: 20 });
  assert.deepEqual(placePoint(DAY, 0, { x: 3, y: 20 }, HOURS, HEAT, true), { x: 0, y: 20 });
  assert.deepEqual(movedPoints(DAY, 2, { x: 10, y: 19 }, HOURS, HEAT)[2], { x: 10, y: 19 });
  assert.equal(movedPoints(DAY, 2, { x: 10, y: 19 }, HOURS, HEAT)[1], DAY[1]);
});

test('a point is added in its order, and not on top of another or past the most', () => {
  assert.deepEqual(addedPoint(DAY, { x: 12.1, y: 19.9 }, HOURS, HEAT), { index: 3, points: [...DAY.slice(0, 3), { x: 12, y: 20 }, ...DAY.slice(3)] });
  assert.equal(addedPoint(DAY, { x: 6.1, y: 20 }, HOURS, HEAT), null);
  assert.equal(addedPoint(DAY, { x: 12, y: 20 }, HOURS, HEAT, 5), null);
});

test('a point is taken away while more than the least are left, and not an end that is held', () => {
  assert.deepEqual(removedPoint(DAY, 2), [DAY[0], DAY[1], DAY[3], DAY[4]]);
  assert.equal(removedPoint(DAY.slice(0, 2), 0), null);
  assert.equal(removedPoint(DAY, 0, 2, true), null);
  assert.equal(removedPoint(DAY, 9), null);
});

test('the curve is the first point before it, the last after it, and straight, in steps or smooth between', () => {
  assert.equal(curveAt(DAY, -1), 16);
  assert.equal(curveAt(DAY, 30), 16);
  assert.equal(curveAt(DAY, 3), 18.5);
  assert.equal(curveAt(DAY, 3, 'steps'), 16);
  assert.equal(curveAt(DAY, 6, 'smooth'), 21);
  assert.equal(curveAt([], 3), null);
  // Smooth never rises over the highest point beside it nor falls under the lowest.
  for (let along = 0; along <= 24; along += 0.1) {
    const at = curveAt(DAY, along, 'smooth')!;
    assert.ok(at >= 16 - 1e-9 && at <= 21 + 1e-9, `${along}: ${at}`);
  }
  // A flat stretch stays flat.
  const flat = [{ x: 0, y: 5 }, { x: 1, y: 5 }, { x: 2, y: 9 }];
  assert.equal(curveAt(flat, 0.5, 'smooth'), 5);
});

test('its path goes through every point, as straight lines, steps or curves', () => {
  const place = (point: { x: number; y: number }) => [point.x * 10, 300 - point.y * 10] as const;
  const three = DAY.slice(0, 3);
  assert.equal(pathThrough(three, 'straight', place), 'M0 140L60 90L90 120');
  assert.equal(pathThrough(three, 'steps', place), 'M0 140L60 140L60 90L90 90L90 120');
  // At the top it is flat; the last stretch leaves as steeply as it falls.
  assert.equal(pathThrough(three, 'smooth', place), 'M0 140C20 123.33 40 90 60 90C70 90 80 110 90 120');
  assert.equal(pathThrough([], 'smooth', place), '');
});

test('a point beside another is halfway to the next along x, on the curve', () => {
  assert.deepEqual(pointBeside(DAY, 0, 'straight', HOURS, HEAT), { x: 3, y: 18.5 });
  assert.deepEqual(pointBeside(DAY, 4, 'straight', HOURS, HEAT), { x: 20.5, y: 18.5 });
  assert.equal(pointBeside([{ x: 0, y: 1 }, { x: 0.25, y: 2 }], 0, 'straight', HOURS, HEAT), null);
});

test('ticks are round values inside the axis', () => {
  assert.deepEqual(curveTicks(0, 24, 5), [0, 10, 20]);
  assert.deepEqual(curveTicks(10, 30, 5), [10, 15, 20, 25, 30]);
  assert.deepEqual(curveTicks(0, 1, 3), [0, 0.5, 1]);
});

test('an arrow moves a point a step, ten with Shift, and up is more', () => {
  assert.deepEqual(keyMoved('ArrowRight', false, HOURS, HEAT), { x: 0.25, y: 0 });
  assert.deepEqual(keyMoved('ArrowDown', true, HOURS, HEAT), { x: 0, y: -5 });
  assert.deepEqual(keyMoved('ArrowUp', false, { min: 0, max: 200 }, { min: 0, max: 1 }), { x: 0, y: 0.01 });
  assert.equal(keyMoved('a', false, HOURS, HEAT), null);
});

test('a point is said in the app\'s words', () => {
  assert.equal(pointSaid({ x: 6, y: 21 }, { ...HOURS, said: (hour) => `${hour}:00` }, { ...HEAT, said: (heat) => `${heat} °C` }), '6:00, 21 °C');
  assert.equal(pointSaid({ x: 0.1 + 0.2, y: 2 }, { min: 0, max: 1 }, { min: 0, max: 2 }), '0.3, 2');
});
