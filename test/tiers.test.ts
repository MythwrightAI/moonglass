import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyTier, chooseTier, FrameCost, tierOf } from '../src/core/tiers.ts';
import { hold } from '../src/core/held.ts';
import { scrollFor, windowOf } from '../src/core/windowed.ts';
import { describe as described, panel } from '../src/core/immediate.ts';

test('WebGPU with headroom is drawn full, WebGL2 reduced and Canvas 2D flat', () => {
  assert.equal(chooseTier({ path: 'webgpu', reducedMotion: false }), 'full');
  assert.equal(chooseTier({ path: 'webgl2', reducedMotion: false }), 'reduced');
  assert.equal(chooseTier({ path: 'canvas2d', reducedMotion: false }), 'flat');
});

test('slow frames or a low battery drop full to reduced, and reduced motion asks for flat', () => {
  assert.equal(chooseTier({ path: 'webgpu', reducedMotion: false, headroom: 0.1 }), 'reduced');
  assert.equal(chooseTier({ path: 'webgpu', reducedMotion: false, lowPower: true }), 'reduced');
  assert.equal(chooseTier({ path: 'webgpu', reducedMotion: true }), 'flat');
});

test("the person's choice of tier wins over the signals", () => {
  assert.equal(tierOf('full', { path: 'canvas2d', reducedMotion: false }), 'full');
  assert.equal(tierOf('auto', { path: 'canvas2d', reducedMotion: false }), 'flat');
});

test('the tier and the motion are put on the root', () => {
  const root = { dataset: {} as Record<string, string | undefined> };
  applyTier(root, 'reduced', true);
  assert.deepEqual(root.dataset, { tier: 'reduced', motion: 'calm' });
});

test('headroom is what the frames left of their budget', () => {
  const cost = new FrameCost(10, 4);
  assert.equal(cost.headroom(), 1);
  for (const ms of [2, 4, 6, 8, 20]) cost.add(ms);
  assert.equal(cost.mean(), 9.5);
  assert.ok(Math.abs(cost.headroom() - 0.05) < 1e-9);
});

test('a held edge draws at most once a frame, the last place winning, and settles on release', () => {
  const frames: (() => void)[] = [];
  const drawn: number[] = [];
  const edge = hold({ size: 200, at: 0, towards: 1, fit: (asked) => Math.max(100, asked), draw: (size) => drawn.push(size), frame: (work) => frames.push(work), unframe: () => {} });
  edge.move(10);
  edge.move(20);
  edge.move(30);
  assert.equal(frames.length, 1);
  frames[0]!();
  assert.deepEqual(drawn, [230]);
  edge.move(-500);
  assert.equal(edge.letGo(), 100);
  assert.deepEqual(drawn, [230, 100]);
});

test('a window of 10,000 rows draws only those in sight and a few around them', () => {
  const at = windowOf(28 * 5000, 560, 28, 10_000, 8);
  assert.deepEqual(at, { first: 4992, last: 5028, top: 4992 * 28, height: 280_000 });
  assert.ok(at.last - at.first <= 200);
  assert.equal(scrollFor(10, 0, 280, 28), 28);
  assert.equal(scrollFor(3, 0, 280, 28), null);
});

test('an immediate panel hands back its values and keeps them by label', () => {
  const line = panel('Line', (ui) => {
    ui.slider('speed', 0, 10, { init: 3 });
    ui.toggle('wireframe');
    if (ui.button('Add station')) ui.readout('added', 1);
  });
  assert.deepEqual(described(line).map((one) => [one.kind, one.value]), [['slider', 3], ['toggle', false], ['button', null]]);
  line.state.set('speed', 12);
  line.state.press('Add station');
  const again = described(line);
  assert.equal(again[0]!.value, 10, 'held to its range');
  assert.equal(again.at(-1)!.kind, 'readout');
  assert.equal(described(line).length, 3, 'a press is heard once');
});
