import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { OutlineNode } from '../src/core/outline.ts';
import { altMove, branches, currentOf, dropOn, dropPlace, foldedHolding, holding, keptInSight, lineOpening, loadRefusal, mayGo, moved, nextMark, opened, overLine, placeholderId, placeOf, toggled, toLoad, underShown, withLoaded } from '../src/core/outline.ts';
import type { Loaded } from '../src/core/outline.ts';
import { everywhereWords, foundIn, linesOf, nothingSaid, saysEvery, wordsOf } from '../src/core/tree.ts';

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

const steps: OutlineNode[] = [
  { id: 'setup', name: 'Initial setup', children: [{ id: 'stack', name: 'Stack', mark: '✓', state: 'done' }, { id: 'windows', name: 'Windows', mark: '2', state: 'now' }] },
  { id: 'build', name: 'Build setup', count: 3, children: [{ id: 'board', name: 'Board', state: 'later' }] },
];

test('the current thing is the one given, else the first whose state is now; one not in the tree is none', () => {
  assert.equal(currentOf(steps), 'windows');
  assert.equal(currentOf(steps, 'board'), 'board');
  assert.equal(currentOf(steps, null), null, 'an app may say there is none');
  assert.equal(currentOf(steps, 'gone'), null);
  assert.equal(currentOf([{ id: 'a', name: 'A' }]), null);
});

test('a folded branch holding the current thing is dotted, and an open one or one not holding it is not', () => {
  assert.deepEqual(holding(steps, 'windows'), ['setup']);
  assert.deepEqual([...foldedHolding(steps, 'windows', new Set())], ['setup']);
  assert.deepEqual([...foldedHolding(steps, 'windows', new Set(['setup']))], []);
  assert.deepEqual([...foldedHolding(steps, 'stack', new Set(['build']))], ['setup']);
  assert.deepEqual([...foldedHolding(steps, null, new Set())], []);
});

test('a branch opened or shut gives a new set, the one given kept as it was', () => {
  const was = new Set(['setup']);
  const next = toggled(was, 'build', true);
  assert.deepEqual([...next].sort(), ['build', 'setup']);
  assert.deepEqual([...was], ['setup']);
  assert.deepEqual([...toggled(next, 'setup', false)], ['build']);
});

test('a lazy thing opens to a loading line, then its children, or the sentence that refused them', () => {
  const tree: OutlineNode[] = [{ id: 'a', name: 'Archive', lazy: true }, { id: 'b', name: 'Board', lazy: true, children: [{ id: 'b1', name: 'Own' }] }, { id: 'c', name: 'Cards' }];
  const loading = withLoaded(tree, new Map());
  assert.deepEqual(loading[0]!.children, [{ id: placeholderId('a'), name: 'Loading…', placeholder: 'loading' }]);
  assert.deepEqual(loading[1]!.children, [{ id: 'b1', name: 'Own' }], 'children the app gave are its own');
  assert.equal(loading[2], tree[2], 'a thing with nothing lazy is the same thing');
  assert.deepEqual(linesOf(loading, new Set(['a'])).map((line) => line.node.name), ['Archive', 'Loading…', 'Board', 'Cards']);
  const refused = withLoaded(tree, new Map<string, Loaded>([['a', { state: 'refused', why: 'The archive is locked.' }]]));
  assert.deepEqual(refused[0]!.children, [{ id: placeholderId('a'), name: 'The archive is locked.', placeholder: 'refused' }]);
  const had = withLoaded(tree, new Map<string, Loaded>([['a', { state: 'done', children: [{ id: 'a1', name: '2026', lazy: true }] }]]));
  assert.deepEqual(had[0]!.children!.map((one) => one.name), ['2026']);
  assert.equal(had[0]!.children![0]!.children![0]!.placeholder, 'loading', 'a lazy child is lazy in its turn');
});

