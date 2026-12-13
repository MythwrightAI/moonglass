import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paceOf } from '../src/core/backdrop.ts';
import type { Pace } from '../src/core/backdrop.ts';
import { BubbleField } from '../src/core/bubbles.ts';
import type { Rect } from '../src/core/flow.ts';
import { clearDistance, flowAround, ramp, rampSlope, rectDistance, streamAt } from '../src/core/flow.ts';

const W = 1440;
const H = 860;
const SCALE = 860;
const REACH = 0.3 * SCALE;
// A front screen's content: a question and a field below it, with rounded corners.
const CONTENT: Rect[] = [
  { x: 420, y: 220, width: 600, height: 120, radius: 12 },
  { x: 360, y: 440, width: 720, height: 52, radius: 14 },
];
const full = paceOf({ tier: 'full', calm: false });
const stepOf = (pace: Pace) => ({ speed: pace.speed, breaks: pace.breaks, count: pace.count });

function grid(each: (x: number, y: number) => void, step = 20): void {
  for (let x = 5; x < W; x += step) for (let y = 5; y < H; y += step) each(x, y);
}

test('the ramp is nought at the edge, one from its reach out, and leaves the edge at Bridson’s slope', () => {
  assert.equal(ramp(0), 0);
  assert.equal(ramp(-1), 0);
  assert.equal(ramp(1), 1);
  assert.equal(ramp(2), 1);
  assert.equal(rampSlope(0.0001).toFixed(3), (15 / 8).toFixed(3));
  assert.ok(Math.abs(rampSlope(0.9999)) < 1e-3);
  for (let r = 0; r < 1; r += 0.05) assert.ok(ramp(r + 0.05) >= ramp(r));
});

test('the distance to a rounded rectangle is negative inside, nought on its edge, and round at its corners', () => {
  const rect = { x: 0, y: 0, width: 100, height: 50, radius: 10 };
  assert.ok(rectDistance(50, 25, rect) < 0);
  assert.ok(Math.abs(rectDistance(50, 0, rect)) < 1e-9);
  assert.ok(Math.abs(rectDistance(130, 25, rect) - 30) < 1e-9);
  // Out from the corner's arc, along its diagonal: the arc's centre is (10, 10), its radius 10, so 30 from the centre.
  const along = 30 / Math.SQRT2;
  assert.ok(Math.abs(rectDistance(10 - along, 10 - along, rect) - 20) < 1e-9);
  assert.ok(clearDistance(10, 10, CONTENT) > 0 && clearDistance(700, 280, CONTENT) < 0);
});

test('the flow round the content keeps no divergence, near it as far from it', () => {
  let worst = 0;
  let fastest = 0;
  const h = 0.25;
  for (const time of [0, 7.5, 31]) {
    grid((x, y) => {
      const at = flowAround(x, y, time, SCALE, CONTENT, 58, REACH);
      if (at.d < 2 || at.d > REACH) return;
      const div =
        (flowAround(x + h, y, time, SCALE, CONTENT, 58, REACH).vx - flowAround(x - h, y, time, SCALE, CONTENT, 58, REACH).vx) / (2 * h) +
        (flowAround(x, y + h, time, SCALE, CONTENT, 58, REACH).vy - flowAround(x, y - h, time, SCALE, CONTENT, 58, REACH).vy) / (2 * h);
      worst = Math.max(worst, Math.abs(div));
      fastest = Math.max(fastest, Math.hypot(at.vx, at.vy));
    });
  }
  // A divergence that mattered would be of the order of the speed over the reach.
  assert.ok(worst < 1e-3 * (fastest / REACH) * 100, `divergence ${worst}, against ${fastest / REACH}`);
  assert.ok(worst < 1e-3, `divergence ${worst} per second`);
});

test('at the edge of the room kept, the flow runs along it and never into it', () => {
  let inward = 0;
  let along = 0;
  for (const time of [0, 12]) {
    grid((x, y) => {
      const at = flowAround(x, y, time, SCALE, CONTENT, 58, REACH);
      if (at.d < 0 || at.d > 0.5) return;
      inward = Math.max(inward, -(at.vx * at.nx + at.vy * at.ny));
      along = Math.max(along, Math.hypot(at.vx, at.vy));
    }, 2);
  }
  // Within half a pixel of the edge, at most a fraction of a pixel a second towards it, while it slides along quickly.
  assert.ok(inward < 0.5, `the flow towards the edge is ${inward.toFixed(3)} px a second at most`);
  assert.ok(along > 20, `along the edge it runs up to ${along.toFixed(1)} px a second`);
});

