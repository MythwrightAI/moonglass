import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pagedSource } from '../src/core/paged.ts';
import type { ViewedEntry, ViewQuery } from '../src/core/pagedview.ts';
import { queryKey, queryOf } from '../src/core/pagedview.ts';
import type { View } from '../src/core/views.ts';
import { viewedRows, viewedSource } from '../src/core/views.ts';
import type { Row } from '../src/core/windowed.ts';

const fields = [
  { id: 'n', name: 'N', kind: 'number' as const },
  { id: 'kind', name: 'Kind' },
];
const ROWS = 10_000;
const rowAt = (n: number): Row => ({ n, kind: ['bolt', 'nut', 'gear'][n % 3]! });
const all = Array.from({ length: ROWS }, (_, n) => rowAt(n));

/** A server that shows views: it counts and pages what the page would have made, and says what it was asked. */
function server(changes = new Map<number, Row>()) {
  const asked = { counts: 0, rows: 0, queries: new Set<string>() };
  const shown = (query: ViewQuery) => viewedRows(all.map((row, n) => ({ ...row, ...changes.get(n) })), { id: 'q', name: 'q', shared: false, ...query }, query.words);
  const number = (list: ReturnType<typeof shown>) => {
    let n = 0;
    let start = 0;
    return list.map((one, index): ViewedEntry => {
      if ('band' in one) {
        start = index + 1;
        return one;
      }
      return { row: one.row, at: one.at, number: ++n, indexInBand: index - start };
    });
  };
  return {
    asked,
    countView: async (query: ViewQuery) => {
      asked.counts += 1;
      asked.queries.add(queryKey(query));
      const list = shown(query);
      return { entries: list.length, rows: list.filter((one) => !('band' in one)).length };
    },
    fetchView: async (query: ViewQuery, from: number, to: number) => {
      asked.rows += to - from;
      return number(shown(query)).slice(from, to);
    },
  };
}

const view: View = { id: 'v', name: 'Gears last', shared: false, filter: { join: 'all', rules: [{ field: 'kind', op: 'is not', value: 'nut' }] }, sorts: [{ field: 'n', dir: 'down' }], group: 'kind', colours: [{ colour: 'red', rule: { field: 'kind', op: 'is', value: 'gear' } }] };

test("a server's part of a view is its filter, sorts, group and words; columns and colours stay the page's", () => {
  assert.deepEqual(queryOf({ id: 'a', name: 'a', shared: false, hidden: ['n'], colours: [] }, '  bolt '), { words: 'bolt' });
  assert.deepEqual(Object.keys(queryOf(view)).sort(), ['filter', 'group', 'sorts', 'words']);
  assert.equal(queryKey(queryOf(view)), queryKey(queryOf({ ...view, hidden: ['n'] })));
  assert.notEqual(queryKey(queryOf(view)), queryKey(queryOf(view, 'gear')));
});

test('a view the server shows is loading until its count comes, then reads only the pages in sight', async () => {
  const stand = server();
  const source = pagedSource({ fields, count: () => ROWS, fetch: async () => assert.fail('the rows are never fetched whole'), view: stand, page: 50 });
  const viewed = source.viewed!(view, '');
  assert.equal(viewed.count(), 1);
  assert.equal(viewed.loading?.(0), true);
  await (viewed as unknown as { settled(): Promise<void> }).settled();
  const kept = viewedRows(all, view);
  assert.equal(viewed.count(), kept.length);
  assert.equal(viewed.rows(), kept.filter((one) => !('band' in one)).length);
  assert.equal(viewed.total(), ROWS);
  viewed.read(0, 30);
  await (viewed as unknown as { settled(): Promise<void> }).settled();
  assert.equal(stand.asked.rows, 50, 'one page asked for, not the view');
  assert.equal(viewed.bandAt(0), 'bolt · 3334');
  assert.deepEqual(viewed.bandOf!(0), { band: 'bolt', count: 3334 });
  assert.equal(viewed.numberAt(1), 1);
  assert.deepEqual(viewed.read(1, 3), [rowAt(9999), rowAt(9996)]);
  assert.equal(viewed.sourceAt(1), 9999);
  assert.equal(viewed.colourAt(1), null);
  // Far down: only that page, the rest never.
  viewed.read(6000, 6020);
  await (viewed as unknown as { settled(): Promise<void> }).settled();
  assert.equal(stand.asked.rows, 100);
  assert.equal(viewed.indexInBand!(6000), 6000 - 3336);
  assert.equal(viewed.colourAt(6000), 'red');
  assert.deepEqual(viewed.shown(), [], 'never had whole on the page');
});

