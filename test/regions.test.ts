import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paceOf } from '../src/core/backdrop.ts';
import type { Bubble } from '../src/core/bubbles.ts';
import { BubbleField } from '../src/core/bubbles.ts';
import { EVICT, evictStep } from '../src/core/evict.ts';
import type { Rect } from '../src/core/flow.ts';
import { clearDistance } from '../src/core/flow.ts';
import { MORPH_SECONDS, Regions } from '../src/core/regions.ts';

const full = paceOf({ tier: 'full', calm: false });
const pace = { speed: full.speed, breaks: full.breaks, count: full.count };

test('a new set of places is morphed to, eased, and reached in about a third of a second', () => {
  const regions = new Regions();
  regions.set([{ x: 0, y: 0, width: 100, height: 50 }]);
  regions.set([{ x: 200, y: 0, width: 100, height: 50 }]);
  assert.equal(regions.current[0]!.x, 0);
  regions.step(MORPH_SECONDS / 2);
  assert.ok(Math.abs(regions.current[0]!.x - 100) < 1e-9, `half way: ${regions.current[0]!.x}`);
  regions.step(MORPH_SECONDS);
  assert.equal(regions.current[0]!.x, 200);
  assert.equal(regions.moving, false);
});

test('a change during a morph starts from where it has got to: no jump, however often it changes', () => {
  const regions = new Regions();
  regions.set([{ x: 0, y: 0, width: 100, height: 50 }]);
  let was = 0;
  let worst = 0;
  for (let frame = 0; frame < 36; frame += 1) {
    // A sliding box reported every frame, a little off each time (as a crossfade's boxes are).
    regions.set([{ x: frame * 6 + (frame % 2) * 4, y: 0, width: 100, height: 50 }]);
    regions.step(1 / 60);
    const now = regions.current[0]!.x;
    worst = Math.max(worst, Math.abs(now - was));
    was = now;
  }
  assert.ok(worst < 12, `the most the place moved in a frame: ${worst.toFixed(2)} px`);
});

test('a place that appears grows from its middle, and one that goes shrinks into it', () => {
  const regions = new Regions();
  regions.set([{ x: 0, y: 0, width: 10, height: 10 }]);
  regions.set([{ x: 0, y: 0, width: 10, height: 10 }, { x: 100, y: 100, width: 40, height: 20 }]);
  assert.deepEqual(regions.current[1], { x: 120, y: 110, width: 0, height: 0, radius: 0 });
  regions.step(MORPH_SECONDS);
  assert.equal(regions.current.length, 2);
  regions.set([{ x: 0, y: 0, width: 10, height: 10 }]);
  regions.step(MORPH_SECONDS);
  assert.equal(regions.current.length, 1);
});

test('the flow goes round each place’s sweep while it moves, one box a place, shrinking to the place as it ends', () => {
  const regions = new Regions();
  regions.set([{ x: 0, y: 0, width: 10, height: 10 }]);
  regions.set([{ x: 500, y: 0, width: 10, height: 10 }]);
  regions.step(0.05);
  assert.equal(regions.obstacles.length, 1);
  assert.equal(regions.obstacles[0]!.x, regions.current[0]!.x);
  assert.equal(regions.obstacles[0]!.x + regions.obstacles[0]!.width, 510);
  regions.step(1);
  assert.deepEqual(regions.obstacles, regions.current);
});

test('eviction is monotone: one way, speeding up and slowing down within its limit, coming to rest at the edge', () => {
  const place: Rect = { x: 0, y: 0, width: 400, height: 100 };
  let x = 200;
  let y = 80;
  let escape = null;
  let speedWas = 0;
  let wayWas: [number, number] | null = null;
  for (let frame = 0; frame < 120; frame += 1) {
    const step = evictStep(x, y, 20, [place], escape, 1 / 60);
    if (step.escape) {
      if (wayWas) assert.ok(step.escape.dx * wayWas[0] + step.escape.dy * wayWas[1] > 0.999, 'one way only');
      wayWas = [step.escape.dx, step.escape.dy];
      assert.ok(Math.abs(step.escape.speed - speedWas) <= EVICT.accel / 60 + 1e-9, 'within its acceleration');
      assert.ok(step.escape.speed <= EVICT.speed);
      speedWas = step.escape.speed;
    }
    assert.ok(step.y >= y, 'never back');
    [x, y, escape] = [step.x, step.y, step.escape];
  }
  assert.ok(clearDistance(x, y, [place]) - 20 >= -EVICT.tolerance, 'out');
  assert.ok(clearDistance(x, y, [place]) - 20 < 3, 'and no more than a pixel or two past the edge');
});

