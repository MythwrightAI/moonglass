import assert from 'node:assert/strict';
import { test } from 'node:test';
import { withRoom } from '../src/core/code.ts';
import { answeredSent, changedPart, heardValue, selectionAfter, sending, sentLast, type Sending } from '../src/core/textchange.ts';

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

const ask = (list: Sending | null, holds: string, value: string) => sending(list, holds, value);
const hear = (list: Sending | null, value: string) => heardValue(list, value);

test('A value the box sent, or the one from before, is its own news; any other is somebody else’s and empties the list', () => {
  const [b] = ask(null, 'A', 'B');
  const [c] = ask(b, 'A', 'C');
  for (const value of ['A', 'B', 'C']) assert.equal(hear(c, value).own, true, value);
  assert.deepEqual(hear(c, 'X'), { own: false, list: null });
  assert.deepEqual(hear(null, 'A'), { own: false, list: null });
});

test('What was sent last is what was last asked and not refused, or what the app says where nothing is on the list', () => {
  assert.equal(sentLast(null, 'A'), 'A');
  const [b] = ask(null, 'A', 'B');
  assert.equal(sentLast(b, 'A'), 'B');
  const [a, second] = ask(b, 'A', 'A');
  assert.equal(sentLast(a, 'A'), 'A');
  assert.equal(sentLast(answeredSent(a, second, true, 'A'), 'A'), 'B');
});

test('A change answered and seen is off the list, in either order, so an undo to the value before shows', () => {
  const [list, b] = ask(null, 'A', 'B');
  assert.equal(answeredSent(hear(list, 'B').list, b, false, 'B'), null);
  assert.equal(hear(answeredSent(list, b, false, 'A'), 'B').list, null);
});

test('A newer change done waits for the older one, whose late news is still the box’s own', () => {
  const [one, b] = ask(null, 'A', 'B');
  const [two, c] = ask(one, 'A', 'C');
  let list = answeredSent(two, b, false, 'A');
  list = answeredSent(hear(list, 'C').list, c, false, 'C');
  assert.equal(sentLast(list, 'C'), 'C');
  assert.deepEqual(hear(list, 'B'), { own: true, list: null });
});

test('Once an older change is off the list, its value is the one from before the newer', () => {
  const [one, b] = ask(null, 'A', 'B');
  const [two] = ask(one, 'A', 'C');
  const list = hear(answeredSent(hear(two, 'B').list, b, false, 'B'), 'C').list;
  assert.equal(hear(list, 'B').own, true);
  assert.equal(hear(list, 'A').own, false);
});

test('A refused change is off at once if its value never came, and once the value has gone back if it did', () => {
  const [list, b] = ask(null, 'A', 'B');
  assert.equal(answeredSent(list, b, true, 'A'), null);
  const come = hear(list, 'B').list;
  const refused = answeredSent(come, b, true, 'B');
  assert.equal(sentLast(refused, 'B'), 'A');
  assert.deepEqual(hear(refused, 'A'), { own: true, list: null });
  const back = hear(come, 'A').list;
  assert.equal(answeredSent(back, b, true, 'A'), null);
});

test('An answer for a change no longer on the list changes nothing', () => {
  const [, b] = ask(null, 'A', 'B');
  assert.equal(answeredSent(null, b, false, 'A'), null);
  const [other] = ask(null, 'X', 'Y');
  assert.equal(answeredSent(other, b, true, 'X'), other);
});
