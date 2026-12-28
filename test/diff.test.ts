// Two texts' difference (decision 0087): the fewest steps, lines and the words inside them, folds round the changes,
// side by side, and the steps from change to change.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { changeEnd, changeStart, changeStep, changeTop, changesIn, diffLines, diffSaid, foldedLines, foldSaid, linesIn, lineStep, pieceStep, placesOf, rowKeyOf, sideBySide, steps, threadIdentity, threadsByRow, wholeRow, wordsOf } from '../src/core/diff.ts';

const said = (older: string, newer: string) => diffLines(older, newer).map((one) => `${{ same: ' ', removed: '-', added: '+' }[one.kind]}${one.pieces.map((p) => (p.kind === 'same' ? p.text : `[${p.text}]`)).join('')}`);

test('the fewest steps keep what is the same and say what was taken out and put in', () => {
  assert.deepEqual(steps([...'abcabba'], [...'cbabac']).filter((one) => one !== '=').length, 5);
  assert.deepEqual(steps([], [1, 2]), ['+', '+']);
  assert.deepEqual(steps([1, 2], []), ['-', '-']);
  assert.deepEqual(steps([1, 2, 3], [1, 2, 3]), ['=', '=', '=']);
  assert.deepEqual(steps([1, 2, 3], [1, 9, 3]), ['=', '-', '+', '=']);
});

test('past the most steps, all of one is said taken out and all of the other put in', () => {
  const a = Array.from({ length: 50 }, (_, k) => k);
  const b = Array.from({ length: 50 }, (_, k) => k + 100);
  assert.deepEqual(steps(a, b, undefined, 10).join(''), `${'-'.repeat(50)}${'+'.repeat(50)}`);
});

test("a text's lines leave out the last line's end", () => {
  assert.deepEqual(linesIn(''), []);
  assert.deepEqual(linesIn('a\nb\n'), ['a', 'b']);
  assert.deepEqual(linesIn('a\n\nb'), ['a', '', 'b']);
  assert.deepEqual(wordsOf('crew = 4;'), ['crew', ' ', '=', ' ', '4', ';']);
  assert.deepEqual(wordsOf('speed = 3.25'), ['speed', ' ', '=', ' ', '3.25']);
});

test('a line changed marks the words that changed in the line taken out and the line put in', () => {
  assert.deepEqual(said('name = "frame"\ncrew = 4\nlamp = true\n', 'name = "frame"\ncrew = 5\nlamp = true\n'), [' name = "frame"', '-crew = [4]', '+crew = [5]', ' lamp = true']);
});

test('a line changed past recognition is said whole, not as scattered words', () => {
  assert.deepEqual(said('alpha beta gamma\n', 'one two three\n'), ['-[alpha beta gamma]', '+[one two three]']);
});

test('lines only put in or taken out have their numbers on their side alone', () => {
  const lines = diffLines('a\nb\n', 'a\nx\nb\n');
  assert.deepEqual(
    lines.map((one) => [one.kind, one.older, one.newer]),
    [
      ['same', 1, 1],
      ['added', null, 2],
      ['same', 2, 3],
    ],
  );
  assert.deepEqual(diffSaid(lines), { added: 1, removed: 0 });
});

test('long runs of kept lines fold, three kept either side of a change, none at the ends', () => {
  const older = Array.from({ length: 20 }, (_, k) => `line ${k}`).join('\n');
  const newer = older.replace('line 10', 'line ten');
  const rows = foldedLines(diffLines(older, newer));
  const kinds = rows.map((one) => (one.kind === 'fold' ? `fold ${one.lines.length}` : one.kind));
  assert.deepEqual(kinds, ['fold 7', 'same', 'same', 'same', 'removed', 'added', 'same', 'same', 'same', 'fold 6']);
  assert.equal(foldSaid(rows[0] as never), '7 lines the same');
  // A fold opened by its place shows its lines.
  const opened = foldedLines(diffLines(older, newer), 3, new Set([0]));
  assert.equal(opened[0]!.kind, 'same');
});

test('side by side, a kept line stands on both sides and a run taken out beside the run put in', () => {
  const rows = sideBySide(diffLines('a\nb\nc\nd\n', 'a\nB\nc\nd\ne\n'));
  assert.deepEqual(
    rows.map((one) => (one.kind === 'pair' ? `${one.left?.kind ?? '·'}/${one.right?.kind ?? '·'}` : 'fold')),
    ['same/same', 'removed/added', 'same/same', 'same/same', '·/added'],
  );
});

