// The bubbles on the WebGPU rung (decision 0010): the ground drawn into a target by a full-screen pass of the shared
// surface (again only when the size or the colour changes), copied to the screen each frame by another, and the bubbles
// and droplets drawn over it by a pipeline of the rung's own (`raw`): one quad an instance, their places in a vertex
// buffer written each frame, blended as light added and the ground bent behind them.

import { INSTANCE_FLOATS, MOST_BUBBLES, MOST_DROPLETS, pack } from '../../core/bubbles.ts';
import type { BubbleField } from '../../core/bubbles.ts';
import { shader } from '../../gpu/shader.ts';
import type { Target, WebGpuDevice } from '../../gpu/types.ts';
import type { SceneSize } from '../scene.ts';
import type { Painter, PaintAsk } from './paint.ts';
import { BUBBLES_WGSL, COPY_WGSL, GROUND_WGSL } from './wgsl.ts';

type Loose = any;

// GPUBufferUsage and GPUShaderStage, by value.
const VERTEX = 0x0020;
const UNIFORM = 0x0040;
const COPY_DST = 0x0008;
const STAGE_VERTEX = 0x1;
const STAGE_FRAGMENT = 0x2;

const groundShader = shader({ name: 'bubbles-ground', inputs: 0, uniforms: 8, wgsl: GROUND_WGSL });
const copyShader = shader({ name: 'bubbles-copy', inputs: 1, uniforms: 0, wgsl: COPY_WGSL });

export function webGpuPainter(device: WebGpuDevice): Painter {
  const { device: gpu, format } = device.raw;
  const capacity = MOST_BUBBLES + MOST_DROPLETS;
  const instances = new Float32Array(capacity * INSTANCE_FLOATS);
  const instanceBuffer = gpu.createBuffer({ label: 'bubbles', size: instances.byteLength, usage: VERTEX | COPY_DST });
  const uniformBuffer = gpu.createBuffer({ label: 'bubbles uniforms', size: 32, usage: UNIFORM | COPY_DST });
  const uniforms = new Float32Array(8);
  const sampler = gpu.createSampler({ magFilter: 'linear', minFilter: 'linear', addressModeU: 'clamp-to-edge', addressModeV: 'clamp-to-edge' });
  const module = gpu.createShaderModule({ label: 'bubbles', code: BUBBLES_WGSL });
  const layout = gpu.createBindGroupLayout({
    label: 'bubbles',
    entries: [
      { binding: 0, visibility: STAGE_VERTEX | STAGE_FRAGMENT, buffer: { type: 'uniform' } },
      { binding: 1, visibility: STAGE_FRAGMENT, sampler: { type: 'filtering' } },
      { binding: 2, visibility: STAGE_FRAGMENT, texture: { sampleType: 'float' } },
    ],
  });
  const blend = { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' };
  const pipeline = gpu.createRenderPipeline({
    label: 'bubbles',
    layout: gpu.createPipelineLayout({ bindGroupLayouts: [layout] }),
    vertex: {
      module,
      entryPoint: 'vs',
      buffers: [
        {
          arrayStride: INSTANCE_FLOATS * 4,
          stepMode: 'instance',
          attributes: [
            { shaderLocation: 0, offset: 0, format: 'float32x4' },
            { shaderLocation: 1, offset: 16, format: 'float32x4' },
            { shaderLocation: 2, offset: 32, format: 'float32x4' },
            { shaderLocation: 3, offset: 48, format: 'float32x4' },
          ],
        },
      ],
    },
    fragment: { module, entryPoint: 'fs', targets: [{ format, blend: { color: blend, alpha: blend } }] },
    primitive: { topology: 'triangle-list' },
  });

  let ground: Target | null = null;
  let group: Loose = null;
  let size: SceneSize | null = null;
  let groundKey = '';

  const drawGround = (ask: PaintAsk) => {
    if (!size) return;
    const key = `${size.pixelWidth}x${size.pixelHeight}:${ask.ground.join(',')}`;
    if (key === groundKey && ground) return;
    groundKey = key;
    // The ground is smooth: half the canvas's pixels are enough, and it is read with linear filtering.
    const width = Math.max(1, Math.round(size.pixelWidth / 2));
    const height = Math.max(1, Math.round(size.pixelHeight / 2));
    if (!ground || ground.width !== width || ground.height !== height) {
      ground?.dispose();
      ground = device.target(width, height);
      group = gpu.createBindGroup({
        layout,
        entries: [
          { binding: 0, resource: { buffer: uniformBuffer } },
          { binding: 1, resource: sampler },
          { binding: 2, resource: device.gpuTexture(ground).createView() },
        ],
      });
    }
    device.pass(groundShader, { into: ground, uniforms: [...ask.ground, 1, width, height, 1, 0] });
  };

  const paint = (field: BubbleField, ask: PaintAsk) => {
    if (!size) return;
    drawGround(ask);
    if (!ground) return;
    device.pass(copyShader, { into: 'screen', inputs: [ground] });
    const counted = pack(field, size.ratio, instances);
    const total = counted.bubbles + counted.droplets;
    if (!total) return;
    uniforms.set([size.pixelWidth, size.pixelHeight, field.time, ask.hue, ask.quality, 1, 0, 0]);
    gpu.queue.writeBuffer(uniformBuffer, 0, uniforms);
    gpu.queue.writeBuffer(instanceBuffer, 0, instances, 0, total * INSTANCE_FLOATS);
    const encoder = gpu.createCommandEncoder({ label: 'bubbles' });
    const pass = encoder.beginRenderPass({ colorAttachments: [{ view: device.raw.context.getCurrentTexture().createView(), loadOp: 'load', storeOp: 'store' }] });
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, group);
    pass.setVertexBuffer(0, instanceBuffer);
    pass.draw(6, total);
    pass.end();
    gpu.queue.submit([encoder.finish()]);
  };

  return {
    resize(next) {
      size = next;
      groundKey = '';
    },
    paint,
    async measure(field, ask) {
      const began = performance.now();
      paint(field, ask);
      await gpu.queue.onSubmittedWorkDone();
      return performance.now() - began;
    },
    dispose() {
      ground?.dispose();
      instanceBuffer.destroy();
      uniformBuffer.destroy();
    },
  };
}
