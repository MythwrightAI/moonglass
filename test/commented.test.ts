import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countSaid, heardSaid, placeOf } from '../src/core/commented.ts';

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