test('the keys go from change to change, a run of changed rows one change, without going round', () => {
  const rows = diffLines('a\nb\nc\nd\ne\n', 'a\nB\nc\nd\nE\n');
  const changes = changesIn(rows);
  assert.deepEqual(changes, [1, 5]);
  assert.equal(changeStep(changes, null, 1), 1);
  assert.equal(changeStep(changes, 1, 1), 5);
  assert.equal(changeStep(changes, 5, 1), null);
  assert.equal(changeStep(changes, 5, -1), 1);
  assert.equal(changeStep(changes, null, -1), 5);
  assert.deepEqual(changesIn(sideBySide(rows)), [1, 4]);
});

test('a change ends at the last changed row of its run, in one column and side by side', () => {
  const rows = diffLines('a\nb\nc\nd\ne', 'a\nB\nC\nd\nE');
  assert.equal(changeEnd(rows, 1), 4, 'two taken out and two put in');
  assert.equal(changeEnd(rows, 3), 4, 'from a row inside the run');
  assert.equal(changeEnd(rows, 6), 7, 'the last run, to the last row');
  assert.equal(changeEnd(sideBySide(rows), 1), 2);
});

test('a change starts at the first changed row of its run, in one column and side by side', () => {
  const rows = diffLines('a\nb\nc\nd\ne', 'a\nB\nC\nd\nE');
  assert.equal(changeStart(rows, 1), 1, 'from the first row');
  assert.equal(changeStart(rows, 3), 1, 'from a row inside the run');
  assert.equal(changeStart(rows, 4), 1, 'from the last row');
  assert.equal(changeStart(sideBySide(rows), 2), 1);
  assert.equal(changeStart(diffLines('a\nb\nc', 'A\nB\nc'), 3), 0, 'a run at the very first row');
});

test('a box shows a change from two rows over its first line, the mark a third of the way down where that will do', () => {
  // A box 300 high, the mark at 1000 in a line that ends at 1020.
  assert.equal(changeTop(1000, 1020, 300), 900, 'a mark on its change’s first line stands a third of the way down');
  assert.equal(changeTop(1000, 1020, 300, 940), 900, 'so does a change whose beginning is in sight there');
  assert.equal(changeTop(1000, 1020, 300, 900), 900, 'and one that begins at the very top');
  assert.equal(changeTop(1000, 1020, 300, 760), 760, 'a beginning over the top is scrolled to, no further');
  assert.equal(changeTop(1000, 1020, 300, 720), 720, 'as long as the whole marked line still stands in the box');
  // The line ending at `bottom` is the one that has to stand whole (`wholeRow`): for a change marked two lines or more
  // past its beginning it is the change's first line, no longer the marked one (moonglass-400).
  assert.equal(changeTop(1000, 1020, 300, 719), 900, 'where that line cannot, the mark is a third of the way down');
  assert.equal(changeTop(1000, 260, 300, 200), 200, 'a first line that ends far over the mark: the box shows the beginning');
});

test('a change marked two lines or more past its beginning holds its first line whole, any other its marked line', () => {
  const gains = diffLines('s\na\nb\nc\ne', 's\na more\nb more\nc more\ne'); // rows: s, −a, −b, −c, +a, +b, +c, e
  assert.equal(wholeRow(gains, 4), 1, 'three lines that only gained words, marked on the first new one');
  const two = diffLines('s\na\nb\ne', 's\na more\nb more\ne');
  assert.equal(wholeRow(two, 3), 1, 'two of them');
  const one = diffLines('s\na\ne', 's\na more\ne');
  assert.equal(wholeRow(one, 2), 2, 'one line put for another keeps to its marked line, where the words are');
  assert.equal(wholeRow(gains, 1), 1, 'marked on its beginning');
  assert.equal(wholeRow(sideBySide(gains), 1), 1, 'side by side');
});

// The pieces of one file, gone through with one key (moonglass-397).
const piece = (changes: number[], at: number | null = null, shown = true) => ({ changes, at, shown });

test('a step goes on within its piece, then to the first change of the next one, or back to the last of the one before', () => {
  const file = [piece([2, 6], 2), piece([4]), piece([1, 9])];
  assert.deepEqual(pieceStep(file, 0, 1), { piece: 0, at: 6 });
  assert.deepEqual(pieceStep([piece([2, 6], 6), ...file.slice(1)], 0, 1), { piece: 1, at: 4 });
  assert.deepEqual(pieceStep([piece([2, 6]), piece([4]), piece([1, 9], 1)], 2, -1), { piece: 1, at: 4 });
  assert.deepEqual(pieceStep([piece([2, 6]), piece([4], 4)], 1, -1), { piece: 0, at: 6 });
});

