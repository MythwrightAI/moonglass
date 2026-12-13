import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NEUTRAL, needsTone, tone } from '../src/core/imaging.ts';
import { areaOf, boxFrom, floodSelection, handleNear, lassoSelection, polygonContains, resizeBox, selects, simplify } from '../src/core/selecting.ts';

const square = [
  { x: 10, y: 10 },
  { x: 30, y: 10 },
  { x: 30, y: 30 },
  { x: 10, y: 30 },
];

test('a point is inside a polygon by the even-odd rule, a notch left out', () => {
  assert.equal(polygonContains(square, 20, 20), true);
  assert.equal(polygonContains(square, 5, 20), false);
  const notched = [{ x: 0, y: 0 }, { x: 40, y: 0 }, { x: 40, y: 40 }, { x: 20, y: 10 }, { x: 0, y: 40 }];
  assert.equal(polygonContains(notched, 20, 30), false);
  assert.equal(polygonContains(notched, 5, 20), true);
});

test('a freehand path drops points nearer than a pixel and a half', () => {
  assert.equal(simplify([{ x: 0, y: 0 }, { x: 0.5, y: 0 }, { x: 2, y: 0 }]).length, 2);
});

test('the lasso selects the pixels inside the path it closes, its box round them', () => {
  const chosen = lassoSelection(square, 100, 100)!;
  assert.deepEqual(chosen.box, { x: 10, y: 10, width: 20, height: 20 });
  assert.equal(areaOf(chosen), 400);
  assert.equal(selects(chosen, 15, 15), true);
  assert.equal(selects(chosen, 35, 15), false);
  // A triangle takes about half its box.
  const triangle = lassoSelection([{ x: 0, y: 0 }, { x: 40, y: 0 }, { x: 0, y: 40 }], 100, 100)!;
  assert.ok(Math.abs(areaOf(triangle) - 800) < 40, `${areaOf(triangle)}`);
  assert.equal(lassoSelection([{ x: 0, y: 0 }, { x: 5, y: 5 }], 100, 100), null);
});

test('the lasso is held to the document', () => {
  const chosen = lassoSelection([{ x: -20, y: -20 }, { x: 50, y: -20 }, { x: 50, y: 50 }, { x: -20, y: 50 }], 30, 30)!;
  assert.deepEqual(chosen.box, { x: 0, y: 0, width: 30, height: 30 });
});

/** A 20 × 10 picture: the left half red, the right half a slightly different red then blue at the far right. */
function picture(): Uint8ClampedArray {
  const out = new Uint8ClampedArray(20 * 10 * 4);
  for (let y = 0; y < 10; y += 1) {
    for (let x = 0; x < 20; x += 1) {
      const colour = x < 10 ? [200, 20, 20] : x < 15 ? [210, 30, 25] : [20, 20, 200];
      out.set([...colour, 255], (y * 20 + x) * 4);
    }
  }
  return out;
}

test('the magic wand floods like colours from a point, as far as the tolerance allows', () => {
  const exact = floodSelection(picture(), 20, 10, 2, 2, 0)!;
  assert.deepEqual(exact.box, { x: 0, y: 0, width: 10, height: 10 });
  assert.equal(areaOf(exact), 100);
  const wider = floodSelection(picture(), 20, 10, 2, 2, 12)!;
  assert.deepEqual(wider.box, { x: 0, y: 0, width: 15, height: 10 });
  const everything = floodSelection(picture(), 20, 10, 2, 2, 255)!;
  assert.equal(areaOf(everything), 200);
  assert.equal(floodSelection(picture(), 20, 10, 25, 2, 10), null);
});

test('the wand reaches only through neighbours: a like colour cut off is not taken', () => {
  const rgba = new Uint8ClampedArray(9 * 4).fill(255);
  // A 3 × 3 picture with a dark ring round the middle's left: the right column is white but walled off by black.
  for (const i of [1, 4, 7]) rgba.set([0, 0, 0, 255], i * 4);
  const chosen = floodSelection(rgba, 3, 3, 0, 0, 10)!;
  assert.equal(areaOf(chosen), 3);
  assert.equal(selects(chosen, 2, 0), false);
});

test('the crop box resizes by the side its handle holds, inside the picture, never smaller than its least', () => {
  const bounds = { x: 0, y: 0, width: 100, height: 80 };
  const box = { x: 10, y: 10, width: 50, height: 40 };
  assert.deepEqual(resizeBox(box, 'se', 10, 5, bounds), { x: 10, y: 10, width: 60, height: 45 });
  assert.deepEqual(resizeBox(box, 'nw', -5, -5, bounds), { x: 5, y: 5, width: 55, height: 45 });
  assert.deepEqual(resizeBox(box, 'e', 500, 0, bounds), { x: 10, y: 10, width: 90, height: 40 });
  assert.deepEqual(resizeBox(box, 'w', 100, 0, bounds), { x: 52, y: 10, width: 8, height: 40 });
  assert.deepEqual(resizeBox(box, 'n', 0, -50, bounds), { x: 10, y: 0, width: 50, height: 50 });
  assert.deepEqual(resizeBox(box, 'move', 100, 100, bounds), { x: 50, y: 40, width: 50, height: 40 });
});

test('a crop handle is found near its place, the box itself is a move, and outside is nothing', () => {
  const box = { x: 10, y: 10, width: 50, height: 40 };
  assert.equal(handleNear(box, 11, 11, 4), 'nw');
  assert.equal(handleNear(box, 35, 50, 4), 's');
  assert.equal(handleNear(box, 30, 30, 4), 'move');
  assert.equal(handleNear(box, 90, 90, 4), null);
  assert.deepEqual(boxFrom({ x: 50, y: 50 }, { x: 10, y: 20 }, { x: 0, y: 0, width: 100, height: 100 }), { x: 10, y: 20, width: 40, height: 30 });
  assert.deepEqual(boxFrom({ x: -12.4, y: 3.6 }, { x: 40.5, y: 20.2 }, { x: 0, y: 0, width: 100, height: 100 }), { x: 0, y: 4, width: 41, height: 16 });
});

test('levels, the curve and vibrance change pixels; the neutral settings change nothing', () => {
  assert.equal(needsTone(NEUTRAL), false);
  const grey = [128, 128, 128, 255, 0, 0, 0, 255, 255, 255, 255, 255];
  const kept = [...grey];
  tone(kept, NEUTRAL);
  assert.deepEqual(kept, grey);
  const levels = [...grey];
  tone(levels, { ...NEUTRAL, levelsBlack: 64, levelsWhite: 192 });
  assert.equal(levels[0], 128);
  assert.equal(levels[4], 0);
  assert.equal(levels[8], 255);
  const lifted = [...grey];
  tone(lifted, { ...NEUTRAL, curve: 50 });
  assert.ok(lifted[0]! > 128 && lifted[4] === 0 && lifted[8] === 255, 'the curve lifts the middle and keeps the ends');
  const dull = [120, 110, 100, 255];
  const strong = [250, 20, 20, 255];
  const [d, s] = [[...dull], [...strong]];
  tone(d, { ...NEUTRAL, vibrance: 100 });
  tone(s, { ...NEUTRAL, vibrance: 100 });
  assert.ok(d[0]! - d[2]! > dull[0]! - dull[2]!, 'vibrance lifts a dull colour');
  assert.ok(Math.abs(s[0]! - strong[0]!) <= 25, 'and leaves a strong one nearly as it was');
});
