// node --test logic.test.ts

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { placesOf, saidOf, worstFirst } from './logic.ts';
import { THINGS } from './sample.ts';

test('what stops work comes first, and of the rest the longest open', () => {
  assert.deepEqual(worstFirst(THINGS).map((one) => one.id), ['guard', 'leak', 'label', 'lamp']);
});

test('each place is named once, in order', () => {
  assert.deepEqual(placesOf(THINGS), ['Line 1', 'Line 2']);
});

test('how long it has been open is said as a person says it', () => {
  assert.deepEqual([0.2, 5, 30, 50].map((hours) => saidOf({ ...THINGS[0]!, hours })), ['just now', '5 h', '1 day', '2 days']);
});
