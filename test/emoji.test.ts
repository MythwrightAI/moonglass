import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chosenRecent, colonTyping, EMOJI_SET, emojiFound, gridStep, groupedStep, ownEmoji, putEmoji, reactedSaid, shortcodeFound, shortcodeOf, shortcodeWhole, toggled } from '../src/core/emoji.ts';
import type { Reaction } from '../src/core/emoji.ts';

const items = [...EMOJI_SET, ownEmoji('shipit', 'pictures/shipit.png', ['squirrel'])];

test('the set is written with a name for each, and an app adds its own as :name: with its picture', () => {
  assert.equal(EMOJI_SET.length, 342, 'the 322 Mythwright’s classic client offers, then twenty of the kit’s own (moonglass-203)');
  assert.equal(EMOJI_SET[321]!.name, 'Black flag', 'the classic’s list ends where it did');
  assert.equal(EMOJI_SET.slice(322).map((one) => one.emoji).join(' '), '🤨 😐 😶 🙄 😏 😯 😲 😪 😓 😤 😠 🤩 🥲 👈 👇 🛑 🚨 🔕 🙉 🙊');
  assert.deepEqual(EMOJI_SET[0], { emoji: '📄', name: 'Page', words: ['page', 'document', 'file', 'paper'] });
  assert.deepEqual(EMOJI_SET.slice(1, 4).map((one) => one.name), ['Blue book', 'Green book', 'Red book'], 'in its order');
  assert.equal(new Set(EMOJI_SET.map((one) => shortcodeOf(one))).size, EMOJI_SET.length, 'each typed by a name of its own');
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
  assert.deepEqual(found.slice(0, 3), ['🎉', ':shipit:', '📄']);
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
  assert.equal(reactedSaid({ emoji: '👍', count: 2, who: ['Ana', 'Ben'], mine: false }, '👍'), 'Ana and Ben reacted 👍');
  assert.equal(reactedSaid({ emoji: '👍', count: 6, who: ['A', 'B', 'C', 'D', 'E', 'F'], mine: false }, '👍'), 'A, B, C and 3 more reacted 👍');
  assert.equal(reactedSaid({ emoji: '👍', count: 4, who: [], mine: false }, '👍'), '4 reacted 👍');
});

test('the reader is said as You, and first', () => {
  assert.equal(reactedSaid({ emoji: '👀', count: 2, who: ['Ben', 'Ana'], mine: true }, '👀', 'Ana'), 'You and Ben reacted 👀');
  assert.equal(reactedSaid({ emoji: '👀', count: 1, who: ['Ana'], mine: true }, '👀', 'Ana'), 'You reacted 👀');
  assert.equal(reactedSaid({ emoji: '👀', count: 5, who: ['A', 'B', 'C', 'D', 'Ana'], mine: true }, '👀', 'Ana'), 'You, A, B and 2 more reacted 👀', 'never among those only counted');
  assert.equal(reactedSaid({ emoji: ':shipit:', count: 1, who: ['Ben'], mine: false }, ':shipit:', 'Ana'), 'Ben reacted :shipit:');
});

test('a name after a colon at a word\'s start, two letters at least, is a shortcode being typed', () => {
  assert.deepEqual(colonTyping('hi :thu', 7), { from: 3, typed: 'thu' });
  assert.equal(colonTyping('hi :t', 5), null);
  assert.equal(colonTyping('at 10:30', 8), null);
  assert.deepEqual(colonTyping(':Eyes', 5), { from: 0, typed: 'eyes' });
});

test("a shortcode finds the app's own by its name first, then the kit's by their words, each called by its first words", () => {
  const items = [ownEmoji('thunder', 'https://example.test/thunder.png'), ...EMOJI_SET];
  const found = shortcodeFound(items, 'thu');
  assert.equal(found[0]!.name, 'thunder');
  assert.equal(shortcodeOf(found[1]!), 'thumbs_up');
  assert.ok(found.length <= 8);
});

test('a name typed whole finds the one called that first, before those it is only a word of', () => {
  assert.equal(emojiFound(EMOJI_SET, 'eyes')[0]!.emoji, '👀');
  assert.equal(emojiFound(EMOJI_SET, 'star')[0]!.emoji, '⭐');
  assert.equal(shortcodeFound(EMOJI_SET, 'eyes')[0]!.emoji, '👀');
});

test('a whole shortcode is its emoji where one is called exactly that; an app\'s own stays as it was typed', () => {
  const items = [ownEmoji('party', 'https://example.test/p.png'), ...EMOJI_SET];
  assert.deepEqual(shortcodeWhole(items, 'so :eyes:', 9), { from: 3, emoji: '👀' });
  assert.deepEqual(shortcodeWhole(items, ':thumbs_up:', 11), { from: 0, emoji: '👍' });
  assert.equal(shortcodeWhole(items, ':party:', 7), null);
  assert.equal(shortcodeWhole(items, ':nothing_here:', 14), null);
});

test('an emoji put for a shortcode takes its place with a space after it, unless one follows', () => {
  assert.deepEqual(putEmoji('hi :thu', 7, 3, '👍'), { text: 'hi 👍 ', caret: 3 + '👍 '.length });
  assert.deepEqual(putEmoji('hi :thu there', 7, 3, '👍'), { text: 'hi 👍 there', caret: 3 + '👍'.length });
});

test('the arrows move about a grid of groups, each beginning its own row, across from one group into the next', () => {
  // Three of the app's own on a row of their own, then twenty under Emoji: 0 1 2 | 3 … 10 | 11 … 18 | 19 … 22.
  const sizes = [3, 20];
  assert.equal(groupedStep(1, 'down', 8, sizes), 4);
  assert.equal(groupedStep(4, 'up', 8, sizes), 1);
  assert.equal(groupedStep(9, 'up', 8, sizes), 2);
  assert.equal(groupedStep(1, 'up', 8, sizes), null);
  assert.equal(groupedStep(2, 'right', 8, sizes), 3);
  assert.equal(groupedStep(3, 'left', 8, sizes), 2);
  assert.equal(groupedStep(14, 'down', 8, sizes), 22);
  assert.equal(groupedStep(22, 'down', 8, sizes), 22);
  assert.equal(groupedStep(5, 'end', 8, sizes), 22);
  assert.equal(groupedStep(5, 'home', 8, sizes), 0);
  // No own emoji: a grid of one group, ↑ from its first row leaving it.
  assert.equal(groupedStep(3, 'down', 8, [0, 20]), 11);
  assert.equal(groupedStep(3, 'up', 8, [0, 20]), null);
});
