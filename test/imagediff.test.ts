import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compareImages } from '../src/check/imagediff.mjs';
import type { Picture } from '../src/check/png.mjs';
import { readPng, writePng } from '../src/check/png.mjs';

/** A picture of `width` × `height` filled by `paint(x, y)` → [r, g, b]. */
function picture(width: number, height: number, paint: (x: number, y: number) => readonly number[]): Picture {
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const [r, g, b] = paint(x, y);
      data.set([r!, g!, b!, 255], (y * width + x) * 4);
    }
  }
  return { width, height, data };
}

/** A dark square on light ground, its left edge at `edge` (a fraction blends the edge column, as anti-aliasing does). */
const square = (edge: number) =>
  picture(40, 40, (x, y) => {
    if (y < 10 || y >= 30) return [240, 240, 240];
    const cover = Math.max(0, Math.min(1, x + 1 - edge)) * (x < 30 ? 1 : 0);
    const v = Math.round(240 - cover * 220);
    return [v, v, v];
  });

test('a picture written as a PNG reads back the same, pixel for pixel', () => {
  const one = picture(13, 7, (x, y) => [x * 19, y * 30, (x + y) * 7]);
  const back = readPng(writePng(one));
  assert.equal(back.width, 13);
  assert.deepEqual([...back.data], [...one.data]);
});

test('the same picture has no difference, and a moved square is a real one', () => {
  assert.equal(compareImages(square(10), square(10)).differ, 0);
  assert.ok(compareImages(square(10), square(14)).differ >= 60);
});

test('an edge drawn a little differently (anti-aliasing) is forgiven', () => {
  const { differ, antialiasing } = compareImages(square(10), square(10.5));
  assert.equal(differ, 0);
  assert.ok(antialiasing > 0);
});

test('a slight change of colour under the threshold is the same; a marked one is not', () => {
  const base = picture(10, 10, () => [100, 120, 140]);
  assert.equal(compareImages(base, picture(10, 10, () => [102, 121, 141])).differ, 0);
  assert.equal(compareImages(base, picture(10, 10, () => [200, 60, 40])).differ, 100);
});

test('pictures of different sizes are refused with a sentence', () => {
  assert.throws(() => compareImages(picture(4, 4, () => [0, 0, 0]), picture(5, 4, () => [0, 0, 0])), /different sizes: 4×4 and 5×4/);
});
