import { test } from 'node:test';
import assert from 'node:assert/strict';
import { askedPath, climb } from '../src/canvas/ladder.ts';

/** Canvases as the ladder sees them: made, and removed where a rung did not open on one. */
const canvases = () => {
  const all: { n: number; removed: boolean; remove(): void }[] = [];
  const make = () => {
    const one = { n: all.length, removed: false, remove: () => void (one.removed = true) };
    all.push(one);
    return one;
  };
  return { all, make };
};

test('the ladder takes the first rung that opens, from the top', async () => {
  const { all, make } = canvases();
  const got = await climb(make, { webgpu: async () => 'gpu', webgl2: () => 'gl', canvas2d: () => '2d' });
  assert.deepEqual([got.path, got.opened, got.missed], ['webgpu', 'gpu', []]);
  assert.equal(all.length, 1);
});

test('a rung not offered, refused or missing is passed with the reason, and its canvas removed', async () => {
  const { all, make } = canvases();
  const got = await climb(make, {
    webgpu: async () => {
      throw new Error('the shader was refused');
    },
    canvas2d: () => '2d',
  });
  assert.equal(got.path, 'canvas2d');
  assert.deepEqual(got.missed, ['WebGPU: the shader was refused', 'WebGL2: this app has no renderer for it']);
  assert.deepEqual(all.map((one) => one.removed), [true, false]);
});

test('a rung asked for starts the climb lower, and the 2D canvas is always there at the foot', async () => {
  const { make } = canvases();
  const got = await climb(make, { webgpu: () => 'gpu', webgl2: () => null, canvas2d: () => '2d' }, 'webgl2');
  assert.deepEqual([got.path, got.missed], ['canvas2d', ['WebGL2: not offered']]);
});

test('the rung an address asks for is read from ?gpu=, or the older ?path=', () => {
  assert.equal(askedPath('?gpu=webgl2'), 'webgl2');
  assert.equal(askedPath('?gpu=canvas2d&path=webgpu'), 'canvas2d');
  assert.equal(askedPath('?gpu=vulkan&path=webgl2'), 'webgl2');
  assert.equal(askedPath('?path=webgl2'), 'webgl2');
  assert.equal(askedPath('?x=1&path=canvas2d'), 'canvas2d');
  assert.equal(askedPath('?path=vulkan'), null);
  assert.equal(askedPath(''), null);
});
