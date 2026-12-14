import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BACKDROP_FPS, CALM_SPEED, IN_FLIGHT, LET_GO_WITHIN_MS, letGoNow, mayDraw, paceOf, pixelsOf, stateOf, waitOf } from '../src/core/backdrop.ts';
import type { Pace } from '../src/core/backdrop.ts';
import {
  alphaOf,
  AREA_PER_BUBBLE,
  backToFront,
  BubbleField,
  bubbleCount,
  flowAt,
  grownOf,
  INSTANCE_FLOATS,
  MOST_BUBBLES,
  pack,
  POP_SECONDS,
  settingsOf,
} from '../src/core/bubbles.ts';
import type { StepPace } from '../src/core/bubbles.ts';

const full = paceOf({ tier: 'full', calm: false });
const reduced = paceOf({ tier: 'reduced', calm: false });
const calm = paceOf({ tier: 'full', calm: true });
const stepOf = (pace: Pace): StepPace => ({ speed: pace.speed, breaks: pace.breaks, count: pace.count });

/** A field played for `seconds` of the page's time at 30 frames a second. */
function played(field: BubbleField, pace: Pace, seconds: number): BubbleField {
  for (let t = 0; t < seconds; t += 1 / 30) field.step(1 / 30, stepOf(pace));
  return field;
}

function fresh(pace: Pace = full, options = {}, width = 1440, height = 860): BubbleField {
  const field = new BubbleField({ seed: 11, ...options });
  field.resize(width, height, stepOf(pace));
  return field;
}

test('full draws everything at 30 frames a second, reduced fewer and slower with nothing popping, flat nothing', () => {
  assert.deepEqual(full, { on: true, count: 1, speed: 1, breaks: true, fps: 30, detail: 1 });
  assert.equal(reduced.on, true);
  assert.ok(reduced.count < 1 && reduced.speed < 1 && !reduced.breaks && reduced.fps < full.fps && reduced.detail < 1);
  assert.deepEqual(paceOf({ tier: 'flat', calm: false }), { on: false, count: 0, speed: 0, breaks: false, fps: 0, detail: 0 });
});

test('calm motion makes a backdrop near still on any tier: a few frames a second, its time a sliver, nothing popping', () => {
  for (const tier of ['full', 'reduced'] as const) {
    const pace = paceOf({ tier, calm: true });
    assert.equal(pace.fps, BACKDROP_FPS.calm);
    assert.ok(pace.speed <= CALM_SPEED);
    assert.equal(pace.breaks, false);
  }
});

test('an app may cap the frame rate lower than the tier, never higher', () => {
  assert.equal(paceOf({ tier: 'full', calm: false }, 12).fps, 12);
  assert.equal(paceOf({ tier: 'full', calm: false }, 120).fps, BACKDROP_FPS.full);
});

test('it rests while the tab is hidden, once the window has been left long enough, and is off at flat', () => {
  const seen = { pace: full, hidden: false, blurredFor: null, restAfter: 15_000 };
  assert.equal(stateOf(seen), 'running');
  assert.equal(stateOf({ ...seen, hidden: true }), 'hidden');
  assert.equal(stateOf({ ...seen, blurredFor: 14_000 }), 'running');
  assert.equal(stateOf({ ...seen, blurredFor: 15_000 }), 'away');
  assert.equal(stateOf({ ...seen, pace: paceOf({ tier: 'flat', calm: false }), hidden: true }), 'off');
});

test('the next frame waits for the cap, a little early rather than a display frame late', () => {
  assert.equal(waitOf(30, 0), 1000 / 30 - 2);
  assert.equal(waitOf(30, 40), 0);
  assert.equal(waitOf(0, 0), Infinity);
});

test('the canvas is drawn at the device ratio, at most two, at the detail asked', () => {
  assert.deepEqual(pixelsOf(1000, 500, 1, 1), { width: 1000, height: 500 });
  assert.deepEqual(pixelsOf(1000, 500, 3, 1), { width: 2000, height: 1000 });
  assert.deepEqual(pixelsOf(1000, 500, 1, 0.6), { width: 600, height: 300 });
});

