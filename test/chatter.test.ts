import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paceOf } from '../src/core/backdrop.ts';
import type { Bubble } from '../src/core/bubbles.ts';
import { BubbleField } from '../src/core/bubbles.ts';
import { EVICT, heldOut } from '../src/core/evict.ts';
import type { Rect } from '../src/core/flow.ts';
import { clearDistance } from '../src/core/flow.ts';
import type { Petal } from '../src/core/flowers.ts';
import { PetalField } from '../src/core/flowers.ts';
import { DEAD_BAND, Regions } from '../src/core/regions.ts';

const full = paceOf({ tier: 'full', calm: false });
const pace = { speed: full.speed, breaks: full.breaks, count: full.count };

/** A seeded wobble of ±0.4 px on each edge, as a box read again is off by a fraction (fonts, a shadow, a field's fit). */
function jittered(box: Rect, seed: number): Rect {
  const r = (k: number) => (Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453) % 1 * 0.4;
  const [left, top, right, bottom] = [r(1), r(2), r(3), r(4)];
  return { x: box.x + left, y: box.y + top, width: box.width + right - left, height: box.height + bottom - top, radius: box.radius };
}

/** The times the frame-to-frame direction turns back (both steps moving, at more than 6 px a second). */
function reversals(path: [number, number][], fps: number): number {
  let count = 0;
  for (let i = 2; i < path.length; i += 1) {
    const v1 = [(path[i - 1]![0] - path[i - 2]![0]) * fps, (path[i - 1]![1] - path[i - 2]![1]) * fps] as const;
    const v2 = [(path[i]![0] - path[i - 1]![0]) * fps, (path[i]![1] - path[i - 1]![1]) * fps] as const;
    if (Math.min(Math.hypot(...v1), Math.hypot(...v2)) > 6 && v1[0] * v2[0] + v1[1] * v2[1] < 0) count += 1;
  }
  return count;
}

test('a box read again off by less than a pixel is no change: no morph starts, however often it is read', () => {
  const regions = new Regions();
  const box = { x: 300, y: 600, width: 800, height: 60, radius: 2 };
  regions.set([box]);
  for (let i = 0; i < 50; i += 1) {
    regions.set([jittered(box, i)]);
    assert.equal(regions.moving, false, `read ${i} started a morph`);
  }
  regions.set([{ ...box, y: box.y + DEAD_BAND }]);
  assert.equal(regions.moving, true, 'a pixel is a change');
});

test('in the band round the edge nothing moves a thing in, and outside the band nothing is changed', () => {
  const place: Rect = { x: 0, y: 0, width: 400, height: 100 };
  // Below the box, 1 px into the band: moving up (in) and sideways keeps only the sideways.
  assert.deepEqual(heldOut(5, -20, 200, 121, 20, [place]), { vx: 5, vy: 0 });
  assert.deepEqual(heldOut(5, 20, 200, 121, 20, [place]), { vx: 5, vy: 20 });
  assert.deepEqual(heldOut(5, -20, 200, 120 + EVICT.band + 1, 20, [place]), { vx: 5, vy: -20 });
});

test('a bubble resting under the composer, its lift and the flow pressing it in, for 20 s while the box is read off by ±0.4 px: it never chatters', () => {
  const composer = { x: 320, y: 560, width: 800, height: 52, radius: 2 };
  let reads = 0;
  for (const [seed, radius, x] of [[3, 30, 560], [5, 50, 720], [9, 22, 900], [13, 40, 400]] as const) {
    const field = new BubbleField({ seed, density: 0.01, passEvery: 0, keepClear: () => [jittered(composer, (reads += 1))] });
    field.resize(1440, 860, pace);
    const keep = 18 + radius * 1.08;
    const one = {
      id: 999, x, y: composer.y + composer.height + keep + 0.5, radius, depth: 0.5, age: 5, grow: 0, life: 300, fate: 'fade', state: 'live', since: 0, breakAt: 0,
      thickness: 500, seed: 3, passer: false, escape: null, wobble: { c2: 0, s2: 0, c3: 0, s3: 0, vc2: 0, vs2: 0, vc3: 0, vs3: 0 }, vx: 0, vy: 0, clear: 1,
    } as Bubble;
    field.bubbles.push(one);
    const first = JSON.stringify(field.clear);
    const path: [number, number][] = [];
    let deepest = Infinity;
    for (let frame = 0; frame < 20 * 60; frame += 1) {
      field.step(1 / 60, pace);
      if (one.state !== 'live') break;
      path.push([one.x, one.y]);
      deepest = Math.min(deepest, clearDistance(one.x, one.y, field.clear) - keep);
    }
    assert.ok(path.length > 600, `bubble ${seed} lived ${path.length} frames`);
    assert.ok(reversals(path, 60) <= 3, `bubble ${seed}: ${reversals(path, 60)} reversals in ${path.length} frames`);
    assert.equal(JSON.stringify(field.clear), first, `bubble ${seed}: the places were never changed by a read`);
    assert.ok(deepest >= -EVICT.tolerance - 0.05, `bubble ${seed}: never further in than the band (${deepest.toFixed(2)})`);
  }
});

