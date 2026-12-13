import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paceOf } from '../src/core/backdrop.ts';
import type { Bubble } from '../src/core/bubbles.ts';
import { BubbleField } from '../src/core/bubbles.ts';
import type { Escape } from '../src/core/evict.ts';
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
function placed(x: number, y: number, radius: number, seed = 4, height = 860) {
  // The fewest bubbles a field keeps (two), so the one placed by hand is not thinned away as one over the number.
  const field = new BubbleField({ seed, density: 0.01, passEvery: 0, keepClear: () => places });
  let places: Rect[] = [];
  field.resize(1440, height, pace);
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

test('a long frame moves a thing only as far as its time allows, in small steps, and never past the edge', () => {
  const place: Rect = { x: 0, y: 0, width: 400, height: 100 };
  // Deep inside the room kept (20), from rest, in one 100 ms frame: no further than half its acceleration by the time.
  const one = evictStep(200, 90, 20, [place], null, 0.1);
  assert.ok(one.y - 90 > 0 && one.y - 90 <= 0.5 * EVICT.accel * 0.1 * (0.1 + EVICT.substep) + 0.01, `it moved ${(one.y - 90).toFixed(2)} px in a 100 ms frame`);
  // Close to the edge it arrives there and does not overshoot it, whatever the frame.
  let [y, escape] = [118.5, null as ReturnType<typeof evictStep>['escape']];
  for (const dt of [0.1, 0.1, 0.1, 1 / 60, 1 / 60]) [y, escape] = (({ y, escape }) => [y, escape])(evictStep(200, y, 20, [place], escape, dt));
  assert.ok(y - 120 < 0.5, `no more than half a pixel past the edge (${(y - 120).toFixed(2)})`);
});

test('under frames of 80 to 150 ms for seconds on end, a bubble well inside is out within 1.5 s of the clock', () => {
  for (const [inside, radius] of [[28.8, 30], [12, 45], [60, 22]] as const) {
    const { field, one, setPlaces } = placed(700, 500, radius);
    field.step(1 / 60, pace);
    const keep = 18 + radius * 1.08;
    // A box whose lower edge leaves the bubble `inside` pixels inside the room kept round it.
    setPlaces([{ x: 400, y: one.y - keep + inside - 200, width: 600, height: 200, radius: 0 }]);
    field.clearChanged();
    let clock = 0;
    let out = -1;
    for (let frame = 0; clock < 4; frame += 1) {
      const dt = 0.08 + ((frame * 37) % 8) / 100;
      field.step(dt, pace);
      clock += dt;
      if (out < 0 && field.roomOf(one) >= -EVICT.tolerance) out = clock;
    }
    assert.ok(out >= 0 && out <= 1.5, `${inside} px inside: out after ${out < 0 ? 'never' : `${out.toFixed(2)} s`}`);
    assert.equal(one.state, 'live');
  }
});

test('a bubble moved out keeps its way out until it is well clear: nothing of its drift carries it back in', () => {
  const place: Rect = { x: 0, y: 0, width: 400, height: 100 };
  let moved = evictStep(200, 110, 20, [place], null, 1 / 60);
  for (let frame = 0; frame < 120; frame += 1) moved = evictStep(200, moved.y, 20, [place], moved.escape, 1 / 60);
  assert.ok(moved.escape && moved.escape.speed === 0 && moved.escape.dy > 0.99, 'out, at rest, its way kept');
  assert.equal(evictStep(200, 100 + 20 + EVICT.settle + 1, 20, [place], moved.escape, 1 / 60).escape, null, 'let go once it is settle pixels clear');
});

test('a way out that runs along the edge, gaining nothing, is chosen again: a bubble deep under wide content leaves by the nearest side', () => {
  // A window made small puts wide content over a large bubble; the way it had (along the content's long side) would
  // carry it 700 px at the same depth before it came out (ArgoFab's check in four copies, 0.19.1).
  const place: Rect = { x: 0, y: 0, width: 800, height: 200 };
  const keep = 120;
  let at = { x: 100, y: 190 };
  let escape: Escape = { dx: 1, dy: 0, speed: EVICT.speed };
  let out = -1;
  for (let frame = 0; frame < 90; frame += 1) {
    const moved = evictStep(at.x, at.y, keep, [place], escape, 1 / 30);
    at = { x: moved.x, y: moved.y };
    escape = moved.escape ?? { dx: 0, dy: 0, speed: 0 };
    if (out < 0 && clearDistance(at.x, at.y, [place]) - keep >= -EVICT.tolerance) out = (frame + 1) / 30;
  }
  assert.ok(out > 0 && out <= 1, `out after ${out < 0 ? 'never' : `${out.toFixed(2)} s`}, at ${at.x.toFixed(0)}, ${at.y.toFixed(0)}`);
  assert.ok(Math.abs(at.x - 100) < 40, `it left by the near side, not along the content (x ${at.x.toFixed(0)})`);
});

test('a resting layer asks whether changed places put a bubble in their room, and is told no for content clear of every one', () => {
  const { field, one, setPlaces } = placed(700, 420, 50);
  field.step(1 / 60, pace);
  for (const other of field.bubbles) if (other !== one) other.state = 'fading';
  setPlaces([{ x: 0, y: 0, width: 200, height: 100 }]);
  assert.equal(field.clearInside(), false, 'content far from the bubble');
  setPlaces([{ x: 600, y: 380, width: 300, height: 120 }]);
  assert.equal(field.clearInside(), true, 'content over the bubble');
  field.holdClear(1);
  setPlaces([{ x: 0, y: 0, width: 200, height: 100 }]);
  assert.equal(field.clearInside(), true, 'content held while it animates is not yet known to be clear');
});

test("ArgoFab's answer in many copies: a 1.5 s hold, the next question's box just inside a bubble's room, a long frame as it is read; no bubble turns back", () => {
  const sweep = [];
  for (let copy = 0; copy < 36; copy += 1) {
    const [seed, radius] = [1 + Math.floor(copy / 3), [20, 40, 60][copy % 3]!];
    for (const side of ['above', 'below', 'left', 'right'] as const) {
      for (const room of [-3, -1.5, -1, -0.5]) {
        const { field, one, setPlaces } = placed(720, 600, radius, seed, 900);
        // The question answered, above the bubble; the next takes its place (and morphs from it).
        setPlaces([{ x: 400, y: 200, width: 640, height: 220, radius: 16 }]);
        field.clearChanged();
        for (let frame = 0; frame < 30; frame += 1) field.step(1 / 60, pace);
        field.holdClear(1.5);
        const path: [number, number][] = [];
        for (let frame = 0; frame < 220; frame += 1) {
          if (frame === 89) {
            const d = 18 + one.radius * 1.08 + room;
            const [w, h] = [500, 160];
            const at = side === 'above' ? { x: one.x - w / 2, y: one.y - d - h } : side === 'below' ? { x: one.x - w / 2, y: one.y + d } : side === 'left' ? { x: one.x - d - w, y: one.y - h / 2 } : { x: one.x + d, y: one.y - h / 2 };
            setPlaces([{ ...at, width: w, height: h, radius: 0 }]);
            field.clearChanged();
          }
          field.step(frame === 91 ? 0.1 : 1 / 60, pace);
          if (one.state === 'live') path.push([one.x, one.y]);
        }
        sweep.push({ seed, side, room, turns: Math.max(turnsBack(path.map((p) => p[0])), turnsBack(path.map((p) => p[1]))) });
      }
    }
  }
  const jittered = sweep.filter((one) => one.turns > 1);
  assert.equal(jittered.length, 0, `turned back more than once: ${JSON.stringify(jittered.slice(0, 3))}`);
});

/** ArgoFab's count: on one axis, a move one way, then back the other by more than 2 px from the furthest point. */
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
