import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LOOKS } from '../src/templates/video/info.ts';
import { atLeast, drawLook } from '../src/templates/video/looks.ts';
import { dab, paintBase } from '../src/templates/image/paint.ts';
import type { Base } from '../src/templates/image/paint.ts';

/**
 * A 2D context that is as strict as a browser's where a size can go wrong: a negative or NaN radius throws as `arc`,
 * `ellipse` and `createRadialGradient` do, a NaN coordinate is caught, and a path that runs on past a million points
 * (a loop that never ends) throws instead of hanging the test.
 */
function strict(): CanvasRenderingContext2D & { calls: number } {
  let points = 0;
  const radius = (name: string, ...values: number[]) => {
    for (const value of values) if (!(value >= 0)) throw new RangeError(`Failed to execute '${name}': the radius provided (${value}) is negative.`);
  };
  const finite = (name: string, ...values: number[]) => {
    for (const value of values) if (Number.isNaN(value)) throw new TypeError(`${name} was given NaN`);
  };
  const gradient = { addColorStop: () => {} };
  const target = {
    calls: 0,
    arc: (x: number, y: number, r: number) => (finite('arc', x, y), radius('arc', r)),
    ellipse: (x: number, y: number, rx: number, ry: number) => (finite('ellipse', x, y), radius('ellipse', rx, ry)),
    createRadialGradient: (x0: number, y0: number, r0: number, x1: number, y1: number, r1: number) => (finite('createRadialGradient', x0, y0, x1, y1), radius('createRadialGradient', r0, r1), gradient),
    createLinearGradient: () => gradient,
    lineTo: (x: number, y: number) => {
      finite('lineTo', x, y);
      points += 1;
      if (points > 1_000_000) throw new Error('a path ran on past a million points: a loop that never ends');
    },
    moveTo: (x: number, y: number) => finite('moveTo', x, y),
    fillRect: (x: number, y: number, w: number, h: number) => finite('fillRect', x, y, w, h),
    fillText: (_: string, x: number, y: number) => finite('fillText', x, y),
  } as Record<string, unknown>;
  return new Proxy(target, {
    get: (into, key) => {
      if (key in into) return into[key as string];
      return () => {};
    },
    set: (into, key, value) => {
      into[key as string] = value;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D & { calls: number };
}

// Sizes a hidden or squeezed panel gives: nothing, one pixel, and those derived from a box smaller than its margins.
const SIZES: [number, number][] = [
  [0, 0],
  [1, 1],
  [0, 300],
  [300, 0],
  [-16, -9],
  [-1.44, 4],
  [Number.NaN, 90],
  [160, 90],
];

test('every video look draws at nought, one pixel and sizes derived from a box too small, without throwing', () => {
  for (const look of LOOKS) {
    for (const [w, h] of SIZES) {
      for (const t of [0, 0.5, 7.9]) assert.doesNotThrow(() => drawLook(strict(), look, w, h, t, 210), `${look} at ${w}×${h}, ${t} s`);
    }
  }
});

test('every picture layer paints at nought, one pixel and negative sizes without throwing', () => {
  for (const base of ['sky', 'harbour', 'lighthouse', 'beam', 'empty'] as Base[]) {
    for (const [w, h] of SIZES) assert.doesNotThrow(() => paintBase(strict(), base, w, h), `${base} at ${w}×${h}`);
  }
});

test('a brush dab of any radius and hardness does not throw', () => {
  for (const radius of [-3, 0, 0.2, 12, Number.NaN]) {
    for (const hardness of [-1, 0, 0.5, 1, 2]) assert.doesNotThrow(() => dab(strict(), 10, 10, radius, hardness, '#ff0000'), `radius ${radius}, hardness ${hardness}`);
  }
});

test('a length a canvas takes is held at its least, and NaN is its least', () => {
  assert.equal(atLeast(0, -1.44), 0);
  assert.equal(atLeast(1, 0.3), 1);
  assert.equal(atLeast(0, 12), 12);
  assert.equal(atLeast(0, Number.NaN), 0);
});
