import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countSaid, heardSaid, paragraphsOf, placeOf, readNow } from '../src/core/commented.ts';

const said = (...who: string[]) => who.map((one, at) => ({ id: `${at}`, who: one, text: 'x' }));

test('one comment says who it is by, and several who spoke last', () => {
  assert.deepEqual(countSaid(said('Ada'), 'Lin'), { count: '1 comment', who: ' by Ada' });
  assert.deepEqual(countSaid(said('Lin', 'Ada'), 'Lin'), { count: '2 comments', who: ', the last by Ada' });
});

test('the reader’s own is said as theirs, and one that names nobody says no name', () => {
  assert.deepEqual(countSaid(said('Ada'), 'Ada'), { count: '1 comment', who: ' by you' });
  assert.deepEqual(countSaid(said('Lin', 'Ada'), 'Ada'), { count: '2 comments', who: ', the last by you' });
  assert.deepEqual(countSaid(said(''), 'Ada'), { count: '1 comment', who: '' });
});

test('a folded line is heard as one sentence, a resolved one saying so first', () => {
  assert.equal(heardSaid('the net', said('Lin', 'Ada'), 'Lin', false), '“the net”: 2 comments, the last by Ada');
  assert.equal(heardSaid('the net', said('Ada'), 'Lin', true), 'Resolved: “the net”: 1 comment by Ada');
  assert.equal(heardSaid('one line\nand another', said('Ada'), 'Lin', false), '“one line and another”: 1 comment by Ada');
});

test('a quote of more than a hundred letters is heard cut at a word', () => {
  const quote = 'seven words of the same size here '.repeat(10).trim();
  const heard = heardSaid(quote, said('Ada'), 'Lin', false);
  const cut = heard.slice(1, heard.indexOf('…”'));
  assert.ok(cut.length <= 100 && cut.length > 80 && quote.startsWith(`${cut} `), cut);
});

test('a thread stands under the innermost item or note round its last words, else under the block of the page', () => {
  // The elements from the last words' own up to the page, the page's block last.
  assert.equal(placeOf(['STRONG', 'P', 'LI', 'UL', 'LI', 'UL']), 2);
  assert.equal(placeOf(['P', 'BLOCKQUOTE']), 1);
  assert.equal(placeOf(['TD', 'TR', 'TBODY', 'TABLE', 'DIV']), 4);
  assert.equal(placeOf([]), -1);
});

test('a plain text’s paragraphs are its lines that say something, each with where its first and last letters are', () => {
  const text = 'Kale.\n\n  Beans \n \nLeeks.\r\nx\n';
  const all = paragraphsOf(text);
  assert.deepEqual(all.words, ['Kale.', 'Beans', 'Leeks.', 'x']);
  assert.deepEqual(all.words.map((_, at) => text.slice(all.first[at], all.last[at]! + 1)), all.words);
  assert.deepEqual(paragraphsOf('No line break'), { words: ['No line break'], first: [0], last: [12] });
  assert.deepEqual(paragraphsOf(' \n\n'), { words: [], first: [], last: [] });
  assert.deepEqual(paragraphsOf(''), { words: [], first: [], last: [] });
});

const PAGE = ['Beds', 'The kale is netted.', 'The beans are watered at dusk.', 'A line on the fence.', 'The hose is coiled.'];
const now = (after: string[], at = 2) => readNow(PAGE, after, at);

test('the block read is found by its words, whatever was put in or taken away round it', () => {
  assert.deepEqual(now(['Frost.', ...PAGE]), { at: 3, gone: false });
  assert.deepEqual(now(PAGE.slice(1)), { at: 1, gone: false });
  assert.deepEqual(now(PAGE), { at: 2, gone: false });
  assert.deepEqual(now([...PAGE, 'More.']), { at: 2, gone: false });
});

test('of two blocks with the same words it is the one the comparison pairs', () => {
  const twice = ['Water it.', 'Beds', 'Water it.'];
  assert.deepEqual(readNow(twice, ['Frost.', ...twice], 2), { at: 3, gone: false });
  assert.deepEqual(readNow(twice, ['Frost.', ...twice], 0), { at: 1, gone: false });
});

test('a block moved elsewhere is still the one read', () => {
  assert.deepEqual(now(['The beans are watered at dusk.', 'Beds', 'The kale is netted.', 'A line on the fence.', 'The hose is coiled.']), { at: 0, gone: false });
});

test('changed words are the block that stands between the same neighbours, also with one put in beside it', () => {
  const changed = 'The beans are watered at dusk and at dawn.';
  assert.deepEqual(now([...PAGE.slice(0, 2), changed, ...PAGE.slice(3)]), { at: 2, gone: false });
  assert.deepEqual(now([...PAGE.slice(0, 2), 'Frost is due.', changed, ...PAGE.slice(3)]), { at: 3, gone: false });
  assert.deepEqual(now([...PAGE.slice(0, 2), 'Nothing of it is left here', ...PAGE.slice(3)]), { at: 2, gone: false });
});

test('a block taken away gives its place to the one after it, and the last to the one before', () => {
  assert.deepEqual(now([...PAGE.slice(0, 2), ...PAGE.slice(3)]), { at: 2, gone: true });
  assert.deepEqual(readNow(PAGE, PAGE.slice(0, 4), 4), { at: 3, gone: true });
});

test('with all the words changed the block in the same place is taken, and an empty page has none', () => {
  assert.deepEqual(now(['a', 'b', 'c', 'd', 'e']), { at: 2, gone: false });
  assert.deepEqual(now([]), { at: -1, gone: true });
  // Written again from nothing: no block of it was read.
  assert.deepEqual(readNow([], PAGE, 2), { at: -1, gone: true });
});

test('a page of 2,000 blocks, changed all over, is answered quickly', () => {
  const many = Array.from({ length: 2000 }, (_, n) => `Block ${n} of the page.`);
  const start = performance.now();
  assert.deepEqual(readNow(many, ['Frost.', ...many], 1500), { at: 1501, gone: false });
  assert.deepEqual(readNow(many, many.map((one) => `${one} Again.`), 1500), { at: 1500, gone: false });
  assert.ok(performance.now() - start < 500, `${(performance.now() - start).toFixed(0)} ms`);
});
