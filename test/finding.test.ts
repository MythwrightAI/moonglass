import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fits } from '../src/core/commands.ts';
import type { FilterSpec } from '../src/core/finding.ts';
import { filterOffers, holds, paletteOrder, readSearch, used } from '../src/core/finding.ts';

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
