// node --test work.test.ts

import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Kept } from '__KIT__/src/core/kept.ts';
import { isLow, itemsRead, Work } from './work.ts';

/** A store in memory, in place of the browser's. */
function store(): Kept {
  const held = new Map<string, string>();
  return { read: (key) => held.get(key) ?? null, write: (key, value) => void held.set(key, value), lasting: true };
}

test('what is made is there the next time', () => {
  const kept = store();
  const work = new Work(kept);
  work.add();
  work.set(work.chosen!, { name: 'Tape', count: 3 });
  assert.equal(new Work(kept).items.at(-1)?.name, 'Tape');
});

test('what was removed comes back by Undo, and goes again by Redo', () => {
  const work = new Work(store());
  work.remove('bolts');
  assert.ok(work.undo() && work.items.some((one) => one.id === 'bolts'));
  assert.ok(work.undo(false) && !work.items.some((one) => one.id === 'bolts'));
  assert.ok(!work.undo(false));
});

test('fewer than the least is low, and as many as the least is not', () => {
  assert.deepEqual([9, 10].map((count) => isLow({ id: 'a', name: 'a', count, least: 10 })), [true, false]);
});

test('a text that is no list of items is refused in a sentence, and what was there stands', () => {
  assert.match(String(itemsRead('{')), /^That is no list of items/);
  const kept = store();
  kept.write('__name__.items', 'spoiled');
  assert.equal(new Work(kept).items.length, 3);
});
