import { test } from 'node:test';
import assert from 'node:assert/strict';
import { totalName, totalOf, totalSaid, totalsFor } from '../src/core/totals.ts';
import type { Field } from '../src/core/windowed.ts';

const number: Field = { id: 'n', name: 'Count', kind: 'number' };
const date: Field = { id: 'd', name: 'Due', kind: 'date' };

test('a column is offered the totals its kind has', () => {
  assert.deepEqual(totalsFor(number), ['sum', 'average', 'least', 'most', 'filled', 'empty']);
  assert.deepEqual(totalsFor(date).map((one) => totalName(one, date)), ['Earliest', 'Latest', 'Filled in', 'Empty']);
  assert.deepEqual(totalsFor({ id: 'c', name: 'Done', kind: 'checkbox' }), ['ticked']);
  assert.ok(!totalsFor({ id: 't', name: 'Name' }).includes('sum'));
});

test('a sum has no dust of its adding left on it, and leaves the empty cells out', () => {
  assert.equal(totalOf('sum', [0.1, 0.2, null, '', undefined]), 0.3);
  assert.equal(totalOf('sum', [1.25, 2]), 3.25);
  assert.equal(totalOf('average', [1, 2, 2, null]), 1.67);
  assert.equal(totalOf('filled', [0, null, '', 'a']), 2);
  assert.equal(totalOf('empty', [0, null, '', 'a']), 2);
});

test('the least and the most are numbers by their size and dates by their day', () => {
  assert.deepEqual([totalOf('least', [10, 9, 100]), totalOf('most', [10, 9, 100])], [9, 100]);
  assert.deepEqual([totalOf('least', ['2026-10-02', '2026-09-30', null]), totalOf('most', ['2026-10-02', '2026-09-30', null])], ['2026-09-30', '2026-10-02']);
});

test('what is said: a number grouped, how many are ticked of how many, and a dash where there is nothing', () => {
  assert.equal(totalSaid('sum', number, [1200, 34]), '1,234');
  assert.equal(totalSaid('ticked', { id: 'c', name: 'Done', kind: 'checkbox' }, [true, false, null]), '1 of 3');
  assert.equal(totalSaid('average', number, [null]), '–');
  assert.equal(totalSaid('different', { id: 't', name: 'Name' }, ['a', 'b', 'a']), '2');
});

test('an app names a figure in its own words, the kit\'s words where it names none (gap 308)', () => {
  assert.equal(totalName('filled', number, { filled: 'Filled', average: 'Mean' }), 'Filled');
  assert.equal(totalName('average', number, { filled: 'Filled', average: 'Mean' }), 'Mean');
  assert.equal(totalName('sum', number, { filled: 'Filled' }), 'Sum');
  assert.equal(totalName('least', date, { filled: 'Filled' }), 'Earliest');
  assert.equal(totalName('least', date, { least: 'First' }), 'First');
});