/** A field with one bubble placed by hand beside a place, and the trajectory of that bubble. */
function placed(x: number, y: number, radius: number) {
  // The fewest bubbles a field keeps (two), so the one placed by hand is not thinned away as one over the number.
  const field = new BubbleField({ seed: 4, density: 0.01, passEvery: 0, keepClear: () => places });
  let places: Rect[] = [];
  field.resize(1440, 860, pace);
  const one: Bubble = {
    id: 999, x, y, radius, depth: 0.5, age: 5, grow: 0, life: 300, fate: 'fade', state: 'live', since: 0, breakAt: 0,
    thickness: 500, seed: 3, passer: false, escape: null, wobble: { c2: 0, s2: 0, c3: 0, s3: 0, vc2: 0, vs2: 0, vc3: 0, vs3: 0 }, vx: 0, vy: 0, clear: 1,
  };
  field.bubbles.push(one);
  return { field, one, setPlaces: (next: Rect[]) => (places = next) };
}

test('a box sliding in beside a bubble, reported every frame for 600 ms, moves it without a reversal or a jolt', () => {
  const { field, one, setPlaces } = placed(700, 420, 50);
  const path: [number, number][] = [];
  for (let frame = 0; frame < 120; frame += 1) {
    if (frame < 36) {
      // A panel sliding in from the left to stop beside the bubble (its right edge 10 px short of its rim, so inside the
      // room it keeps), its box reported a little off each frame, as a crossfade's is.
      setPlaces([{ x: -35 + frame * 9 + (frame % 3) * 3, y: 360, width: 360, height: 120, radius: 12 }]);
      field.clearChanged();
    }
    field.step(1 / 60, pace);
    path.push([one.x, one.y]);
  }
  let reversals = 0;
  let jolt = 0;
  // From the third frame: the first two are the bubble starting to drift from rest.
  for (let i = 3; i < path.length; i += 1) {
    const v1 = [(path[i - 1]![0] - path[i - 2]![0]) * 60, (path[i - 1]![1] - path[i - 2]![1]) * 60];
    const v2 = [(path[i]![0] - path[i - 1]![0]) * 60, (path[i]![1] - path[i - 1]![1]) * 60];
    const speed = Math.min(Math.hypot(v1[0]!, v1[1]!), Math.hypot(v2[0]!, v2[1]!));
    if (speed > 6 && v1[0]! * v2[0]! + v1[1]! * v2[1]! < 0) reversals += 1;
    jolt = Math.max(jolt, Math.hypot(v2[0]! - v1[0]!, v2[1]! - v1[1]!) * 60);
  }
  assert.equal(reversals, 0, 'no reversal');
  assert.ok(jolt <= EVICT.accel * 1.6, `the largest change of velocity: ${jolt.toFixed(0)} px/s² (eviction's limit ${EVICT.accel})`);
  assert.ok(field.roomOf(one) >= -1, `it ends outside (${field.roomOf(one).toFixed(2)})`);
});

test('a place appearing over a bubble moves it out one way, within about a second', () => {
  const { field, one, setPlaces } = placed(700, 420, 50);
  field.step(1 / 60, pace);
  setPlaces([{ x: 560, y: 300, width: 200, height: 100, radius: 10 }]);
  field.clearChanged();
  let roomWas = -Infinity;
  let outAt = -1;
  for (let frame = 0; frame < 90; frame += 1) {
    field.step(1 / 60, pace);
    const room = field.roomOf(one);
    assert.ok(room >= roomWas - 1e-6 || room >= -EVICT.tolerance, `it never goes back in (${roomWas.toFixed(2)}, then ${room.toFixed(2)})`);
    roomWas = room;
    if (outAt < 0 && room >= -1) outAt = frame;
  }
  assert.equal(one.state, 'live');
  assert.ok(outAt >= 0 && outAt <= 66, `out after ${(outAt / 60).toFixed(2)} s`);
});

test('content held while it animates is read once it has come to rest', () => {
  const { field, setPlaces } = placed(200, 200, 30);
  setPlaces([{ x: 0, y: 0, width: 10, height: 10 }]);
  field.holdClear(0.5);
  for (let frame = 0; frame < 20; frame += 1) field.step(1 / 60, pace);
  assert.equal(field.clear.length, 0, 'not read while held');
  for (let frame = 0; frame < 20; frame += 1) field.step(1 / 60, pace);
  assert.equal(field.clear.length, 1, 'read once the hold is over');
});
