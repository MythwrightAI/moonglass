import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paceOf } from '../src/core/backdrop.ts';
import type { Pace } from '../src/core/backdrop.ts';
import { BubbleField } from '../src/core/bubbles.ts';
import { amplitudeOf, kick, radiusAt, ring, shapeOf, stillWobble, WOBBLE_BOUND } from '../src/core/wobble.ts';

const stepOf = (pace: Pace) => ({ speed: pace.speed, breaks: pace.breaks, count: pace.count });
const full = paceOf({ tier: 'full', calm: false });

test('a kicked bubble rings and settles: its swing is under a tenth of the kick after two seconds', () => {
  const wobble = stillWobble();
  kick(wobble, 0.4, 0.05);
  const first = amplitudeOf(wobble);
  assert.ok(first > 0.04);
  let peak = 0;
  for (let t = 0; t < 0.3; t += 1 / 60) {
    ring(wobble, 1 / 60);
    peak = Math.max(peak, Math.hypot(wobble.c2, wobble.s2));
  }
  assert.ok(peak > 0.02, `it swings: ${peak.toFixed(3)}`);
  for (let t = 0; t < 1.7; t += 1 / 60) ring(wobble, 1 / 60);
  assert.ok(amplitudeOf(wobble) < first * 0.1, `${amplitudeOf(wobble).toFixed(4)} after two seconds, from ${first.toFixed(3)}`);
});

test('a long frame rings the same as many short ones', () => {
  const a = stillWobble();
  const b = stillWobble();
  kick(a, 1, 0.04);
  kick(b, 1, 0.04);
  ring(a, 0.1);
  for (let i = 0; i < 6; i += 1) ring(b, 0.1 / 6);
  assert.ok(Math.abs(a.c2 - b.c2) < 1e-9 && Math.abs(a.s3 - b.s3) < 1e-9);
});

test('however hard it is kicked and fast it moves, the outline stays within 8% of the radius', () => {
  const wobble = stillWobble();
  for (let i = 0; i < 40; i += 1) kick(wobble, i * 0.7, 0.2);
  for (let t = 0; t < 1; t += 1 / 60) {
    ring(wobble, 1 / 60);
    const shape = shapeOf(wobble, 400, -300);
    for (let angle = 0; angle < Math.PI * 2; angle += 0.05) {
      const r = radiusAt(shape, angle);
      assert.ok(r >= 1 - WOBBLE_BOUND - 1e-9 && r <= 1 + WOBBLE_BOUND + 1e-9, `${r} at ${angle}`);
    }
  }
});

test('a still bubble is round, and one moving is a touch shorter along its way', () => {
  assert.deepEqual(shapeOf(stillWobble(), 0, 0), { c2: 0, s2: 0, c3: 0, s3: 0 });
  const moving = shapeOf(stillWobble(), 80, 0);
  assert.ok(radiusAt(moving, 0) < 1 && radiusAt(moving, Math.PI / 2) > 1);
});

test('in a field, bubbles swell with a wobble, ring as they pass close, and stay within the bound', () => {
  const field = new BubbleField({ seed: 6, density: 3 });
  field.resize(1440, 860, stepOf(full));
  let most = 0;
  for (let t = 0; t < 30; t += 1 / 30) {
    field.step(1 / 30, stepOf(full));
    for (const one of field.bubbles) {
      const shape = field.shapeOf(one);
      most = Math.max(most, Math.hypot(shape.c2, shape.s2) + Math.hypot(shape.c3, shape.s3));
    }
  }
  assert.ok(most > 0.02 && most <= WOBBLE_BOUND + 1e-9, `the most a bubble strayed: ${most.toFixed(3)}`);
});

test('on the reduced tier and with calm motion bubbles are round: no wobble', () => {
  for (const pace of [paceOf({ tier: 'reduced', calm: false }), paceOf({ tier: 'full', calm: true })]) {
    const field = new BubbleField({ seed: 6, density: 3 });
    field.resize(1440, 860, stepOf(pace));
    for (let t = 0; t < 5; t += 1 / 30) field.step(1 / 30, stepOf(pace));
    assert.ok(field.bubbles.every((one) => Object.values(field.shapeOf(one)).every((value) => value === 0)));
  }
});
