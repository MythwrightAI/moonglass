import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PLOT_BINDINGS, PLOT_COMMANDS } from '../src/core/plotkeys.ts';
import { momentSaid, tickTime, timeAxis } from '../src/core/plottime.ts';
import { csvOf, draggedAlong, fileNamed, heldAxis, keptNumber, levelOf, levelSaid, levelTurned, levelTyped, pannedBy, placesAround, placesAt, placesLevel, placesPanned, valueAt, valueTone, zoomedAround } from '../src/core/plotzoom.ts';

test('a zoom about a share of the way keeps that value where it is, and out to all of it is no zoom', () => {
  const all = { lo: 0, hi: 100 };
  assert.deepEqual(zoomedAround(all, all, 0.5, 0.5), { lo: 25, hi: 75 });
  assert.deepEqual(zoomedAround({ lo: 25, hi: 75 }, all, 0, 0.5), { lo: 25, hi: 50 });
  assert.equal(zoomedAround({ lo: 25, hi: 75 }, all, 0.5, 4), null);
  // Never narrower than a ten-thousandth of all.
  const tight = zoomedAround({ lo: 50, hi: 50.001 }, all, 0.5, 0.001)!;
  assert.ok(Math.abs(tight.hi - tight.lo - 0.01) < 1e-9);
});

test('a zoom on a log scale goes by powers of ten', () => {
  const next = zoomedAround({ lo: 1, hi: 10_000 }, { lo: 1, hi: 10_000 }, 0.5, 0.5, true)!;
  assert.ok(Math.abs(next.lo - 10) < 1e-9 && Math.abs(next.hi - 1000) < 1e-6);
});

test('a pan stays within all an axis reaches, and an axis not zoomed is not panned', () => {
  const all = { lo: 0, hi: 100 };
  assert.deepEqual(pannedBy({ lo: 20, hi: 40 }, all, 10), { lo: 30, hi: 50 });
  assert.deepEqual(pannedBy({ lo: 70, hi: 90 }, all, 30), { lo: 80, hi: 100 });
  assert.equal(pannedBy(all, all, 10), null);
});

test('labels are zoomed by whole places, never fewer than two, and all of them is no zoom', () => {
  assert.deepEqual(placesAround({ lo: 0, hi: 23 }, 24, 0.5, 1), { lo: 1, hi: 23 });
  assert.deepEqual(placesAround({ lo: 0, hi: 23 }, 24, 0, 4), { lo: 0, hi: 19 });
  assert.deepEqual(placesAround({ lo: 10, hi: 11 }, 24, 0.5, 1), { lo: 10, hi: 11 });
  assert.equal(placesAround({ lo: 0, hi: 22 }, 24, 0.5, -1), null);
  assert.deepEqual(placesPanned({ lo: 4, hi: 9 }, 24, 3), { lo: 7, hi: 12 });
  assert.deepEqual(placesPanned({ lo: 18, hi: 22 }, 24, 5), { lo: 19, hi: 23 });
  assert.equal(placesPanned({ lo: 0, hi: 23 }, 24, 1), null);
});

test('the zoom is said as a percentage of all an axis reaches, and typed with or without %', () => {
  assert.equal(levelOf({ lo: 25, hi: 75 }, { lo: 0, hi: 100 }), 200);
  assert.equal(levelOf({ lo: 10, hi: 100 }, { lo: 1, hi: 1000 }, true), 300);
  assert.equal(placesLevel(6, 24), 400);
  assert.equal(placesAt(400, 24), 6);
  assert.equal(placesAt(100_000, 24), 2);
  assert.equal(levelSaid(1234.4), '1,234%');
  assert.equal(levelTyped(' 150% '), 150);
  assert.equal(levelTyped('1,500'), 1500);
  assert.equal(levelTyped('none'), null);
  assert.equal(levelTyped('0'), null);
  assert.deepEqual(levelTurned(0, -250), { presses: 2, kept: -50 });
  assert.deepEqual(levelTurned(-50, 150), { presses: -1, kept: 0 });
});