test('only lazy things open and never asked are fetched, and a refusal is said in a sentence', () => {
  const tree: OutlineNode[] = [{ id: 'a', name: 'A', lazy: true }, { id: 'b', name: 'B', lazy: true }, { id: 'c', name: 'C', lazy: true, children: [{ id: 'c1', name: 'C1' }] }];
  assert.deepEqual(toLoad(tree, new Set(['a', 'c']), new Map()), ['a']);
  assert.deepEqual(toLoad(tree, new Set(['a']), new Map<string, Loaded>([['a', { state: 'loading' }]])), []);
  assert.deepEqual(toLoad(tree, new Set(['a', 'a1']), new Map<string, Loaded>([['a', { state: 'done', children: [{ id: 'a1', name: 'A1', lazy: true }] }]])), ['a1']);
  assert.equal(loadRefusal(new Error('The server said no.')), 'The server said no.');
  assert.equal(loadRefusal(null), 'These could not be had: open it again to ask once more.');
});

// Decision 0073: the outline as a side panel and as a step rail.
import { cursorOf, foldMarkOf, foldsBare, guidesOf, litOf, opens, outlineKey, statesOf } from '../src/core/outline.ts';

test('a line may stand in several states at once, and one of them now makes it the current one', () => {
  assert.deepEqual(statesOf({}), []);
  assert.deepEqual(statesOf({ state: 'done' }), ['done']);
  assert.deepEqual(statesOf({ state: ['done', 'in-view'] }), ['done', 'in-view']);
  const steps: OutlineNode[] = [{ id: 's', name: 'S', children: [{ id: 'one', name: 'One', state: ['done'] }, { id: 'two', name: 'Two', state: ['in-view', 'now'] }] }];
  assert.equal(currentOf(steps), 'two');
});

test('an action line or a placeholder is never opened or kept among the recents; a thing or a section is', () => {
  assert.equal(opens({ id: 'a', name: 'A' }), true);
  assert.equal(opens({ id: 'a', name: 'A', line: 'section' }), true);
  assert.equal(opens({ id: 'n', name: 'New step', line: 'action', keys: 'Ctrl+N' }), false);
  assert.equal(opens({ id: 'p', name: 'Loading', placeholder: 'loading' }), false);
});

test('the keyboard lands on the line asked for, else on the current one, else on the first, each only where it shows', () => {
  const lines = linesOf(tree, new Set(['a']));
  assert.equal(cursorOf(lines, 'b', 'a1'), 'b');
  assert.equal(cursorOf(lines, null, 'a1'), 'a1');
  assert.equal(cursorOf(lines, undefined, 'a2x'), 'a', 'the current one folded away: the first line');
  assert.equal(cursorOf(lines, 'gone', null), 'a');
  assert.equal(cursorOf([], 'a', 'a'), null);
});

test('with the side keys left to the page, ← and → on a leaf are not the outline’s, and still open and shut a branch', () => {
  const lines = linesOf(tree, new Set(['a']));
  assert.deepEqual(outlineKey(lines, 'a1', 'ArrowLeft'), { focus: 'a' });
  assert.equal(outlineKey(lines, 'a1', 'ArrowLeft', 'branches'), null);
  assert.equal(outlineKey(lines, 'b', 'ArrowRight', 'branches'), null);
  assert.deepEqual(outlineKey(lines, 'a', 'ArrowLeft', 'branches'), { toggle: 'a', to: false });
  assert.deepEqual(outlineKey(lines, 'a2', 'ArrowRight', 'branches'), { toggle: 'a2', to: true });
  assert.deepEqual(outlineKey(lines, 'a1', 'ArrowDown', 'branches'), { focus: 'a2' });
});

test('a tree’s lines run down from each branch past its children, a tee to each but the last, which ends the line', () => {
  const lines = linesOf(tree, new Set(['a', 'a2']));
  const drawn = guidesOf(lines).map(({ guides, joint }, at) => `${lines[at]!.node.id}:${guides.join(',')}:${joint ?? '-'}`);
  assert.deepEqual(drawn, ['a::-', 'a1::tee', 'a2::last', 'a2x:none:last', 'b::-', 'c::-']);
  const deeper: OutlineNode[] = [{ id: 'p', name: 'P', children: [{ id: 'q', name: 'Q', children: [{ id: 'r', name: 'R' }] }, { id: 's', name: 'S' }] }];
  const more = guidesOf(linesOf(deeper, new Set(['p', 'q'])));
  assert.deepEqual(more.map(({ guides, joint }) => `${guides.join(',')}:${joint ?? '-'}`), [':-', ':tee', 'through:last', ':last']);
});

