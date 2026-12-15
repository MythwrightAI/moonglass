import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paceOf } from '../src/core/backdrop.ts';
import type { Pace } from '../src/core/backdrop.ts';
import type { Rect } from '../src/core/flow.ts';
import { BLOSSOMS_APART, DEPTHS, flowersSettingsOf, isNear, MOST_PETALS, PALETTES, packPetals, PETAL_FLOATS, PetalField, petalCount, petalSoftness, petalStrength, projectionOf, turnBy, veilOf } from '../src/core/flowers.ts';
import { clearDistance } from '../src/core/flow.ts';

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

/** Whether a colour is a close tone of one of the palette's: within 6% lighter or darker. */
const closeTo = (palette: keyof typeof PALETTES, colour: readonly number[]) =>
  PALETTES[palette].some((tone) => {
    const ratios = tone.map((c, i) => (c >= 0.999 && colour[i]! >= 0.999 ? null : colour[i]! / c)).filter((r): r is number => r !== null);
    return ratios.every((r) => r >= 0.939 && r <= 1.061) && ratios.every((r) => Math.abs(r - ratios[0]!) < 1e-9 || colour.some((c) => c >= 0.999));
  });

test('every colour is a close tone of the palette’s, and no two petals are quite one', () => {
  for (const palette of ['cherry', 'autumn', 'wildflower'] as const) {
    const one = field({ palette });
    play(one, 5);
    assert.ok(one.petals.every((petal) => closeTo(palette, petal.colour)), palette);
    assert.ok(new Set(one.petals.map((petal) => petal.colour.join())).size > PALETTES[palette].length, `${palette}: more tones than the palette's`);
  }
});

test('they fall at a few depths: the far ones smaller, slower, fainter and softer', () => {
  const one = field({ density: 2 });
  const layers = DEPTHS.map((depth) => one.petals.filter((petal) => Math.abs(petal.depth - depth) <= 0.07 + 1e-9));
  assert.equal(layers.reduce((sum, each) => sum + each.length, 0), one.petals.length, 'every petal at one of the depths');
  assert.ok(layers.every((each) => each.length > 2), `each depth has some (${layers.map((each) => each.length).join(', ')})`);
  const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;
  const petalsOf = (each: typeof one.petals) => each.filter((petal) => petal.kind === 'petal');
  assert.ok(mean(petalsOf(layers[0]!).map((p) => p.size)) < mean(petalsOf(layers[2]!).map((p) => p.size)), 'the far are smaller');
  const ys = new Map(one.petals.map((petal) => [petal.id, petal.y]));
  play(one, 2);
  const fell = (each: typeof one.petals) => mean(each.filter((petal) => ys.has(petal.id)).map((petal) => petal.y - ys.get(petal.id)!));
  assert.ok(fell(layers[0]!) < fell(layers[2]!), `the far fall slower (${fell(layers[0]!).toFixed(1)} px, the near ${fell(layers[2]!).toFixed(1)})`);
  assert.ok(petalStrength({ depth: 0.2, veil: 0 }) < petalStrength({ depth: 0.86, veil: 0 }), 'the far are fainter');
  assert.ok(petalSoftness({ depth: 0.2, veil: 0 }) > petalSoftness({ depth: 0.86, veil: 0 }), 'the far are softer');
});

test('whole blossoms are rare, and never born beside another', () => {
  const one = field({ density: 3 });
  play(one, 30);
  const blossoms = one.petals.filter((petal) => petal.kind === 'blossom');
  assert.ok(blossoms.length <= Math.max(2, one.petals.length * 0.1), `${blossoms.length} of ${one.petals.length}`);
  const crowded = new PetalField({ seed: 5, density: 3, blossoms: 1 });
  crowded.resize(W, H, 1);
  const born = crowded.petals.filter((petal) => petal.kind === 'blossom');
  for (const a of born) for (const b of born) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= BLOSSOMS_APART * Math.min(W, H) - 1e-9, 'two blossoms born side by side');
  assert.ok(crowded.petals.some((petal) => petal.kind === 'petal'), 'where a blossom would crowd another, a petal comes instead');
});

test('only the near ones turn aside: over thousands of steps no near petal comes into the room kept round the content', () => {
  for (const seed of [1, 2]) {
    const one = new PetalField({ seed, density: 2, keepClear: () => CONTENT, wind: 0.08 });
    one.resize(W, H, 1);
    let worst = 0;
    let behind = 0;
    const seen = new Set<number>();
    play(one, 90, full, () => {
      for (const petal of one.petals) {
        if (!seen.has(petal.id)) {
          seen.add(petal.id);
          if (isNear(petal)) assert.ok(one.roomOf(petal) > 0, `near petal ${petal.id} was born in the room kept`);
        }
        if (petal.fading < 0 && isNear(petal)) worst = Math.max(worst, -one.roomOf(petal));
        if (!isNear(petal) && clearDistance(petal.x, petal.y, CONTENT) < 0) behind += 1;
      }
    });
    assert.ok(worst < 1, `seed ${seed}: a near petal came ${worst.toFixed(2)} px into the room kept (of ${seen.size})`);
    assert.ok(behind > 100, `seed ${seed}: the far ones pass behind the content (${behind} petal-frames)`);
  }
});