test('a held axis starts and ends where it is held, ruled between at round values clear of its ends', () => {
  const axis = heldAxis(75, 150);
  assert.equal(axis.min, 75);
  assert.equal(axis.max, 150);
  assert.deepEqual(axis.ticks, [75, 100, 120, 140, 150]);
  assert.equal(axis.at(112.5), 0.5);
  const logged = heldAxis(5, 5000, true);
  assert.deepEqual(logged.ticks, [5, 10, 100, 1000, 5000]);
  assert.equal(valueAt(axis, 0.5), 112.5);
  assert.ok(Math.abs(valueAt(logged, 1) - 5000) < 1e-6);
});

test('a box dragged under eight pixels along an axis zooms nothing along it', () => {
  const at = (share: number) => share * 100;
  assert.equal(draggedAlong(10, 16, 200, at), null);
  assert.deepEqual(draggedAlong(150, 50, 200, at), { lo: 25, hi: 75 });
  assert.deepEqual(draggedAlong(-20, 100, 200, at), { lo: 0, hi: 50 });
});

test('an end kept with a view keeps four figures', () => {
  assert.equal(keptNumber(75.123456), 75.12);
  assert.equal(keptNumber(0.000123456), 0.0001235);
  assert.equal(keptNumber(0), 0);
});

test('points as CSV quote what must be quoted, and a file is named by the chart', () => {
  assert.equal(csvOf([['Name', 'X'], ['a, b', ' c'], ['say "hi"', '1']]), 'Name,X\r\n"a, b"," c"\r\n"say ""hi""",1\r\n');
  assert.equal(fileNamed('Cars: by hour / day?', 'png'), 'Cars by hour day.png');
  assert.equal(fileNamed('***', 'svg'), 'Chart.svg');
});

test("a column's values take the look's colours but the orange, the rest the quiet ink", () => {
  assert.equal(valueTone(0), 'var(--mg-cat-1)');
  assert.equal(valueTone(1), 'var(--mg-cat-3)');
  assert.ok(![0, 1, 2, 3, 4, 5, 6].some((nth) => valueTone(nth) === 'var(--mg-cat-2)'));
  assert.equal(valueTone(7), 'var(--mg-faint)');
});

test('a time axis is ruled at whole hours, days or months by the shortest step that keeps to so many', () => {
  const start = Date.UTC(2026, 11, 13, 6, 0);
  const hours = timeAxis(start, start + 8 * 3600_000);
  assert.equal(hours.step.unit, 'hour');
  assert.ok(hours.ticks.every((tick) => tick % 3600_000 === 0));
  assert.ok(hours.ticks.length <= 5 && hours.ticks.length >= 2);
  assert.deepEqual(hours.said, ['6 AM', '9 AM', '12 PM']);
  const days = timeAxis(Date.UTC(2026, 10, 1), Date.UTC(2026, 10, 4));
  assert.equal(days.step.unit, 'day');
  assert.equal(days.said[0], 'Nov 1');
  const months = timeAxis(Date.UTC(2026, 0, 1), Date.UTC(2026, 11, 31));
  assert.equal(months.step.unit, 'month');
  assert.deepEqual(months.said, ['2026', 'Apr', 'Jul', 'Oct', '2027']);
  const exact = timeAxis(start, start + 3600_000, 5, false);
  assert.equal(exact.min, start);
  assert.equal(exact.at(start + 1800_000), 0.5);
});

test('a ruling and a moment are said as a person reads them', () => {
  assert.equal(tickTime(Date.UTC(2026, 11, 13, 18, 30), { unit: 'minute', every: 30 }), '6:30 PM');
  assert.equal(tickTime(Date.UTC(2026, 11, 13, 0, 0), { unit: 'hour', every: 6 }), 'Dec 13');
  assert.equal(tickTime(Date.UTC(2027, 0, 1), { unit: 'month', every: 1 }), '2027');
  assert.equal(momentSaid(Date.UTC(2026, 11, 13, 18, 5)), 'Dec 13, 2026, 6:05 PM');
  assert.equal(momentSaid(Date.UTC(2026, 11, 13)), 'Dec 13, 2026');
});

test("every chart command has a key in the chart's context", () => {
  for (const one of PLOT_COMMANDS) assert.ok(PLOT_BINDINGS.some((binding) => binding.command === one.id && binding.context === 'plot'), one.id);
  const keys = PLOT_BINDINGS.map((one) => one.keys);
  assert.equal(new Set(keys).size, keys.length);
});
