import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paceOf } from '../src/core/backdrop.ts';
import type { Pace } from '../src/core/backdrop.ts';
import type { Rect } from '../src/core/flow.ts';
import { drawTriangles } from '../src/backdrop/flowers/raster.ts';
import { BLOSSOMS_APART, CLOSE_APART, CLOSE_DEPTH, DEPTHS, FLUTTER, flowersSettingsOf, flutterAt, flutterOf, isNear, layPetals, MOST_CLOSE, MOST_PETALS, OVER_SECONDS, PALETTES, PetalField, petalCount, petalSoftness, petalStrength, veilOf } from '../src/core/flowers.ts';
import type { Quaternion } from '../src/core/flowers.ts';
import { clearDistance } from '../src/core/flow.ts';
import { random } from '../src/core/bubbles.ts';
import { drawPetal, outlineOf, PetalTriangles, shapeOf, towardsEye, turnOf, VERTEX_FLOATS } from '../src/core/petalmesh.ts';
import type { Outline } from '../src/core/petalmesh.ts';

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

/** The least width of a shape turned so, over every way across it, as a share of its whole length. */
function thinnest(outline: Outline, seed: number, q: Quaternion): number {
  const { points } = shapeOf(outline, seed);
  const t = turnOf(q);
  const drawn: [number, number][] = [];
  for (let at = 0; at < points.length; at += 7) {
    const [x, y, z] = [points[at]!, points[at + 1]!, points[at + 2]!];
    drawn.push([t[0] * x + t[3] * y + t[6] * z, t[1] * x + t[4] * y + t[7] * z]);
  }
  let least = Infinity;
  for (let k = 0; k < 24; k += 1) {
    const [c, s] = [Math.cos((k * Math.PI) / 24), Math.sin((k * Math.PI) / 24)];
    const along = drawn.map(([x, y]) => x * c + y * s);
    least = Math.min(least, Math.max(...along) - Math.min(...along));
  }
  return least / 2;
}

test('no petal is ever a thin line: turned any way, its outline is at least a set share of its length across', () => {
  const rand = random(7);
  const least: Record<Outline, number> = { cherry: 0.15, maple: 0.15, ginkgo: 0.13, buttercup: 0.15, violet: 0.11, cornflower: 0.11, cosmos: 0.11, beech: 0.08, daisy: 0.08 };
  for (const [outline, share] of Object.entries(least) as [Outline, number][]) {
    for (let i = 0; i < 300; i += 1) {
      const raw = [rand() - 0.5, rand() - 0.5, rand() - 0.5, rand() - 0.5];
      const length = Math.hypot(...raw);
      const thin = thinnest(outline, (i % 10) * 8.1 + 0.4, raw.map((one) => one / length) as Quaternion);
      assert.ok(thin >= share, `${outline} ${i}: ${thin.toFixed(3)} of its length across, ${share} at the least`);
    }
  }
});

test('a petal’s edge is a line and never steps: where it folds over itself its edge fades over a pixel, as its outline does', () => {
  const rand = random(5);
  let [whole, steps] = [0, 0];
  for (let k = 0; k < 60; k += 1) {
    const q = [rand() - 0.5, rand() - 0.5, rand() - 0.5, rand() - 0.5];
    const long = Math.hypot(...q);
    const into = new PetalTriangles();
    drawPetal(into, shapeOf('cherry', k * 3.1 + 0.2), turnOf(q.map((one) => one / long) as unknown as Quaternion), { x: 60, y: 60, size: 34, alpha: 1, colour: [1, 0.7, 0.8], fade: 1.5, veil: 0, veins: false });
    const data = new Float32Array(120 * 120 * 4);
    drawTriangles(into, 0, into.indexCount, { data, width: 120, height: 120 }, 0, 0);
    const alpha = (x: number, y: number) => data[(y * 120 + x) * 4 + 3]!;
    for (let y = 1; y < 119; y += 1) {
      for (let x = 1; x < 119; x += 1) {
        if (alpha(x, y) < 0.85) continue;
        const least = Math.min(alpha(x + 1, y), alpha(x - 1, y), alpha(x, y + 1), alpha(x, y - 1));
        if (least < 0.5) whole += 1;
        if (least < 0.02) steps += 1;
      }
    }
  }
  // With its folds left as their triangles end, 37 in a hundred.
  assert.ok(whole > 1000 && steps / whole < 0.15, `${steps} of ${whole} pixels along the edges stand whole beside nothing`);
});

