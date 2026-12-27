import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dateInWords, exactly, momentOf, since, timeSaidIn } from '../src/core/moments.ts';
import { sortRows } from '../src/core/views.ts';
import { shownCell } from '../src/core/cells.ts';

const at = Date.UTC(2026, 10, 30, 5, 7); // 29 Nov 2026, 10:07 PM in Denver.

test('a moment exactly, in the reader’s zone and on their clock', () => {
  assert.equal(exactly(at, { zone: 'America/Denver' }), '29 Nov 2026, 10:07 PM MST');
  assert.equal(exactly(at, { zone: 'America/Denver', hours: '24h' }), '29 Nov 2026, 22:07 MST');
  assert.equal(timeSaidIn(at, { zone: 'UTC' }), '5:07 AM UTC');
  assert.equal(timeSaidIn(Date.UTC(2026, 0, 1, 0, 3), { zone: 'UTC', hours: '24h' }), '00:03 UTC');
  assert.equal(timeSaidIn(Date.UTC(2026, 0, 1, 12, 0), { zone: 'UTC' }), '12:00 PM UTC');
});

test('how long ago, in a few words as Mythwright says it', () => {
  assert.equal(since(at, at + 10_000), 'just now');
  assert.equal(since(at, at + 50_000), '1m ago');
  assert.equal(since(at, at + 5 * 60_000), '5m ago');
  assert.equal(since(at, at + 2 * 3_600_000), '2h ago');
  assert.equal(since(at, at + 3 * 86_400_000), '3d ago');
});

test('a cell’s moment is a number of milliseconds or an ISO time; nothing else', () => {
  assert.equal(momentOf(at), at);
  assert.equal(momentOf(new Date(at).toISOString()), at);
  assert.equal(momentOf('soon'), null);
  assert.equal(momentOf(0), null);
  assert.equal(momentOf(null), null);
});

test('a column of times is sorted by the moment, never by the words it is shown in', () => {
  const rows = [at - 3 * 86_400_000, at - 5 * 60_000, at - 2 * 3_600_000].map((created) => ({ row: { created } }));
  const shown = sortRows(rows, [{ field: 'created', dir: 'down' }]).map((one) => shownCell({ id: 'created', name: 'Created', kind: 'time' }, one.row.created, at));
  assert.deepEqual(shown, ['5m ago', '2h ago', '3d ago']);
});

test('date details keep the written day, time and offset', () => {
  assert.equal(dateInWords('2026-12-10'), '10 December 2026');
  assert.equal(dateInWords('2026-12-10T09:30:00Z'), '10 December 2026, 9:30 AM UTC');
  assert.equal(dateInWords('2024-02-29T00:00+02:00'), '29 February 2024, 12:00 AM UTC+2');
  assert.equal(dateInWords('2026-04-30 12:00'), '30 April 2026, 12:00 PM');
  assert.equal(dateInWords('2026-12-31T23:59:58.012-03:30'), '31 December 2026, 11:59:58 PM UTC-3:30');
  assert.equal(dateInWords('2026-12-10T09:30:00.000Z'), '10 December 2026, 9:30 AM UTC');
  assert.equal(dateInWords('2026-12-10 09:30:00+00'), '10 December 2026, 9:30 AM UTC');
  assert.equal(dateInWords('2026-12-10T09:30:00+00:00'), '10 December 2026, 9:30 AM UTC');
  assert.equal(dateInWords('2026-12-10 09:30:00.5-07'), '10 December 2026, 9:30 AM UTC-7');
  assert.equal(dateInWords('2026-12-10T09:30:04', '24h'), '10 December 2026, 09:30:04');
  for (const value of ['2026-02-29', '2026-04-31T00:00Z', '2026-12-31T24:00', '2026-12-31T03:60',
    '2026-12-31T03:00:60', '2026-12-31T03:00+25:00', '2026-12-31T03:00:00.bad', 'today', ''])
    assert.equal(dateInWords(value), value);
});