test('a piece with no change and one that is not shown are passed over', () => {
  assert.deepEqual(pieceStep([piece([2], 2), piece([]), piece([3], null, false), piece([5])], 0, 1), { piece: 3, at: 5 });
  assert.deepEqual(pieceStep([piece([2]), piece([]), piece([3], null, false), piece([5], 5)], 3, -1), { piece: 0, at: 2 });
  assert.deepEqual(pieceStep([piece([2]), piece([]), piece([5])], 1, 1), { piece: 2, at: 5 }, 'begun in one with no change');
  assert.deepEqual(pieceStep([piece([2, 6], 2, false), piece([5])], 0, 1), { piece: 1, at: 5 }, 'the mark’s piece hidden since');
});

test('a piece that does not hold the mark is begun at its first change, or its last going back', () => {
  const file = [piece([2], 2), piece([3, 7])];
  assert.deepEqual(pieceStep(file, 1, 1), { piece: 1, at: 3 });
  assert.deepEqual(pieceStep(file, 1, -1), { piece: 1, at: 7 });
});

test('the steps do not go round: nothing after the last change of the last piece, nor before the first', () => {
  assert.equal(pieceStep([piece([2]), piece([3], 3)], 1, 1), null);
  assert.equal(pieceStep([piece([2], 2), piece([3])], 0, -1), null);
  assert.equal(pieceStep([piece([2], 2), piece([])], 0, 1), null);
});

// What is said of a line, and a line chosen (moonglass-236).
const LONG = Array.from({ length: 30 }, (_, n) => `line ${n + 1}`).join('\n');
const CHANGED = LONG.replace('line 15', 'line fifteen');

test('a line is known by its number in the newer text, one taken out by its number in the older', () => {
  const rows = diffLines('a\nb', 'a\nc');
  assert.deepEqual(rows.map(placesOf), [[{ side: 'newer', line: 1 }], [{ side: 'older', line: 2 }], [{ side: 'newer', line: 2 }]]);
  assert.deepEqual(sideBySide(rows).map(placesOf), [[{ side: 'newer', line: 1 }], [{ side: 'older', line: 2 }, { side: 'newer', line: 2 }]], 'a kept line is one place on both sides');
});

test('kept lines with something said of one of them are not folded away', () => {
  const lines = diffLines(LONG, CHANGED);
  const folds = (noted: string[]) => foldedLines(lines, 3, new Set(), new Set(noted)).filter((one) => one.kind === 'fold').length;
  assert.equal(folds([]), 2);
  assert.equal(folds(['newer:2']), 1);
  assert.equal(folds(['older:2']), 2, 'a kept line is the newer text’s');
  assert.equal(folds(['newer:13', 'newer:17']), 2, 'one in sight beside a fold opens nothing');
});

test('the keys go from line to line past a fold, keep to the side they are on, and cross a pair', () => {
  const rows = sideBySide(foldedLines(diffLines(LONG, CHANGED), 3));
  const at = (side: 'older' | 'newer', line: number) => ({ side, line });
  assert.deepEqual(lineStep(rows, null, 'ArrowDown'), at('newer', 12), 'from nowhere the first there is');
  assert.deepEqual(lineStep(rows, at('newer', 14), 'ArrowDown'), at('newer', 15));
  assert.deepEqual(lineStep(rows, at('newer', 15), 'ArrowLeft'), at('older', 15));
  assert.deepEqual(lineStep(rows, at('older', 15), 'ArrowRight'), at('newer', 15));
  assert.deepEqual(lineStep(rows, at('older', 15), 'ArrowUp'), at('newer', 14));
  assert.equal(lineStep(rows, at('newer', 14), 'ArrowLeft'), null);
  assert.deepEqual(lineStep(rows, at('newer', 14), 'End'), at('newer', 18));
  assert.equal(lineStep(rows, at('newer', 18), 'ArrowDown'), null);
  assert.equal(lineStep(rows, at('newer', 18), 'x'), null);
});

