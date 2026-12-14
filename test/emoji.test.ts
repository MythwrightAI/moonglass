import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chosenRecent, EMOJI_SET, emojiFound, gridStep, ownEmoji, reactedSaid, toggled } from '../src/core/emoji.ts';
import type { Reaction } from '../src/core/emoji.ts';

const items = [...EMOJI_SET, ownEmoji('shipit', 'pictures/shipit.png', ['squirrel'])];

test('the set is written with a name for each, and an app adds its own as :name: with its picture', () => {
  assert.ok(EMOJI_SET.length > 100);
  assert.deepEqual(EMOJI_SET[0], { emoji: '👍', name: 'Thumbs up', words: ['thumbs up', 'yes', 'agree', 'like', 'good', 'ok'] });
  assert.equal(new Set(EMOJI_SET.map((one) => one.emoji)).size, EMOJI_SET.length);
  assert.deepEqual(items.at(-1), { emoji: ':shipit:', name: 'shipit', words: ['shipit', 'squirrel'], picture: 'pictures/shipit.png' });
});

test('emoji are found by each word typed, those beginning with it first, then those holding it', () => {
  const found = emojiFound(items, 'heart').map((one) => one.emoji);
  assert.equal(found[0], '❤️');
  assert.ok(found.includes('😍'));
  assert.deepEqual(emojiFound(items, 'thumbs up').map((one) => one.emoji), ['👍']);
  assert.deepEqual(emojiFound(items, ':shipit').map((one) => one.emoji), [':shipit:']);
  assert.deepEqual(emojiFound(items, 'squir').map((one) => one.emoji), [':shipit:']);
  assert.deepEqual(emojiFound(items, '🔥').map((one) => one.emoji), ['🔥']);
  assert.deepEqual(emojiFound(items, 'nothing like this'), []);
});

test('with nothing typed the recent come first, in the order chosen, then the rest', () => {
  const found = emojiFound(items, '', ['🎉', ':shipit:', 'not one']).map((one) => one.emoji);
  assert.deepEqual(found.slice(0, 3), ['🎉', ':shipit:', '👍']);
  assert.equal(found.length, items.length);
  assert.deepEqual(chosenRecent(['🎉', '👍'], '👍'), ['👍', '🎉']);
  assert.equal(chosenRecent(Array.from({ length: 30 }, (_, at) => String(at)), 'x').length, 24);
});

test('the arrows move about a grid and stay at its ends', () => {
  assert.equal(gridStep(0, 'right', 8, 20), 1);
  assert.equal(gridStep(3, 'down', 8, 20), 11);
  assert.equal(gridStep(15, 'down', 8, 20), 15);
  assert.equal(gridStep(3, 'up', 8, 20), 3);
  assert.equal(gridStep(0, 'left', 8, 20), 0);
  assert.equal(gridStep(19, 'right', 8, 20), 19);
  assert.equal(gridStep(9, 'end', 8, 20), 19);
  assert.equal(gridStep(9, 'home', 8, 20), 0);
});

test("a reaction turned on counts the reader in, turned off counts them out, and one no one has left is gone", () => {
  const had: Reaction[] = [{ emoji: '👍', count: 2, who: ['Ana', 'me'], mine: true }, { emoji: '🎉', count: 1, who: ['Ben'], mine: false }];
  assert.deepEqual(toggled(had, '🎉', 'me')[1], { emoji: '🎉', count: 2, who: ['Ben', 'me'], mine: true });
  assert.deepEqual(toggled(had, '👍', 'me')[0], { emoji: '👍', count: 1, who: ['Ana'], mine: false });
  assert.deepEqual(toggled([{ emoji: '👀', count: 1, who: ['me'], mine: true }], '👀', 'me'), []);
  assert.deepEqual(toggled(had, '🔥', 'me').at(-1), { emoji: '🔥', count: 1, who: ['me'], mine: true });
});

test('who reacted is said by name, many as the first three and how many more', () => {
  assert.equal(reactedSaid({ emoji: '👍', count: 2, who: ['Ana', 'Ben'], mine: false }, 'Thumbs up'), 'Ana and Ben reacted with Thumbs up');
  assert.equal(reactedSaid({ emoji: '👍', count: 6, who: ['A', 'B', 'C', 'D', 'E', 'F'], mine: false }, 'Thumbs up'), 'A, B, C and 3 more reacted with Thumbs up');
  assert.equal(reactedSaid({ emoji: '👍', count: 4, who: [], mine: false }, 'Thumbs up'), '4 reacted with Thumbs up');
});