test('away from the content the swirl is the free flow’s, and outside the content it keeps its speed', () => {
  for (const time of [0, 7, 23]) {
    let free = 0;
    let around = 0;
    let n = 0;
    grid((x, y) => {
      const at = flowAround(x, y, time, SCALE, CONTENT, 58, REACH);
      if (at.d < 0) return;
      const s = streamAt(x, y, time, SCALE);
      if (at.d >= REACH) {
        assert.equal(at.vx, s.dy);
        assert.equal(at.vy, -s.dx);
      }
      free += Math.hypot(s.dx, s.dy);
      around += Math.hypot(at.vx, at.vy);
      n += 1;
    });
    const ratio = around / free;
    assert.ok(ratio > 0.8 && ratio < 1.2, `at ${time} s the mean speed outside the content is ${ratio.toFixed(2)} of the free flow's`);
  }
});

/** A field kept round the content, played at 30 frames a second; each step's worst intrusion and longest move. */
function play(field: BubbleField, seconds: number, each?: (intrusion: number, move: number) => void): void {
  for (let t = 0; t < seconds; t += 1 / 30) {
    const was = new Map(field.bubbles.map((one) => [one.id, [one.x, one.y] as const]));
    field.step(1 / 30, stepOf(full));
    let intrusion = 0;
    let move = 0;
    for (const one of field.bubbles) {
      if (one.state !== 'live' || one.passer) continue;
      intrusion = Math.max(intrusion, -field.roomOf(one));
      const before = was.get(one.id);
      if (before) move = Math.max(move, Math.hypot(one.x - before[0], one.y - before[1]));
    }
    each?.(intrusion, move);
  }
}

test('over thousands of steps no bubble’s disc comes into the room kept round the content', () => {
  for (const seed of [1, 2, 3]) {
    const field = new BubbleField({ seed, density: 2, keepClear: () => CONTENT });
    field.resize(W, H, stepOf(full));
    let worst = 0;
    let births = 0;
    const seen = new Set<number>();
    play(field, 100, (intrusion) => {
      worst = Math.max(worst, intrusion);
      for (const one of field.bubbles) {
        if (seen.has(one.id)) continue;
        seen.add(one.id);
        births += 1;
        if (!one.passer) assert.ok(field.roomOf(one) > 0, `bubble ${one.id} was born in the room kept`);
      }
    });
    // A step's own error is set right at once: under a pixel of the margin, never the content.
    assert.ok(worst < 1, `seed ${seed}: a disc came ${worst.toFixed(2)} px into the room kept (of ${births} bubbles)`);
  }
});

test('the bubbles keep swirling round the content: as many and as quick as with none', () => {
  const speedOf = (rects: Rect[]) => {
    const field = new BubbleField({ seed: 4, keepClear: () => rects });
    field.resize(W, H, stepOf(full));
    let moved = 0;
    let n = 0;
    play(field, 30, (_, move) => {
      moved += move;
      n += 1;
    });
    return { mean: moved / n, count: field.bubbles.length };
  };
  const free = speedOf([]);
  const kept = speedOf(CONTENT);
  assert.ok(kept.count >= free.count * 0.8, `${kept.count} bubbles round the content, ${free.count} with none`);
  assert.ok(kept.mean > free.mean * 0.7 && kept.mean < free.mean * 1.4, `the quickest move a step: ${kept.mean.toFixed(2)} px round the content, ${free.mean.toFixed(2)} with none`);
});

test('content that moves onto bubbles moves them out softly, or fades those it covers: no jump', () => {
  let rects: Rect[] = [];
  const field = new BubbleField({ seed: 9, density: 2, keepClear: () => rects });
  field.resize(W, H, stepOf(full));
  play(field, 6);
  // A taller question arrives over half the screen.
  rects = [{ x: 200, y: 150, width: 1040, height: 520, radius: 16 }];
  field.clearChanged();
  const before = field.bubbles.filter((one) => one.state === 'live' && clearDistance(one.x, one.y, rects) - 18 - one.radius < 0).length;
  assert.ok(before > 0, 'some bubbles were where the content now is');
  let jump = 0;
  play(field, 2.5, (_, move) => (jump = Math.max(jump, move)));
  const inside = field.bubbles.filter((one) => one.state === 'live' && field.roomOf(one) < -1);
  assert.equal(inside.length, 0, `${inside.length} bubbles still in the room kept`);
  assert.ok(jump < 40, `the most a bubble moved in a frame was ${jump.toFixed(1)} px`);
});

test('a place kept clear is read again at once when the app says it changed, not a second later', () => {
  let rects: Rect[] = [];
  const field = new BubbleField({ seed: 3, keepClear: () => rects });
  field.resize(W, H, stepOf(full));
  field.step(1 / 30, stepOf(full));
  rects = CONTENT;
  field.step(1 / 30, stepOf(full));
  assert.equal(field.clear.length, 0);
  field.clearChanged();
  field.step(1 / 30, stepOf(full));
  assert.equal(field.clear.length, 2);
});

