// The flowers on the WebGPU rung (decisions 0015, 0176): the ground as the bubbles draw it (a shared pass into a target,
// copied to the screen), and over it the petals' triangles as the core lays them out, by a pipeline of the rung's own.

import { layPetals } from '../../core/flowers.ts';
import type { PetalField } from '../../core/flowers.ts';
import { PetalTriangles, VERTEX_FLOATS } from '../../core/petalmesh.ts';
import { shader } from '../../gpu/shader.ts';
import type { Target, WebGpuDevice } from '../../gpu/types.ts';
import { COPY_WGSL, GROUND_WGSL } from '../bubbles/wgsl.ts';
import type { SceneSize } from '../scene.ts';
import type { FlowerPainter, FlowerPaintAsk } from './paint.ts';
import { PETALS_WGSL } from './shaders.ts';

type Loose = any;
const INDEX = 0x0010;
const VERTEX = 0x0020;
const UNIFORM = 0x0040;
const COPY_DST = 0x0008;
const STAGE_VERTEX = 0x1;
const STAGE_FRAGMENT = 0x2;

const groundShader = shader({ name: 'flowers-ground', inputs: 0, uniforms: 8, wgsl: GROUND_WGSL });
const copyShader = shader({ name: 'flowers-copy', inputs: 1, uniforms: 0, wgsl: COPY_WGSL });

export function webGpuFlowers(device: WebGpuDevice): FlowerPainter {
  const { device: gpu, format } = device.raw;
  const laid = new PetalTriangles();
  let points = gpu.createBuffer({ label: 'petals', size: laid.vertices.byteLength, usage: VERTEX | COPY_DST });
  let order = gpu.createBuffer({ label: 'petals order', size: laid.indices.byteLength, usage: INDEX | COPY_DST });
  const uniformBuffer = gpu.createBuffer({ label: 'petals uniforms', size: 16, usage: UNIFORM | COPY_DST });
  const module = gpu.createShaderModule({ label: 'petals', code: PETALS_WGSL });
  const layout = gpu.createBindGroupLayout({ label: 'petals', entries: [{ binding: 0, visibility: STAGE_VERTEX | STAGE_FRAGMENT, buffer: { type: 'uniform' } }] });
  const group = gpu.createBindGroup({ layout, entries: [{ binding: 0, resource: { buffer: uniformBuffer } }] });
  const blend = { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' };
  const pipeline = gpu.createRenderPipeline({
    label: 'petals',
    layout: gpu.createPipelineLayout({ bindGroupLayouts: [layout] }),
    vertex: {
      module,
      entryPoint: 'vs',
      buffers: [
        {
          arrayStride: VERTEX_FLOATS * 4,
          attributes: [
            { shaderLocation: 0, offset: 0, format: 'float32x2' },
            { shaderLocation: 1, offset: 8, format: 'float32x4' },
            { shaderLocation: 2, offset: 24, format: 'float32x3' },
          ],
        },
      ],
    },
    fragment: { module, entryPoint: 'fs', targets: [{ format, blend: { color: blend, alpha: blend } }] },
    primitive: { topology: 'triangle-list' },
  });
  let ground: Target | null = null;
  let size: SceneSize | null = null;
  let groundKey = '';

  const paint = (field: PetalField, ask: FlowerPaintAsk) => {
    if (!size) return;
    const key = `${size.pixelWidth}x${size.pixelHeight}:${ask.ground.join(',')}`;
    if (key !== groundKey || !ground) {
      groundKey = key;
      const width = Math.max(1, Math.round(size.pixelWidth / 2));
      const height = Math.max(1, Math.round(size.pixelHeight / 2));
      if (!ground || ground.width !== width || ground.height !== height) {
        ground?.dispose();
        ground = device.target(width, height);
      }
      device.pass(groundShader, { into: ground, uniforms: [...ask.ground, 1, width, height, 1, 0] });
    }
    device.pass(copyShader, { into: 'screen', inputs: [ground] });
    if (!layPetals(field, size.ratio, ask.quality, laid)) return;
    if (points.size < laid.vertices.byteLength) {
      points.destroy();
      points = gpu.createBuffer({ label: 'petals', size: laid.vertices.byteLength, usage: VERTEX | COPY_DST });
    }
    if (order.size < laid.indices.byteLength) {
      order.destroy();
      order = gpu.createBuffer({ label: 'petals order', size: laid.indices.byteLength, usage: INDEX | COPY_DST });
    }
    gpu.queue.writeBuffer(uniformBuffer, 0, new Float32Array([size.pixelWidth, size.pixelHeight, 0, 0]));
    gpu.queue.writeBuffer(points, 0, laid.vertices, 0, laid.vertexCount * VERTEX_FLOATS);
    gpu.queue.writeBuffer(order, 0, laid.indices, 0, laid.indexCount);
    const encoder = gpu.createCommandEncoder({ label: 'petals' });
    const pass = encoder.beginRenderPass({ colorAttachments: [{ view: device.raw.context.getCurrentTexture().createView(), loadOp: 'load', storeOp: 'store' }] });
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, group as Loose);
    pass.setVertexBuffer(0, points);
    pass.setIndexBuffer(order, 'uint32');
    pass.drawIndexed(laid.indexCount);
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
      points.destroy();
      order.destroy();
      uniformBuffer.destroy();
    },
  };
}
