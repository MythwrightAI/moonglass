import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TIP_WAIT_MS, tipOfTitle, tipPlace, tooltip } from '../src/core/tooltip.ts';

const view = { width: 1000, height: 700 };
const size = { width: 120, height: 26 };

test('a tip stands below its thing, centred on it, 6 px off', () => {
  assert.deepEqual(tipPlace({ left: 400, top: 100, width: 40, height: 30 }, size, view), { side: 'below', x: 360, y: 136 });
});

test('at the foot of the window it flips above; at the sides it is kept 8 px inside', () => {
  assert.equal(tipPlace({ left: 400, top: 670, width: 40, height: 24 }, size, view).side, 'above');
  assert.equal(tipPlace({ left: 400, top: 670, width: 40, height: 24 }, size, view).y, 670 - 6 - 26);
  assert.equal(tipPlace({ left: 0, top: 100, width: 20, height: 20 }, size, view).x, 8);
  assert.equal(tipPlace({ left: 985, top: 100, width: 15, height: 20 }, size, view).x, 1000 - 120 - 8);
});

test('one that asks for the right (a rail) flips left at the right edge, and goes below where neither side fits', () => {
  assert.deepEqual(tipPlace({ left: 0, top: 200, width: 44, height: 44 }, size, view, 'right'), { side: 'right', x: 50, y: 209 });
  assert.equal(tipPlace({ left: 940, top: 200, width: 44, height: 44 }, size, view, 'right').side, 'left');
  assert.equal(tipPlace({ left: 0, top: 200, width: 1000, height: 44 }, size, view, 'right').side, 'below');
});

test('the props name a thing with its tip, its key as a chip and for a screen reader; the wait is 400 ms', () => {
  assert.deepEqual(tooltip('Send', 'Enter'), { 'data-tip': 'Send', 'data-tip-key': 'Enter', 'aria-keyshortcuts': 'Enter' });
  assert.deepEqual(tooltip('Remove'), { 'data-tip': 'Remove' });
  assert.deepEqual(tooltip('Views', null, 'right'), { 'data-tip': 'Views', 'data-tip-side': 'right' });
  assert.equal(TIP_WAIT_MS, 400);
});

test('a native title is a thing’s tip where it has none of its own, and again each time another is written over it (moonglass-241)', () => {
  assert.equal(tipOfTitle('Saving', undefined, false), 'Saving');
  assert.equal(tipOfTitle('Saved', 'Saving', true), 'Saved');
  assert.equal(tipOfTitle('', 'Saving', true), '', 'one emptied says nothing more');
  assert.equal(tipOfTitle('Saved', 'A tip of its own', false), null);
  assert.equal(tipOfTitle(null, 'Saving', true), null);
  assert.equal(tipOfTitle('', undefined, false), null);
});
