import { test } from 'node:test';
import assert from 'node:assert/strict';
import { backendOf, frameBookkeeping, stopOwnLoop, THREE_LOOKS } from '../src/three/loop.ts';

/** A renderer as three's WebGPURenderer is inside, as far as the loop is concerned. */
const renderer = () => {
  const said: string[] = [];
  return {
    said,
    _animation: { stop: () => said.push('stop'), start: () => said.push('start') },
    _nodes: { nodeFrame: { frameId: 0, update() { this.frameId += 1; } } },
    info: {} as { frame?: number },
    backend: { isWebGPUBackend: true },
  };
};

test("three's own frame loop is stopped and cannot start again, so a still scene asks for no frames", () => {
  const made = renderer();
  assert.equal(stopOwnLoop(made), true);
  made._animation.start();
  assert.deepEqual(made.said, ['stop'], 'render() starting it again does nothing');
  assert.equal(stopOwnLoop({ info: {} }), false, 'a renderer with no loop is left alone');
});

test("each frame drawn does the bookkeeping three's loop did, which a bloom pass needs to draw at all", () => {
  const made = renderer();
  frameBookkeeping(made);
  frameBookkeeping(made);
  assert.deepEqual([made._nodes.nodeFrame.frameId, made.info.frame], [2, 2]);
  frameBookkeeping({ info: {} });
});

test('each tier costs a three.js scene less: shadows and bloom at full, fewer pixels at flat', () => {
  assert.deepEqual([THREE_LOOKS.full.shadows, THREE_LOOKS.full.bloom, THREE_LOOKS.full.ratio(3)], [true, true, 2]);
  assert.deepEqual([THREE_LOOKS.reduced.shadows, THREE_LOOKS.reduced.bloom, THREE_LOOKS.reduced.ratio(2)], [false, false, 1]);
  assert.deepEqual([THREE_LOOKS.flat.antialias, THREE_LOOKS.flat.ratio(2)], [false, 0.75]);
  assert.equal(backendOf(renderer()), 'webgpu');
  assert.equal(backendOf({ backend: {} }), 'webgl2');
});
