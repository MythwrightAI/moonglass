import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { OutlineNode } from '../src/core/outline.ts';
import { moved } from '../src/core/outline.ts';
import type { Choice } from '../src/core/outlinechoice.ts';
import { altMoveSeveral, carriedFrom, carriedSaid, chooseAll, chooseClick, chooseStretch, chooseToggle, choiceOfContext, contextOfChoice, drawnAsSeveral, dropPlaceSeveral, followed, keptChoice, letsGo, lineBeside, lineRange, movedSeveral, NO_CHOICE, OUTLINE_CHOICE_BINDINGS, outlineChoiceAction, shownChoice, topsOf } from '../src/core/outlinechoice.ts';
import { linesOf } from '../src/core/tree.ts';

// Two groups of lessons and a lesson alone, as an app's Projects tree has them.
const tree: OutlineNode[] = [
  { id: 'start', name: 'Start', children: [{ id: 'l1', name: 'L1' }, { id: 'l2', name: 'L2' }, { id: 'l3', name: 'L3', children: [{ id: 'l3a', name: 'L3a' }] }, { id: 'l4', name: 'L4' }] },
  { id: 'later', name: 'Later', children: [{ id: 'm1', name: 'M1' }] },
  { id: 'go', name: 'Go', line: 'action' },
  { id: 'z', name: 'Z' },
];
const open = new Set(['start', 'later', 'l3']);
const lines = linesOf(tree, open, '');
const shape = (nodes: readonly OutlineNode[]): string => nodes.map((one) => (one.children?.length ? `${one.id}(${shape(one.children)})` : one.id)).join(' ');
const ids = (choice: Choice) => choice.ids.join(' ');

test('a plain press chooses one alone, Ctrl adds or takes one away, Shift chooses the lines between in the order they are drawn', () => {
  const one = chooseClick(NO_CHOICE, lines, 'l2', 'only');
  assert.equal(ids(one), 'l2');
  const two = chooseClick(one, lines, 'm1', 'toggle');
  assert.equal(ids(two), 'l2 m1');
  assert.equal(ids(chooseClick(two, lines, 'l2', 'toggle')), 'm1', 'Ctrl on one chosen takes it away');
  const range = chooseClick(one, lines, 'later', 'range');
  assert.equal(ids(range), 'l2 l3 l3a l4 later', 'from the last chosen to this one, every line drawn between');
  assert.equal(ids(chooseClick(range, lines, 'l1', 'range')), 'l1 l2', 'a second Shift press from the same anchor, the other way, shrinks it');
  assert.equal(ids(chooseClick(chooseClick(one, lines, 'z', 'toggle'), lines, 'l4', 'add-range')), 'l2 z l4 later m1', 'Ctrl and Shift add the range from the line last toggled to what was chosen');
  assert.equal(chooseClick(one, lines, 'go', 'toggle'), one, 'an action line is never chosen');
  assert.deepEqual(lineRange(lines, 'later', 'z'), ['later', 'm1', 'z'], 'a range passes over an action line');
});

test('Shift and the arrows grow and shrink the choice from the line with the keyboard', () => {
  let choice = followed(NO_CHOICE, 'l2');
  let at = 'l2';
  for (const way of ['down', 'down', 'down'] as const) {
    const to = lineBeside(lines, at, way)!;
    choice = chooseStretch(choice, lines, at, to);
    at = to;
  }
  assert.equal(ids(choice), 'l2 l3 l3a l4');
  const back = lineBeside(lines, at, 'up')!;
  choice = chooseStretch(choice, lines, at, back);
  assert.equal(ids(choice), 'l2 l3 l3a', 'one up from the end shrinks it');
  assert.equal(ids(chooseStretch(choice, lines, 'l2', 'l1')), 'l1 l2', 'past the anchor it grows the other way');
  assert.equal(lineBeside(lines, 'start', 'up'), null);
});

test('Ctrl+Space toggles the line with the keyboard, Ctrl+A chooses every line, and Esc lets several go', () => {
  const two = chooseToggle(followed(NO_CHOICE, 'l1'), lines, 'l4');
  assert.equal(ids(two), 'l1 l4');
  assert.equal(two.anchor, 'l4', 'the range begins at the line toggled');
  const all = chooseAll(lines, 'l1');
  assert.equal(ids(all), 'start l1 l2 l3 l3a l4 later m1 z', 'every line drawn but the action');
  assert.equal(letsGo(two, 'l4'), true);
  assert.equal(letsGo(followed(NO_CHOICE, 'l4'), 'l4'), false, 'the line lit alone is no choice to let go: Esc does what it did');
  assert.equal(letsGo(NO_CHOICE, 'l4'), false);
});