test('the number of bubbles follows the viewport’s area and the density, within its bounds', () => {
  assert.equal(bubbleCount(1920, 1080, 1), Math.round((1920 * 1080) / AREA_PER_BUBBLE));
  assert.ok(bubbleCount(390, 844, 1) < bubbleCount(1440, 860, 1));
  assert.ok(bubbleCount(1440, 860, 2) > bubbleCount(1440, 860, 1));
  assert.equal(bubbleCount(8000, 8000, 4), MOST_BUBBLES);
  assert.equal(bubbleCount(1440, 860, 0), 0);
  assert.equal(bubbleCount(200, 200, 1), 2);
});

test('options out of range are held within it, and a hue goes round the circle', () => {
  const said = settingsOf({ density: 9, speed: -1, hue: -30, pops: 2, clearAlpha: Number.NaN });
  assert.equal(said.density, 4);
  assert.equal(said.speed, 0);
  assert.equal(said.hue, 330);
  assert.equal(said.pops, 1);
  assert.equal(said.clearAlpha, settingsOf().clearAlpha);
});

test('the flow swirls without gathering: its divergence is nought everywhere', () => {
  const scale = 860;
  const h = 0.01;
  for (const [x, y, t] of [
    [100, 200, 0],
    [700, 430, 12.5],
    [1300, 800, 99],
  ] as const) {
    const dx = (flowAt(x + h, y, t, scale).vx - flowAt(x - h, y, t, scale).vx) / (2 * h);
    const dy = (flowAt(x, y + h, t, scale).vy - flowAt(x, y - h, t, scale).vy) / (2 * h);
    assert.ok(Math.abs(dx + dy) < 1e-6, `divergence at ${x}, ${y}: ${dx + dy}`);
  }
});

test('a field fills at once with some bubbles grown and fills to its number as others pop up', () => {
  const field = fresh();
  const target = field.target(1);
  assert.ok(field.bubbles.length >= target / 2 && field.bubbles.length < target);
  assert.ok(field.bubbles.every((one) => grownOf(one) === 1));
  played(field, full, 12);
  assert.ok(field.bubbles.length >= target - 2, `${field.bubbles.length} of ${target}`);
});

test('a bubble that pops up grows from small', () => {
  const field = fresh();
  const before = new Set(field.bubbles.map((one) => one.id));
  played(field, full, 3);
  const grown = field.bubbles.filter((one) => !before.has(one.id) && one.grow > 0);
  assert.ok(grown.length > 0);
  const young = { ...grown[0]!, age: grown[0]!.grow * 0.05 };
  assert.ok(grownOf(young) < 0.2 && alphaOf(young) < 0.3);
});

test('bubbles drift and swirl at full, and are near still when motion is calm', () => {
  const moved = (pace: Pace) => {
    const field = fresh(pace);
    const was = new Map(field.bubbles.map((one) => [one.id, { x: one.x, y: one.y }]));
    played(field, pace, 2);
    const shifts = field.bubbles.filter((one) => was.has(one.id)).map((one) => Math.hypot(one.x - was.get(one.id)!.x, one.y - was.get(one.id)!.y));
    return Math.max(...shifts);
  };
  assert.ok(moved(full) > 10, `full: ${moved(full)}`);
  assert.ok(moved(calm) < 2, `calm: ${moved(calm)}`);
});

test('a bubble at the end of its life pops where breaking is allowed, flinging droplets that fall and fade', () => {
  const field = fresh(full, { pops: 1 });
  for (const one of field.bubbles) one.age = one.grow + one.life;
  field.step(1 / 30, stepOf(full));
  assert.ok(field.bubbles.some((one) => one.state === 'popping'));
  played(field, full, POP_SECONDS + 0.05);
  assert.ok(field.droplets.length > 0);
  const drop = field.droplets[0]!;
  const vy = drop.vy;
  played(field, full, 0.1);
  assert.ok(drop.vy > vy, 'droplets fall');
  played(field, full, 1.5);
  assert.equal(field.droplets.length, 0, 'and fade');
});

test('where nothing may break (reduced, or calm) a bubble at the end of its life fades instead', () => {
  const field = fresh(reduced, { pops: 1 });
  for (const one of field.bubbles) one.age = one.grow + one.life;
  played(field, reduced, 0.5);
  assert.ok(field.bubbles.every((one) => one.state !== 'popping'));
  assert.equal(field.droplets.length, 0);
});

