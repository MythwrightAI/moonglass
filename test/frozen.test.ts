// Columns that stay while the rest are scrolled sideways (moonglass-107).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { columnsHeld, frozenUpTo, heldLefts } from '../src/core/frozen.ts';
import { changed, viewedFields } from '../src/core/views.ts';

const FIELDS = ['part', 'station', 'due', 'cost'].map((id) => ({ id, name: id }));

test('a view is frozen up to a column: that one and those before it, as the view orders them, and none where it is hidden', () => {
  assert.equal(frozenUpTo(FIELDS, 'part'), 1);
  assert.equal(frozenUpTo(FIELDS, 'due'), 3);
  assert.equal(frozenUpTo(FIELDS, null), 0);
  assert.equal(frozenUpTo(FIELDS, undefined), 0);
  assert.equal(frozenUpTo(FIELDS, 'gone'), 0);
  const view = { id: 'v', name: 'V', shared: false, order: ['due', 'part'], frozen: 'part' };
  assert.equal(frozenUpTo(viewedFields(FIELDS, view), view.frozen), 2);
  assert.equal(frozenUpTo(viewedFields(FIELDS, { ...view, hidden: ['part'] }), view.frozen), 0);
});

test('a column frozen is a change of the view like any other', () => {
  assert.equal(changed({ id: 'v', name: 'V', shared: false }, undefined, { frozen: 'due' }).view.frozen, 'due');
});

test('as many stay as leave the rest a third of the room', () => {
  assert.equal(columnsHeld([200, 140, 140], 2, 64, 900), 2);
  assert.equal(columnsHeld([200, 140, 140], 3, 64, 600), 1);
  assert.equal(columnsHeld([200, 140, 140], 2, 64, 300), 0);
  assert.equal(columnsHeld([200, 140], 5, 0, 2000), 2);
  assert.equal(columnsHeld([200, 140], 0, 64, 900), 0);
  assert.equal(columnsHeld([200, 140], 2, 64, Number.POSITIVE_INFINITY), 0);
});

test('each stands after those before it, and the rest begin after the last', () => {
  assert.deepEqual(heldLefts([200, 140, 90], 2, 64), [64, 264, 404]);
  assert.deepEqual(heldLefts([200], 0, 64), [64]);
});