test('the same view read on the page and by the server comes to the same rows, bands and numbers', async () => {
  const stand = server();
  const viewed = pagedSource({ fields, count: () => ROWS, fetch: async () => [], view: stand, page: 100 }).viewed!(view, 'gear');
  const local = viewedSource({ fields, count: () => ROWS, read: (from, to) => all.slice(from, to) }, view, 'gear');
  viewed.count();
  await (viewed as unknown as { settled(): Promise<void> }).settled();
  viewed.read(0, local.count());
  await (viewed as unknown as { settled(): Promise<void> }).settled();
  assert.equal(viewed.count(), local.count());
  for (const at of [0, 1, 2, 500, local.count() - 1]) {
    assert.equal(viewed.bandAt(at), local.bandAt(at), `band ${at}`);
    assert.equal(viewed.indexInBand!(at), local.indexInBand!(at), `offset ${at}`);
    assert.equal(viewed.numberAt(at), local.numberAt(at), `number ${at}`);
    assert.deepEqual(viewed.read(at, at + 1), local.read(at, at + 1), `row ${at}`);
  }
});

test('a cell changed goes to the source by its place there, and the view is read again from the server', async () => {
  const changes = new Map<number, Row>();
  const stand = server(changes);
  const source = pagedSource({ fields, count: () => ROWS, fetch: async () => [], view: stand, page: 50, change: (at, field, value) => (changes.set(at, { [field]: value }), true) });
  const viewed = source.viewed!({ id: 'b', name: 'Bolts', shared: false, filter: { join: 'all', rules: [{ field: 'kind', op: 'is', value: 'bolt' }] } }, '');
  viewed.count();
  await (viewed as unknown as { settled(): Promise<void> }).settled();
  viewed.read(0, 5);
  await (viewed as unknown as { settled(): Promise<void> }).settled();
  const before = viewed.count();
  assert.equal(await viewed.change!(1, 'kind', 'nut'), true);
  assert.deepEqual(changes.get(3), { kind: 'nut' }, 'the source row at its own place');
  viewed.count();
  await (viewed as unknown as { settled(): Promise<void> }).settled();
  assert.equal(viewed.count(), before - 1, 'the row no longer kept is gone from the view');
  assert.equal(stand.asked.counts, 2);
});

test('a count the server refuses is said in the view and asked again after a while, and a change to a row not yet come is refused in a sentence', async () => {
  let clock = 0;
  let asks = 0;
  const viewed = pagedSource({
    now: () => clock,
    later: () => {},
    fields,
    count: () => ROWS,
    fetch: async () => [],
    view: { countView: async () => ((asks += 1), Promise.reject(new Error('The ledger is not answering.'))), fetchView: async () => [] },
    change: () => true,
  }).viewed!(view, '');
  viewed.count();
  await (viewed as unknown as { settled(): Promise<void> }).settled();
  assert.equal(viewed.loading?.(0), false);
  assert.equal(viewed.failed?.(0), 'The ledger is not answering.');
  viewed.count();
  assert.equal(asks, 1, 'not asked again at once');
  clock = 2500;
  viewed.count();
  assert.equal(asks, 2, 'asked again after a while');
  assert.equal(await viewed.change!(0, 'kind', 'nut'), 'That row has not come yet: wait for it, then change it.');
});