test('a petal resting on the composer, its fall pressing it in, for 20 s while the box is read off by ±0.4 px: it never chatters', () => {
  const composer = { x: 200, y: 560, width: 1040, height: 52, radius: 2 };
  let reads = 0;
  for (const [seed, size, x] of [[3, 8, 560], [5, 12, 720], [9, 6, 900]] as const) {
    const field = new PetalField({ seed, density: 0.01, wind: 0, keepClear: () => [jittered(composer, (reads += 1))] });
    field.resize(1440, 860, 1);
    const keep = 18 + size;
    const one: Petal = { id: 999, kind: 'petal', x, y: composer.y - keep - 0.5, size, depth: 0.9, orientation: [0, 0, 0, 1], spin: [0, 0, 0], open: 1, colour: [1, 0.8, 0.9], tint: 0.5, shade: 0, veil: 0, seed: 4, age: 1, fading: -1, vx: 0, vy: 0, escape: null };
    field.petals.push(one);
    const first = JSON.stringify(field.clear);
    const path: [number, number][] = [];
    for (let frame = 0; frame < 20 * 60; frame += 1) {
      field.step(1 / 60, { speed: 1, count: 1, lively: true });
      if (!field.petals.includes(one) || one.fading >= 0) break;
      path.push([one.x, one.y]);
    }
    assert.ok(path.length > 600, `petal ${seed} stayed ${path.length} frames`);
    assert.ok(reversals(path, 60) <= 3, `petal ${seed}: ${reversals(path, 60)} reversals in ${path.length} frames`);
    assert.equal(JSON.stringify(field.clear), first, `petal ${seed}: the places were never changed by a read`);
  }
});

/** On one axis, the times it moves one way and then back the other by more than 2 px from the furthest point. */
function turnsBack(values: number[]): number {
  let turned = 0;
  let way = 0;
  let far = values[0]!;
  for (const value of values) {
    if (way === 0) {
      if (Math.abs(value - values[0]!) > 2) [way, far] = [value > values[0]! ? 1 : -1, value];
      continue;
    }
    if ((way > 0 && value > far) || (way < 0 && value < far)) far = value;
    else if (Math.abs(value - far) > 2) [turned, way, far] = [turned + 1, -way, value];
  }
  return turned;
}

test('a near petal that slides off a heading and round its corner falls on: it never hovers by the side rising and falling', () => {
  // A wide heading, the petal put on it past its middle: it slides the shorter way, round the corner and down the side,
  // where the flow along the edge once held its fall up and it hovered, turning back across the same few pixels.
  const heading = { x: 300, y: 260, width: 1000, height: 58, radius: 2 };
  for (const [share, size] of [[0.7, 9], [0.7, 12], [0.45, 9]] as const) {
    for (const uneven of [false, true]) {
      let s = 17;
      const next = () => (s = (s * 16807) % 2147483647) / 2147483647;
      const field = new PetalField({ seed: 5, wind: 0, keepClear: () => [heading] });
      field.resize(1440, 860, 1);
      const id = field.place(heading.x + heading.width * share, heading.y - (18 + size) - 0.5, size);
      const ys: number[] = [];
      for (let t = 0; t < 10; ) {
        const dt = uneven && next() < 0.15 ? 0.03 + next() * 0.07 : 1 / 60;
        t += dt;
        field.step(dt, { speed: 1, count: 1, lively: true });
        const one = field.petals.find((petal) => petal.id === id);
        if (!one || one.fading >= 0) break;
        ys.push(one.y);
      }
      assert.ok(turnsBack(ys) <= 1, `petal at ${share} of size ${size}${uneven ? ' with uneven frames' : ''}: it turned back ${turnsBack(ys)} times`);
    }
  }
});
