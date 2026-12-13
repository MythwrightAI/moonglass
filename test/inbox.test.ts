import { test } from 'node:test';
import assert from 'node:assert/strict';
import { changeOfKey, changeSaid, heldOrder, inboxStep, readsBySight, seenLong, waitingSaid } from '../src/core/inbox.ts';

test('the inbox holds still while pointed at: what comes waits at its head, what goes stays in its place', () => {
  assert.deepEqual(heldOrder(['a', 'b'], ['c', 'a', 'b'], false), { order: ['c', 'a', 'b'], waiting: [], gone: [] });
  assert.deepEqual(heldOrder(['a', 'b'], ['c', 'b'], true), { order: ['a', 'b'], waiting: ['c'], gone: ['a'] });
});

test('a line is read once it has been in sight a moment', () => {
  const since = new Map([
    ['a', 0],
    ['b', 500],
  ]);
  assert.deepEqual(seenLong(since, 800), ['a']);
  assert.deepEqual(seenLong(since, 1300), ['a', 'b']);
});

test('keys move along the lines and change one: r, s, e and d', () => {
  assert.equal(inboxStep(3, -1, 'j'), 0);
  assert.equal(inboxStep(3, 2, 'ArrowDown'), 2);
  assert.equal(inboxStep(3, 1, 'k'), 0);
  assert.equal(inboxStep(3, 0, 'End'), 2);
  assert.equal(inboxStep(0, 0, 'j'), null);
  assert.equal(inboxStep(3, 0, 'x'), null);
  assert.equal(changeOfKey('r', { read: true }), 'unread');
  assert.equal(changeOfKey('s', { saved: false }), 'save');
  assert.equal(changeOfKey('e', {}), 'away');
  assert.equal(changeOfKey('d', {}), 'done');
  assert.equal(changeOfKey('q', {}), null);
  assert.equal(changeSaid('away', 1), 'A line put away');
  assert.equal(changeSaid('done', 3), '3 lines done');
  assert.equal(waitingSaid(0), '');
  assert.equal(waitingSaid(2), '2 new lines');
});

test('a line is read by sight only while unread and not marked unread by the person', () => {
  assert.equal(readsBySight({ read: false }, false), true);
  assert.equal(readsBySight({}, false), true);
  assert.equal(readsBySight({ read: true }, false), false);
  assert.equal(readsBySight({ read: false }, true), false);
});
