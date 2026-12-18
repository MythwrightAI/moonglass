import { test } from 'node:test';
import assert from 'node:assert/strict';
import { offersFound, offersGrouped, offerStep } from '../src/core/offers.ts';
import type { FoundOffer } from '../src/core/offers.ts';

const OFFERS: FoundOffer[] = [
  { id: 'a', title: 'Orders', where: 'yard · table', group: 'pages' },
  { id: 'b', title: 'Lanes', where: 'yard · board', group: 'hidden' },
  { id: 'c', title: 'Stones', where: 'quarry · table', group: 'pages' },
];

test('offers are narrowed to those whose title or place has every word typed, all where nothing is', () => {
  assert.deepEqual(offersFound(OFFERS, '  ').map((one) => one.id), ['a', 'b', 'c']);
  assert.deepEqual(offersFound(OFFERS, 'TABLE').map((one) => one.id), ['a', 'c']);
  assert.deepEqual(offersFound(OFFERS, 'yard table').map((one) => one.id), ['a']);
  assert.deepEqual(offersFound(OFFERS, 'nothing'), []);
});

test('offers stand together in their groups, in the order the first of each comes', () => {
  assert.deepEqual(offersGrouped(OFFERS).map((one) => one.id), ['a', 'c', 'b']);
});

test('the keys go along the offers round the ends', () => {
  assert.equal(offerStep(3, 2, 1), 0);
  assert.equal(offerStep(3, 0, -1), 2);
  assert.equal(offerStep(0, 0, 1), 0);
  assert.equal(offerStep(3, -1, 1), 0, 'from none lit, ↓ goes to the first');
  assert.equal(offerStep(3, -1, -1), 2, 'and ↑ to the last');
});
