import { test } from 'node:test';
import assert from 'node:assert/strict';
import { acquire, ladderAsk } from '../src/gpu/acquire.ts';
import { bindingsOf, cannotRun, chooseRung, climbOrder, lineOf, paddedRow, passedOver, reasonOf, refusalOf, runsOn, shadersLacking, uniformBytes } from '../src/gpu/rungs.ts';
import { shader } from '../src/gpu/shader.ts';
import { openWebGpu } from '../src/gpu/webgpu.ts';

const GLSL = '#version 300 es\nprecision highp float; in vec2 uv; out vec4 c; void main() { c = vec4(uv, 0.0, 1.0); }';
const both = shader({ name: 'both', inputs: 0, uniforms: 0, wgsl: '@fragment fn fs() -> @location(0) vec4f { return vec4f(1.0); }', glsl: GLSL });
const glOnly = shader({ name: 'gl-only', inputs: 0, uniforms: 0, glsl: GLSL });
const flat = shader({ name: 'flat', inputs: 0, uniforms: 0, canvas2d: () => {} });

test('the climb goes from the top down to the 2D canvas, or from the rung preferred or forced, down to the one required', () => {
  assert.deepEqual(climbOrder(), ['webgpu', 'webgl2', 'canvas2d']);
  assert.deepEqual(climbOrder({ prefer: 'webgl2' }), ['webgl2', 'canvas2d']);
  assert.deepEqual(climbOrder({ require: 'webgl2' }), ['webgpu', 'webgl2']);
  assert.deepEqual(climbOrder({ prefer: 'webgpu', force: 'canvas2d' }), ['canvas2d']);
  assert.deepEqual(passedOver({ force: 'webgl2', forcedBy: 'the address (?gpu=webgl2)' }), [{ rung: 'webgpu', kind: 'above-asked', detail: 'the address (?gpu=webgl2)' }]);
  assert.deepEqual(passedOver({ prefer: 'webgl2' }), [{ rung: 'webgpu', kind: 'not-preferred' }]);
});

test('a capability report comes to the first rung offered, with a sentence saying why each above was passed', () => {
  const got = chooseRung({ webgpu: { kind: 'no-api' }, webgl2: true, canvas2d: true });
  assert.equal(got.rung, 'webgl2');
  assert.equal(got.reason, 'WebGL2, since WebGPU: this browser offers no WebGPU (navigator.gpu is not there, or the page is not a secure context)');
  assert.equal(chooseRung({ webgpu: true }).reason, 'WebGPU, the top rung');
  const lacking = chooseRung({ webgpu: { kind: 'missing-features', detail: 'float32-filterable' }, webgl2: { kind: 'no-context' }, canvas2d: true });
  assert.equal(lacking.rung, 'canvas2d');
  assert.match(lacking.reason, /WebGPU: the adapter lacks float32-filterable; WebGL2: the canvas gave no WebGL2 context/);
});

test('a forced rung is said as asked for, wherever it came from, and the rungs above it as passed over', () => {
  const ask = ladderAsk({ search: '?gpu=canvas2d' });
  assert.deepEqual([ask.force, ask.forcedBy], ['canvas2d', 'the address (?gpu=canvas2d)']);
  const got = chooseRung({ webgpu: true, webgl2: true, canvas2d: true }, ask);
  assert.deepEqual([got.rung, got.reason], ['canvas2d', 'Canvas 2D, asked for in the address (?gpu=canvas2d)']);
  assert.equal(ladderAsk({ search: '?path=webgl2' }).forcedBy, 'the address (?path=webgl2)');
  assert.equal(ladderAsk({ search: '?gpu=webgl2', force: null }).force, null, 'force: null reads no address');
  assert.equal(ladderAsk({ force: 'webgl2' }).forcedBy, 'the app');
  const fell = chooseRung({ webgl2: { kind: 'no-context' }, canvas2d: true }, ladderAsk({ search: '?gpu=webgl2' }));
  assert.equal(fell.reason, 'Canvas 2D, since WebGL2: the canvas gave no WebGL2 context (not offered here, or turned off)');
  assert.equal(reasonOf('webgl2', [{ rung: 'webgpu', kind: 'not-preferred' }], { prefer: 'webgl2' }), 'WebGL2, the rung the app prefers');
});

