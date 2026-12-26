import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { View } from '../src/core/views.ts';
import { changed, drafted, keeps, matchesFilter, ruleSaid, searched, sortRows, viewedFields, viewedRows, viewedSource } from '../src/core/views.ts';
import { stripesOf } from '../src/core/windowed.ts';
import type { Field, Row, TableSource } from '../src/core/windowed.ts';

const fields: Field[] = [
  { id: 'order', name: 'Order' },
  { id: 'model', name: 'Model' },
  { id: 'qty', name: 'Qty', kind: 'number' },
  { id: 'due', name: 'Due', kind: 'date' },
];
const rows: Row[] = [
  { order: 'SO-1', model: 'Coupe GT', qty: 3, due: '2027-01-02' },
  { order: 'SO-2', model: 'Van L2', qty: 12, due: null },
  { order: 'SO-3', model: 'Coupe GT', qty: 1, due: '2026-12-20' },
  { order: 'SO-4', model: 'Estate', qty: 7, due: '2027-02-01' },
];
const base: View = { id: 'all', name: 'All', shared: false };

test('a rule compares text without case, numbers by their size, and says whether a cell is empty', () => {
  assert.equal(keeps('Coupe GT', { field: 'model', op: 'is', value: 'coupe gt' }), true);
  assert.equal(keeps(12, { field: 'qty', op: '>', value: '7' }), true);
  assert.equal(keeps(3, { field: 'qty', op: '≥', value: '3' }), true);
  assert.equal(keeps('2027-01-02', { field: 'due', op: '<', value: '2027-01-15' }), true);
  assert.equal(keeps(null, { field: 'due', op: 'is empty' }), true);
  assert.equal(keeps('Van', { field: 'model', op: 'does not contain', value: 'coupe' }), true);
});

test('a filter keeps the rows that meet all of its rules or any of them, nested', () => {
  const filter = { join: 'any' as const, rules: [{ field: 'model', op: 'is' as const, value: 'Estate' }, { join: 'all' as const, rules: [{ field: 'model', op: 'contains' as const, value: 'coupe' }, { field: 'qty', op: '>' as const, value: '2' }] }] };
  assert.deepEqual(rows.filter((row) => matchesFilter(row, filter)).map((row) => row.order), ['SO-1', 'SO-4']);
  assert.equal(matchesFilter(rows[0]!, { join: 'all', rules: [] }), true);
  assert.equal(searched(rows[1]!, 'van 12'), true);
});

test('rows sort by each sort in turn, empty cells last, ties in their order', () => {
  const sorted = sortRows(rows.map((row) => ({ row })), [{ field: 'model', dir: 'up' }, { field: 'qty', dir: 'down' }]);
  assert.deepEqual(sorted.map(({ row }) => row.order), ['SO-1', 'SO-3', 'SO-4', 'SO-2']);
  assert.deepEqual(sortRows(rows.map((row) => ({ row })), [{ field: 'due', dir: 'up' }]).map(({ row }) => row.order), ['SO-3', 'SO-1', 'SO-4', 'SO-2']);
});

test('grouped, the rows come in bands of their value, each led by its heading and count', () => {
  const shown = viewedRows(rows, { ...base, group: 'model', sorts: [{ field: 'qty', dir: 'up' }] });
  assert.deepEqual(shown.map((one) => ('band' in one ? `[${one.band} ${one.count}]` : one.row.order)), ['[Coupe GT 2]', 'SO-3', 'SO-1', '[Estate 1]', 'SO-4', '[Van L2 1]', 'SO-2']);
});

test('grouped by nothing, the groups the app says band the rows in the order they are given, and a group of the view wins', () => {
  const by = (row: Row) => (row.model === 'Estate' ? 'Wagons' : 'Cars');
  const shown = viewedRows(rows, base, '', by);
  assert.deepEqual(shown.map((one) => ('band' in one ? `[${one.band} ${one.count}]` : one.row.order)), ['[Cars 3]', 'SO-1', 'SO-2', 'SO-3', '[Wagons 1]', 'SO-4']);
  assert.deepEqual(shown.filter((one) => 'at' in one).map((one) => ('at' in one ? one.at : -1)), [0, 1, 2, 3]);
  const own = viewedRows(rows, { ...base, group: 'model' }, '', by);
  assert.equal(own[0] && 'band' in own[0] ? own[0].band : null, 'Coupe GT');
  const source: TableSource = { fields, count: () => rows.length, read: (from, to) => rows.slice(from, to) };
  assert.equal(viewedSource(source, base, '', by).bandAt(4), 'Wagons · 1');
});

test('a view shows its columns in its order, those hidden left out; a rule is said as its chip says it', () => {
  assert.deepEqual(viewedFields(fields, { ...base, order: ['qty', 'order'], hidden: ['due'] }).map((one) => one.id), ['qty', 'order', 'model']);
  assert.equal(ruleSaid({ field: 'qty', op: '>', value: '5' }, fields), 'Qty > 5');
  assert.equal(ruleSaid({ field: 'due', op: 'is empty' }, fields), 'Due is empty');
});

