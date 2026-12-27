import { test } from 'node:test';
import assert from 'node:assert/strict';
import { windowHeight } from '../src/core/windowed.ts';

test('a window keeps a real height, even a tall one, and bounds an implausible measurement', () => {
  assert.equal(windowHeight(0, 700), 0);
  assert.equal(windowHeight(1200, 700), 1200);
  assert.equal(windowHeight(5000, 700), 5000);
  assert.equal(windowHeight(5001, 700), 560);
  assert.equal(windowHeight(6000, 3000), 6000);
  assert.equal(windowHeight(6001, 3000), 2400);
});
