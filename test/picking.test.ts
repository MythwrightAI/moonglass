import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { RowAction } from '../src/core/picking.ts';
import { actionsFor, keptBy, NOTHING_PICKED, pickAll, pickClick, pickedOf, pickedRows, pickedSaid, pickStretch, placed, rangeOf } from '../src/core/picking.ts';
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

/** Rows as a table has them now: a key, null for one not come yet, undefined for a band's heading. */
const keysOf = (now: readonly (string | null | undefined)[]) => (index: number) => now[index];
const chosenOf = (now: readonly (string | null | undefined)[], ...places: number[]) => keptBy({ rows: new Set(places), anchor: places.at(-1) ?? null }, now.length, keysOf(now));
const placedIn = (picked: ReturnType<typeof chosenOf>, now: readonly (string | null | undefined)[]) => placed(picked, now.length, keysOf(now));

test('rows chosen are the same rows as others come and go over them, and one gone is no longer chosen', () => {
  const picked = chosenOf(['a', 'b', 'c', 'd'], 1, 3);
  assert.equal(placedIn(picked, ['a', 'b', 'c', 'd']), picked, 'nothing moved, nothing made anew');
  const above = placedIn(picked, ['new', 'a', 'b', 'c', 'd']);
  assert.deepEqual([rows(above), above.anchor], [[2, 4], 4], 'a row above them moves their places, not which they are');
  assert.deepEqual(rows(placedIn(above, ['b', 'c', 'd'])), [0, 2]);
  const gone = placedIn(picked, ['a', 'c', 'd']);
  assert.deepEqual([rows(gone), gone.anchor], [[2], 2], 'b was removed: c, now in its place, is not chosen');
  assert.deepEqual(rows(placedIn(picked, ['d', 'c', 'b', 'a'])), [0, 2], 'sorted another way');
  assert.deepEqual(rows(placedIn(picked, ['a', undefined, 'b', 'c', undefined, 'd'])), [2, 5], "bands' headings among them");
  assert.equal(placedIn(picked, ['a', 'c']), NOTHING_PICKED);
});

test('a range begun before rows came is stretched from the row it began on', () => {
  const began = chosenOf(['a', 'b', 'c', 'd', 'e'], 1);
  const now = ['new', 'a', 'b', 'c', 'd', 'e'];
  assert.deepEqual(rows(pickClick(placedIn(began, now), 4, 'range')), [2, 3, 4], 'from b to d');
});

test('rows not come yet stay chosen while nothing else has moved, and are let go where it cannot be told which they are', () => {
  const picked = chosenOf(['a', 'b', 'c', 'd'], 0, 3);
  assert.equal(placedIn(picked, [null, null, null, null]), picked, 'the pages read again');
  assert.equal(placedIn(picked, ['a', 'b', null, null]), picked);
  assert.deepEqual(rows(placedIn(picked, ['new', 'a', null, null, null])), [1], 'd may be at 3 or at 4: it is let go, never guessed');
  assert.deepEqual(rows(chosenOf(['a', 'b'], 0)), [0]);
  const more = keptBy({ rows: new Set([0, 1]), anchor: 1 }, 2, keysOf([null, 'b']), chosenOf(['a', 'b'], 0));
  assert.deepEqual([...more.known!], [[0, 'a'], [1, 'b']], 'one whose page has gone is still known by what it was');
});

test('rows with nothing to be known by are let go once there are more or fewer', () => {
  const picked = keptBy({ rows: new Set([1]), anchor: 1 }, 4);
  assert.equal(placed(picked, 4), picked);
  assert.equal(placed(picked, 5), NOTHING_PICKED);
  const own = { rows: new Set([1]), anchor: 1 };
  assert.equal(placed(own, 5), own, 'a choice the app made itself is the app’s');
});

test('the bar counts in the app’s words', () => {
  assert.equal(pickedSaid(1, ['order', 'orders']), '1 order chosen');
  assert.equal(pickedSaid(1200, ['order', 'orders']), '1,200 orders chosen');
});

test('the box over the rows says none, some or all of those that may be picked', () => {
  const at = (...places: number[]) => ({ rows: new Set(places), anchor: null });
  assert.equal(pickedOf(NOTHING_PICKED, 5, notBand), 'none');
  assert.equal(pickedOf(at(1), 5, notBand), 'some');
  assert.equal(pickedOf(at(0, 1, 2, 4), 5, notBand), 'all', 'the band at 3 is no row to pick');
  assert.equal(pickedOf(pickAll(5, notBand), 5, notBand), 'all');
  assert.equal(pickedOf(at(0, 1, 2, 4), 6, notBand), 'some', 'a row came that is not picked');
});