test('a search finds a line by every word typed, in any order, and says so where none does (gap 99)', () => {
  const nodes = [
    { id: 'a', name: 'Body line', children: [{ id: 'b', name: 'Door specs' }] },
    { id: 'c', name: 'Paint shop' },
  ];
  assert.deepEqual(wordsOf('  Specs   DOOR '), ['specs', 'door']);
  assert.equal(saysEvery('Door specs', wordsOf('spec door')), true);
  assert.equal(saysEvery('Door specs', wordsOf('spec paint')), false);
  assert.deepEqual(linesOf(nodes, new Set(), 'specs door').map((one) => one.node.id), ['a', 'b']);
  assert.deepEqual(linesOf(nodes, new Set(), 'shop paint').map((one) => one.node.id), ['c']);
  assert.equal(nothingSaid(' zzz '), 'Nothing listed here says “zzz”.');
  assert.equal(everywhereWords('door'), '“door”');
  assert.equal(everywhereWords('a'.repeat(70)), `“${'a'.repeat(60)}…”`);
});

test('a name is cut where each word searched is found, case aside, and its pieces put together are the name as it was', () => {
  const said = (name: string, typed: string) => foundIn(name, typed).map(({ text, found }) => (found ? `[${text}]` : text)).join('');
  const cases: [string, string, string][] = [
    ['Door specs', 'spec', 'Door [spec]s'],
    ['Door specs', 'SPECS door', '[Door] [specs]'],
    ['Paint shop', 'zzz', 'Paint shop'],
    ['Paint shop', '   ', 'Paint shop'],
    ['Banana', 'ana', 'B[anana]'],
    ['1 · What things cost', 'cost what', '1 · [What] things [cost]'],
    ['', 'door', ''],
  ];
  for (const [name, typed, marked] of cases) {
    assert.equal(said(name, typed), marked, `${name} searched for ${typed}`);
    assert.equal(foundIn(name, typed).map((one) => one.text).join(''), name);
  }
});

test('words under a section stand there while it is open, and where it has nothing under it to fold', () => {
  const line = (more: object) => ({ node: { id: 'docs', name: 'Documents', line: 'section' as const }, branch: true, open: true, ...more });
  assert.equal(underShown(line({})), true);
  assert.equal(underShown(line({ open: false })), false, 'put away with it as it is folded');
  assert.equal(underShown(line({ branch: false, open: false })), true, 'a section with nothing in it yet still says what it is for');
  assert.equal(underShown(line({ node: { id: 'spec', name: 'Spec' } })), false, 'only a section has words under it');
});

/** Lines of these heights one under another from `top`, `gap` apart, and a count of the boxes asked for. */
const stacked = (heights: readonly number[], { top = 0, gap = 0 } = {}) => {
  let y = top;
  const boxes = heights.map((height) => {
    const box = { top: y, bottom: y + height };
    y += height + gap;
    return box;
  });
  const asked = { times: 0 };
  return { asked, over: (at: number) => overLine(boxes.length, (index) => ((asked.times += 1), boxes[index]!), at) };
};

test('a thing dragged over lines evenly apart is over the line it points at, however far the list is scrolled', () => {
  const { over } = stacked(Array(40).fill(28), { top: -224 });
  assert.deepEqual(over(-224 + 9 * 28 + 14), { index: 9, fraction: 0.5 });
  assert.deepEqual(over(0), { index: 8, fraction: 0 });
});

