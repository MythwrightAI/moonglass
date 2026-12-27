import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { BoardCard, BoardColumn } from '../src/core/board.ts';
import { acrossTo, beforeOf, boardStep, columnLetter, columnOf, keptBar, matches, moveKey, opensCard, shrankAlone, waitingOn } from '../src/core/board.ts';
import { dragging, dropIndex, listAt, moveItem, reorderKey } from '../src/core/drag.ts';

test('a column too tall without its scroll bar keeps it until its cards or its size change', () => {
  let looked = 0;
  const tooTall = (answer: boolean) => () => (looked++, answer);
  assert.equal(keptBar(null, 'three cards in 620', tooTall(true)), 'three cards in 620');
  assert.equal(keptBar('three cards in 620', 'three cards in 620', tooTall(false)), 'three cards in 620', 'though they fit with the bar');
  assert.equal(looked, 1, 'and nothing is looked at again');
  assert.equal(keptBar('three cards in 620', 'two cards in 620', tooTall(false)), null, 'two cards have room, and the bar goes');
  assert.equal(keptBar('three cards in 620', 'three cards in 600', tooTall(true)), 'three cards in 600', 'another size is decided anew');
  assert.equal(keptBar(null, 'three cards in 900', tooTall(false)), null);
});

test('a card shrank by itself only where it is shorter at the same width', () => {
  assert.equal(shrankAlone({ width: 242, height: 200 }, { width: 242, height: 40 }), true, 'its picture failed');
  assert.equal(shrankAlone({ width: 242, height: 200 }, { width: 230, height: 191 }), false, 'the bar made it narrower');
  assert.equal(shrankAlone({ width: 242, height: 200 }, { width: 242, height: 220 }), false);
  assert.equal(shrankAlone(undefined, { width: 242, height: 200 }), false, 'a card first measured');
});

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

// Decision 0074: a card as tall as its face.
import { CARD_GAP as GAP, CARD_HEIGHT as HEIGHT, inSight, landingAt, scrollToCard, stacked } from '../src/core/board.ts';
import { scrollFor, windowOf } from '../src/core/windowed.ts';

test('cards of the usual height stack, window, scroll and land as the fixed board did, to the pixel', () => {
  const row = HEIGHT + GAP;
  const stack = stacked(Array.from({ length: 40 }, () => HEIGHT));
  assert.equal(stack.height, 40 * row);
  for (const top of [0, 10, row, 5 * row + 3, 30 * row]) {
    const fixed = windowOf(top, 600, row, 40, 4);
    assert.deepEqual(inSight(stack, top, 600), { first: fixed.first, last: fixed.last }, `at ${top}`);
  }
  for (const [index, top] of [[0, 0], [12, 0], [3, 400], [39, 100]] as const) assert.equal(scrollToCard(stack, index, top, 600), scrollFor(index, top, 600, row), `card ${index} from ${top}`);
  for (const y of [0, 30, 38, 39, 70, 120, 500, 4000]) assert.equal(landingAt(stack, y), Math.max(0, Math.min(40, Math.round((y - HEIGHT / 2) / row))), `at ${y}`);
});

test('cards of their own heights stand one under the other, and a window, a scroll and a drop go by them', () => {
  const stack = stacked([40, 120, 60, 200]);
  assert.deepEqual(stack.tops, [0, 46, 172, 238]);
  assert.equal(stack.height, 444);
  assert.deepEqual(inSight(stack, 0, 100, 0), { first: 0, last: 2 });
  assert.deepEqual(inSight(stack, 180, 50, 0), { first: 2, last: 3 });
  assert.equal(scrollToCard(stack, 3, 0, 200), 238);
  assert.equal(scrollToCard(stack, 0, 100, 200), 0);
  assert.equal(scrollToCard(stack, 1, 0, 200), null);
  assert.equal(landingAt(stack, 10), 0);
  assert.equal(landingAt(stack, 44), 1);
  assert.equal(landingAt(stack, 400), 3);
  assert.equal(landingAt(stack, 450), 4);
});

test('one press on the title opens a card, once for a double press, and no drag, held key or button of its face does', () => {
  const press = { title: true, button: 0, detail: 1, held: false, dragged: false, control: false };
  assert.equal(opensCard(press), true);
  assert.equal(opensCard({ ...press, title: false }), false, 'the body only selects the card');
  assert.equal(opensCard({ ...press, detail: 0 }), true, 'a press made by a program or a screen reader');
  assert.equal(opensCard({ ...press, detail: 2 }), false, 'the second of a double press, whose first opened it');
  assert.equal(opensCard({ ...press, dragged: true }), false, 'a card carried and let go on itself');
  assert.equal(opensCard({ ...press, held: true }), false);
  assert.equal(opensCard({ ...press, control: true }), false);
  assert.equal(opensCard({ ...press, button: 2 }), false);
});

test('a column out of sight across the board is brought in by the least way, and one in sight moves nothing', () => {
  const view = { left: 100, right: 700 };
  assert.equal(acrossTo({ left: 120, right: 380 }, view), 0);
  assert.equal(acrossTo({ left: 100, right: 700 }, view), 0, 'one as wide as the board');
  assert.equal(acrossTo({ left: 600, right: 860 }, view), 160);
  assert.equal(acrossTo({ left: -60, right: 200 }, view), -160);
  assert.equal(acrossTo({ left: 300, right: 1100 }, view), 200, 'one wider than the board: its start is shown');
  assert.equal(acrossTo({ left: 100, right: 1100 }, view), 0, 'and there it stays');
});

test('showing a card settles after one scroll even in a column shorter than the card and gap', () => {
  const stack = stacked([100, 400, 100]);
  for (const height of [500, 406, 405, 300, 12]) {
    for (const top of [0, 106, 140, 400, 520]) {
      const to = scrollToCard(stack, 1, top, height);
      assert.equal(scrollToCard(stack, 1, to ?? top, height), null, `height ${height} from ${top}`);
    }
  }
  assert.equal(scrollToCard(stack, 1, 0, 300), 106);
  assert.equal(scrollToCard(stack, 1, 180, 300), null);
  assert.equal(scrollToCard(stack, 1, 500, 300), 212);
});
