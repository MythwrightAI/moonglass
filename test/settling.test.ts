import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Due } from '../src/core/settling.ts';
import { guessed, largestFirst, paceAfter, SETTLE, sliceOf } from '../src/core/settling.ts';

const layer = (id: string, w: number, h: number): Due => ({ id, w, h });

test('a settle is drawn the largest first, those as large in the order they came', () => {
  const due = [layer('a', 400, 300), layer('b', 2560, 1440), layer('c', 400, 300), layer('d', 1600, 1200)];
  assert.deepEqual(largestFirst(due).map((one) => one.id), ['b', 'd', 'a', 'c']);
});

test('a slice takes as many layers as are guessed to fit in about 8 ms, not a count of them', () => {
  const pace = { fixed: 2, mega: 1 };
  const small = Array.from({ length: 20 }, (_, i) => layer(`s${i}`, 800, 600));
  const { now, left } = sliceOf(small, pace);
  assert.equal(now.length, 12, 'twelve of 0.48 megapixels fit in 6 ms beside the slice’s 2');
  assert.ok(guessed(now, pace) <= SETTLE.budget);
  assert.ok(guessed([...now, left[0]!], pace) > SETTLE.budget);
  assert.equal(left.length, 8);
  assert.equal(sliceOf(small, pace, 4).now.length, 4, 'a smaller budget, fewer');
});

test('a layer larger than the budget alone is drawn by itself, and nothing due is no slice', () => {
  const { now, left } = sliceOf([layer('small', 400, 300), layer('huge', 4096, 2048)]);
  assert.deepEqual(now.map((one) => one.id), ['huge']);
  assert.deepEqual(left.map((one) => one.id), ['small']);
  assert.deepEqual(sliceOf([]), { now: [], left: [] });
});

test('every layer due is drawn once over the slices, whatever their sizes', () => {
  let due = [layer('a', 4096, 2048), ...Array.from({ length: 30 }, (_, i) => layer(`l${i}`, 400 + 37 * i, 300 + 11 * i))];
  const drawn: string[] = [];
  for (let frames = 0; due.length; frames += 1) {
    assert.ok(frames < due.length + 31, 'it ends');
    const { now, left } = sliceOf(due);
    assert.ok(now.length > 0);
    drawn.push(...now.map((one) => one.id));
    due = left;
  }
  assert.equal(new Set(drawn).size, 31);
  assert.equal(drawn.length, 31);
});

test('the guess learns from what slices took, and a slower machine draws fewer a slice', () => {
  const due = Array.from({ length: 20 }, (_, i) => layer(`s${i}`, 800, 600));
  let pace = { fixed: 2, mega: 1 };
  const before = sliceOf(due, pace).now;
  // The slice took twice what was guessed past its fixed cost.
  for (let i = 0; i < 10; i += 1) pace = paceAfter(pace, before, 2 + 2 * (guessed(before, { fixed: 0, mega: 1 })));
  assert.ok(Math.abs(pace.mega - 2) < 0.1, `learned ${pace.mega}`);
  assert.equal(pace.fixed, 2, 'the slice’s own cost is the rung’s');
  assert.ok(sliceOf(due, pace).now.length < before.length);
  assert.deepEqual(paceAfter(pace, [], 50), pace, 'a slice of nothing says nothing');
  assert.deepEqual(paceAfter(pace, before, Number.NaN), pace);
  assert.equal(paceAfter({ fixed: 3, mega: 1 }, before, 1).mega, 0.7, 'a slice quicker than its fixed cost says nothing is cheaper than nothing');
});
