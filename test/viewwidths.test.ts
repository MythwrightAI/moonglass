import { test } from 'node:test';
import assert from 'node:assert/strict';
import { changed, drafted, sameRows, withWidth } from '../src/core/views.ts';
import type { View } from '../src/core/views.ts';

const shared: View = { id: 'all', name: 'All', shared: true, sorts: [{ field: 'due', dir: 'up' }] };

test("a column's width is part of its view, by the column's id, and goes back to the usual with nothing left of it", () => {
  assert.deepEqual(withWidth(undefined, 'title', 620), { title: 620 });
  assert.deepEqual(withWidth({ title: 620 }, 'stage', 90), { title: 620, stage: 90 });
  assert.deepEqual(withWidth({ title: 620, stage: 90 }, 'title', null), { stage: 90 });
  assert.equal(withWidth({ title: 620 }, 'title', null), undefined);
  assert.equal(withWidth(undefined, 'title', null), undefined);
});

test("a width in a shared view is a person's draft until saved for everyone, and put back it is no change", () => {
  const { view, draft } = changed(shared, undefined, { widths: withWidth(shared.widths, 'title', 620) });
  assert.equal(view.widths, undefined, 'the view everyone sees is as it was');
  assert.equal(drafted(view, draft), true);
  const back = changed(view, draft, { widths: withWidth(draft!.widths, 'title', null) });
  assert.equal(drafted(back.view, back.draft), false);
});

test('the same widths in another order are no change', () => {
  assert.equal(drafted({ ...shared, widths: { a: 100, b: 90 } }, { ...shared, widths: { b: 90, a: 100 } }), false);
  assert.equal(drafted({ ...shared, widths: { a: 100 } }, { ...shared, widths: { a: 101 } }), true);
  assert.equal(drafted(shared, { ...shared, widths: {} }), false);
});

test("one's own view is changed itself", () => {
  const mine = { ...shared, shared: false };
  assert.deepEqual(changed(mine, undefined, { widths: { title: 620 } }), { view: { ...mine, widths: { title: 620 } }, draft: undefined });
});

test('a view whose widths alone differ shows the same rows, so they are not read again nor those chosen let go', () => {
  assert.equal(sameRows(shared, { ...shared, widths: { title: 620 } }), true);
  assert.equal(sameRows({ ...shared, widths: { title: 620 } }, shared), true);
  assert.equal(sameRows(shared, { ...shared, sorts: [] }), false);
  assert.equal(sameRows(shared, { ...shared, hidden: ['due'] }), false);
  assert.equal(sameRows(shared, { ...shared, id: 'other' }), false);
});
