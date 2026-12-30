import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Kept } from '../src/core/amounts.ts';
import { agoSaid, amountOf, bySort, bytesSaid, freedBy, keptLines, levelOf, sharesOf } from '../src/core/amounts.ts';

const [KB, MB, GB] = [1024, 1024 ** 2, 1024 ** 3];

test('an amount is said in plain units, three figures at most', () => {
  const said = [0, 1, 812, 4300, 340 * MB, 1.24 * GB, 12.34 * GB, 123.4 * GB, 1000 * MB, 2048 * GB].map(bytesSaid);
  assert.deepEqual(said, ['0 bytes', '1 byte', '812 bytes', '4.2 KB', '340 MB', '1.2 GB', '12.3 GB', '123 GB', '1 GB', '2 TB']);
  assert.equal(bytesSaid(-5), '0 bytes');
});

test('the bar’s parts stand side by side, the largest first, a small one still seen and the whole no wider', () => {
  const { shares, used, left } = sharesOf([{ id: 'a', name: 'A', amount: 10 }, { id: 'b', name: 'B', amount: 60 }, { id: 'c', name: 'C', amount: 0.001 }, { id: 'd', name: 'D', amount: 0 }], 100);
  assert.deepEqual(shares.map((one) => one.id), ['b', 'a', 'c']);
  assert.ok(Math.abs(used - 70.001) < 1e-9 && Math.abs(left! - 29.999) < 1e-9);
  assert.equal(shares[2]!.share, 0.006);
  assert.ok(Math.abs(shares.reduce((sum, one) => sum + one.share, 0) - 0.70001) < 1e-9, 'what it is given is taken from the others');
  assert.ok(shares.every((one, i) => i === 0 || Math.abs(one.from - shares[i - 1]!.from - shares[i - 1]!.share) < 1e-9));
  assert.equal(sharesOf([{ id: 'a', name: 'A', amount: 5 }], null).left, null);
  assert.equal(sharesOf([{ id: 'a', name: 'A', amount: 5 }], null).shares[0]!.share, 1);
  assert.deepEqual(sharesOf([], 100), { shares: [], used: 0, left: 100 });
  assert.equal(sharesOf([{ id: 'a', name: 'A', amount: 150 }], 100).left, 0, 'more than the whole leaves nothing');
});

test('it is near full from nine tenths, or where the app says', () => {
  assert.equal(levelOf(89, 100), 'room');
  assert.equal(levelOf(90, 100), 'near');
  assert.equal(levelOf(80, 100, 0.8), 'near');
  assert.equal(levelOf(100, 100), 'full');
  assert.equal(levelOf(5000, null), 'room', 'nothing limits it');
});

const kept: Kept[] = [
  { id: 'shop', name: 'Shop', sort: 'yours', parts: [{ id: 'files', name: 'Files', amount: 30 }, { id: 'history', name: 'History', amount: 70 }] },
  { id: 'builds', name: 'Builds', sort: 'again', amount: 400 },
  { id: 'yard', name: 'Yard', sort: 'yours', amount: 250 },
];

test('a breakdown’s lines are the largest first at each level, and what an open one is made of is under it', () => {
  assert.equal(amountOf(kept[0]!), 100);
  assert.deepEqual(keptLines(kept, new Set()).map((one) => [one.kept.id, one.amount, one.depth]), [['builds', 400, 0], ['yard', 250, 0], ['shop', 100, 0]]);
  assert.deepEqual(keptLines(kept, new Set(['shop'])).map((one) => one.kept.id), ['builds', 'yard', 'shop', 'history', 'files']);
});

test('it stands under its sorts in their order, with no heading where nothing says one', () => {
  assert.deepEqual(bySort(kept).map((one) => [one.sort, one.amount]), [['yours', 350], ['again', 400]]);
  assert.deepEqual(bySort([{ id: 'x', name: 'X', amount: 1 }]).map((one) => one.sort), [null]);
});

test('what is ticked to be freed is summed, and when it was counted is said plainly', () => {
  const offers = [{ id: 'a', name: 'A', amount: 5 * KB }, { id: 'b', name: 'B', amount: 7 * KB }];
  assert.equal(freedBy(offers, new Set(['b', 'gone'])), 7 * KB);
  const now = 10 ** 12;
  assert.deepEqual([0, 5, 60 * 3, 60 * 30, 60 * 72].map((minutes) => agoSaid(now - minutes * 60_000, now)), ['just now', '5 min ago', '3 h ago', 'yesterday', '3 days ago']);
});

/** The parts as drawn, each with its colour, of `[id, amount]` in the app's order; `rest` is what is not the app's. */
const hues = (...parts: [string, number][]) => sharesOf(parts.map(([id, amount]) => ({ id, name: id, amount, ...(id === 'rest' ? { others: true } : {}) })), 500).shares.map((one) => [one.id, one.hue]);

test('what is not the app’s stands after its own in no colour, and its own have the colours in the order the app gives them', () => {
  assert.deepEqual(hues(['logs', 1], ['builds', 40], ['rest', 200]), [['builds', 2], ['logs', 1], ['rest', null]]);
});

test('a part keeps its colour when a new count changes the order they are drawn in', () => {
  assert.deepEqual(hues(['files', 10], ['builds', 40], ['logs', 1]), [['builds', 2], ['files', 1], ['logs', 3]]);
  assert.deepEqual(hues(['files', 60], ['builds', 4], ['logs', 9]), [['files', 1], ['logs', 3], ['builds', 2]]);
});

test('an empty part is not drawn and keeps its place, so the others keep their colours and it comes back in its own', () => {
  assert.deepEqual(hues(['files', 10], ['builds', 0], ['logs', 1]), [['files', 1], ['logs', 3]]);
  assert.deepEqual(hues(['files', 10], ['builds', 40], ['logs', 1]), [['builds', 2], ['files', 1], ['logs', 3]]);
});

test('what is not the app’s takes no place among the colours, wherever it stands in the list', () => {
  assert.deepEqual(hues(['files', 10], ['rest', 200], ['logs', 1]), [['files', 1], ['logs', 2], ['rest', null]]);
});

test('after eight parts the colours begin again', () => {
  const nine = Array.from({ length: 9 }, (_, i): [string, number] => [`p${i + 1}`, i + 1]);
  assert.deepEqual(hues(...nine), [['p9', 1], ...nine.slice(0, 8).reverse()]);
});
