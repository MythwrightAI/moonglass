import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clearDistance } from '../src/core/flow.ts';
import { dropCount, dropStrength, MOST_DROPS, RainField, rainSettingsOf, rainSprites, SPLASH_DEPTH } from '../src/core/rain.ts';
import { CRYSTAL_DEPTH, flakeCount, flakeReadout, flakeStrength, MOST_FLAKES, SNOW_DEPTHS, SnowField, snowSettingsOf, snowSprites } from '../src/core/snow.ts';
import { countFor, Gusts, inkOver, lightnessOf, packSprites, SPRITE, SPRITE_FLOATS, veiled } from '../src/core/weather.ts';

const W = 1440;
const H = 900;
const CONTENT = [{ x: 420, y: 300, width: 600, height: 140, radius: 2 }];
const full = { speed: 1, count: 1 };

function playSnow(one: SnowField, seconds: number, pace = full, each?: () => void): void {
  for (let t = 0; t < seconds; t += 1 / 30) {
    one.step(1 / 30, pace);
    each?.();
  }
}

test('the wind changes now and then, easing about its mean and never past its spread', () => {
  const gusts = new Gusts(0.02, 0.04, 3);
  const seen: number[] = [];
  for (let i = 0; i < 30 * 60; i += 1) seen.push(gusts.step(1 / 30));
  assert.ok(Math.max(...seen) - Math.min(...seen) > 0.02, 'it changes');
  assert.ok(seen.every((one) => one >= -0.02 - 1e-9 && one <= 0.06 + 1e-9), 'within its spread');
  const steps = seen.slice(1).map((one, i) => Math.abs(one - seen[i]!));
  assert.ok(Math.max(...steps) < 0.002, 'it eases, never jumps');
});

test('the ink is light over a dark ground and darker over a light one', () => {
  assert.ok(lightnessOf(inkOver([0.05, 0.06, 0.08])) > 0.8);
  assert.ok(lightnessOf(inkOver([0.95, 0.95, 0.93])) < 0.4);
  assert.ok(Math.abs(lightnessOf([255, 255, 255]) - 1) < 1e-9);
});

test('how many follows the area and the density, within bounds, and none for none', () => {
  assert.ok(flakeCount(1920, 1080, 1) > flakeCount(1440, 900, 1));
  assert.equal(flakeCount(9000, 9000, 4), MOST_FLAKES);
  assert.equal(dropCount(9000, 9000, 4), MOST_DROPS);
  assert.equal(countFor(1440, 900, 0, 1, 1000, 50), 0);
  assert.equal(snowSettingsOf({ wind: 9 }).wind, 0.3);
  assert.equal(rainSettingsOf({ density: -1 }).density, 0);
});

test('a thing is veiled only inside what is read', () => {
  assert.equal(veiled(Infinity, 4), 0);
  assert.equal(veiled(20, 4), 0);
  assert.equal(veiled(-10, 4), 1);
});

test('snow falls at three depths, the far ones smaller, slower and fainter, swaying on the wind', () => {
  const one = new SnowField({ seed: 2, density: 2 });
  one.resize(W, H, 1);
  const layers = SNOW_DEPTHS.map((depth) => one.flakes.filter((flake) => Math.abs(flake.depth - depth) <= 0.06 + 1e-9));
  assert.equal(layers.reduce((a, b) => a + b.length, 0), one.flakes.length);
  const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / Math.max(1, list.length);
  assert.ok(mean(layers[0]!.map((f) => f.size)) < mean(layers[2]!.map((f) => f.size)), 'the far are smaller');
  const ys = new Map(one.flakes.map((flake) => [flake.id, flake.y]));
  const xs = new Map(one.flakes.map((flake) => [flake.id, flake.x]));
  playSnow(one, 2);
  const fell = (list: typeof one.flakes) => mean(list.filter((f) => ys.has(f.id) && one.flakes.includes(f)).map((f) => f.y - ys.get(f.id)!));
  assert.ok(fell(layers[0]!) < fell(layers[2]!), 'the far fall slower');
  assert.ok(one.flakes.some((f) => xs.has(f.id) && Math.abs(f.x - xs.get(f.id)!) > 5), 'they sway and drift');
  assert.ok(flakeStrength({ depth: 0.18, veil: 0 }) < flakeStrength({ depth: 0.88, veil: 0 }));
});

test('flakes turn as they fall, fall out of the frame, and new ones keep the number', () => {
  const one = new SnowField({ seed: 4 });
  one.resize(W, H, 1);
  const target = one.target(1);
  const turns = new Map(one.flakes.map((flake) => [flake.id, flake.turn]));
  playSnow(one, 3);
  assert.ok(one.flakes.some((flake) => turns.has(flake.id) && flake.turn !== turns.get(flake.id)));
  const first = new Set(one.flakes.map((flake) => flake.id));
  playSnow(one, 40);
  assert.ok(one.flakes.filter((flake) => first.has(flake.id)).length < first.size / 2);
  assert.ok(Math.abs(one.flakes.length - target) <= 2, `${one.flakes.length} for ${target}`);
});

