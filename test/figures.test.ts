import { test } from 'node:test';
import assert from 'node:assert/strict';
import { headGroups, sharesOf } from '../src/core/figures.ts';

test('heads are grouped over the runs of columns of one group, an empty head over the rest', () => {
  assert.deepEqual(headGroups([undefined, 'a', 'a', 'a', 'b', 'b']), [
    { name: '', from: 0, span: 1 },
    { name: 'a', from: 1, span: 3 },
    { name: 'b', from: 4, span: 2 },
  ]);
  assert.deepEqual(headGroups([undefined, undefined]), [
    { name: '', from: 0, span: 1 },
    { name: '', from: 1, span: 1 },
  ]);
});

test('each value is its share of the most in its column; words and nothing have none', () => {
  assert.deepEqual(sharesOf([247, 106, 'none', null, 0]), [1, 106 / 247, null, null, 0]);
  assert.deepEqual(sharesOf([0, 0]), [null, null]);
});
