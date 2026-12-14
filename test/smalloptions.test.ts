import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countSaid, foundPieces } from '../src/core/board.ts';
import { capsOf } from '../src/core/commands.ts';

test('a card\'s words are cut where each word of a search is found, case aside, and put together are the words as they were', () => {
  const pieces = foundPieces('Write a README for the shop', 'readme SHOP');
  assert.deepEqual(pieces, [
    { text: 'Write a ', found: false },
    { text: 'README', found: true },
    { text: ' for the ', found: false },
    { text: 'shop', found: true },
  ]);
  assert.equal(pieces.map((one) => one.text).join(''), 'Write a README for the shop');
  assert.deepEqual(foundPieces('Lay the shelves', ''), [{ text: 'Lay the shelves', found: false }]);
  assert.deepEqual(foundPieces('Lay the shelves', '@ana'), [{ text: 'Lay the shelves', found: false }]);
});

test('a column\'s count says how many of how many while a search hides some, its limit after', () => {
  assert.equal(countSaid(2, 2), '2');
  assert.equal(countSaid(0, 2, undefined, true), '0 of 2');
  assert.equal(countSaid(2, 2, undefined, true), '2');
  assert.equal(countSaid(1, 3, 4, true), '1 of 3 / 4');
  assert.equal(countSaid(3, 3, 4), '3 / 4');
});

test('keys are caps a key, presses apart at spaces, a + key kept whole', () => {
  assert.deepEqual(capsOf('Ctrl+Shift+P'), [['Ctrl', 'Shift', 'P']]);
  assert.deepEqual(capsOf('G H'), [['G'], ['H']]);
  assert.deepEqual(capsOf('Ctrl++'), [['Ctrl', '+']]);
  assert.deepEqual(capsOf('+'), [['+']]);
});