test('snow passes behind what is read, veiled there, and none gathers at its edge', () => {
  const one = new SnowField({ seed: 6, density: 2, keepClear: () => CONTENT });
  one.resize(W, H, 1);
  let behind = 0;
  let ring = 0;
  let all = 0;
  playSnow(one, 30, full, () => {
    for (const flake of one.flakes) {
      if (flake.x < 0 || flake.x > W || flake.y < 0 || flake.y > H) continue;
      all += 1;
      const d = clearDistance(flake.x, flake.y, CONTENT);
      if (d < -flake.size * 2) {
        behind += 1;
        assert.ok(flake.veil > 0.99, 'veiled inside');
      } else if (d > 0 && d < 90) ring += 1;
    }
  });
  const ringArea = (600 + 180) * (140 + 180) - 600 * 140;
  assert.ok(behind > 50, `they pass behind (${behind})`);
  assert.ok(ring / ringArea <= (2 * all) / (W * H), 'the band round it holds no more than twice the average');
});

test('near flakes are crystals and a little soft at full; at reduced all are plain discs with no softness of their own', () => {
  const one = new SnowField({ seed: 8, density: 2 });
  one.resize(W, H, 1);
  const fullSprites = snowSprites(one, 1);
  assert.ok(fullSprites.some((s) => s.kind === SPRITE.flake));
  const near = one.flakes.filter((flake) => flake.depth >= CRYSTAL_DEPTH && flake.size >= 2.5).length;
  assert.equal(fullSprites.filter((s) => s.kind === SPRITE.flake).length, near);
  const reduced = snowSprites(one, 0.5);
  assert.ok(reduced.every((s) => s.kind === SPRITE.disc && s.soft <= 0.25 + 0.3 + 1e-9));
  assert.ok(Math.max(...fullSprites.map((s) => s.soft)) > Math.max(...reduced.map((s) => s.soft)));
});

test('reduced motion takes the snow and the rain away, and none come while none are asked for', () => {
  const flakes = new SnowField({ seed: 1 });
  flakes.resize(W, H, 1);
  flakes.step(1 / 30, { speed: 0.015, count: 0 });
  assert.equal(flakes.flakes.length, 0);
  const drops = new RainField({ seed: 1 });
  drops.resize(W, H, 1);
  for (let i = 0; i < 60; i += 1) drops.step(1 / 30, { speed: 0.015, count: 0 });
  assert.equal(drops.drops.length + drops.splashes.length, 0);
});

test('the inspector reads a flake: its size, depth, fall and how far down it has come', () => {
  const one = new SnowField({ seed: 3 });
  one.resize(W, H, 1);
  const id = one.place(300, 450, 4);
  playSnow(one, 0.5);
  const flake = one.flakes.find((f) => f.id === id)!;
  const said = flakeReadout(flake, H);
  assert.equal(said.kind, 'FLAKE');
  assert.deepEqual(said.fields.map(([name]) => name), ['size', 'depth', 'turn', 'fall', 'drift', 'age']);
  assert.ok(said.bar!.share > 0.45 && said.bar!.share < 0.6);
});

test('rain falls at the wind’s slant, the near drops faster, and splashes at the foot', () => {
  const one = new RainField({ seed: 5, wind: 0.2, gusts: 0 });
  one.resize(W, H, 1);
  const was = new Map(one.drops.map((drop) => [drop.id, [drop.x, drop.y] as const]));
  let splashed = 0;
  let farSplash = false;
  for (let i = 0; i < 90; i += 1) {
    one.step(1 / 30, full);
    splashed = Math.max(splashed, one.splashes.length);
    farSplash ||= one.splashes.some((s) => s.depth < SPLASH_DEPTH);
  }
  assert.ok(splashed > 0 && !farSplash, 'near drops splash at the foot, far ones do not');
  assert.ok(one.splashes.every((s) => Math.abs(s.y - (H - 2)) < 1e-9));
  const fresh = new RainField({ seed: 5, wind: 0.2, gusts: 0 });
  fresh.resize(W, H, 1);
  const before = new Map(fresh.drops.map((drop) => [drop.id, [drop.x, drop.y] as const]));
  fresh.step(1 / 30, full);
  for (const drop of fresh.drops) {
    const [x, y] = before.get(drop.id) ?? [NaN, NaN];
    if (Number.isNaN(x)) continue;
    assert.ok(Math.abs((drop.x - x) / (drop.y - y) - 0.2) < 1e-6, 'at the slant');
  }
  const near = fresh.drops.filter((d) => d.depth > 0.7);
  const far = fresh.drops.filter((d) => d.depth < 0.3);
  const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;
  assert.ok(mean(near.map((d) => d.fall)) > mean(far.map((d) => d.fall)), 'the near fall faster');
  assert.ok(dropStrength({ depth: 0.2, veil: 0 }) < dropStrength({ depth: 0.85, veil: 0 }), 'the far are fainter');
  assert.ok(was.size > 0);
});

test('rain keeps its number, quiet: every drop a thin streak along the slant, and splashes spreading as they fade', () => {
  const one = new RainField({ seed: 7 });
  one.resize(W, H, 1);
  for (let i = 0; i < 60; i += 1) one.step(1 / 30, full);
  assert.equal(one.drops.length, one.target(1));
  const sprites = rainSprites(one, 1);
  const streaks = sprites.filter((s) => s.kind === SPRITE.streak);
  assert.equal(streaks.length, one.drops.length);
  assert.ok(streaks.every((s) => Math.hypot(s.vx, s.vy) <= 1.05 && s.alpha <= 0.52 + 1e-9), 'thin and faint');
  const into = new Float32Array(sprites.length * SPRITE_FLOATS);
  assert.equal(packSprites(sprites, 2, into), sprites.length);
  assert.ok(Math.abs(into[0]! - sprites[0]!.x * 2) < 1e-3);
  assert.equal(into[7], sprites[0]!.kind);
});