test('where Space alone chooses lines, a choice of several stays as the keys move, and a choice of one follows them', () => {
  const two = chooseToggle(followed(NO_CHOICE, 'l1'), lines, 'l2');
  assert.equal(followed(two, 'z', true), two);
  assert.deepEqual(followed(followed(NO_CHOICE, 'l1'), 'l2', true), { ids: ['l2'], anchor: 'l2' });
});

test('a choice of one follows the keys as the line lit did, and a plain key ends a choice of several', () => {
  assert.equal(ids(followed(NO_CHOICE, 'l1')), 'l1');
  assert.equal(ids(followed(followed(NO_CHOICE, 'l1'), 'l2')), 'l2');
  const two = chooseToggle(followed(NO_CHOICE, 'l1'), lines, 'l2');
  assert.deepEqual(followed(two, 'z'), { ids: ['z'], anchor: 'z' }, 'only the line gone to, the next range beginning there');
  assert.deepEqual(shownChoice(NO_CHOICE, 'l3'), ['l3'], 'nothing chosen, the line lit is shown chosen');
  assert.equal(drawnAsSeveral(followed(NO_CHOICE, 'l3'), 'l3'), false, 'drawn as the line lit always was');
  assert.equal(drawnAsSeveral(followed(NO_CHOICE, 'l3'), 'z'), true, 'one chosen with the keyboard elsewhere is drawn chosen');
});

test('a choice is kept by its lines, not their places: lines come and go and it stays, in the order they are drawn', () => {
  const choice: Choice = { ids: ['l4', 'l2'], anchor: 'l4' };
  const moved1 = moved(tree, 'z', 'start', 0);
  assert.deepEqual(keptChoice(moved1, choice), { ids: ['l2', 'l4'], anchor: 'l4' }, 'a line come before them changes nothing of it but its order');
  const gone = moved1.map((one) => (one.id === 'start' ? { ...one, children: one.children!.filter((child) => child.id !== 'l4') } : one));
  assert.deepEqual(keptChoice(gone, choice), { ids: ['l2'], anchor: null }, 'a line gone is no longer chosen');
  const same: Choice = { ids: ['l2', 'l4'], anchor: 'l2' };
  assert.equal(keptChoice(tree, same), same, 'the choice itself where nothing moved');
});

test('what is inside another chosen goes with it; a line not among several carries itself alone', () => {
  assert.deepEqual(topsOf(tree, ['l3a', 'l3', 'l1']), ['l1', 'l3']);
  assert.deepEqual(carriedFrom(tree, { ids: ['l1', 'l3', 'l3a'], anchor: null }, 'l3a'), ['l1', 'l3']);
  assert.deepEqual(carriedFrom(tree, { ids: ['l1', 'l3'], anchor: null }, 'z'), ['z']);
  assert.deepEqual(carriedFrom(tree, { ids: ['l1'], anchor: null }, 'l1'), ['l1']);
});

test('several moved land together at one place, in the order they are drawn, never under one of them', () => {
  assert.equal(shape(movedSeveral(tree, ['l4', 'l2'], 'later', 1)), 'start(l1 l3(l3a)) later(m1 l2 l4) go z');
  assert.equal(shape(movedSeveral(tree, ['l3', 'l3a', 'z'], null, 0)), 'l3(l3a) z start(l1 l2 l4) later(m1) go', 'the child goes with its parent');
  assert.equal(shape(movedSeveral(tree, ['start', 'm1'], 'l2', 0)), shape(tree), 'refused under one of them, the tree as it was');
  const twice = movedSeveral(movedSeveral(tree, ['l1', 'l2'], 'later', 0), ['l1', 'l2'], 'start', 0);
  assert.equal(shape(twice), shape(tree), 'and back again');
});

