import { test } from 'node:test';
import assert from 'node:assert/strict';
import { numberRead, numberStep } from '../src/core/numberbox.ts';

const threads = { min: 1, max: 64 };
const why = (text: string, limits = threads as object, unit?: string) => (numberRead(text, limits, unit) as { problem?: string }).problem;

test('what is typed is a number within its limits, or what is wrong is said in a sentence', () => {
  assert.deepEqual(numberRead('12', threads), { value: 12 });
  assert.equal(why('65'), 'Between 1 and 64.');
  assert.equal(why('0', { min: 1 }), '1 is the least.');
  assert.equal(why('90', { max: 80 }, '°C'), '80 °C is the most.');
  assert.equal(why('twelve'), '“twelve” is not a number.');
  assert.equal(why('1.5'), 'A whole number.');
  assert.equal(why('0.3', { step: 0.25 }), 'In steps of 0.25.');
  assert.deepEqual(numberRead('', threads), { value: null });
});

test('digits may be grouped and the unit written after them', () => {
  assert.deepEqual(numberRead('12,500 steps', { max: 20000 }, 'steps'), { value: 12500 });
  assert.deepEqual(numberRead('1 000 000'), { value: 1000000 });
  assert.equal(why('1,5', {}), '“1,5” is not a number.');
  assert.deepEqual(numberRead('−3', { min: -5 }), { value: -3 });
  assert.deepEqual(numberRead('.5', { step: 0.1 }), { value: 0.5 });
});

test('a step lands on a step, stops at the limits, and leaves no dust', () => {
  assert.equal(numberStep(1, -1, false, threads), 1);
  assert.equal(numberStep(60, 1, true, threads), 64);
  assert.equal(numberStep(0.1, 1, false, { step: 0.2, min: 0.1 }), 0.3);
  assert.equal(numberStep(2.5, 1), 3);
  assert.equal(numberStep(2.5, -1), 2);
  assert.equal(numberStep(null, 1, false, { min: 4 }), 4);
});
