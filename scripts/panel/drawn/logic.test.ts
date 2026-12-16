// node --test logic.test.ts

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { marksOf, moved, placeOf, scaleOf, valueAt } from './logic.ts';
import { LINE } from './sample.ts';

const scale = scaleOf(660, 346, 24, 100);

test('a value has its place in the box, and the place gives the value back', () => {
  assert.deepEqual(placeOf(scale, { at: 24, value: 100 }), { x: 644, y: 16 });
  assert.deepEqual(valueAt(scale, placeOf(scale, { at: 6, value: 25 })), { at: 6, value: 25 });
});

test('a point stops short of the ones beside it, and at the edges of the box', () => {
  assert.deepEqual(moved(LINE, 1, { at: 40, value: 140 }, scale)[1], { at: LINE[2]!.at - 1, value: 100 });
  assert.deepEqual(moved(LINE, 0, { at: -3, value: -3 }, scale)[0], { at: 0, value: 0 });
});

test('with no room between the two beside it, only its height is changed', () => {
  const tight = [{ at: 4, value: 0 }, { at: 5, value: 10 }, { at: 5, value: 0 }];
  assert.deepEqual(moved(tight, 1, { at: 9, value: 30 }, scale)[1], { at: 5, value: 30 });
});

test('the figures along an axis are round, and none is past its end', () => {
  assert.deepEqual(marksOf(100, 5), [0, 20, 40, 60, 80, 100]);
  assert.ok(marksOf(24, 5).every((one) => one <= 24));
});
