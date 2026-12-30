// The snow and the rain on the WebGPU rung (decision 0167): the ground as the bubbles draw it (a shared pass into a
// target, copied to the screen), and the sprites over it by an instanced pipeline of the rung's own.

import { packSprites, SPRITE_FLOATS } from '../../core/weather.ts';
import { shader } from '../../gpu/shader.ts';
import type { Target, WebGpuDevice } from '../../gpu/types.ts';
import { COPY_WGSL, GROUND_WGSL } from '../bubbles/wgsl.ts';
import type { SceneSize } from '../scene.ts';
import type { SpritePainter } from './paint.ts';
import { MOST_SPRITES } from './paint.ts';
import { PLAIN_GROUND_WGSL, SPRITES_WGSL } from './shaders.ts';

type Loose = any;
const VERTEX = 0x0020;
const UNIFORM = 0x0040;
const COPY_DST = 0x0008;
const STAGE_VERTEX = 0x1;
const STAGE_FRAGMENT = 0x2;

const groundShader = shader({ name: 'weather-ground', inputs: 0, uniforms: 8, wgsl: GROUND_WGSL });
const plainShader = shader({ name: 'weather-plain', inputs: 0, uniforms: 8, wgsl: PLAIN_GROUND_WGSL });
const copyShader = shader({ name: 'weather-copy', inputs: 1, uniforms: 0, wgsl: COPY_WGSL });

export function webGpuSprites(device: WebGpuDevice, label: string): SpritePainter {
  const { device: gpu, format } = device.raw;
  const instances = new Float32Array(MOST_SPRITES * SPRITE_FLOATS);
  const instanceBuffer = gpu.createBuffer({ label, size: instances.byteLength, usage: VERTEX | COPY_DST });
  const uniformBuffer = gpu.createBuffer({ label: `${label} uniforms`, size: 32, usage: UNIFORM | COPY_DST });
  const module = gpu.createShaderModule({ label, code: SPRITES_WGSL });
  const layout = gpu.createBindGroupLayout({ label, entries: [{ binding: 0, visibility: STAGE_VERTEX | STAGE_FRAGMENT, buffer: { type: 'uniform' } }] });
  const group = gpu.createBindGroup({ layout, entries: [{ binding: 0, resource: { buffer: uniformBuffer } }] });
  const blend = { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' };
  const pipeline = gpu.createRenderPipeline({
    label,
    layout: gpu.createPipelineLayout({ bindGroupLayouts: [layout] }),
    vertex: {
      module,
      entryPoint: 'vs',
      buffers: [{ arrayStride: SPRITE_FLOATS * 4, stepMode: 'instance', attributes: [0, 1, 2].map((at) => ({ shaderLocation: at, offset: at * 16, format: 'float32x4' })) }],
    },
    fragment: { module, entryPoint: 'fs', targets: [{ format, blend: { color: blend, alpha: blend } }] },
    primitive: { topology: 'triangle-list' },
  });
  let ground: Target | null = null;
  let size: SceneSize | null = null;
  let groundKey = '';

  const paint: SpritePainter['paint'] = (sprites, ask) => {
    if (!size) return;
    const key = `${size.pixelWidth}x${size.pixelHeight}:${ask.ground.join(',')}:${ask.plain}`;
    if (key !== groundKey || !ground) {
      groundKey = key;
      const width = Math.max(1, Math.round(size.pixelWidth / 2));
      const height = Math.max(1, Math.round(size.pixelHeight / 2));
      if (!ground || ground.width !== width || ground.height !== height) {
        ground?.dispose();
        ground = device.target(width, height);
      }
      device.pass(ask.plain ? plainShader : groundShader, { into: ground, uniforms: [...ask.ground, 1, width, height, 1, 0] });
    }
    device.pass(copyShader, { into: 'screen', inputs: [ground] });
    const count = packSprites(sprites, size.ratio, instances);
    if (!count) return;
    gpu.queue.writeBuffer(uniformBuffer, 0, new Float32Array([size.pixelWidth, size.pixelHeight, ask.quality, 0, ...ask.ink, 1]));
    gpu.queue.writeBuffer(instanceBuffer, 0, instances, 0, count * SPRITE_FLOATS);
    const encoder = gpu.createCommandEncoder({ label });
    const pass = encoder.beginRenderPass({ colorAttachments: [{ view: device.raw.context.getCurrentTexture().createView(), loadOp: 'load', storeOp: 'store' }] });
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, group as Loose);
    pass.setVertexBuffer(0, instanceBuffer);
    pass.draw(6, count);
    pass.end();
    gpu.queue.submit([encoder.finish()]);
  };

  return {
    resize(next) {
      size = next;
      groundKey = '';
    },
    paint,
    async measure(sprites, ask) {
      const began = performance.now();
      paint(sprites, ask);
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
