// A text of code's rules (decision 0087): its lines coloured, the line and column of a place, what a search finds and
// the steps between, and Tab and Shift+Tab on the lines chosen.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { codeLines, indented, lineStarts, matchesIn, matchesOnLine, matchesSaid, matchStep, placeOf, problemSpan, problemStep, columnOf, outOfRoom, withRoom } from '../src/core/code.ts';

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

test('a problem is under the letters it names, or the words of its line, and is never less than a letter wide', () => {
  assert.deepEqual(problemSpan('  heat 260', {}), [2, 10]);
  assert.deepEqual(problemSpan('  heat 260', { from: 8, to: 11 }), [7, 10]);
  assert.deepEqual(problemSpan('coat blu', { from: 6 }), [5, 8]);
  assert.deepEqual(problemSpan('', {}), [0, 1]);
  assert.deepEqual(problemSpan('coat', { from: 9, to: 12 }), [4, 11]);
});

test('a tab stands on the next even column', () => {
  assert.deepEqual([columnOf('\ta', 1), columnOf('a\tb', 2), columnOf('abc', 3)], [2, 2, 3]);
});

test('from problem to problem goes by line, and round', () => {
  const problems = [{ line: 9, says: 'c' }, { line: 2, says: 'a' }, { line: 5, says: 'b' }];
  assert.deepEqual([problemStep(problems, 0, 1)?.says, problemStep(problems, 5, 1)?.says, problemStep(problems, 9, 1)?.says, problemStep(problems, 2, -1)?.says], ['a', 'c', 'a', 'c']);
  assert.equal(problemStep([], 1, 1), null);
});

test('room below is empty lines under the last, kept out of the text told back', () => {
  assert.equal(withRoom('a', 3), 'a\n\n\n');
  assert.equal(withRoom('a', 0), 'a');
  assert.deepEqual(outOfRoom(withRoom('a', 3), 3), { text: 'a', short: 0 }, 'the room alone is no change');
  assert.deepEqual(outOfRoom(withRoom('a\n', 3), 3), { text: 'a\n', short: 0 }, "a text's own last newline is kept");
});

test('a line written in the room below is the text\'s, with the empty lines over it, and the room is made whole again', () => {
  // Written on the room's second line: the empty line over it is the text's now, and two of the room are left.
  assert.deepEqual(outOfRoom('a\n\nx\n', 3), { text: 'a\n\nx', short: 2 });
  // Enter at the end of the last line: a line of the text's own, the room whole under it.
  assert.deepEqual(outOfRoom('a\n\n\n\n', 3), { text: 'a\n', short: 0 });
  // A line of the room taken away: the text as it was, the box a line short.
  assert.deepEqual(outOfRoom('a\n\n', 3), { text: 'a', short: 1 });
  assert.deepEqual(outOfRoom('', 2), { text: '', short: 2 });
});