test('a petal stops and is never drawn out to a thread or a hook: a little in from either end it still has some width', () => {
  // The width across its length, a fourteenth of it in from each end, at the turns it takes as it flutters.
  const share = (outline: Outline): number => {
    let [threads, all] = [0, 0];
    for (let s = 0; s < 40; s += 1) {
      const seed = s * 1.613 + 0.2;
      const { points, round } = shapeOf(outline, seed);
      const count = points.length / 7;
      for (let k = 0; k < 20; k += 1) {
        const turn = turnOf(flutterAt(flutterOf(seed), k * 1.13).orientation);
        const at = Array.from({ length: count }, (_, i) => {
          const [x, y, z] = [points[i * 7]!, points[i * 7 + 1]!, points[i * 7 + 2]!];
          return [turn[0] * x + turn[3] * y + turn[6] * z, turn[1] * x + turn[4] * y + turn[7] * z] as const;
        });
        let best = { long: 0, low: 0, c: 1, d: 0 };
        for (let a = 0; a < 24; a += 1) {
          const [c, d] = [Math.cos((a * Math.PI) / 24), Math.sin((a * Math.PI) / 24)];
          const along = at.map(([x, y]) => x * c + y * d);
          const low = Math.min(...along);
          const long = Math.max(...along) - low;
          if (long > best.long) best = { long, low, c, d };
        }
        const laid = at.map(([x, y]) => [x * best.c + y * best.d, y * best.c - x * best.d] as const);
        const across = (v: number) => {
          const cuts: number[] = [];
          const edge = (i: number, j: number) => {
            const [a, b] = [laid[i]!, laid[j]!];
            if ((a[0] - v) * (b[0] - v) <= 0 && a[0] !== b[0]) cuts.push(a[1] + ((b[1] - a[1]) * (v - a[0])) / (b[0] - a[0]));
          };
          for (let i = 1; i < count; i += 1) {
            const ring = Math.floor((i - 1) / round);
            edge(i, 1 + ring * round + (i % round));
            edge(i, ring ? i - round : 0);
          }
          return (Math.max(...cuts) - Math.min(...cuts)) / best.long;
        };
        all += 1;
        if (Math.min(across(best.low + best.long * 0.07), across(best.low + best.long * 0.93)) < 0.05) threads += 1;
      }
    }
    return threads / all;
  };
  for (const outline of ['cherry', 'violet', 'buttercup'] as const) assert.ok(share(outline) < 0.03, `${outline}: ${(share(outline) * 100).toFixed(1)} in a hundred turns end in a thread`);
});

test('one close to the eye turns through its thin side quickly and never jumps', () => {
  const lean = (degrees: number) => {
    const half = (degrees * Math.PI) / 360;
    const turn = towardsEye(turnOf([Math.cos(half), Math.sin(half), 0, 0]), 0.4);
    for (const axis of [0, 3, 6]) assert.ok(Math.abs(Math.hypot(turn[axis]!, turn[axis + 1]!, turn[axis + 2]!) - 1) < 1e-6, 'a turn and no more');
    return (Math.acos(turn[8]) * 180) / Math.PI;
  };
  assert.ok(Math.abs(lean(0)) < 1e-3 && Math.abs(lean(90) - 90) < 1e-6 && Math.abs(lean(180) - 180) < 1e-3, 'face on and edge on stay');
  assert.ok(lean(70) < 58 && lean(110) > 122);
  for (let at = 0; at < 180; at += 1) assert.ok(lean(at + 1) > lean(at) && lean(at + 1) - lean(at) < 2, `at ${at} degrees`);
});

test('two close to the eye never begin beside each other, where they would be one blur', () => {
  for (let seed = 1; seed <= 12; seed += 1) {
    const field = new PetalField({ seed });
    field.resize(1705, 938, 1);
    const seen = new Set<number>();
    for (let i = 0; i < 30 * 40; i += 1) {
      const close = field.petals.filter((one) => one.depth >= CLOSE_DEPTH && one.fading < 0);
      for (const one of close) {
        if (seen.has(one.id)) continue;
        seen.add(one.id);
        const beside = close.filter((other) => other !== one).map((other) => Math.hypot(other.x - one.x, other.y - one.y));
        assert.ok(beside.every((far) => far > CLOSE_APART * 938 * 0.9), `one began ${Math.min(...beside).toFixed(0)} px from another`);
      }
      field.step(1 / 30, { speed: 1, count: 1, lively: true });
    }
  }
});