test('below the rung required nothing is acquired, and every reason is thrown in one sentence', () => {
  assert.throws(
    () => chooseRung({ webgpu: { kind: 'no-adapter' }, webgl2: { kind: 'no-context' }, canvas2d: true }, { require: 'webgl2' }),
    /^Error: No rung down to WebGL2 opened here: WebGPU: WebGPU offered no adapter .*; WebGL2: the canvas gave no WebGL2 context .*The app needs WebGL2 or better/,
  );
  assert.match(refusalOf([]), /Try another browser/);
});

test('a shader runs on the rungs it has a form for, and the ladder skips a rung the app’s shaders cannot all run on', () => {
  assert.deepEqual(runsOn(both), ['webgpu', 'webgl2']);
  assert.deepEqual(both.runs, ['webgpu', 'webgl2']);
  assert.deepEqual(runsOn(flat), ['canvas2d']);
  assert.equal(shadersLacking([both, glOnly], 'webgpu'), 'gl-only has no WGSL');
  assert.equal(shadersLacking([both, glOnly], 'canvas2d'), 'both, gl-only have no 2D form');
  assert.equal(shadersLacking([both], 'webgl2'), null);
  const got = chooseRung({ webgpu: true, webgl2: true, canvas2d: true }, {}, [both, glOnly]);
  assert.deepEqual([got.rung, got.reason], ['webgl2', "WebGL2, since WebGPU: the app's shaders cannot run on it (gl-only has no WGSL)"]);
  assert.match(cannotRun(glOnly, 'webgpu'), /The shader gl-only has no WGSL, so it cannot run on WebGPU \(it runs on WebGL2\)/);
});

test('a shader with no form, or GLSL that is not ES 3.0, is refused with what to do', () => {
  assert.throws(() => shader({ name: 'none', inputs: 0, uniforms: 0 }), /has no form at all: give it wgsl, glsl or canvas2d/);
  assert.throws(() => shader({ name: 'old', inputs: 0, uniforms: 0, glsl: 'void main() {}' }), /begin with `#version 300 es`/);
});

test('a pass’s bindings, its uniform buffer’s size, a read-back’s rows and the info line are what WebGPU and WebGL2 expect', () => {
  assert.deepEqual(bindingsOf(2, 4), ['@binding(0) var<uniform> u: U', '@binding(1) var s: sampler', '@binding(2) var input0: texture_2d<f32>', '@binding(3) var input1: texture_2d<f32>']);
  assert.deepEqual(bindingsOf(0, 0), []);
  assert.deepEqual([uniformBytes(0), uniformBytes(1), uniformBytes(4), uniformBytes(5)], [16, 16, 16, 32]);
  assert.deepEqual([paddedRow(1), paddedRow(64), paddedRow(65)], [256, 256, 512]);
  assert.equal(lineOf('webgpu', 'full'), 'WebGPU · full');
});

/** A canvas as the ladder sees it: which contexts it gives, and the listeners it is given. */
const standInCanvas = (gives: Record<string, unknown>) => {
  const asked: string[] = [];
  const listeners: string[] = [];
  const canvas = {
    width: 300,
    height: 150,
    getContext: (kind: string) => {
      asked.push(kind);
      return gives[kind] ?? null;
    },
    addEventListener: (kind: string) => listeners.push(kind),
    removeEventListener: () => {},
  };
  return { canvas: canvas as unknown as HTMLCanvasElement, asked, listeners };
};

