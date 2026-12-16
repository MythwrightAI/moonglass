import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Said } from '../src/core/comments.ts';
import { anchorNow, anchorOf, filesRefused, folded, foldSaid, marginTops, mentionsIn, NO_FILES, strangersIn, stretchesOf } from '../src/core/comments.ts';

const text = 'The body line paints every car twice. The paint line dries them overnight.';

test('words chosen either way round make an anchor, trimmed of spaces; nothing chosen makes none', () => {
  assert.deepEqual(anchorOf(text, 13, 3), { start: 4, end: 13, quote: 'body line' });
  assert.deepEqual(anchorOf(text, 3, 4), null);
  assert.deepEqual(anchorOf(text, 50, 50), null);
});

test('an anchor is found again where its words moved, the nearest where they are said twice, or is gone', () => {
  const anchor = anchorOf(text, 42, 52)!;
  assert.equal(anchor.quote, 'paint line');
  const moved = `Note. ${text}`;
  assert.deepEqual(anchorNow(moved, anchor), { start: 48, end: 58, quote: 'paint line' });
  const twice = 'paint line, then the paint line again';
  assert.deepEqual(anchorNow(twice, { start: 19, end: 29, quote: 'paint line' }), { start: 21, end: 31, quote: 'paint line' });
  assert.equal(anchorNow('Nothing here.', anchor), null);
});

test('the text is cut where threads’ words begin and end, each stretch knowing its threads, overlaps too', () => {
  const stretches = stretchesOf('abcdefgh', [
    { id: 'one', anchor: { start: 1, end: 5, quote: 'bcde' } },
    { id: 'two', anchor: { start: 3, end: 7, quote: 'defg' } },
  ]);
  assert.deepEqual(stretches.map((one) => [one.text, one.threads]), [['a', []], ['bc', ['one']], ['de', ['one', 'two']], ['fg', ['two']], ['h', []]]);
});

test('past three, a thread shows the first and the last two comments, the rest folded and counted', () => {
  const said = (n: number): Said[] => Array.from({ length: n }, (_, i) => ({ id: `c${i}`, who: 'Ada', text: `${i}` }));
  assert.equal(folded(said(3)).folded, 0);
  const many = folded(said(7));
  assert.deepEqual(many.shown.map((one) => one.text), ['0', '5', '6']);
  assert.equal(many.folded, 4);
  assert.equal(many.after, 1);
  assert.equal(folded(said(7), true).shown.length, 7);
  assert.equal(foldSaid(1), 'Show 1 more reply');
  assert.equal(foldSaid(4), 'Show 4 more replies');
});

test('an @ name of someone known is a mention, any other @ word is words; strangers are found for a refusal', () => {
  const people = ['Ada', 'Lin', 'Planner'];
  assert.deepEqual(mentionsIn('@ada, can you and @Planner look? mail@ada.io (@Zed)', people), [
    { mention: 'Ada' },
    { text: ', can you and ' },
    { mention: 'Planner' },
    { text: ' look? mail@ada.io (@Zed)' },
  ]);
  assert.deepEqual(strangersIn('@Ada and @Zed and @zed', people), ['Zed', 'zed']);
});

test('threads stand beside their words in the margin, none covering another; the one chosen at its words', () => {
  const threads = [
    { id: 'a', y: 0, height: 100 },
    { id: 'b', y: 40, height: 100 },
    { id: 'c', y: 300, height: 60 },
  ];
  assert.deepEqual([...marginTops(threads)], [['a', 0], ['b', 108], ['c', 300]]);
  assert.deepEqual([...marginTops([{ id: 'a', y: -20, height: 10 }])], [['a', 0]], 'never above the margin’s top');
  assert.deepEqual([...marginTops(threads, 'b', 8, -100)], [['b', 40], ['c', 300], ['a', -68]], 'b at its words, a pushed up above it');
  assert.deepEqual([...marginTops(threads, 'b')], [['a', 0], ['b', 108], ['c', 300]], 'never above the margin: from the top down, b as near its words as that lets it');
});

test('files are refused in a sentence where the source takes none, in its own words where it has them', () => {
  assert.equal(filesRefused({ takesFiles: true }), undefined);
  assert.equal(filesRefused({}), NO_FILES);
  assert.equal(filesRefused({ noFiles: 'Put pictures on the card.' }), 'Put pictures on the card.');
});
