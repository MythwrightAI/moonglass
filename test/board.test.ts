import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { BoardCard, BoardColumn } from '../src/core/board.ts';
import { beforeOf, boardStep, columnLetter, columnOf, matches, moveKey, waitingOn } from '../src/core/board.ts';
import { dragging, dropIndex, listAt, moveItem, reorderKey } from '../src/core/drag.ts';

test('a press becomes a drag only once the pointer has moved four pixels', () => {
  assert.equal(dragging({ x: 0, y: 0 }, { x: 2, y: 3 }), false);
  assert.equal(dragging({ x: 0, y: 0 }, { x: 3, y: 3 }), true);
});

test('a dragged item lands before the first item whose middle is past the pointer, itself not counted', () => {
  const boxes = [0, 1, 2, 3].map((i) => ({ left: 0, top: i * 50, width: 100, height: 40 }));
  assert.equal(dropIndex(10, boxes), 0);
  assert.equal(dropIndex(30, boxes), 1);
  assert.equal(dropIndex(500, boxes), 4);
  assert.equal(dropIndex(70, boxes, 'y', 1), 1, 'dropped over itself: where it was');
  assert.equal(dropIndex(130, boxes, 'y', 0), 2);
});

test('a point is over the list whose box holds it', () => {
  const lists = [{ id: 'a', box: { left: 0, top: 0, width: 100, height: 400 } }, { id: 'b', box: { left: 110, top: 0, width: 100, height: 400 } }];
  assert.equal(listAt({ x: 150, y: 20 }, lists), 'b');
  assert.equal(listAt({ x: 105, y: 20 }, lists), null);
});

test('an item moves within its list, and Alt and an arrow move it one along', () => {
  assert.deepEqual(moveItem(['a', 'b', 'c', 'd'], 0, 2), ['b', 'c', 'a', 'd']);
  assert.deepEqual(moveItem(['a', 'b', 'c'], 2, 0), ['c', 'a', 'b']);
  assert.equal(reorderKey(0, 3, 'ArrowUp'), null);
  assert.equal(reorderKey(1, 3, 'ArrowDown'), 2);
});

test('the keyboard goes along a column and across to the next with cards, keeping its place where it can', () => {
  const counts = [3, 0, 2, 5];
  assert.deepEqual(boardStep(counts, { column: 0, index: 2 }, 'ArrowRight'), { column: 2, index: 1 }, 'past the empty one, to its last');
  assert.deepEqual(boardStep(counts, { column: 2, index: 1 }, 'ArrowRight'), { column: 3, index: 1 });
  assert.equal(boardStep(counts, { column: 3, index: 1 }, 'ArrowRight'), null);
  assert.deepEqual(boardStep(counts, { column: 3, index: 1 }, 'End'), { column: 3, index: 4 });
  assert.equal(boardStep(counts, { column: 0, index: 0 }, 'ArrowUp'), null);
});

test('Alt and the arrows move a card: to the end of the column beside, or one along its own; m and a letter name a column', () => {
  const counts = [3, 2];
  assert.deepEqual(moveKey(counts, { column: 0, index: 1 }, 'ArrowRight'), { column: 1, index: 2 });
  assert.deepEqual(moveKey(counts, { column: 0, index: 1 }, 'ArrowDown'), { column: 0, index: 2 });
  assert.equal(moveKey(counts, { column: 1, index: 0 }, 'ArrowRight'), null);
  assert.equal(columnLetter(2), 'c');
  assert.equal(columnOf('B', 4), 1);
  assert.equal(columnOf('z', 4), null);
});

test('a move puts a card before the card at its place among the others; at the end, before none', () => {
  const cards = ['a', 'b', 'c'].map((id) => ({ id, title: id, column: 'x' }));
  assert.equal(beforeOf(cards, 'a', 1), 'c');
  assert.equal(beforeOf(cards, 'z', 0), 'a');
  assert.equal(beforeOf(cards, 'a', 2), null);
});

test('a card waits only on cards not yet done; a search matches every word, @ for who has it', () => {
  const columns: BoardColumn[] = [{ id: 'doing', name: 'Doing' }, { id: 'done', name: 'Done', done: true }];
  const cards: BoardCard[] = [
    { id: 'a', title: 'Paint the doors', column: 'doing', labels: ['paint'], assignee: 'Lin', waitsOn: ['b', 'c', 'gone'] },
    { id: 'b', title: 'Mix blue', column: 'done' },
    { id: 'c', title: 'Sand', column: 'doing' },
  ];
  const byId = new Map(cards.map((one) => [one.id, one]));
  assert.deepEqual(waitingOn(cards[0]!, byId, columns), ['c']);
  assert.equal(matches(cards[0]!, 'paint doors'), true);
  assert.equal(matches(cards[0]!, '@li'), true);
  assert.equal(matches(cards[0]!, '@sam'), false);
  assert.equal(matches(cards[0]!, ''), true);
});
