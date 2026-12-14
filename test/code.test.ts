// A text of code's rules (decision 0087): its lines coloured, the line and column of a place, what a search finds and
// the steps between, and Tab and Shift+Tab on the lines chosen.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { codeLines, indented, lineStarts, matchesIn, matchesOnLine, matchesSaid, matchStep, placeOf } from '../src/core/code.ts';

test("a text's lines are coloured by its language, a line each, an empty line kept", () => {
  const lines = codeLines('const a = 1;\n\n// done', 'ts');
  assert.equal(lines.length, 3);
  assert.equal(lines[0]![0]!.kind, 'keyword');
  assert.deepEqual(lines[1], []);
  assert.equal(lines[2]![0]!.kind, 'comment');
});

test('a place in the text is its line and column, found among where the lines start', () => {
  const starts = lineStarts('ab\ncde\n\nf');
  assert.deepEqual(starts, [0, 3, 7, 8]);
  assert.deepEqual(placeOf(starts, 0), { line: 0, column: 0 });
  assert.deepEqual(placeOf(starts, 5), { line: 1, column: 2 });
  assert.deepEqual(placeOf(starts, 7), { line: 2, column: 0 });
  assert.deepEqual(placeOf(starts, 9), { line: 3, column: 1 });
});

test('a search finds its words case ignored, steps round the ends, and says how many', () => {
  const matches = matchesIn('Torque torque\nTORQUE', 'torque');
  assert.deepEqual(matches, [
    [0, 6],
    [7, 13],
    [14, 20],
  ]);
  assert.equal(matchStep(matches, 0, 1), 0);
  assert.equal(matchStep(matches, 1, 1), 1);
  assert.equal(matchStep(matches, 15, 1), 0);
  assert.equal(matchStep(matches, 7, -1), 0);
  assert.equal(matchStep(matches, 0, -1), 2);
  assert.equal(matchStep([], 0, 1), null);
  assert.equal(matchesSaid(0, null), 'None found');
  assert.equal(matchesSaid(1, null), '1 match');
  assert.equal(matchesSaid(3, 1), '2 of 3');
});

test("the matches on a line are its columns, found by halves", () => {
  const matches = matchesIn('ab ab\nab', 'ab');
  assert.deepEqual(matchesOnLine(matches, 0, 5), [
    [0, 2],
    [3, 5],
  ]);
  assert.deepEqual(matchesOnLine(matches, 6, 8), [[0, 2]]);
});

test('Tab puts an indent at the caret, or indents every line chosen; Shift+Tab takes one off', () => {
  assert.deepEqual(indented('ab', 1, 1, false), { text: 'a  b', from: 3, to: 3 });
  const text = 'one\ntwo\nthree';
  assert.deepEqual(indented(text, 1, 6, false), { text: '  one\n  two\nthree', from: 3, to: 10 });
  assert.deepEqual(indented('  one\n  two\nthree', 3, 10, true), { text: 'one\ntwo\nthree', from: 1, to: 6 });
  // A line with no indent loses nothing.
  assert.deepEqual(indented('one', 0, 3, true), { text: 'one', from: 0, to: 3 });
});
