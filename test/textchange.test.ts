import assert from 'node:assert/strict';
import { test } from 'node:test';
import { withRoom } from '../src/core/code.ts';
import { changedPart, selectionAfter } from '../src/core/textchange.ts';

test('A caret follows the same text, stays before an insertion at it, and lands after a replacement covering it', () => {
  for (const [was, now, at, expected] of [
    ['abcd', 'xyabcd', 2, 4], ['abcd', 'bcd', 2, 1], ['abcd', 'abcXd', 2, 2],
    ['abcd', 'abXd', 2, 2], ['abcd', 'abXcd', 2, 2], ['abcd', 'aXYZd', 2, 4],
    ['abcd', 'ad', 2, 1], ['abcd', 'x', 2, 1], ['abcd', '', 3, 0], ['', 'abc', 0, 0],
    ['', '', 0, 0], ['abc', 'abc', 2, 2], ['a', 'ab', 1, 1],
  ] as const) {
    assert.deepEqual(selectionAfter(was, now, at, at, 'none'), { start: expected, end: expected, direction: 'none' }, was + ' → ' + now);
  }
});

test('Each end of a selection follows the change independently, keeping its direction', () => {
  for (const direction of ['forward', 'backward'] as const) {
    for (const [now, start, end] of [
      ['!abcdef', 3, 5], ['bcdef', 1, 3], ['abcdef!', 2, 4], ['abc!def', 2, 5],
      ['aXdef', 2, 3], ['abcXYZf', 2, 6], ['aXYZf', 4, 4], ['abef', 2, 2], ['', 0, 0],
    ] as const) assert.deepEqual(selectionAfter('abcdef', now, 2, 4, direction), { start, end, direction }, now);
  }
});

test('The shared head and tail never take half a letter, nor does a mapped endpoint', () => {
  assert.deepEqual(changedPart('a😀b', 'a😄b'), { from: 1, to: 3, text: '😄' });
  assert.deepEqual(changedPart('a😀b', 'a🨀b'), { from: 1, to: 3, text: '🨀' });
  assert.deepEqual(selectionAfter('a😀b', 'a😄b', 2, 2, 'forward'), { start: 3, end: 3, direction: 'forward' });
  assert.deepEqual(selectionAfter('a😀b', '!a😀b', 1, 3, 'backward'), { start: 2, end: 4, direction: 'backward' });
  assert.deepEqual(selectionAfter('a😀b', 'a😀b!', 2, 2, 'none'), { start: 1, end: 1, direction: 'none' });
});

test('A selection down in the empty lines stays in the same room below the code', () => {
  assert.deepEqual(selectionAfter(withRoom('ab', 5), withRoom('longer', 5), 4, 6, 'backward'), { start: 8, end: 10, direction: 'backward' });
});