test('a pop asked for pops the largest whole bubble, whatever the dice say', () => {
  const field = fresh(full, { pops: 0 });
  const largest = [...field.bubbles].sort((a, b) => b.radius - a.radius)[0]!;
  assert.equal(field.pop(), true);
  assert.equal(largest.state, 'popping');
});

test('a bubble behind a place kept clear is drawn fainter, and one away from it whole', () => {
  const field = fresh(full, { keepClear: () => [{ x: 400, y: 400, width: 600, height: 60 }], clearAlpha: 0.3 });
  field.step(1 / 30, stepOf(full));
  assert.ok(Math.abs(field.clearOf({ x: 700, y: 430, radius: 40 }) - 0.3) < 1e-9);
  assert.equal(field.clearOf({ x: 100, y: 100, radius: 40 }), 1);
  const edge = field.clearOf({ x: 700, y: 380, radius: 40 });
  assert.ok(edge > 0.3 && edge < 1);
});

test('the same seed plays the same bubbles', () => {
  const a = played(fresh(), full, 4);
  const b = played(fresh(), full, 4);
  assert.deepEqual(
    a.bubbles.map((one) => [one.id, one.x, one.y]),
    b.bubbles.map((one) => [one.id, one.x, one.y]),
  );
});

test('the painters are handed bubbles from the farthest to the nearest, then droplets, in device pixels, a droplet marked by its pop of −2', () => {
  const field = fresh(full, { pops: 1 });
  for (const one of field.bubbles) one.age = one.grow + one.life;
  played(field, full, POP_SECONDS + 0.1);
  const into = new Float32Array(200 * INSTANCE_FLOATS);
  const counted = pack(field, 2, into);
  assert.equal(counted.bubbles, field.bubbles.length);
  assert.equal(counted.droplets, field.droplets.length);
  if (counted.bubbles) assert.equal(into[0], backToFront(field.bubbles)[0]!.x * 2);
  assert.equal(into[(counted.bubbles + counted.droplets - 1) * INSTANCE_FLOATS + 5], counted.droplets ? -2 : into[5]);
});

test('when fewer are wanted (a lower tier), the oldest over the number fade away rather than vanish', () => {
  const field = played(fresh(full), full, 12);
  const target = field.target(reduced.count);
  assert.ok(field.bubbles.filter((one) => one.state === 'live').length > target);
  played(field, reduced, 1);
  assert.ok(field.bubbles.some((one) => one.state === 'fading'));
  played(field, reduced, 4);
  assert.ok(field.bubbles.length <= target + 1, `${field.bubbles.length} for ${target}`);
});

test('bubbles are drawn from the farthest to the nearest', () => {
  const field = played(fresh(), full, 3);
  const depths = backToFront(field.bubbles).map((one) => one.depth);
  assert.deepEqual(depths, [...depths].sort((a, b) => a - b));
});

test('a layer draws no frame while the GPU has two of its frames still to finish, and draws again once it has one', () => {
  assert.equal(IN_FLIGHT, 2);
  assert.equal(mayDraw(0), true);
  assert.equal(mayDraw(1), true);
  assert.equal(mayDraw(2), false);
  assert.equal(mayDraw(5), false);
});

test('a device let go waits for the GPU to finish the frames it was given, but never longer than two seconds', () => {
  assert.equal(letGoNow(0, 0), true);
  assert.equal(letGoNow(2, 16), false);
  assert.equal(letGoNow(1, LET_GO_WITHIN_MS - 1), false);
  assert.equal(letGoNow(1, LET_GO_WITHIN_MS), true);
});

test("the targeting display names no colour of its own: each is a variable of the look", () => {
  const source = readFileSync(new URL('../src/backdrop/hud.ts', import.meta.url), 'utf8').replace(/\/\/.*$|\/\*[\s\S]*?\*\//gm, '');
  assert.deepEqual(source.match(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/gi) ?? [], []);
  for (const name of ['--mg-hud-ink', '--mg-hud-ground', '--mg-hud-value', '--mg-hud-leader', '--mg-hud-rupture', '--mg-hud-alarm']) assert.ok(source.includes(`'${name}'`), name);
});
