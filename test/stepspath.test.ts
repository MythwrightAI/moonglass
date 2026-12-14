import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layPath, PATH_BOX, PATH_NARROW, wrapWords } from '../src/core/stepspath.ts';
import type { PathStep } from '../src/core/stepspath.ts';

const STEPS: PathStep[] = [
  { id: 'backlog', title: 'Backlog', tense: 'past', right: '564ms', sub: 'added by Ana' },
  { id: 'ready', title: 'Ready', tense: 'past', right: '15ms' },
  { id: 'doing', title: 'Doing', tense: 'now', sub: 'held by line-worker-1', said: 'worked by line-worker-1', branches: [{ id: 'asks', title: 'Asks', sub: 'asks on the card', when: 'while it waits on an answer' }] },
  { id: 'review', title: 'Review', tense: 'ahead', into: 'once it is worked', sub: 'waits for a person' },
];

test('below 440 px every box is as wide as the drawing, a branch under its box 22 px in', () => {
  const laid = layPath(STEPS, 361);
  assert.equal(laid.narrow, true);
  const main = laid.boxes.filter((box) => !box.branch);
  assert.deepEqual(main.map((box) => [box.x, box.w]), main.map(() => [2, 357]));
  const doing = laid.boxes.find((box) => box.step.id === 'doing')!;
  const asks = laid.boxes.find((box) => box.step.id === 'asks')!;
  assert.equal(asks.branch, true);
  assert.equal(asks.x, 24);
  assert.equal(asks.w, 335);
  assert.ok(asks.y > doing.y + doing.h, 'the branch stands under the box it leaves');
  const review = laid.boxes.find((box) => box.step.id === 'review')!;
  assert.ok(review.y > asks.y + asks.h, 'the next box stands under the branch');
  assert.equal(laid.height, review.y + review.h + 2);
});

test('a box is 44 px tall at the usual size and 13 more where it says a line more; larger words make it taller', () => {
  const laid = layPath(STEPS, 361);
  assert.equal(laid.boxes[0]!.h, PATH_BOX);
  assert.equal(laid.boxes.find((box) => box.step.id === 'doing')!.h, PATH_BOX + 13);
  assert.equal(layPath(STEPS, 361, { size: 1.25 }).boxes[0]!.h, 55);
});

test('the line between boxes is 18 px with no words, taller by the words of a turn, dashed into a step ahead', () => {
  const laid = layPath(STEPS, 361);
  const [one, two] = laid.boxes;
  assert.equal(two!.y - (one!.y + one!.h), 18);
  const into = laid.lines.find((line) => line.key === 'asks>review' || line.key === 'doing>review')!;
  assert.equal(into.key, 'doing>review');
  assert.deepEqual(into.label, ['once it is worked']);
  assert.equal(into.dashed, true);
  assert.equal(laid.lines.find((line) => line.key === 'backlog>ready')!.dashed, false);
});

test('at 440 px and wider a box is 52% of the drawing at most 260, its branch beside it in what is left', () => {
  const laid = layPath(STEPS, 600);
  assert.equal(laid.narrow, PATH_NARROW > 600);
  const doing = laid.boxes.find((box) => box.step.id === 'doing')!;
  const asks = laid.boxes.find((box) => box.step.id === 'asks')!;
  assert.equal(doing.w, 260);
  assert.equal(asks.w, 220);
  assert.equal(asks.x, 2 + 596 - 220);
  assert.ok(asks.y < doing.y + doing.h + 30, 'the branch stands beside its box');
});

test('room asked under a step on a narrow width moves what follows down by its height', () => {
  const plain = layPath(STEPS, 361);
  const roomy = layPath(STEPS, 361, { room: { id: 'ready', height: 100 } });
  const ready = roomy.boxes.find((box) => box.step.id === 'ready')!;
  assert.deepEqual(roomy.room, { x: 24, y: ready.y + ready.h + 10, w: 335 });
  assert.equal(roomy.height, plain.height + 110);
  assert.equal(layPath(STEPS, 600, { room: { id: 'ready', height: 100 } }).room, null);
});

test('words of a turn fold at spaces into two lines at most, the last cut with an ellipsis', () => {
  assert.deepEqual(wrapWords('once it is worked', 400, 11), ['once it is worked']);
  const two = wrapWords('a person moves it to Done when the review is passed and the branch is merged', 100, 11);
  assert.equal(two.length, 2);
  assert.ok(two[1]!.endsWith('…'));
});