test('one passing behind the content is veiled there, and not outside it', () => {
  assert.equal(veilOf(Infinity, 10), 0);
  assert.equal(veilOf(40, 10), 0);
  assert.equal(veilOf(-20, 10), 1);
  assert.ok(veilOf(0, 10) > 0.2 && veilOf(0, 10) < 0.8);
  const one = new PetalField({ seed: 4, density: 2, keepClear: () => CONTENT });
  one.resize(W, H, 1);
  play(one, 10);
  for (const petal of one.petals) {
    const d = clearDistance(petal.x, petal.y, CONTENT);
    if (isNear(petal)) assert.equal(petal.veil, 0);
    else if (d < -petal.size) assert.ok(petal.veil > 0.99, `petal ${petal.id} deep inside is veiled (${petal.veil})`);
    else if (d > petal.size * 1.5) assert.equal(petal.veil, 0);
  }
  assert.ok(petalStrength({ depth: 0.5, veil: 1 }) < petalStrength({ depth: 0.5, veil: 0 }) * 0.5, 'veiled, a petal is less than half as strong');
});

test('over 30 s at 1440 by 900, no band near the question or the composer holds more than twice the average density', () => {
  const question = { x: 420, y: 300, width: 600, height: 140, radius: 2 };
  const composer = { x: 360, y: 640, width: 720, height: 56, radius: 2 };
  const band = 90;
  const bands = [question, composer].flatMap((r) => [
    { name: 'over', x: r.x - band, y: r.y - band, width: r.width + 2 * band, height: band },
    { name: 'under', x: r.x - band, y: r.y + r.height, width: r.width + 2 * band, height: band },
    { name: 'left', x: r.x - band, y: r.y - band, width: band, height: r.height + 2 * band },
    { name: 'right', x: r.x + r.width, y: r.y - band, width: band, height: r.height + 2 * band },
  ]);
  // Three seeds pooled, sampled every half second: a single petal lingering is not a band holding many.
  const counts = bands.map(() => 0);
  let all = 0;
  let samples = 0;
  for (const seed of [11, 12, 13]) {
    const one = new PetalField({ seed, keepClear: () => [question, composer] });
    one.resize(1440, 900, 1);
    let t = 0;
    play(one, 30, full, () => {
      t += 1 / 30;
      if (t < 0.5) return;
      t = 0;
      samples += 1;
      for (const petal of one.petals) {
        if (petal.fading >= 0 || petal.x < 0 || petal.x > 1440 || petal.y < 0 || petal.y > 900) continue;
        all += 1;
        bands.forEach((b, i) => {
          if (petal.x >= b.x && petal.x < b.x + b.width && petal.y >= b.y && petal.y < b.y + b.height) counts[i] = counts[i]! + 1;
        });
      }
    });
  }
  const average = all / (1440 * 900);
  bands.forEach((b, i) => {
    const density = counts[i]! / (b.width * b.height);
    assert.ok(density <= 2 * average, `the band ${b.name} of a box at ${b.x}, ${b.y} holds ${(density / average).toFixed(2)} times the average (${samples} samples)`);
  });
});

test('the reduced tier has fewer petals, and reduced motion takes them away', () => {
  const reduced = paceOf({ tier: 'reduced', calm: false });
  assert.ok(field({}, reduced).target(reduced.count) < field().target(1));
  const one = field();
  assert.ok(one.petals.length > 0);
  one.step(1 / 30, { speed: 0.015, count: 0, lively: false });
  assert.equal(one.petals.length, 0);
  play(one, 2, full, () => undefined);
  const none = field();
  for (let i = 0; i < 60; i += 1) none.step(1 / 30, { speed: 0.015, count: 0, lively: false });
  assert.equal(none.petals.length, 0, 'none come while none are asked for');
});

test('the painters are handed every petal, the farthest first, a blossom’s opening in its fourth float of three, its softness and veil after its colour', () => {
  const one = field({ blossoms: 0.5 });
  play(one, 2);
  const into = new Float32Array(MOST_PETALS * PETAL_FLOATS);
  const count = packPetals(one, 2, into);
  assert.equal(count, one.petals.length);
  const blossoms = one.petals.filter((petal) => petal.kind === 'blossom').length;
  let opened = 0;
  for (let i = 0; i < count; i += 1) if (into[i * PETAL_FLOATS + 11]! > 0) opened += 1;
  assert.equal(opened, blossoms);
  for (let i = 1; i < count; i += 1) assert.ok(into[i * PETAL_FLOATS + 18]! >= into[(i - 1) * PETAL_FLOATS + 18]!, 'the farthest first');
  const first = one.petals.reduce((a, b) => (b.depth < a.depth ? b : a));
  assert.ok(Math.abs(into[16]! - petalSoftness(first)) < 1e-6 && Math.abs(into[17]! - first.veil) < 1e-6);
});

test('another palette colours the petals falling now, not only those to come', () => {
  const one = field({ palette: 'cherry' });
  play(one, 2);
  one.configure({ seed: 3, palette: 'autumn' });
  assert.ok(one.petals.every((petal) => closeTo('autumn', petal.colour)));
});
