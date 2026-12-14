import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fieldWrites, layersInOrder, layerStep } from '../src/core/layers.ts';

const tree = [
  { id: 'card', name: 'Card', children: [{ id: 'title', name: 'Title' }, { id: 'box', name: 'Box', children: [{ id: 'inner', name: 'Inner' }] }] },
  { id: 'row', name: 'Row', children: [] },
];

test('the layers are read in the order they are drawn, each line with how deep it is', () => {
  assert.deepEqual(layersInOrder(tree), [
    { id: 'card', depth: 0 },
    { id: 'title', depth: 1 },
    { id: 'box', depth: 1 },
    { id: 'inner', depth: 2 },
    { id: 'row', depth: 0 },
  ]);
});

test('the arrows go a line along the layers and stop at their ends; Home and End to the first and last', () => {
  const order = layersInOrder(tree).map((one) => one.id);
  assert.equal(layerStep(order, 'title', 'ArrowDown'), 'box');
  assert.equal(layerStep(order, 'title', 'ArrowUp'), 'card');
  assert.equal(layerStep(order, 'row', 'ArrowDown'), 'row', 'the last stays');
  assert.equal(layerStep(order, 'card', 'ArrowUp'), 'card', 'the first stays');
  assert.equal(layerStep(order, 'inner', 'Home'), 'card');
  assert.equal(layerStep(order, 'card', 'End'), 'row');
  assert.equal(layerStep(order, null, 'ArrowDown'), 'card', 'from nowhere, the first');
  assert.equal(layerStep(order, 'card', 'Enter'), null, 'another key is not theirs');
  assert.equal(layerStep([], null, 'ArrowDown'), null);
});

test('a field left as it was writes nothing; changed, it writes its words trimmed, and emptied, nothing said', () => {
  assert.equal(fieldWrites('120', '120'), null);
  assert.equal(fieldWrites(' 120 ', '120'), null);
  assert.equal(fieldWrites('200 ', '120'), '200');
  assert.equal(fieldWrites('', '120'), '');
});