test('with obstacles there is no fading by default, and an app may still ask for it', () => {
  const plain = new BubbleField({ keepClear: () => CONTENT });
  plain.resize(W, H, stepOf(full));
  assert.equal(plain.clearOf({ x: 700, y: 280, radius: 40 }), 1);
  const faded = new BubbleField({ keepClear: () => CONTENT, clearAlpha: 0.4 });
  faded.resize(W, H, stepOf(full));
  assert.ok(Math.abs(faded.clearOf({ x: 700, y: 280, radius: 40 }) - 0.4) < 1e-9);
});

test('passers come about as often as asked, one at a time, cross behind the content, and every other bubble keeps out', () => {
  const every = 120;
  const seconds = 6000;
  const field = new BubbleField({ seed: 21, passEvery: every, keepClear: () => CONTENT });
  field.resize(W, H, stepOf(full));
  let most = 0;
  let crossed = 0;
  let worst = 0;
  let faintest = 1;
  let palest = 0;
  const wasInside = new Set<number>();
  let onScreen = 0;
  const over = new Set<number>();
  for (let t = 0; t < seconds; t += 0.1) {
    field.step(0.1, stepOf(full));
    const passers = field.bubbles.filter((one) => one.passer);
    most = Math.max(most, passers.length);
    if (passers.length) onScreen += 0.1;
    for (const one of passers) {
      if (clearDistance(one.x, one.y, CONTENT) < 0 && !over.has(one.id)) {
        over.add(one.id);
        crossed += 1;
      }
      if (clearDistance(one.x, one.y, CONTENT) < -one.radius) faintest = Math.min(faintest, one.clear);
      // Its middle over the content (and over it a step before, so its fade has had a frame): as faint as asked.
      const inside = clearDistance(one.x, one.y, CONTENT) < 0;
      if (inside && wasInside.has(one.id)) palest = Math.max(palest, one.clear);
      if (inside) wasInside.add(one.id);
      else wasInside.delete(one.id);
    }
    for (const one of field.bubbles) if (one.state === 'live' && !one.passer) worst = Math.max(worst, -field.roomOf(one));
  }
  const expected = seconds / every;
  // A Poisson count's spread is its square root; one due while another passes waits, which costs a little more.
  assert.ok(field.passersSent > expected * 0.6 && field.passersSent < expected + 3 * Math.sqrt(expected), `${field.passersSent} passers in ${seconds} s, ${expected} expected`);
  assert.ok(onScreen / field.passersSent < 60, `a passer is on screen ${(onScreen / field.passersSent).toFixed(0)} s on average: it passes, it does not linger`);
  assert.equal(most, 1, 'never more than one at a time');
  assert.ok(crossed >= field.passersSent * 0.8, `${crossed} of ${field.passersSent} passed behind the content`);
  assert.ok(faintest <= 0.55, `over the content a passer is drawn at ${faintest.toFixed(2)}`);
  assert.ok(palest <= 0.52, `with its middle over the content a passer is never drawn above passAlpha: ${palest.toFixed(3)} at most`);
  assert.ok(worst < 1, `every other bubble kept out: the deepest disc ${worst.toFixed(2)} px in`);
});

test('no passer comes on the reduced tier, with calm motion, when asked for none, or with nothing kept clear', () => {
  const run = (pace: Pace, options: object) => {
    const field = new BubbleField({ seed: 5, passEvery: 10, keepClear: () => CONTENT, ...options });
    field.resize(W, H, stepOf(pace));
    for (let t = 0; t < 300; t += 0.1) field.step(0.1, stepOf(pace));
    return field.passersSent;
  };
  assert.ok(run(full, {}) >= 3);
  assert.equal(run(paceOf({ tier: 'reduced', calm: false }), {}), 0);
  assert.equal(run(paceOf({ tier: 'full', calm: true }), {}), 0);
  assert.equal(run(full, { passEvery: 0 }), 0);
  assert.equal(run(full, { keepClear: () => [] }), 0);
});

test('a passer is a bubble of modest size, never the nearest and largest', () => {
  const field = new BubbleField({ seed: 8, passEvery: 5, keepClear: () => CONTENT });
  field.resize(W, H, stepOf(full));
  const depths: number[] = [];
  for (let t = 0; t < 600; t += 0.1) {
    field.step(0.1, stepOf(full));
    const one = field.passer;
    if (one && !depths.includes(one.depth)) depths.push(one.depth);
  }
  assert.ok(depths.length > 5 && depths.every((depth) => depth >= 0.15 && depth <= 0.55), depths.map((one) => one.toFixed(2)).join(' '));
});
