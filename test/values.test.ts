// A value's rules (decision 0086): its lines as a tree, open to two levels, turned by a person, opened over what a
// search finds; the keys along it; and two values' differences.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { copyOf, diffCounts, diffLines, hasTree, leafOf, openFor, pathOf, pathsOver, rawLines, treeStep, turnedWith, valueDiff, valueFound, valueLines } from '../src/core/values.ts';

const value = { name: 'frame', cells: [{ id: 1, ok: true }, { id: 2, ok: false, note: null }], limits: { torque: { least: { nm: 110 }, most: 130 } } };
const said = (lines: ReturnType<typeof valueLines>) => lines.map((one) => `${'  '.repeat(one.depth - 1)}${one.key}${one.kind === 'branch' ? (one.open ? ' -' : ' +') : `: ${one.says}`}`);

test('a value with something in it has a tree; one with nothing, or no object, has none', () => {
  assert.equal(hasTree(value), true);
  assert.equal(hasTree({}), false);
  assert.equal(hasTree([]), false);
  assert.equal(hasTree('words'), false);
});

test('a leaf says its value as JSON writes it, a long string cut, its type kept for its ink', () => {
  assert.deepEqual(leafOf('two\nlines'), { says: '"two\\nlines"', whole: 'two\nlines', type: 'string' });
  assert.deepEqual(leafOf(null), { says: 'null', whole: 'null', type: 'null' });
  assert.equal(leafOf(false).type, 'boolean');
  assert.equal(leafOf(12).says, '12');
  assert.ok(leafOf('x'.repeat(1000)).says.endsWith('…'));
});

test('the tree opens two levels at first, each branch with its count', () => {
  assert.deepEqual(said(valueLines(value, new Set())), ['name: "frame"', 'cells -', '  0 -', '    id: 1', '    ok: true', '  1 -', '    id: 2', '    ok: false', '    note: null', 'limits -', '  torque -', '    least +', '    most: 130']);
});

test('a branch a person turns is folded or opened from how it started, and turned back again', () => {
  const turned = turnedWith(turnedWith(new Set(), pathOf(pathOf('', 'cells'), '0')), '/limits/torque/least');
  assert.deepEqual(said(valueLines(value, turned)).slice(2, 4), ['  0 +', '  1 -']);
  assert.deepEqual(said(valueLines(value, turned)).slice(-3), ['    least -', '      nm: 110', '    most: 130']);
  const folded = turnedWith(new Set(), '/cells');
  assert.deepEqual(said(valueLines(value, folded)).slice(0, 3), ['name: "frame"', 'cells +', 'limits -']);
  assert.equal(turnedWith(folded, '/cells').size, 0);
});

test('a key that holds a slash or anything else keeps a path of its own', () => {
  assert.notEqual(pathOf('', 'a/b'), pathOf(pathOf('', 'a'), 'b'));
  assert.deepEqual(pathsOver('/limits/torque/least'), ['/limits', '/limits/torque']);
});

test('a search finds lines by key or by value, and opens the branches over them', () => {
  const found = valueFound(value, 'NM');
  assert.deepEqual(found, ['/limits/torque/least/nm']);
  assert.deepEqual([...openFor(found)], ['/limits', '/limits/torque', '/limits/torque/least']);
  const lines = valueLines(value, new Set(), openFor(found));
  assert.ok(lines.some((one) => one.path === '/limits/torque/least/nm'));
  assert.deepEqual(valueFound(value, 'false'), ['/cells/1/ok']);
  assert.deepEqual(valueFound(value, '  '), []);
});

test('the keys go along the lines, → opens a folded branch then goes in, ← folds an open one then goes up', () => {
  const lines = valueLines(value, new Set());
  const least = lines.findIndex((one) => one.path === '/limits/torque/least');
  assert.deepEqual(treeStep(lines, null, 'ArrowDown'), { to: 0 });
  assert.deepEqual(treeStep(lines, 0, 'ArrowDown'), { to: 1 });
  assert.equal(treeStep(lines, lines.length - 1, 'ArrowDown'), null);
  assert.deepEqual(treeStep(lines, least, 'ArrowRight'), { to: least, turn: '/limits/torque/least' });
  assert.deepEqual(treeStep(lines, 1, 'ArrowRight'), { to: 2 });
  assert.deepEqual(treeStep(lines, 1, 'ArrowLeft'), { to: 1, turn: '/cells' });
  assert.deepEqual(treeStep(lines, 3, 'ArrowLeft'), { to: 2 });
  assert.equal(treeStep(lines, 0, 'ArrowRight'), null);
  assert.deepEqual(treeStep(lines, 3, 'End'), { to: lines.length - 1 });
});

test('Copy gives the JSON two spaces in, a string as it is; raw is its lines', () => {
  assert.equal(copyOf({ a: 1 }), '{\n  "a": 1\n}');
  assert.equal(copyOf('as it is'), 'as it is');
  assert.deepEqual(rawLines([1]), ['[', '  1', ']']);
});

test('two values differ by what was added, removed and changed, branch by branch', () => {
  const before = { name: 'frame', crew: 4, cells: ['weld', 'tip'], lamp: true };
  const after = { name: 'frame', crew: 5, cells: ['weld', 'tip', 'dress'], speed: 3 };
  const root = valueDiff(before, after);
  assert.equal(root.change, 'changed');
  assert.deepEqual(
    root.entries!.map((one) => `${one.key} ${one.change}`),
    ['name same', 'crew changed', 'cells changed', 'speed added', 'lamp removed'],
  );
  assert.deepEqual(diffCounts(root), { added: 2, removed: 1, changed: 1 });
  assert.equal(valueDiff({ a: [1] }, { a: [1] }).change, 'same');
});

test("a difference's lines open what changed and fold what is the same, a changed leaf saying what it was", () => {
  const root = valueDiff({ same: { a: 1 }, moved: { b: 1 } }, { same: { a: 1 }, moved: { b: 2 } });
  const lines = diffLines(root, new Set());
  assert.deepEqual(
    lines.map((one) => `${one.key}:${one.change}:${one.kind === 'branch' ? one.open : one.says}`),
    ['same:same:false', 'moved:changed:true', 'b:changed:2'],
  );
  const leaf = lines[2]!;
  assert.equal(leaf.kind === 'leaf' && leaf.was?.says, '1');
  assert.equal(diffLines(root, new Set(['/same'])).length, 4);
});

test('a branch added or removed whole counts once, its entries marked with it', () => {
  const root = valueDiff({}, { cell: { id: 3, ok: true } });
  assert.deepEqual(diffCounts(root), { added: 1, removed: 0, changed: 0 });
  assert.deepEqual(
    diffLines(root, new Set(['/cell'])).map((one) => `${one.key}:${one.change}`),
    ['cell:added', 'id:added', 'ok:added'],
  );
});
