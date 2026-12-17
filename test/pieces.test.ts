import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Box } from '../src/core/pieces.ts';
import { packed, piecesOf, seenPart, TARGET_SIDE } from '../src/core/pieces.ts';

const area = (boxes: readonly Box[]): number => boxes.reduce((sum, one) => sum + one.w * one.h, 0);
const meets = (a: Box, b: Box): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const inside = (a: Box, b: Box): boolean => a.x >= b.x && a.y >= b.y && a.x + a.w <= b.x + b.w && a.y + a.h <= b.y + b.h;

test('the part of a layer in sight is said in its picture’s pixels, rounded outward, and none where it is out of sight', () => {
  const view = { x: 0, y: 0, w: 1000, h: 800 };
  // A picture of 4,000 by 2,000 shown at 2,000 by 1,000 from (-500, -200): two of its pixels to one of the screen's.
  assert.deepEqual(seenPart({ w: 4000, h: 2000 }, { x: -500, y: -200, w: 2000, h: 1000 }, view), { x: 1000, y: 400, w: 2000, h: 1600 });
  assert.deepEqual(seenPart({ w: 100, h: 100 }, { x: 10.5, y: 0, w: 100, h: 100 }, { x: 0, y: 0, w: 50.2, h: 50 }), { x: 0, y: 0, w: 40, h: 50 });
  assert.equal(seenPart({ w: 100, h: 100 }, { x: 1000, y: 0, w: 100, h: 100 }, view), null);
  assert.equal(seenPart({ w: 100, h: 100 }, { x: 1000, y: 0, w: 0, h: 100 }, view), null);
  assert.deepEqual(seenPart({ w: 300, h: 200 }, { x: 10, y: 10, w: 300, h: 200 }, view), { x: 0, y: 0, w: 300, h: 200 }, 'all of it in sight is all of it');
});

test('what is seen is cut into pieces no larger than the target that cover it exactly, none over another', () => {
  const seen = { x: 1000, y: 400, w: 5000, h: 3000 };
  const pieces = piecesOf(seen);
  assert.ok(pieces.every((one) => one.w <= TARGET_SIDE && one.h <= TARGET_SIDE && one.w > 0 && one.h > 0));
  assert.ok(pieces.every((one) => inside(one, seen)));
  assert.equal(area(pieces), seen.w * seen.h);
  assert.ok(pieces.every((a, i) => pieces.every((b, j) => i === j || !meets(a, b))));
  assert.deepEqual(piecesOf({ x: 0, y: 0, w: 300, h: 200 }), [{ x: 0, y: 0, w: 300, h: 200 }], 'a small layer is one piece');
  assert.deepEqual(piecesOf({ x: 0, y: 0, w: 0, h: 200 }), []);
});

test('a layer of 4,096 by 2,048 wholly in sight is two pieces of the target’s size, not one drawn smaller and blurred', () => {
  const seen = seenPart({ w: 4096, h: 2048 }, { x: 0, y: 0, w: 2048, h: 1024 }, { x: 0, y: 0, w: 2048, h: 1024 })!;
  assert.deepEqual(piecesOf(seen), [{ x: 0, y: 0, w: 2048, h: 2048 }, { x: 2048, y: 0, w: 2048, h: 2048 }]);
});

test('the pieces’ grid is the layer’s own, so a piece’s edges stay put as the board pans', () => {
  const edges = (seen: Box) => new Set(piecesOf(seen, 512).flatMap((one) => [one.x, one.x + one.w]).filter((x) => x > seen.x && x < seen.x + seen.w));
  for (const x of [0, 37, 300, 777]) for (const edge of edges({ x, y: 0, w: 1500, h: 100 })) assert.equal(edge % 512, 0, `an inner edge at ${edge}`);
});

test('pieces are packed into the target one pixel for one, a scissor box each that meets no other in its pass', () => {
  const asked = [
    ...piecesOf({ x: 0, y: 0, w: 4096, h: 2048 }).map((from) => ({ layer: 'big', from })),
    ...Array.from({ length: 12 }, (_, i) => ({ layer: `small-${i}`, from: { x: 0, y: 0, w: 800, h: 600 } })),
  ];
  const passes = packed(asked);
  const placed = passes.flat();
  assert.equal(placed.length, asked.length, 'every piece asked is drawn');
  assert.deepEqual(placed.map((one) => one.layer), asked.map((one) => one.layer), 'in the order asked');
  const target = { x: 0, y: 0, w: TARGET_SIDE, h: TARGET_SIDE };
  for (const pass of passes) {
    assert.ok(pass.every((one) => inside(one.at, target)));
    assert.ok(pass.every((one) => one.at.w === one.from.w && one.at.h === one.from.h), 'nothing is scaled');
    assert.ok(pass.every((a, i) => pass.every((b, j) => i === j || !meets(a.at, b.at))), 'no layer draws where another does');
  }
  assert.equal(passes.length, 4, 'the big layer’s two pieces a pass each, the twelve small ones in two');
});

test('a piece larger than the target is cut to it, never scaled, and an empty one is passed over', () => {
  const passes = packed([{ layer: 'a', from: { x: 0, y: 0, w: 3000, h: 100 } }, { layer: 'b', from: { x: 0, y: 0, w: 0, h: 10 } }], 1024);
  assert.deepEqual(passes, [[{ layer: 'a', from: { x: 0, y: 0, w: 1024, h: 100 }, at: { x: 0, y: 0, w: 1024, h: 100 } }]]);
  assert.deepEqual(packed([]), []);
});
