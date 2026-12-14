// A log's rules (decision 0084): lines merged by number, a tone by level, a search's finds and the steps between them,
// what the log is as text.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { LogLine } from '../src/core/logs.ts';
import { cameSaid, foundIn, foundSaid, foundStep, linesFound, logText, logTone, mergeLines } from '../src/core/logs.ts';

const line = (n: number, text = `line ${n}`, extra: Partial<LogLine> = {}): LogLine => ({ n, text, ...extra });

test('lines come after the last had are joined on in order', () => {
  const had = [line(1), line(2)];
  const merged = mergeLines(had, [line(3), line(4)]);
  assert.deepEqual(
    merged.map((one) => one.n),
    [1, 2, 3, 4],
  );
  assert.notEqual(merged, had);
});

test('earlier lines and a line come again are merged once each by number, one come replacing one had', () => {
  const merged = mergeLines([line(5), line(6)], [line(1), line(6, 'again'), line(2)]);
  assert.deepEqual(
    merged.map((one) => one.n),
    [1, 2, 5, 6],
  );
  assert.equal(merged[3]!.text, 'again');
  assert.deepEqual(
    mergeLines([line(1)], []).map((one) => one.n),
    [1],
  );
});

test("a line's tone is its own, else its level's, else plain", () => {
  assert.equal(logTone({ level: 'ERROR' }), 'error');
  assert.equal(logTone({ level: 'fatal' }), 'error');
  assert.equal(logTone({ level: 'warning' }), 'warn');
  assert.equal(logTone({ level: 'debug' }), 'quiet');
  assert.equal(logTone({ level: 'info' }), 'plain');
  assert.equal(logTone({}), 'plain');
  assert.equal(logTone({ level: 'info', tone: 'error' }), 'error');
});

test("a search finds its words in a line, case ignored, each place apart", () => {
  assert.deepEqual(foundIn('Car car CAR', 'car'), [
    [0, 3],
    [4, 7],
    [8, 11],
  ]);
  assert.deepEqual(foundIn('aaaa', 'aa'), [
    [0, 2],
    [2, 4],
  ]);
  assert.deepEqual(foundIn('anything', ''), []);
});

test('the lines found are their places in order, and Enter and Shift+Enter step between them round the ends', () => {
  const lines = [line(1, 'torque ok'), line(2, 'paint'), line(3, 'Torque failed'), line(4, 'wheels')];
  const found = linesFound(lines, 'torque');
  assert.deepEqual(found, [0, 2]);
  assert.deepEqual(linesFound(lines, ''), []);
  assert.equal(foundStep(found, null, 1), 0);
  assert.equal(foundStep(found, null, -1), 2);
  assert.equal(foundStep(found, 0, 1), 2);
  assert.equal(foundStep(found, 2, 1), 0);
  assert.equal(foundStep(found, 0, -1), 2);
  assert.equal(foundStep(found, 2, -1), 0);
  assert.equal(foundStep([], 0, 1), null);
});

test('a search says how many lines it found, and which is the one now', () => {
  assert.equal(foundSaid([], null), 'None found');
  assert.equal(foundSaid([3], null), '1 line');
  assert.equal(foundSaid([1, 4, 9], null), '3 lines');
  assert.equal(foundSaid([1, 4, 9], 4), '2 of 3');
  assert.equal(foundSaid(Array.from({ length: 1200 }, (_, k) => k), 0), '1 of 1,200');
});

test('the log as text is its words a line a line, or with times and levels where whole', () => {
  const at = new Date(2026, 11, 13, 6, 0, 5).getTime();
  const lines = [line(1, 'started', { at, level: 'info' }), line(2, 'no time')];
  assert.equal(logText(lines), 'started\nno time');
  assert.equal(logText(lines, true), '06:00:05 info started\nno time');
});

test('lines come while read above are counted in words', () => {
  assert.equal(cameSaid(1), '1 new line');
  assert.equal(cameSaid(2400), '2,400 new lines');
});