test('a thing dragged over lines not evenly apart is over the line last begun, and over words between two it is at the end of the first', () => {
  const { over } = stacked([26, 28, 46, 28], { gap: 4 });
  assert.deepEqual(over(13), { index: 0, fraction: 0.5 });
  assert.deepEqual(over(28), { index: 0, fraction: 1 }, 'in the gap under it');
  assert.deepEqual(over(37), { index: 1, fraction: 0.25 });
  assert.deepEqual(over(85), { index: 2, fraction: 0.5 });
  assert.deepEqual(over(112), { index: 3, fraction: 0 });
});

test('a thing dragged over the first line is before it, past the last is after it, and with no lines is over none', () => {
  const { over } = stacked([28, 28, 28], { top: 100 });
  assert.deepEqual(over(-5), { index: 0, fraction: 0 });
  assert.deepEqual(over(400), { index: 2, fraction: 1 });
  assert.deepEqual(stacked([]).over(10), { index: 0, fraction: 1 });
});

test('finding the line under a thing dragged over thousands reads some twelve of their boxes, not all', () => {
  const { over, asked } = stacked(Array(4000).fill(28));
  assert.deepEqual(over(3123 * 28 + 7), { index: 3123, fraction: 0.25 });
  assert.ok(asked.times <= 14, `${asked.times} boxes read of 4000`);
});

test('a pointer over or under the box that scrolls is taken to the nearest of it that is in sight', () => {
  assert.equal(keptInSight(150, { top: 100, bottom: 400 }), 150);
  assert.equal(keptInSight(40, { top: 100, bottom: 400 }), 100);
  assert.equal(keptInSight(520, { top: 100, bottom: 400 }), 399.5);
});

test('a line is lit where the keyboard was put or the current thing is, and the first of an outline just opened is not', () => {
  const lines = linesOf(tree, new Set(['a']));
  assert.equal(litOf(lines, 'b', 'a1'), 'b');
  assert.equal(litOf(lines, null, 'a1'), 'a1');
  assert.equal(litOf(lines, undefined, null), null);
  assert.equal(litOf(lines, 'gone', 'a2x'), null);
});

test('an outline with sections folds by the boxed plus and minus, one without by the arrow, and either as the app says', () => {
  const plain: OutlineNode[] = [{ id: 'a', name: 'A', children: [{ id: 'a1', name: 'A1' }] }];
  const headed: OutlineNode[] = [{ id: 'n', name: 'New', line: 'action' }, { id: 's', name: 'Steps', line: 'section', children: plain }];
  assert.equal(foldMarkOf(undefined, 'line', plain), 'chevron');
  assert.equal(foldMarkOf(undefined, 'line', headed), 'box');
  assert.equal(foldMarkOf(undefined, 'group', []), 'box');
  assert.equal(foldMarkOf('triangle', 'group', headed), 'triangle');
});

test('a group with nothing in it yet folds where it has words to put away, and a line of the panel does not', () => {
  const empty: OutlineNode = { id: 'docs', name: 'Documents', line: 'section' };
  assert.equal(foldsBare(empty, 'group', true), true);
  assert.equal(foldsBare(empty, 'group', false), false, 'nothing to put away');
  assert.equal(foldsBare(empty, 'line', true), false);
  assert.equal(foldsBare({ ...empty, children: [{ id: 'spec', name: 'Spec' }] }, 'group', true), false, 'it folds by what it holds');
  assert.equal(foldsBare({ id: 'spec', name: 'Spec' }, 'group', true), false);
});

test('a line that opens a thing stands for it where the thing has no line of its own', () => {
  const course: OutlineNode[] = [
    { id: 'shaders', name: 'Shaders', children: [{ id: 'first', name: 'First' }, { id: 'light', name: 'Light', opens: 'light-lesson', children: [{ id: 'diffuse', name: 'Diffuse' }] }] },
  ];
  assert.equal(lineOpening(course, 'light-lesson'), 'light');
  assert.equal(lineOpening(course, 'first'), 'first', 'a thing with a line of its own is that line');
  assert.equal(lineOpening(course, 'gone'), null);
  assert.equal(currentOf(course, 'light-lesson'), 'light', 'the current thing is the line that opens it');
  assert.equal(currentOf(course, 'gone'), null);
});
