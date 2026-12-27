import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fits } from '../src/core/commands.ts';
import type { FilterSpec } from '../src/core/finding.ts';
import { editSearch, filterOffers, foundCount, holds, markedFound, paletteOrder, readSearch, takeOffer, used } from '../src/core/finding.ts';

const commands = [
  { id: 'a', name: 'Open view: Board' },
  { id: 'b', name: 'Open view: Orders' },
  { id: 'c', name: 'Close the tab' },
  { id: 'd', name: 'New order' },
];

test('the commands used lately are kept, the last first, each once, at most eight', () => {
  assert.deepEqual(used(['b', 'a'], 'a'), ['a', 'b']);
  assert.deepEqual(used(['x1', 'x2', 'x3', 'x4', 'x5', 'x6', 'x7', 'x8'], 'n').length, 8);
});

test('with nothing typed the palette offers the commands used lately first; typed, the better fit, then the more lately used', () => {
  assert.deepEqual(paletteOrder(commands, '', ['d', 'b'], fits).map((one) => `${one.command.id}${one.recent ? '*' : ''}`), ['d*', 'b*', 'a', 'c']);
  assert.deepEqual(paletteOrder(commands, 'open view', ['b'], fits).map((one) => one.command.id), ['b', 'a'], 'equal fits: the one used lately first');
  assert.deepEqual(paletteOrder(commands, 'board', ['b'], fits).map((one) => one.command.id), ['a'], 'a better fit is not passed over');
});

const filters: FilterSpec[] = [
  { key: 'kind', name: 'Kind', values: ['order', 'part', 'note'] },
  { key: 'state', name: 'State', values: ['Queued', 'Shipped', 'On hold'] },
  { key: 'after', name: 'After', date: true },
];

test('a search is read into words, "phrases" and the filters typed among them; a filter that cannot be is said', () => {
  const asked = readSearch('Gearbox kind:Part "left door" after:today state:lost lyon note:x', filters, '2026-12-13');
  assert.deepEqual(asked.words, ['gearbox', 'lyon', 'note:x'], 'an unknown key is words');
  assert.deepEqual(asked.phrases, ['left door']);
  assert.deepEqual(asked.filters, [{ key: 'kind', value: 'part' }, { key: 'after', value: '2026-12-13' }]);
  assert.deepEqual(asked.problems, ['State: "lost" is none of Queued, Shipped, On hold.']);
  assert.deepEqual(readSearch('after:monday', filters, '2026-12-13').problems, ['After: "monday" is not a date; write it as 2026-12-13 or today.']);
});

test('a filter is offered as its key is typed, and its values after the colon', () => {
  assert.deepEqual(filterOffers('gear ki', 7, filters), [{ label: 'kind: Kind', insert: 'kind:', start: 5 }]);
  assert.deepEqual(filterOffers('state:on', 8, filters), [{ label: 'On hold', insert: 'state:On-hold ', start: 0 }]);
  assert.deepEqual(filterOffers('gear ', 5, filters), []);
  assert.deepEqual(readSearch('state:On-hold', filters, '2026-12-13').filters, [{ key: 'state', value: 'On hold' }], 'what is offered is read back');
});

test('a thing holds a search where it has every word and phrase', () => {
  assert.equal(holds('Door, left; body line', { words: ['door'], phrases: ['door, left'] }), true);
  assert.equal(holds('Door, right', { words: ['door'], phrases: ['door, left'] }), false);
});

test('what is found is marked wherever a word or phrase asked stands, without regard to case, the text kept whole', () => {
  const pieces = markedFound('Frame jig squared on the frame line', { words: ['frame'], phrases: [] });
  assert.deepEqual(pieces, [
    { text: 'Frame', marked: true },
    { text: ' jig squared on the ', marked: false },
    { text: 'frame', marked: true },
    { text: ' line', marked: false },
  ]);
  assert.equal(pieces.map((one) => one.text).join(''), 'Frame jig squared on the frame line');
  // The longer of two that overlap is marked whole.
  assert.deepEqual(markedFound('the paint booth', { words: ['paint'], phrases: ['paint booth'] }), [
    { text: 'the ', marked: false },
    { text: 'paint booth', marked: true },
  ]);
  assert.deepEqual(markedFound('nothing here', { words: [], phrases: [] }), [{ text: 'nothing here', marked: false }]);
  assert.deepEqual(markedFound('', { words: ['a'], phrases: [] }), []);
});

test('how many were found is said in a line: nothing, one, or the count', () => {
  assert.equal(foundCount(0), 'Nothing is found');
  assert.equal(foundCount(1), '1 found');
  assert.equal(foundCount(12), '12 found');
});

test('a name beats an ID alone, equal ID fits prefer recent commands and an ID distinguishes identical names', () => {
  const list = [{ id: 'map.one', name: 'Draw' }, { id: 'map.two', name: 'Draw' }, { id: 'show', name: 'Show map' }];
  const order = (query: string, ids?: boolean) => paletteOrder(list, query, ['map.two'], fits, ids).map(({ command }) => command.id);
  assert.deepEqual(order('map'), ['show']);
  assert.deepEqual(order('map', true), ['show', 'map.two', 'map.one']);
  assert.deepEqual(order('map.one', true), ['map.one']);
  assert.deepEqual(order('', true), order(''));
});

test('choosing a kind replaces typed kinds and leaves a quoted phrase and the caret alone', () => {
  const text = '"kind:note" gear kind:part kind:order';
  assert.deepEqual(editSearch(text, 14, filters, 'note'), { text: '"kind:note" gear kind:note', caret: 14 });
  assert.deepEqual(editSearch(text, 14, filters, ''), { text: '"kind:note" gear', caret: 14 });
});

test('removing the second filter takes its quoted value and preserves unrelated spaces and the caret', () => {
  const text = 'after:today  gear state:"On hold" box';
  assert.equal(readSearch(text, filters, '2026-12-13').filters[1]?.value, 'On hold');
  assert.deepEqual(editSearch(text, text.length, filters, 1), { text: 'after:today  gear box', caret: 21 });
});

test('a choice replaces an unfinished kind without leaving a second kind at the caret', () => {
  assert.deepEqual(editSearch('gear kind:pa', 12, filters, 'part'), { text: 'gear kind:part', caret: 14 });
});

test('an open quote keeps its spaces and offers a value without a premature refusal', () => {
  for (const text of ['state:"On', 'state:"On h']) {
    assert.deepEqual(readSearch(text, filters, '').problems, []);
    assert.deepEqual(filterOffers(text, text.length, filters).map(one => one.label), ['On hold']);
  }
});

test('an offer taken inside a value in quotes takes the place of the whole value, and an open quote keeps the words after it', () => {
  const taken = (typed: string, caret: number) => takeOffer(typed, caret, filterOffers(typed, caret, filters)[0]!);
  assert.deepEqual(taken('state:"On hold" gear', 9), { text: 'state:On-hold  gear', caret: 14 });
  assert.deepEqual(taken('state:"On gear', 9), { text: 'state:On-hold  gear', caret: 14 });
  assert.deepEqual(taken('gear state:que box', 14), { text: 'gear state:Queued  box', caret: 18 });
});