test('a change to a shared view is a draft until saved; to a private one, the view itself', () => {
  const shared: View = { ...base, shared: true };
  const one = changed(shared, undefined, { sorts: [{ field: 'qty', dir: 'up' }] });
  assert.equal(one.view, shared);
  assert.equal(drafted(shared, one.draft), true);
  assert.equal(drafted(shared, { ...shared }), false);
  const mine = changed(base, undefined, { group: 'model' });
  assert.equal(mine.view.group, 'model');
  assert.equal(mine.draft, undefined);
});

test('a viewed source reads the view, says where bands are, and sends a change to the source’s own row', () => {
  const changes: [number, string, unknown][] = [];
  const source: TableSource = { fields, count: () => rows.length, read: (a, b) => rows.slice(a, b), change: (index, field, value) => void changes.push([index, field, value]) };
  const viewed = viewedSource(source, { ...base, group: 'model', filter: { join: 'all', rules: [{ field: 'qty', op: '<', value: '10' }] } });
  assert.equal(viewed.count(), 5);
  assert.equal(viewed.bandAt(0), 'Coupe GT · 2');
  assert.equal(viewed.bandAt(1), null);
  assert.deepEqual(viewed.bandOf!(0), { band: 'Coupe GT', count: 2 }, 'its parts, for a table that draws them apart');
  assert.equal(viewed.bandOf!(1), null);
  viewed.change!(4, 'qty', 8);
  assert.deepEqual(changes, [[3, 'qty', 8]], 'SO-4 is the source’s fourth row');
  assert.match(String(viewed.change!(0, 'qty', 1)), /heading is not a row/);
});

test('a viewed source adds a row through the source it shows, which places it as the view does', () => {
  const added: unknown[] = [];
  const source: TableSource = { fields, count: () => rows.length, read: (a, b) => rows.slice(a, b), add: (row) => void added.push(row), adding: 'New order' };
  const viewed = viewedSource(source, { ...base, group: 'model' });
  viewed.add!({ order: 'SO-9' });
  assert.deepEqual(added, [{ order: 'SO-9' }]);
  assert.equal(viewed.adding, 'New order');
  assert.equal(viewedSource({ fields, count: () => 0, read: () => [] }, base).add, undefined, 'a source that adds nothing has nothing to add through');
});

test('a grouped view numbers its rows of data only, the bands left unnumbered, and maps each to the source’s own', () => {
  const source: TableSource = { fields, count: () => rows.length, read: (a, b) => rows.slice(a, b) };
  const viewed = viewedSource(source, { ...base, group: 'model' });
  const said = Array.from({ length: viewed.count() }, (_, i) => viewed.numberAt(i));
  assert.deepEqual(said, [null, 1, 2, null, 3, null, 4], 'bands: Coupe GT (2), Van L2 (1), Estate (1)');
  assert.deepEqual(Array.from({ length: viewed.count() }, (_, i) => viewed.sourceAt(i)), [null, 0, 2, null, 1, null, 3]);
});

test('a figure under a column or a freeze, alone, makes a shared view a draft to save for everyone (gap 308)', () => {
  const shared: View = { ...base, shared: true, totals: { qty: 'sum', model: 'filled' } };
  assert.equal(drafted(shared, changed(shared, undefined, { totals: { ...shared.totals, qty: 'average' } }).draft), true);
  assert.equal(drafted(shared, changed(shared, undefined, { totals: { qty: 'sum' } }).draft), true);
  assert.equal(drafted(shared, changed(shared, undefined, { frozen: 'model' }).draft), true);
  assert.equal(drafted({ ...shared, frozen: 'model' }, changed({ ...shared, frozen: 'model' }, undefined, { frozen: undefined }).draft), true);
  // The same figures chosen in another order, or a column's taken away where it had none, are no change.
  assert.equal(drafted(shared, { ...shared, totals: { model: 'filled', qty: 'sum' } }), false);
  assert.equal(drafted({ ...base, shared: true }, { ...base, shared: true, totals: {} }), false);
});

test('table stripes restart after each heading even when the window begins inside a group', () => {
  const source = { fields, count: () => rows.length, read: (from: number, to: number) => rows.slice(from, to) };
  const grouped = viewedSource(source, base, '', (row) => row.model === 'Coupe GT' ? 'A' : 'B');
  assert.deepEqual([5, 4, 2, 1].map((i) => grouped.indexInBand!(i)), [1, 0, 1, 0]);
  assert.equal(grouped.numberAt(4), 3);
});

test('scrolling a window by one keeps each stripe in place, including for custom headings', () => {
  const source = { fields, count: () => 1000, read: () => [] };
  const headings = { ...source, bandAt: (i: number) => i === 0 || i === 11 ? 'Group' : null };
  for (const first of [98, 99]) {
    const plain = stripesOf(source);
    const grouped = stripesOf(headings);
    for (let i = first; i < 110; ++i) {
      assert.equal(plain(i), i % 2 === 1);
      assert.equal(grouped(i), (i - 12) % 2 === 1);
    }
  }
  const grouped = stripesOf(headings);
  assert.deepEqual([9, 10, 12, 13].map(grouped), [false, true, false, true]);
});
