import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { TextBlock } from '../src/core/quoted.ts';
import { headingsAfter, quoteAnchorOf, quoteFound, spaced } from '../src/core/quoted.ts';

const page: TextBlock[] = [
  { text: 'The body line', under: [] },
  { text: 'Stations', under: ['The body line'] },
  { text: 'A car waits at the end of a station.', under: ['The body line', 'Stations'] },
  { text: 'Pace', under: ['The body line'] },
  { text: 'A car waits at the end of the day.', under: ['The body line', 'Pace'] },
  { text: 'One car every seven minutes.', under: ['The body line', 'Pace'] },
];

test('a quote with the words either side as they were is found there, under the same headings first', () => {
  const anchor = { quote: 'A car waits', after: ' at the end of the day', under: ['The body line', 'Pace'] };
  assert.deepEqual(quoteFound(anchor, page), { block: 4, from: 0, to: 11, how: 'exact' });
  // Neighbours that match both places: the one under the same headings.
  assert.deepEqual(quoteFound({ quote: 'A car waits', after: ' at the end', under: ['The body line', 'Stations'] }, page), { block: 2, from: 0, to: 11, how: 'exact' });
});

test('words whose neighbours changed are found under the same headings, then anywhere, the most alike first', () => {
  assert.deepEqual(quoteFound({ quote: 'A car waits', after: ' quietly', under: ['The body line', 'Pace'] }, page), { block: 4, from: 0, to: 11, how: 'heading' });
  assert.deepEqual(quoteFound({ quote: 'seven minutes', before: 'every ', under: ['Moved'] }, page), { block: 5, from: 14, to: 27, how: 'exact' });
  assert.deepEqual(quoteFound({ quote: 'seven minutes', before: 'every sixty ', under: ['Moved'] }, page), { block: 5, from: 14, to: 27, how: 'anywhere' });
});

test('words no longer on the page are found nowhere, and space of any kind is one space', () => {
  assert.equal(quoteFound({ quote: 'painted shell' }, page), null);
  assert.deepEqual(quoteFound({ quote: 'One  car\nevery'.replace('\n', ' ') }, page)?.block, 5);
  assert.equal(spaced('a \n\t b'), 'a b');
});

test('a passage over several blocks is the end of one, those between whole and the start of the last', () => {
  const blocks: TextBlock[] = [
    { text: 'First item ends here.', under: [] },
    { text: 'Second item.', under: [] },
    { text: 'Third item begins.', under: [] },
  ];
  const anchor = quoteAnchorOf(blocks, 0, 11, 2, 5)!;
  assert.equal(anchor.quote, 'ends here.\nSecond item.\nThird');
  assert.deepEqual(quoteFound(anchor, blocks), { block: 0, from: 11, toBlock: 2, to: 5, how: 'exact' });
  assert.equal(quoteFound(anchor, [blocks[0]!, { text: 'Another.', under: [] }, blocks[2]!]), null);
});

test('words chosen are kept with a few words either side and the headings over them, space at their ends left out', () => {
  const anchor = quoteAnchorOf(page, 5, 3, 5, 20)!;
  assert.deepEqual(anchor, { start: anchor.start, end: anchor.end, quote: 'car every seven', before: 'One ', after: ' minutes.', under: ['The body line', 'Pace'] });
  assert.equal(quoteAnchorOf(page, 5, 3, 5, 4), null);
  // A choice from a block's very end begins at the next block.
  assert.equal(quoteAnchorOf(page, 4, 34, 5, 3)!.quote, 'One');
});

test('a heading ends those of its level and below', () => {
  const over = headingsAfter(headingsAfter([], 1, 'A'), 2, 'B');
  assert.deepEqual(headingsAfter(over, 2, 'C'), [
    { level: 1, text: 'A' },
    { level: 2, text: 'C' },
  ]);
  assert.deepEqual(headingsAfter(over, 1, 'D'), [{ level: 1, text: 'D' }]);
});
