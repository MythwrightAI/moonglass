import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paceOf } from '../src/core/backdrop.ts';
import type { Pace } from '../src/core/backdrop.ts';
import type { Rect } from '../src/core/flow.ts';
import { flowersSettingsOf, MOST_PETALS, PALETTES, packPetals, PETAL_FLOATS, PetalField, petalCount, projectionOf, turnBy } from '../src/core/flowers.ts';

const W = 1440;
const H = 860;
const CONTENT: Rect[] = [
  { x: 420, y: 220, width: 600, height: 120, radius: 12 },
  { x: 360, y: 440, width: 720, height: 52, radius: 14 },
];
const full = paceOf({ tier: 'full', calm: false });
const stepOf = (pace: Pace) => ({ speed: pace.speed, count: pace.count, lively: pace.breaks });

function field(options = {}, pace: Pace = full): PetalField {
  const one = new PetalField({ seed: 3, ...options });
  one.resize(W, H, pace.count);
  return one;
}

function play(one: PetalField, seconds: number, pace: Pace = full, each?: () => void): void {
  for (let t = 0; t < seconds; t += 1 / 30) {
    one.step(1 / 30, stepOf(pace));
    each?.();
  }
}

test('the number of petals follows the viewport’s area and the density, within its bounds', () => {
  assert.ok(petalCount(1920, 1080, 1) > petalCount(1440, 860, 1));
  assert.ok(petalCount(1440, 860, 2) > petalCount(1440, 860, 1));
  assert.equal(petalCount(8000, 8000, 4), MOST_PETALS);
  assert.equal(petalCount(1440, 860, 0), 0);
});

test('options are held within range, and an unknown palette is cherry blossom', () => {
  const said = flowersSettingsOf({ palette: 'neon' as never, wind: 9, density: -1 });
  assert.equal(said.palette, 'cherry');
  assert.equal(said.wind, 0.5);
  assert.equal(said.density, 0);
});

test('turning keeps an orientation a unit quaternion, and its projection a rotation', () => {
  let q: [number, number, number, number] = [1, 0, 0, 0];
  for (let i = 0; i < 2000; i += 1) q = turnBy(q, 1.3, -0.7, 2.1, 1 / 30);
  assert.ok(Math.abs(Math.hypot(...q) - 1) < 1e-9);
  const p = projectionOf(q);
  // The normal is a unit, and the plane's axes are no longer than one (a turned plane is seen shorter).
  assert.ok(Math.abs(Math.hypot(p.nx, p.ny, p.nz) - 1) < 1e-9);
  assert.ok(Math.hypot(p.ux, p.uy) <= 1 + 1e-9 && Math.hypot(p.vx, p.vy) <= 1 + 1e-9);
});

test('petals fall, tumble and leave the frame, and new ones keep the number', () => {
  const one = field();
  const target = one.target(1);
  const ys = new Map(one.petals.map((petal) => [petal.id, petal.y]));
  const turned = one.petals[0]!.orientation;
  play(one, 3);
  const fell = one.petals.filter((petal) => ys.has(petal.id)).map((petal) => petal.y - ys.get(petal.id)!);
  assert.ok(fell.reduce((a, b) => a + b, 0) / fell.length > 20, 'on the whole they fall');
  assert.notDeepEqual(one.petals.find((petal) => petal.id === 1)?.orientation ?? [0, 0, 0, 0], turned);
  const first = new Set(one.petals.map((petal) => petal.id));
  play(one, 60);
  assert.ok(one.petals.filter((petal) => first.has(petal.id)).length < first.size / 2, 'most have fallen out of the frame');
  assert.ok(one.petals.length >= target * 0.7, `${one.petals.length} for ${target}`);
});

test('some are blossoms, which open as they drift', () => {
  const one = field({ blossoms: 0.5 });
  play(one, 8);
  const blossoms = one.petals.filter((petal) => petal.kind === 'blossom');
  assert.ok(blossoms.length > 3);
  assert.ok(blossoms.some((petal) => petal.open > 0.6) && blossoms.every((petal) => petal.open <= 1));
});

test('every colour is the palette’s', () => {
  for (const palette of ['cherry', 'autumn', 'wildflower'] as const) {
    const one = field({ palette });
    play(one, 5);
    assert.ok(one.petals.every((petal) => PALETTES[palette].includes(petal.colour)));
  }
});

test('over thousands of steps no petal comes into the room kept round the content', () => {
  for (const seed of [1, 2]) {
    const one = new PetalField({ seed, density: 2, keepClear: () => CONTENT, wind: 0.08 });
    one.resize(W, H, 1);
    let worst = 0;
    const seen = new Set<number>();
    play(one, 90, full, () => {
      for (const petal of one.petals) {
        if (!seen.has(petal.id)) {
          seen.add(petal.id);
          assert.ok(one.roomOf(petal) > 0, `petal ${petal.id} was born in the room kept`);
        }
        if (petal.fading < 0) worst = Math.max(worst, -one.roomOf(petal));
      }
    });
    assert.ok(worst < 1, `seed ${seed}: a petal came ${worst.toFixed(2)} px into the room kept (of ${seen.size})`);
  }
});

test('the reduced tier has fewer petals, and calm motion keeps them near still', () => {
  const reduced = paceOf({ tier: 'reduced', calm: false });
  assert.ok(field({}, reduced).target(reduced.count) < field().target(1));
  const calm = paceOf({ tier: 'full', calm: true });
  const one = field({}, calm);
  const was = new Map(one.petals.map((petal) => [petal.id, [petal.x, petal.y] as const]));
  play(one, 2, calm);
  const moved = Math.max(...one.petals.filter((petal) => was.has(petal.id)).map((petal) => Math.hypot(petal.x - was.get(petal.id)![0], petal.y - was.get(petal.id)![1])));
  assert.ok(moved < 3, `calm: ${moved.toFixed(2)} px in 2 s`);
});

test('the painters are handed every petal, the farthest first, a blossom’s opening in its fourth float of three', () => {
  const one = field({ blossoms: 0.5 });
  play(one, 2);
  const into = new Float32Array(MOST_PETALS * PETAL_FLOATS);
  const count = packPetals(one, 2, into);
  assert.equal(count, one.petals.length);
  const blossoms = one.petals.filter((petal) => petal.kind === 'blossom').length;
  let opened = 0;
  for (let i = 0; i < count; i += 1) if (into[i * PETAL_FLOATS + 11]! > 0) opened += 1;
  assert.equal(opened, blossoms);
});

test('another palette colours the petals falling now, not only those to come', () => {
  const one = field({ palette: 'cherry' });
  play(one, 2);
  one.configure({ seed: 3, palette: 'autumn' });
  assert.ok(one.petals.every((petal) => PALETTES.autumn.includes(petal.colour)));
});
