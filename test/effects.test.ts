import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHAIN_SHADERS, fitted, IDENTITY, planOf } from '../examples/effects/chain.ts';
import { EXPECTATIONS } from '../examples/effects/expect.ts';
import { vignetteAt } from '../examples/effects/shaders.ts';

test('the example chain is exposure, a blur across and down, then the vignette, at full', () => {
  const plan = planOf({ ev: 1, blur: 4, vignette: 0.5 }, 'full', 384, 256);
  assert.deepEqual(plan.map((one) => one.shader), ['exposure', 'blur', 'blur', 'vignette']);
  assert.deepEqual(plan[0]!.uniforms, [2]);
  assert.deepEqual(plan[1]!.uniforms, [1 / 384, 0, 4, 12]);
  assert.deepEqual(plan[2]!.uniforms, [0, 1 / 256, 4, 12]);
});

test('at reduced the blur runs at half the size with half the radius, and at flat it is left out', () => {
  const reduced = planOf({ ...IDENTITY, blur: 4 }, 'reduced', 384, 256);
  assert.deepEqual(reduced.filter((one) => one.shader === 'blur').map((one) => [one.scale, one.uniforms[2]]), [[0.5, 2], [0.5, 2]]);
  assert.deepEqual(planOf({ ...IDENTITY, blur: 4 }, 'flat', 384, 256).map((one) => one.shader), ['exposure', 'vignette']);
  assert.deepEqual(planOf(IDENTITY, 'full', 384, 256).map((one) => one.shader), ['exposure', 'vignette'], 'no blur where its radius is 0');
});

test('every shader of the chain claims the three rungs, so the one table holds each of them on all three', () => {
  for (const one of CHAIN_SHADERS) assert.deepEqual(one.runs, ['webgpu', 'webgl2', 'canvas2d'], one.name);
  assert.ok(EXPECTATIONS.length >= 6);
  assert.equal(new Set(EXPECTATIONS.map((one) => one.name)).size, EXPECTATIONS.length, 'each row is named once');
});

test('the vignette leaves the middle and darkens the corners by its strength', () => {
  assert.equal(vignetteAt(0.5, 0.5, 0.8, 0.3, 1), 1);
  assert.ok(Math.abs(vignetteAt(0, 0, 0.8, 0.3, 1) - 0.2) < 1e-9);
});

test('a picture is fitted into the screen whole and in the middle', () => {
  const [ox, oy, sx, sy] = fitted(200, 100, 400, 400, 0);
  assert.deepEqual([ox, oy, sx, sy], [0, 0.25, 1, 0.5]);
});
