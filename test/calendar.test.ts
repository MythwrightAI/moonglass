import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lanesOf, minutesAt, moveByKey, movedValue, placedByDay, spanDays, spanDayStep, spanSaid, spanStep, timeSaid, weekStart, whenOf } from '../src/core/calendar.ts';

test('a week is shown from its Monday, a day alone, a month as its six weeks', () => {
  assert.equal(weekStart('2027-01-14'), '2027-01-11');
  assert.equal(weekStart('2027-01-11'), '2027-01-11');
  assert.equal(weekStart('2027-01-17'), '2027-01-11');
  assert.deepEqual(spanDays('2027-01-14', 'week'), ['2027-01-11', '2027-01-12', '2027-01-13', '2027-01-14', '2027-01-15', '2027-01-16', '2027-01-17']);
  assert.deepEqual(spanDays('2027-01-14', 'day'), ['2027-01-14']);
  assert.equal(spanDays('2027-01-14', 'month').length, 42);
});

test('‹ and › go by the span: a month, a week or a day', () => {
  assert.equal(spanStep('2027-01-31', 'month', 1), '2027-02-28');
  assert.equal(spanStep('2027-01-14', 'week', -1), '2027-01-07');
  assert.equal(spanStep('2027-01-01', 'day', -1), '2026-12-31');
});

test('a span is said as a person reads it', () => {
  assert.equal(spanSaid('2027-01-14', 'month'), 'January 2027');
  assert.equal(spanSaid('2027-01-14', 'week'), '11 – 17 January 2027');
  assert.equal(spanSaid('2027-02-02', 'week'), '1 – 7 February 2027');
  assert.equal(spanSaid('2027-01-01', 'week'), '28 December – 3 January 2027');
  assert.match(spanSaid('2027-01-14', 'day'), /^Thursday,? 14 January 2027$/);
});

test('a value says a day, or a day and a time, in either form', () => {
  assert.deepEqual(whenOf('2027-01-12'), { date: '2027-01-12', minutes: null });
  assert.deepEqual(whenOf('2027-01-12T09:30'), { date: '2027-01-12', minutes: 570 });
  assert.deepEqual(whenOf('2027-01-12 17:05:00Z'), { date: '2027-01-12', minutes: 1025 });
  assert.equal(whenOf('soon'), null);
  assert.equal(whenOf(42), null);
  assert.equal(timeSaid(570), '09:30');
});

test('a value moved keeps its form: a day stays a day, a time keeps its separator and what follows the minutes', () => {
  assert.equal(movedValue('2027-01-12', { date: '2027-01-14', minutes: null }), '2027-01-14');
  assert.equal(movedValue('2027-01-12', { date: '2027-01-14', minutes: 600 }), '2027-01-14T10:00');
  assert.equal(movedValue('2027-01-12 09:30:00Z', { date: '2027-01-13', minutes: 615 }), '2027-01-13 10:15:00Z');
  assert.equal(movedValue('2027-01-12T09:30', { date: '2027-01-15', minutes: null }), '2027-01-15T09:30');
});

test("each day's rows in order of their time, rows with no time first, rows outside the span left out", () => {
  const placed = placedByDay(
    [
      { index: 0, value: '2027-01-12T11:00' },
      { index: 1, value: '2027-01-12' },
      { index: 2, value: '2027-01-12T09:00' },
      { index: 3, value: '2027-02-01' },
      { index: 4, value: null },
    ],
    ['2027-01-12', '2027-01-13'],
  );
  assert.deepEqual(placed.get('2027-01-12'), [
    { index: 1, minutes: null },
    { index: 2, minutes: 540 },
    { index: 0, minutes: 660 },
  ]);
  assert.deepEqual(placed.get('2027-01-13'), []);
});

test('rows at the same time stand side by side, each cluster as narrow as its lanes, one after it whole again', () => {
  const laid = lanesOf([
    { index: 0, minutes: 540 },
    { index: 1, minutes: 570 },
    { index: 2, minutes: 600 },
    { index: 3, minutes: 720 },
    { index: 4, minutes: null },
  ]);
  const by = Object.fromEntries(laid.map((one) => [one.index, `${one.lane}/${one.lanes}`]));
  assert.deepEqual(by, { 0: '0/2', 1: '1/2', 2: '0/2', 3: '0/1' });
  assert.equal(laid.find((one) => one.index === 3)!.end, 780);
  assert.equal(lanesOf([{ index: 0, minutes: 23 * 60 + 30 }])[0]!.end, 24 * 60, 'a row late in the day ends with it');
});

test('a drop lands on the quarter hour nearest, inside the day', () => {
  assert.equal(minutesAt(0, 48), 0);
  assert.equal(minutesAt(48 * 9.6, 48), 9.5 * 60);
  assert.equal(minutesAt(-30, 48), 0);
  assert.equal(minutesAt(48 * 30, 48), 24 * 60 - 15);
});

test('Alt and the arrows move a row: a day across, a quarter hour up and down, a week in a month', () => {
  const at = { date: '2027-01-12', minutes: 540 };
  assert.deepEqual(moveByKey(at, 'ArrowRight', 'week'), { date: '2027-01-13', minutes: 540 });
  assert.deepEqual(moveByKey(at, 'ArrowLeft', 'day'), { date: '2027-01-11', minutes: 540 });
  assert.deepEqual(moveByKey(at, 'ArrowDown', 'week'), { date: '2027-01-12', minutes: 555 });
  assert.deepEqual(moveByKey(at, 'ArrowUp', 'day'), { date: '2027-01-12', minutes: 525 });
  assert.deepEqual(moveByKey({ date: '2027-01-12', minutes: null }, 'ArrowDown', 'month'), { date: '2027-01-19', minutes: null });
  assert.equal(moveByKey({ date: '2027-01-12', minutes: null }, 'ArrowDown', 'week'), null, 'a row with no time has no time to move');
  assert.equal(moveByKey({ date: '2027-01-12', minutes: 0 }, 'ArrowUp', 'week'), null, 'not before the day begins');
  assert.equal(moveByKey(at, 'Enter', 'week'), null);
});

test('the keyboard goes along the days of a week or a day, Page Up and Down by the span', () => {
  assert.equal(spanDayStep('2027-01-12', 'ArrowRight', 'week'), '2027-01-13');
  assert.equal(spanDayStep('2027-01-12', 'PageDown', 'week'), '2027-01-19');
  assert.equal(spanDayStep('2027-01-12', 'PageUp', 'day'), '2027-01-11');
  assert.equal(spanDayStep('2027-01-12', 'ArrowUp', 'week'), null);
});
