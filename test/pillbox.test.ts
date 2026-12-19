import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pillAdded, pillMaking, pillMoved, pillsBegun, pillsChosen, pillsMatching, pillsOffered, pillsTyped, pillToggled } from '../src/core/pillbox.ts';

const columns = pillsBegun(['Backlog', 'Ready', 'Doing', 'Done']);

test('what is chosen comes first in its order, and what else there is after it', () => {
  assert.deepEqual(pillsBegun(['b', 'a'], ['a', 'c']), { options: ['b', 'a', 'c'], chosen: ['b', 'a'] });
  assert.deepEqual(pillsChosen(columns), ['Backlog', 'Ready', 'Doing', 'Done']);
});

test('one let go is kept as an option, and chosen again in its place', () => {
  const without = pillToggled(columns, 'Ready');
  assert.deepEqual(pillsChosen(without), ['Backlog', 'Doing', 'Done']);
  assert.deepEqual(without.options, columns.options);
  assert.deepEqual(pillsChosen(pillToggled(without, 'Ready')), ['Backlog', 'Ready', 'Doing', 'Done']);
});

test('a word typed that is no option is offered to be made, and made after the rest, chosen', () => {
  assert.equal(pillMaking(columns, ' Review '), 'Review');
  assert.equal(pillMaking(columns, 'Ready'), null);
  assert.equal(pillMaking(columns, '  '), null);
  assert.deepEqual(pillsChosen(pillAdded(columns, 'Review')), ['Backlog', 'Ready', 'Doing', 'Done', 'Review']);
  assert.deepEqual(pillAdded(columns, 'Ready'), columns);
  assert.deepEqual(pillsChosen(pillAdded(pillToggled(columns, 'Ready'), 'Ready')), ['Backlog', 'Ready', 'Doing', 'Done']);
});

test('what stands typed is chosen as it is written: the option of that name in any case, one made where the box makes them, else none (moonglass-230)', () => {
  const ready = pillToggled(columns, 'Ready');
  assert.deepEqual(pillsChosen(pillsTyped(ready, ' ready ', false)!), ['Backlog', 'Ready', 'Doing', 'Done'], 'in any case');
  assert.equal(pillsTyped(columns, 'Ready', false), columns, 'one chosen already is not let go, as a press on it would');
  assert.equal(pillsTyped(columns, 'Do', false), null, 'never one that only holds the words');
  assert.deepEqual(pillsChosen(pillsTyped(columns, 'Do', true)!), ['Backlog', 'Ready', 'Doing', 'Done', 'Do']);
});

test('moving an option moves what is chosen with it', () => {
  assert.deepEqual(pillsChosen(pillMoved(columns, 3, 1)), ['Backlog', 'Done', 'Ready', 'Doing']);
  assert.deepEqual(pillsChosen(pillMoved(columns, 0, 9)), ['Ready', 'Doing', 'Done', 'Backlog']);
  assert.deepEqual(pillMoved(columns, 2, 2), columns);
  assert.deepEqual(pillMoved(columns, 7, 0), columns);
});

test('typing narrows the options by what they hold, in any case', () => {
  assert.deepEqual(pillsMatching(columns, 'do'), ['Doing', 'Done']);
  assert.deepEqual(pillsMatching(columns, ''), columns.options);
});

test('the options offered anew keep what was chosen and the order', () => {
  const was = pillToggled(columns, 'Doing');
  assert.deepEqual(pillsOffered(was, ['Done', 'Ready', 'Shipped']), { options: ['Backlog', 'Ready', 'Done', 'Shipped'], chosen: ['Backlog', 'Ready', 'Done'] });
});
