import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { RowAction } from '../src/core/picking.ts';
import { actionsFor, NOTHING_PICKED, pickAll, pickClick, pickedRows, pickedSaid, pickStretch, rangeOf } from '../src/core/picking.ts';
import type { Field, Row } from '../src/core/windowed.ts';
import { pagedSource, pagesOf, PageCache } from '../src/core/paged.ts';

const rows = (picked: { rows: ReadonlySet<number> }) => [...picked.rows].sort((a, b) => a - b);
const notBand = (i: number) => i !== 3;

test('a click picks one row, Ctrl toggles one, Shift picks the range from the last picked, bands never', () => {
  let picked = pickClick(NOTHING_PICKED, 1, 'only');
  assert.deepEqual(rows(picked), [1]);
  picked = pickClick(picked, 5, 'range', notBand);
  assert.deepEqual(rows(picked), [1, 2, 4, 5], 'the band at 3 is passed over');
  picked = pickClick(picked, 8, 'toggle');
  assert.deepEqual(rows(picked), [1, 2, 4, 5, 8]);
  picked = pickClick(picked, 2, 'toggle');
  assert.deepEqual(rows(picked), [1, 4, 5, 8]);
  picked = pickClick(picked, 0, 'range');
  assert.deepEqual(rows(picked), [0, 1, 2, 4, 5, 8], 'a range from the last toggled, the rows Ctrl picked kept');
  assert.equal(pickClick(picked, 3, 'only', notBand), picked, 'a band is not picked');
});

test('Shift and the arrows stretch the range from where the keys began, either way; Ctrl+A picks every row', () => {
  let picked = pickStretch(NOTHING_PICKED, 4, 5);
  assert.deepEqual(rows(picked), [4, 5]);
  picked = pickStretch(picked, 5, 6);
  assert.deepEqual(rows(picked), [4, 5, 6]);
  picked = pickStretch(picked, 6, 2);
  assert.deepEqual(rows(picked), [2, 3, 4], 'back past where it began, the range turns');
  assert.deepEqual(rows(pickAll(6, notBand)), [0, 1, 2, 4, 5]);
  assert.deepEqual(rangeOf(5, 2), [2, 3, 4, 5]);
});

test('the rows picked are said in order, those gone left out, and counted as a person reads it', () => {
  assert.deepEqual(pickedRows({ rows: new Set([9, 2, 40]), anchor: null }, 10), [2, 9]);
  assert.equal(pickedSaid(1), '1 row chosen');
  assert.equal(pickedSaid(1200), '1,200 rows chosen');
});

test('a row action is offered in the tables it names, for the rows it takes', () => {
  const all: RowAction[] = [
    { id: 'ship', name: 'Mark shipped', run: () => undefined },
    { id: 'hold', name: 'Put on hold', tables: ['Orders'], when: (picked) => picked.every((one) => one.state !== 'Shipped'), run: () => undefined },
  ];
  assert.deepEqual(actionsFor(all, 'Orders', [{ state: 'Queued' }]).map((one) => one.id), ['ship', 'hold']);
  assert.deepEqual(actionsFor(all, 'Orders', [{ state: 'Shipped' }]).map((one) => one.id), ['ship']);
  assert.deepEqual(actionsFor(all, 'Parts', [{ state: 'Queued' }]).map((one) => one.id), ['ship']);
});

const ledgerFields: Field[] = [{ id: 'n', name: 'N', kind: 'number' }];

/** A fetch that answers when told, counting what it was asked. */
function slow(total: number) {
  const asked: [number, number][] = [];
  const waiting: (() => void)[] = [];
  let refuse: string | null = null;
  const fetch = (from: number, to: number) => {
    asked.push([from, to]);
    return new Promise<Row[]>((done, fail) => waiting.push(() => (refuse ? fail(new Error(refuse)) : done(Array.from({ length: to - from }, (_, i) => ({ n: from + i }))))));
  };
  return { asked, fetch, answer: () => waiting.splice(0).forEach((one) => one()), refuseWith: (why: string | null) => (refuse = why), total };
}

test('rows are read a page at a time: loading until their page comes, each page asked for once', async () => {
  const server = slow(1_000_000);
  const source = pagedSource({ fields: ledgerFields, count: () => server.total, fetch: server.fetch, page: 100 });
  let told = 0;
  source.listen!(() => (told += 1));
  assert.deepEqual(source.read(150, 260), Array.from({ length: 110 }, () => ({})));
  assert.equal(source.loading(150), true);
  source.read(150, 260);
  assert.deepEqual(server.asked, [[100, 200], [200, 300]], 'each page once, however often it is read');
  server.answer();
  await source.settled();
  assert.equal(told, 2);
  assert.equal(source.loading(150), false);
  assert.deepEqual(source.read(198, 202), [{ n: 198 }, { n: 199 }, { n: 200 }, { n: 201 }]);
  assert.deepEqual(pagesOf(999_950, 1_000_000, 100), [9999]);
});

test('only so many pages are kept, those read longest ago let go first', () => {
  const cache = new PageCache(2);
  cache.put(1, []);
  cache.put(2, []);
  cache.get(1);
  cache.put(3, []);
  assert.equal(cache.has(2), false, 'page 2 was read longest ago');
  assert.equal(cache.has(1) && cache.has(3), true);
});

test('a page that could not be had is said in its rows, and asked again after a while, not at once', async () => {
  const server = slow(500);
  let clock = 0;
  const told: (() => void)[] = [];
  const source = pagedSource({ fields: ledgerFields, count: () => server.total, fetch: server.fetch, page: 100, retryAfter: 2000, now: () => clock, later: (_ms, run) => void told.push(run) });
  let heard = 0;
  source.listen!(() => (heard += 1));
  server.refuseWith('The ledger is not answering: try again in a moment.');
  source.read(0, 10);
  server.answer();
  await source.settled();
  assert.equal(source.failed(5), 'The ledger is not answering: try again in a moment.');
  assert.equal(source.loading(5), false);
  source.read(0, 10);
  assert.equal(server.asked.length, 1, 'not asked again at once');
  clock = 2500;
  const before = heard;
  told.forEach((one) => one());
  assert.equal(heard, before + 1, 'the table is told once it may ask again');
  server.refuseWith(null);
  source.read(0, 10);
  server.answer();
  await source.settled();
  assert.equal(server.asked.length, 2);
  assert.equal(source.failed(5), null);
  assert.deepEqual(source.read(5, 6), [{ n: 5 }]);
});

test('a refresh lets every page go, and an answer to a fetch from before it is not kept', async () => {
  const server = slow(300);
  const source = pagedSource({ fields: ledgerFields, count: () => server.total, fetch: server.fetch, page: 100 });
  source.read(0, 10);
  source.refresh();
  server.answer();
  await source.settled();
  assert.equal(source.loading(0), true, 'the old answer was let go');
  source.read(0, 10);
  server.answer();
  await source.settled();
  assert.deepEqual(source.read(0, 1), [{ n: 0 }]);
});
