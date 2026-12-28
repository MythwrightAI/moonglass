import assert from 'node:assert/strict';
import { test } from 'node:test';
import { filesRefused, filesTaken, wordsRefused, wordsTaken } from '../src/core/sentwhile.ts';

const held = (text: string, start = text.length, end = start) => ({ text, start, end });

test('a box that says just what was sent is emptied once it is taken', () => {
  assert.deepEqual(wordsTaken('hello', held('hello')), held(''));
});

test('what was typed after the sent words stays, without the white space between, the chosen words moved with it', () => {
  assert.deepEqual(wordsTaken('hello', held('hello \n and more', 12, 16)), held('and more', 4, 8));
  assert.deepEqual(wordsTaken('hello', held('hello more', 2)), held('more', 0));
});

test('a box whose sent words were changed is left as it is, and one that sent no words too', () => {
  assert.equal(wordsTaken('hello', held('heXllo and more')), null);
  assert.equal(wordsTaken('hello', held('hell')), null);
  assert.equal(wordsTaken('', held('  newer')), null);
});

test('refused words come back before what was typed since, the caret where it was among the newer letters', () => {
  assert.deepEqual(wordsRefused('hello', held('and more', 5)), held('hello\nand more', 11));
  assert.deepEqual(wordsRefused('hello', held('')), held('hello'));
  assert.equal(wordsRefused('', held('newer')), null);
});

test('only the files sent leave the box, and refused they come back before the newer ones', () => {
  const [a, b, c] = [{ id: 1 }, { id: 2 }, { id: 3 }];
  assert.deepEqual(filesTaken([a, b], [b, c]), [c]);
  assert.deepEqual(filesRefused([a, b], [c]), [a, b, c]);
  assert.deepEqual(filesRefused([a, b], [b, c]), [a, b, c]);
});
