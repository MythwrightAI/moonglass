import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { OutlineNode } from '../src/core/outline.ts';
import { altMove, branches, dropOn, dropPlace, mayGo, moved, nextMark, opened, placeOf } from '../src/core/outline.ts';
import { linesOf } from '../src/core/tree.ts';

const tree: OutlineNode[] = [
  { id: 'a', name: 'A', children: [{ id: 'a1', name: 'A1' }, { id: 'a2', name: 'A2', children: [{ id: 'a2x', name: 'A2x' }] }] },
  { id: 'b', name: 'B' },
  { id: 'c', name: 'C' },
];
const shape = (nodes: readonly OutlineNode[]): string => nodes.map((one) => (one.children?.length ? `${one.id}(${shape(one.children)})` : one.id)).join(' ');

test('a thing is moved under a parent at a place, never under itself or within itself', () => {
  assert.equal(shape(moved(tree, 'c', 'a', 1)), 'a(a1 c a2(a2x)) b');
  assert.equal(shape(moved(tree, 'a1', null, 3)), 'a(a2(a2x)) b c a1');
  assert.equal(mayGo(tree, 'a', 'a2x'), false);
  assert.equal(shape(moved(tree, 'a', 'a2x', 0)), shape(tree), 'refused, the tree is as it was');
  assert.deepEqual(placeOf(tree, 'a2x'), { parent: 'a2', index: 0 });
});

test('Alt and the arrows move a thing up and down among its siblings, right into the one above, left out after its parent', () => {
  assert.deepEqual(altMove(tree, 'b', 'ArrowUp'), { parent: null, index: 0 });
  assert.deepEqual(altMove(tree, 'b', 'ArrowDown'), { parent: null, index: 2 });
  assert.equal(altMove(tree, 'c', 'ArrowDown'), null);
  assert.equal(altMove(tree, 'a', 'ArrowUp'), null);
  assert.deepEqual(altMove(tree, 'b', 'ArrowRight'), { parent: 'a', index: 2 });
  assert.equal(altMove(tree, 'a', 'ArrowRight'), null);
  assert.deepEqual(altMove(tree, 'a2x', 'ArrowLeft'), { parent: 'a', index: 2 });
  assert.equal(altMove(tree, 'b', 'ArrowLeft'), null);
  const place = altMove(tree, 'b', 'ArrowDown')!;
  assert.equal(shape(moved(tree, 'b', place.parent, place.index)), 'a(a1 a2(a2x)) c b');
});

test('a drag lands before, inside or after a line by how far down it is, and the place counts without the thing moved', () => {
  const lines = linesOf(tree, new Set(['a']), '');
  assert.deepEqual(dropOn(lines, 3, 0.1), { line: 'b', where: 'before' });
  assert.deepEqual(dropOn(lines, 3, 0.5), { line: 'b', where: 'inside' });
  assert.deepEqual(dropOn(lines, 3, 0.9), { line: 'b', where: 'after' });
  assert.deepEqual(dropPlace(tree, 'a', { line: 'c', where: 'after' }), { parent: null, index: 2 });
  assert.equal(shape(moved(tree, 'a', null, 2)), 'b c a(a1 a2(a2x))');
  assert.deepEqual(dropPlace(tree, 'c', { line: 'a1', where: 'before' }), { parent: 'a', index: 0 });
  assert.deepEqual(dropPlace(tree, 'c', { line: 'b', where: 'inside' }), { parent: 'b', index: 0 });
  assert.equal(dropPlace(tree, 'a', { line: 'a2', where: 'inside' }), null, 'never within itself');
  assert.equal(dropPlace(tree, 'b', { line: 'b', where: 'after' }), null);
});

test('Expand all opens every branch; the things opened lately are kept, the last first; a mark turns round', () => {
  assert.deepEqual(branches(tree), ['a', 'a2']);
  assert.deepEqual(opened(['b', 'a1'], 'a1'), ['a1', 'b']);
  const column = { id: 'flag', name: 'Flag', kind: 'mark' as const, marks: ['', '!', '?'] };
  assert.equal(nextMark(column, undefined), '!');
  assert.equal(nextMark(column, '?'), '');
});