test('a row is known by what it holds, so it is the same row as a fold above it opens', () => {
  const lines = diffLines(LONG, CHANGED);
  const keys = (opened: number[]) => foldedLines(lines, 3, new Set(opened)).map(rowKeyOf);
  assert.ok(keys([]).filter((one) => !one.startsWith('fold')).every((one) => keys([0]).includes(one)));
  assert.equal(new Set(keys([0])).size, keys([0]).length);
});

test('threads follow their own lines, older first in a pair and only once on a kept line', () => {
  const lines = diffLines('old\ngone\nkept', 'new\nkept');
  const keys = new Set(['newer:1', 'older:1', 'newer:2']);
  const left = { side: 'older', line: 1 };
  const right = { side: 'newer', line: 1 };
  const kept = { side: 'newer', line: 2 };
  assert.deepEqual([...threadsByRow(lines, keys)], [[0, [left]], [2, [right]], [3, [kept]]]);
  assert.deepEqual([...threadsByRow(sideBySide(lines), keys)], [[0, [left, right]], [2, [kept]]]);
});

test('pairing changes the identity of a draft only when the compared texts also change', () => {
  const lines = diffLines('old', 'new');
  const first = threadIdentity(null, lines, lines[0]!);
  const paired = threadIdentity(first, lines, sideBySide(lines)[0]!);
  const next = diffLines('old', 'other');
  const still = threadIdentity(paired, next, sideBySide(next)[0]!);
  const alone = diffLines('old', '');
  const reset = threadIdentity(still, alone, alone[0]!);
  assert.deepEqual([first.revision, paired.revision, still.revision, reset.revision], [0, 0, 0, 1]);
});

// A piece of a file, its lines numbered as in the file (moonglass-391).
const numbers = (lines: ReturnType<typeof diffLines>) => lines.map((one) => [one.kind, one.older, one.newer]);

test('each side of a piece is numbered from the line it begins at in its file', () => {
  assert.deepEqual(numbers(diffLines('a\nb\nc', 'a\nx\nc\nd', 40, 43)), [
    ['same', 40, 43],
    ['removed', 41, null],
    ['added', null, 44],
    ['same', 42, 45],
    ['added', null, 46],
  ]);
});

test('with no first numbers said, both sides count from 1', () => {
  assert.deepEqual(diffLines('a\nb', 'a\nc'), diffLines('a\nb', 'a\nc', 1, 1));
  assert.deepEqual(numbers(diffLines('a\nb', 'a\nc', undefined, 7)), [['same', 1, 7], ['removed', 2, null], ['added', null, 8]]);
});

test('an empty side has no numbers, though git says it begins at line 0', () => {
  assert.deepEqual(numbers(diffLines('', 'a\nb', 0, 1)), [['added', null, 1], ['added', null, 2]]);
  assert.deepEqual(numbers(diffLines('a', '', 12, 0)), [['removed', 12, null]]);
});

test('a first number that is not whole or is under 1 counts as 1', () => {
  for (const from of [0, -3, 2.5, NaN, Infinity]) assert.deepEqual(diffLines('a\nb', 'a\nc', from, from), diffLines('a\nb', 'a\nc'), String(from));
});

test('threads and the keys find a line by the number it shows', () => {
  const rows = sideBySide(diffLines('a\nb\nc', 'a\nx\nc', 40, 43));
  const at = (side: 'older' | 'newer', line: number) => ({ side, line });
  assert.deepEqual([...threadsByRow(rows, new Set(['newer:45', 'older:41']))], [[1, [at('older', 41)]], [2, [at('newer', 45)]]]);
  assert.deepEqual(lineStep(rows, null, 'ArrowDown'), at('newer', 43));
  assert.deepEqual(lineStep(rows, at('newer', 44), 'ArrowLeft'), at('older', 41));
  assert.deepEqual(lineStep(rows, at('newer', 44), 'ArrowDown'), at('newer', 45));
});

test('a fold opens with the file’s numbers right on both sides of it', () => {
  const lines = diffLines(LONG, CHANGED, 100, 200);
  const shown = (opened: number[]) => foldedLines(lines, 3, new Set(opened)).map((one) => (one.kind === 'fold' ? `fold ${one.lines.length}` : `${one.older ?? '·'}/${one.newer ?? '·'}`));
  assert.deepEqual(shown([]).slice(0, 5), ['fold 11', '111/211', '112/212', '113/213', '114/·']);
  assert.deepEqual(shown([0]).slice(9, 15), ['109/209', '110/210', '111/211', '112/212', '113/213', '114/·']);
});
