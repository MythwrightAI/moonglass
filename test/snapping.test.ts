import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dropLine, gaps, placeAmong, resizedFrom, shiftGaps, shiftGuides, snapped, snapWithin } from '../src/core/snapping.ts';

// Mythwright's own cases (its `snapping.test.ts`), carried whole, then the kit's for what its editor worked out beside them.

const sibling = { x: 100, y: 0, width: 80, height: 40 };

test('a box moved near a neighbour is brought onto its edge or middle, with a guide where they meet', () => {
  const near = snapped({ x: 3, y: 60, width: 50, height: 20 }, { x: 'both', y: 'both' }, [sibling], 5);
  assert.deepEqual(near.box, { x: 3, y: 60, width: 50, height: 20 }, 'nothing within five pixels');
  const meet = snapped({ x: 97, y: 60, width: 50, height: 20 }, { x: 'both', y: 'none' }, [sibling], 5);
  assert.equal(meet.box.x, 100, 'left onto left');
  assert.deepEqual(meet.guides, [{ axis: 'x', at: 100, from: 0, to: 80 }]);
  const middle = snapped({ x: 113, y: 60, width: 50, height: 20 }, { x: 'both', y: 'none' }, [sibling], 5);
  assert.equal(middle.box.x + middle.box.width / 2, 140, 'middle onto middle');
});

test('a box resized from one side moves that side alone onto what is near', () => {
  const right = snapped({ x: 0, y: 60, width: 177, height: 20 }, { x: 'end', y: 'none' }, [sibling], 5);
  assert.deepEqual(right.box, { x: 0, y: 60, width: 180, height: 20 }, 'its right onto the right of the one above');
  const left = snapped({ x: 102, y: 60, width: 50, height: 20 }, { x: 'start', y: 'none' }, [sibling], 5);
  assert.deepEqual(left.box, { x: 100, y: 60, width: 52, height: 20 }, 'its left onto the left, its right where it was');
  const down = snapped({ x: 0, y: 0, width: 50, height: 38 }, { x: 'none', y: 'end' }, [sibling], 5);
  assert.equal(down.box.height, 40);
});

test('the room to the nearest neighbour on each side is said', () => {
  const said = gaps({ x: 200, y: 10, width: 20, height: 20 }, [sibling, { x: 300, y: 5, width: 10, height: 10 }, { x: 205, y: 80, width: 10, height: 10 }]);
  assert.deepEqual(said, [
    { axis: 'x', from: 180, to: 200, at: 20 },
    { axis: 'x', from: 220, to: 300, at: 20 },
    { axis: 'y', from: 30, to: 80, at: 210 },
  ]);
});

test('something dragged among others goes before the first whose middle it has not passed', () => {
  const row = [0, 1, 2].map((n) => ({ x: n * 100, y: 0, width: 80, height: 20 }));
  assert.equal(placeAmong(10, row, 'x', 2), 0);
  assert.equal(placeAmong(150, row, 'x', 0), 1, 'past the second, counted without the first');
  assert.equal(placeAmong(500, row, 'x', 0), 2);
});

test('near is six pixels on the screen whatever the zoom', () => {
  assert.equal(snapWithin(1), 6);
  assert.equal(snapWithin(2), 3);
  assert.equal(snapWithin(0.5), 12);
  assert.equal(snapWithin(0), 6, 'a zoom of nothing is taken as one');
});

test('a box resized from a handle moves the sides the handle names, never under a pixel, and says which moved', () => {
  const start = { x: 10, y: 10, width: 100, height: 50 };
  assert.deepEqual(resizedFrom(start, 'se', 5, 7), { box: { x: 10, y: 10, width: 105, height: 57 }, moving: { x: 'end', y: 'end' } });
  assert.deepEqual(resizedFrom(start, 'nw', 4, -6), { box: { x: 14, y: 4, width: 96, height: 56 }, moving: { x: 'start', y: 'start' } });
  assert.deepEqual(resizedFrom(start, 'n', 30, 3).moving, { x: 'none', y: 'start' }, 'a side alone moves one edge');
  assert.equal(resizedFrom(start, 'e', -500, 0).box.width, 1);
});

test('what is dragged among others lands on a line just past the one before, or just before the first', () => {
  const row = [0, 1, 2].map((n) => ({ x: n * 100, y: 0, width: 80, height: 20 }));
  assert.deepEqual(dropLine(row, 2, 0, 'x'), { x: -2, y: 0, width: 2, height: 20 }, 'before the first');
  assert.deepEqual(dropLine(row, 0, 1, 'x'), { x: 181, y: 0, width: 2, height: 20 }, 'past the second, the first taken out');
  const column = [0, 1].map((n) => ({ x: 0, y: n * 30, width: 80, height: 20 }));
  assert.deepEqual(dropLine(column, 0, 1, 'y'), { x: 0, y: 51, width: 80, height: 2 }, 'at the foot');
});

test("guides and gaps are moved by their frame's place on the board, each along its own axis", () => {
  const by = { x: 1000, y: 500 };
  assert.deepEqual(shiftGuides([{ axis: 'x', at: 100, from: 0, to: 80 }, { axis: 'y', at: 40, from: 10, to: 90 }], by), [
    { axis: 'x', at: 1100, from: 500, to: 580 },
    { axis: 'y', at: 540, from: 1010, to: 1090 },
  ]);
  assert.deepEqual(shiftGaps([{ axis: 'x', from: 180, to: 200, at: 20 }, { axis: 'y', from: 30, to: 80, at: 210 }], by), [
    { axis: 'x', from: 1180, to: 1200, at: 520 },
    { axis: 'y', from: 530, to: 580, at: 1210 },
  ]);
});
