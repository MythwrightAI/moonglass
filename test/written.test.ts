// A table written in somebody's words, read as numbers (moonglass-170).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chartWritten, keptWritten, numbersWritten, numberWritten, writtenKey } from '../src/core/written.ts';

test('a cell is read as the number a person wrote, with its unit', () => {
  const cases: [string, number, string][] = [
    ['1,202 MiB', 1202, 'MiB'],
    ['62.2', 62.2, ''],
    ['5 min 28 s', 5 + 28 / 60, 'min'],
    ['1h 05m', 1 + 5 / 60, 'h'],
    ['5m 30s', 5.5, 'min'],
    ['0.52%', 0.52, '%'],
    ['958 ms', 958, 'ms'],
    ['1,303 / s', 1303, '/s'],
    ['$12.50', 12.5, '$'],
    ['€3 a day', 3, '€ a day'],
    ['1.2k', 1200, ''],
    ['3M', 3e6, ''],
    ['−4', -4, ''],
    ['+7 cars', 7, 'cars'],
    ['~80', 80, ''],
    ['179 632', 179632, ''],
    ['.5', 0.5, ''],
    ['10–20', 15, ''],
    ['20–100 µs', 60, 'µs'],
    ['5 to 10 GB', 7.5, 'GB'],
    ['$10–20', 15, '$'],
    ['$10–$20', 15, '$'],
  ];
  for (const [said, value, unit] of cases) {
    const read = numberWritten(said);
    assert.ok(read && Math.abs(read.value - value) < 1e-9 && read.unit === unit, `${said}: ${JSON.stringify(read)}`);
  }
});

test('a date, a version, a fraction of two numbers, a time of day and words are no numbers', () => {
  for (const said of ['2026-11-30', 'v1.2', '1.2.3', '3/4', '14:30', 'three', '5 cars and 2 vans', '28 s 5 min', '12 of the doors were hung', '']) assert.equal(numberWritten(said), null, said);
});

test('a column is numbers where every cell that says something is one, brought to the unit most are in', () => {
  assert.deepEqual(numbersWritten('Disk', ['1,202 MiB', '–', '1.5 GiB', '980 MiB']), { values: [1202, null, 1536, 980], unit: 'MiB' });
  assert.deepEqual(numbersWritten('Took', ['5 min 30 s', '30 s', '2 min']), { values: [5.5, 0.5, 2], unit: 'min' });
  assert.deepEqual(numbersWritten('Latency (ms)', ['12', 'n/a']), { values: [12, null], unit: 'ms' });
  assert.deepEqual(numbersWritten('Dropped %', ['1', '2']), { values: [1, 2], unit: '%' });
  assert.equal(numbersWritten('Mixed', ['12 ms', '3 GB']), null);
  assert.equal(numbersWritten('Half words', ['12', 'late']), null);
  assert.equal(numbersWritten('Nothing', ['–', '']), null);
});

test('a table is drawn along its first column of words, each column of numbers a series in its unit', () => {
  const chart = chartWritten(['Builder', 'Disk', 'Cars'], [['North', '1,202 MiB', '62.2'], ['South', '980 MiB', '58.9']]);
  assert.deepEqual(chart, {
    title: 'Disk and Cars by Builder',
    labels: ['North', 'South'],
    series: [
      { name: 'Disk', values: [1202, 980], unit: 'MiB' },
      { name: 'Cars', values: [62.2, 58.9] },
    ],
    kind: 'bars',
  });
});

test('numbers that go up along the bottom are lines, others bars; a table with none is no chart', () => {
  assert.equal(chartWritten(['Hour', 'Cars'], [['6', '1'], ['7', '3']])?.kind, 'line');
  assert.equal(chartWritten(['Hour', 'Cars'], [['7', '1'], ['6', '3']])?.kind, 'bars');
  assert.equal(chartWritten(['Hall', 'For'], [['North', 'Doors']]), null);
  assert.equal(chartWritten(['Cars'], [['3']]), null);
  assert.equal(chartWritten(['Hall', 'Cars'], []), null);
  assert.equal(chartWritten(['Hall', ...Array.from({ length: 12 }, (_, n) => `N${n}`)], [['North', ...Array.from({ length: 12 }, () => '1')]])?.series.length, 8);
});

test('what is remembered goes by the headings, and what is no choice is let be', () => {
  assert.equal(writtenKey(['a', 'b']), writtenKey(['a', 'b']));
  assert.notEqual(writtenKey(['a', 'b']), writtenKey(['ab']));
  assert.deepEqual(keptWritten('{"shown":true,"kind":"line"}'), { shown: true, kind: 'line' });
  assert.deepEqual(keptWritten('{"shown":"yes","kind":"pie"}'), { shown: false });
  assert.deepEqual(keptWritten('nothing'), {});
  assert.deepEqual(keptWritten(null), { shown: false });
});