test('acquire passes WebGPU and WebGL2 where they are not offered, takes the 2D canvas, and says so', async () => {
  const { canvas, asked, listeners } = standInCanvas({ '2d': { canvas: null } });
  const device = await acquire(canvas, { gpu: null, search: '' });
  assert.equal(device.rung, 'canvas2d');
  assert.equal(device.name, 'Canvas 2D');
  assert.deepEqual(asked, ['webgl2', '2d'], 'no WebGPU context was asked of the canvas without a device');
  assert.match(device.reason, /^Canvas 2D, since WebGPU: this browser offers no WebGPU .*; WebGL2: the canvas gave no WebGL2 context/);
  assert.ok(device.cannot.length >= 2, 'the 2D canvas says what it cannot do');
  assert.ok(listeners.includes('contextlost'), 'a lost context is listened for');
  await assert.rejects(device.prepare(both), /The shader both has no canvas2d form, so it cannot run on Canvas 2D/);
});

test('a canvas taken by one rung is acquired again on that rung, and the rungs above are said to be taken', async () => {
  const { canvas } = standInCanvas({ '2d': {} });
  await acquire(canvas, { gpu: null, search: '' });
  const again = await acquire(canvas, { gpu: null, search: '' });
  assert.equal(again.rung, 'canvas2d');
  assert.match(again.reason, /WebGPU: the canvas already holds a canvas2d context; give the ladder a fresh canvas/);
});

test('acquire throws every reason where nothing at or above the rung required opens', async () => {
  const { canvas } = standInCanvas({ '2d': {} });
  await assert.rejects(acquire(canvas, { gpu: null, search: '', require: 'webgl2' }), /No rung down to WebGL2 opened here/);
});

test('WebGPU is passed with the reason the adapter gives: none, a missing feature, a refused device', async () => {
  const { canvas, asked } = standInCanvas({});
  const none = await openWebGpu(canvas, [], () => '', {}, { requestAdapter: async () => null });
  assert.deepEqual(none, { miss: { kind: 'no-adapter' } });
  const adapter = { features: new Set(['timestamp-query']), requestDevice: async () => Promise.reject(new Error('limits too high')) };
  const lacking = await openWebGpu(canvas, [], () => '', { features: ['float32-filterable'] }, { requestAdapter: async () => adapter });
  assert.deepEqual(lacking, { miss: { kind: 'missing-features', detail: 'float32-filterable' } });
  const refused = await openWebGpu(canvas, [], () => '', {}, { requestAdapter: async () => adapter });
  assert.deepEqual(refused, { miss: { kind: 'no-device', detail: 'limits too high' } });
  assert.deepEqual(asked, [], 'the canvas is left untaken by every miss');
});

test('a frame marked on WebGPU is in flight until the queue says the work before it is done; the 2D canvas has none', async () => {
  const told: (() => void)[] = [];
  const device = {
    queue: { onSubmittedWorkDone: () => new Promise<void>((done) => told.push(done)) },
    lost: new Promise(() => {}),
    createSampler: () => ({}),
    destroy: () => {},
  };
  const adapter = { features: new Set(), requestDevice: async () => device };
  const gpu = { requestAdapter: async () => adapter, getPreferredCanvasFormat: () => 'bgra8unorm' };
  const { canvas } = standInCanvas({ webgpu: { configure: () => {}, unconfigure: () => {} } });
  const opened = await openWebGpu(canvas, [], () => 'WebGPU', {}, gpu);
  assert.ok('opened' in opened);
  const one = opened.opened;
  assert.equal(one.inFlight(), 0);
  one.fence();
  one.fence();
  assert.equal(one.inFlight(), 2);
  told.shift()!();
  await Promise.resolve();
  await Promise.resolve();
  assert.equal(one.inFlight(), 1);
  one.dispose();
  assert.equal(one.inFlight(), 0, 'a device let go counts nothing');

  const flat = await acquire(standInCanvas({ '2d': {} }).canvas, { gpu: null, search: '' });
  flat.fence();
  assert.equal(flat.inFlight(), 0);
});