test('a cherry’s petal is nearly as wide as long, narrow at its base; leaves and a meadow’s petals have outlines of their own', () => {
  const { points, round } = shapeOf('cherry', 3);
  const edge = points.slice(points.length - round * 7);
  const xs = Array.from({ length: round }, (_, i) => edge[i * 7]!);
  const ys = Array.from({ length: round }, (_, i) => edge[i * 7 + 1]!);
  const [wide, long] = [Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)];
  assert.ok(wide / long > 0.72 && wide / long < 1.05, `${(wide / long).toFixed(2)} as wide as long`);
  const widest = ys[xs.indexOf(Math.max(...xs))]!;
  assert.ok(widest > 0.1, 'widest past its middle');
  assert.equal(outlineOf('cherry', 0.9, 40), 'cherry');
  const leaves = new Set(Array.from({ length: 40 }, (_, i) => outlineOf('autumn', 0.5, i * 1.7)));
  assert.deepEqual([...leaves].sort(), ['beech', 'ginkgo', 'maple']);
  assert.equal(new Set([0.1, 0.3, 0.5, 0.7, 0.9].map((tint) => outlineOf('wildflower', tint, 1))).size, 5);
});

test('a petal flutters: it swings within bounds, fastest through the middle and still at its ends, tilting into the way it goes', () => {
  let over = 0;
  let spirals = 0;
  for (let i = 0; i < 400; i += 1) {
    const own = flutterOf(i * 0.37);
    assert.ok(own.period >= FLUTTER.period[0] && own.period <= FLUTTER.period[1], `a swing takes ${own.period} s`);
    if (own.over) over += 1;
    if (own.spiral > 0.5) spirals += 1;
    // Its place across, by adding up how fast it goes: the reach it says, no farther.
    let [x, low, high, tilted, most] = [0, 0, 0, 0, 0];
    const steps = 400;
    for (let k = 0; k < steps; k += 1) {
      const now = flutterAt({ ...own, over: 0 }, (k / steps) * own.period);
      assert.ok(Math.abs(Math.hypot(...now.orientation) - 1) < 1e-9, 'a unit turn');
      assert.ok(now.fall > 0.5 && now.fall < 1.5, 'it always falls');
      x += (now.across * own.period) / steps;
      [low, high] = [Math.min(low, x), Math.max(high, x)];
      most = Math.max(most, Math.abs(now.across));
      // The way it tilts (its tilt is the last turn made, about the line of sight) goes with the way it swings.
      tilted += now.across * own.tilt * Math.cos(own.phase + ((k / steps) * Math.PI * 2) - 0.4);
    }
    assert.ok(Math.abs(high - low - 2 * own.reach) < 0.05 && own.reach <= FLUTTER.reach[1], `it swings ${((high - low) / 2).toFixed(2)} to a side`);
    assert.ok(tilted > 0, 'it leans into the way it goes');
    const end = flutterAt(own, ((Math.PI / 2 - own.phase + 2 * Math.PI) / (2 * Math.PI)) * own.period);
    assert.ok(Math.abs(end.across) < most * 0.01 && end.fall < 0.7, 'at the end of a swing it hangs a moment');
  }
  assert.ok(over > 10 && over < 400 * 0.2, `a turn right over is rare (${over} of 400 ever do, for ${OVER_SECONDS} s at a time)`);
  assert.ok(spirals > 30 && spirals < 400 * 0.3, `some spiral (${spirals} of 400)`);
});

test('they come gathered, a few together and then a gap, never an even scatter', () => {
  // How near each is to its nearest neighbour as they first stand, beside as many strewn evenly at random.
  const nearest = (all: { x: number; y: number }[]) => all.reduce((sum, a) => sum + Math.min(...all.filter((b) => b !== a).map((b) => Math.hypot(a.x - b.x, a.y - b.y))), 0) / all.length;
  let [gathered, strewn] = [0, 0];
  for (let seed = 1; seed <= 20; seed += 1) {
    const one = new PetalField({ seed });
    one.resize(W, H, 1);
    gathered += nearest(one.petals);
    const rand = random(seed + 100);
    strewn += nearest(one.petals.map(() => ({ x: rand() * W, y: rand() * H })));
  }
  assert.ok(gathered < strewn * 0.75, `the nearest neighbour is ${(gathered / strewn).toFixed(2)} as far as in an even scatter`);
});

