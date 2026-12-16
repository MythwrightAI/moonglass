// A grid of cells in colours (moonglass-165).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cellAt, cellRange, cellStep, cellStrength, labelsClear, layCells } from '../src/core/cellgrid.ts';

test('cells are as large as the room across lets them be, between the least and the most', () => {
  assert.deepEqual(layCells(7, 24, 480), { size: 18, gap: 2, width: 478, height: 138 });
  assert.deepEqual(layCells(7, 4, 900), { size: 24, gap: 2, width: 102, height: 180 });
  // Too many for the room: the least, and wider than the room, which scrolls.
  assert.deepEqual(layCells(64, 200, 400), { size: 4, gap: 1, width: 999, height: 319 });
});

test('a point is over the cell it is in or after, and over none outside the grid', () => {
  const laid = layCells(7, 24, 480);
  assert.deepEqual(cellAt(0, 0, 7, 24, laid), { row: 0, column: 0 });
  assert.deepEqual(cellAt(39, 21, 7, 24, laid), { row: 1, column: 1 });
  assert.equal(cellAt(-1, 5, 7, 24, laid), null);
  assert.equal(cellAt(5, 140, 7, 24, laid), null);
});

test('the arrows go one cell and stop at the edge; Home, End and Ctrl go to the ends', () => {
  const at = { row: 2, column: 3 };
  assert.deepEqual(cellStep('ArrowRight', at, 7, 24), { row: 2, column: 4 });
  assert.deepEqual(cellStep('ArrowUp', { row: 0, column: 3 }, 7, 24), { row: 0, column: 3 });
  assert.deepEqual(cellStep('Home', at, 7, 24), { row: 2, column: 0 });
  assert.deepEqual(cellStep('End', at, 7, 24, true), { row: 6, column: 23 });
  assert.deepEqual(cellStep('ArrowDown', at, 7, 24, true), { row: 6, column: 3 });
  assert.equal(cellStep('a', at, 7, 24), null);
});

test('a colour is as strong as its value is between nothing and the most, and nothing is empty', () => {
  const range = cellRange([3, null, 12, undefined, 6])!;
  assert.deepEqual(range, { least: 3, most: 12 });
  assert.equal(cellStrength(12, range), 1);
  assert.equal(cellStrength(0, { least: 0, most: 12 }), 0);
  assert.ok(Math.abs(cellStrength(6, range) - 0.575) < 1e-9);
  // Below nought as well: the least of all is the faintest.
  assert.equal(cellStrength(-5, { least: -5, most: 5 }), 0.15);
  assert.equal(cellRange([null, undefined]), null);
});

test('labels too many for the room are written where each stands clear of the one before', () => {
  assert.deepEqual(labelsClear(['6', '7', '8', '9'], 20, 7), [0, 1, 2, 3]);
  assert.deepEqual(labelsClear(['Jan', '', '', 'Feb', 'Mar'], 10, 7), [0, 3]);
});
