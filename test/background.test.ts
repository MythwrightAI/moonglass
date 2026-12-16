import { test } from 'node:test';
import assert from 'node:assert/strict';
import { markOf, shareSaid } from '../src/core/background.ts';

const items = [{ id: 'a', name: 'Counting what is kept' }, { id: 'b', name: 'Making small pictures' }];

test('the mark is there while something runs or while it is paused, and gone when neither is', () => {
  assert.deepEqual(markOf(items.slice(0, 1), 'on'), { shown: true, running: true, said: 'Counting what is kept' });
  assert.deepEqual(markOf(items, 'quiet'), { shown: true, running: true, said: '2 things running' });
  assert.deepEqual(markOf([], 'paused'), { shown: true, running: false, said: 'Background work paused' });
  assert.equal(markOf(items, 'paused').running, false, 'what was running as it was paused is not running');
  assert.equal(markOf([], 'on').shown, false);
  assert.equal(markOf([], 'quiet').shown, false);
});

test('a share of the computer is said in whole hundredths, and a little of it is never said as none', () => {
  assert.deepEqual([0.001, 0.004, 0.084, 0.5, 1.7].map(shareSaid), ['under 1%', 'under 1%', '8%', '50%', '100%'].map((one) => `${one} of the computer`));
});