test('petals fall, turn and leave the frame, and new ones keep the number', () => {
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
  const one = field({ blossoms: 0.6, density: 2 });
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
  const layers = DEPTHS.map((depth) => one.petals.filter((petal) => petal.depth < CLOSE_DEPTH && Math.abs(petal.depth - depth) <= 0.07 + 1e-9));
  const close = one.petals.filter((petal) => petal.depth >= CLOSE_DEPTH);
  assert.equal(layers.reduce((sum, each) => sum + each.length, 0) + close.length, one.petals.length, 'every petal at one of the depths');
  assert.ok(close.length >= 1 && close.length <= MOST_CLOSE && close.every((petal) => layers.flat().every((other) => other.kind === 'blossom' || other.size < petal.size)), 'a few close to the eye, the largest of all');
  assert.ok(petalSoftness({ depth: CLOSE_DEPTH, veil: 0 }) > petalSoftness({ depth: 0.86, veil: 0 }), 'and out of focus');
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

test('gathered as they come, over 30 s at 1440 by 900 no band near the question or the composer holds more than twice the average density', () => {
  const question = { x: 420, y: 300, width: 600, height: 140, radius: 2 };
  const composer = { x: 360, y: 640, width: 720, height: 56, radius: 2 };
  const band = 90;
  const bands = [question, composer].flatMap((r) => [
    { name: 'over', x: r.x - band, y: r.y - band, width: r.width + 2 * band, height: band },
    { name: 'under', x: r.x - band, y: r.y + r.height, width: r.width + 2 * band, height: band },
    { name: 'left', x: r.x - band, y: r.y - band, width: band, height: r.height + 2 * band },
    { name: 'right', x: r.x + r.width, y: r.y - band, width: band, height: r.height + 2 * band },
  ]);
  // Twelve falls pooled, sampled every half second: a breeze passing a band once is not a band holding many.
  const counts = bands.map(() => 0);
  let all = 0;
  let samples = 0;
  for (let seed = 11; seed < 23; seed += 1) {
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

test('the painters are handed every petal as triangles, the farthest first, each colour no more than its alpha lets it be', () => {
  for (const [palette, quality] of [['cherry', 1], ['autumn', 1], ['wildflower', 0.5]] as const) {
    const one = field({ palette, blossoms: 0.5, density: 2 });
    play(one, 4);
    const into = new PetalTriangles();
    assert.equal(layPetals(one, 2, quality, into), one.petals.length);
    assert.equal(into.starts.length, one.petals.length);
    assert.equal(into.indexCount % 3, 0);
    const v = into.vertices;
    const ordered = [...one.petals].sort((a, b) => a.depth - b.depth);
    ordered.forEach((petal, i) => {
      const first = into.indices[into.starts[i]!]! * VERTEX_FLOATS;
      assert.ok(Math.hypot(v[first]! / 2 - petal.x, v[first + 1]! / 2 - petal.y) < petal.size * 1.8, `petal ${petal.id} is drawn where it is`);
    });
    for (let i = 0; i < into.indexCount; i += 1) assert.ok(into.indices[i]! < into.vertexCount);
    for (let at = 0; at < into.vertexCount * VERTEX_FLOATS; at += VERTEX_FLOATS) {
      const alpha = v[at + 5]!;
      assert.ok(Number.isFinite(v[at]!) && Number.isFinite(v[at + 1]!) && alpha >= 0 && alpha <= 1 + 1e-6);
      for (let k = 2; k < 5; k += 1) assert.ok(v[at + k]! >= 0 && v[at + k]! <= alpha + 1e-5, 'a colour is times its alpha');
    }
  }
});

test('another palette colours the petals falling now, not only those to come', () => {
  const one = field({ palette: 'cherry' });
  play(one, 2);
  one.configure({ seed: 3, palette: 'autumn' });
  assert.ok(one.petals.every((petal) => closeTo('autumn', petal.colour)));
});