test('a drop lands several before, after or inside a line, counted without them, and never on or within one of them', () => {
  assert.deepEqual(dropPlaceSeveral(tree, ['l1', 'l2'], { line: 'l4', where: 'after' }), { parent: 'start', index: 2 });
  assert.equal(shape(movedSeveral(tree, ['l1', 'l2'], 'start', 2)), 'start(l3(l3a) l4 l1 l2) later(m1) go z');
  assert.deepEqual(dropPlaceSeveral(tree, ['l1', 'l2'], { line: 'l4', where: 'before' }), { parent: 'start', index: 1 });
  assert.deepEqual(dropPlaceSeveral(tree, ['l1', 'z'], { line: 'later', where: 'inside' }), { parent: 'later', index: 1 });
  assert.equal(dropPlaceSeveral(tree, ['l1', 'l2'], { line: 'l2', where: 'after' }), null, 'on one of them');
  assert.equal(dropPlaceSeveral(tree, ['start', 'z'], { line: 'l3a', where: 'before' }), null, 'within one of them');
});

test('Alt and the arrows move several together, past the nearest line not chosen, in and out', () => {
  const two = ['l2', 'l3'];
  const up = altMoveSeveral(tree, two, 'ArrowUp')!;
  assert.deepEqual(up, { parent: 'start', index: 0 });
  assert.equal(shape(movedSeveral(tree, two, up.parent, up.index)), 'start(l2 l3(l3a) l1 l4) later(m1) go z');
  const down = altMoveSeveral(tree, two, 'ArrowDown')!;
  assert.equal(shape(movedSeveral(tree, two, down.parent, down.index)), 'start(l1 l4 l2 l3(l3a)) later(m1) go z');
  assert.equal(altMoveSeveral(tree, ['l1', 'l2'], 'ArrowUp'), null, 'at the top of their parent');
  const right = altMoveSeveral(tree, two, 'ArrowRight')!;
  assert.equal(shape(movedSeveral(tree, two, right.parent, right.index)), 'start(l1(l2 l3(l3a)) l4) later(m1) go z');
  const left = altMoveSeveral(tree, two, 'ArrowLeft')!;
  assert.equal(shape(movedSeveral(tree, two, left.parent, left.index)), 'start(l1 l4) l2 l3(l3a) later(m1) go z');
  const apart = altMoveSeveral(tree, ['l1', 'l3'], 'ArrowDown')!;
  assert.equal(shape(movedSeveral(tree, ['l1', 'l3'], apart.parent, apart.index)), 'start(l2 l4 l1 l3(l3a)) later(m1) go z', 'lines chosen apart are gathered after the nearest below the last');
  assert.equal(altMoveSeveral(tree, ['l1', 'l4'], 'ArrowDown'), null, 'the last at the foot of its parent');
});

test('the ghost says how many in the app’s words, and a menu on the choice is given its ids', () => {
  assert.equal(carriedSaid(3, ['lesson', 'lessons']), '3 lessons');
  assert.equal(carriedSaid(1), '1 thing');
  assert.equal(carriedSaid(8), '8 things');
  assert.deepEqual(choiceOfContext(contextOfChoice(['l1', 'l4'])), ['l1', 'l4']);
  assert.deepEqual(choiceOfContext('l1'), ['l1']);
  assert.deepEqual(choiceOfContext(null), []);
});

test('the choice’s keys are commands in the outline’s context, Space too only where the app says', () => {
  assert.equal(outlineChoiceAction(OUTLINE_CHOICE_BINDINGS, 'shift+down'), 'outline.choose-down');
  assert.equal(outlineChoiceAction(OUTLINE_CHOICE_BINDINGS, 'ctrl+space'), 'outline.choose');
  assert.equal(outlineChoiceAction(OUTLINE_CHOICE_BINDINGS, 'ctrl+a'), 'outline.choose-all');
  assert.equal(outlineChoiceAction(OUTLINE_CHOICE_BINDINGS, 'meta+a', true), 'outline.choose-all', 'Command on a Mac');
  assert.equal(outlineChoiceAction(OUTLINE_CHOICE_BINDINGS, 'escape'), 'outline.choose-none');
  assert.equal(outlineChoiceAction(OUTLINE_CHOICE_BINDINGS, 'space'), null);
  assert.equal(outlineChoiceAction(OUTLINE_CHOICE_BINDINGS, 'space', false, true), 'outline.choose');
  const own = [...OUTLINE_CHOICE_BINDINGS, { keys: 'shift+j', command: 'outline.choose-down', context: 'outline', layer: 'own' as const }];
  assert.equal(outlineChoiceAction(own, 'shift+j'), 'outline.choose-down', 'rebound in a person’s own layer');
});
