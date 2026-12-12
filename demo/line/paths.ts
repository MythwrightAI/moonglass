// The graphics ladder, as carmack-canvas's engine prototype climbs it: WebGPU, then WebGL2, then Canvas 2D, the first
// that opens. `?path=webgpu|webgl2|canvas2d` in the address asks for one rung (and falls down from it). Every rung
// draws the same draw list (`scene.ts`): rounded rectangles laid over, glows and streaks added. This stands in for a
// carmack-canvas surface until that has a browser build to host; moon glass never talks to these APIs itself.

import type { Path } from '../../src/core/tiers.ts';
import type { DrawList, Rgb } from './scene.ts';
import { STRIDE } from './scene.ts';

export interface Painter {
  path: Path;
  detail: string;
  draw(list: DrawList, width: number, height: number, background: Rgb): void;
  dispose(): void;
}

const WGSL = /* wgsl */ `
struct U { size: vec2f, pad: vec2f };
@group(0) @binding(0) var<uniform> u: U;
struct V { @builtin(position) pos: vec4f, @location(0) local: vec2f, @location(1) half: vec2f, @location(2) colour: vec4f, @location(3) misc: vec2f };
@vertex fn vs(@builtin(vertex_index) vi: u32, @location(0) rect: vec4f, @location(1) colour: vec4f, @location(2) misc: vec2f) -> V {
  var corners = array<vec2f, 6>(vec2f(-1, -1), vec2f(1, -1), vec2f(-1, 1), vec2f(-1, 1), vec2f(1, -1), vec2f(1, 1));
  let c = corners[vi];
  let half = rect.zw * 0.5;
  let p = rect.xy + half + c * half;
  var o: V;
  o.pos = vec4f(p.x / u.size.x * 2.0 - 1.0, 1.0 - p.y / u.size.y * 2.0, 0.0, 1.0);
  o.local = c * half; o.half = half; o.colour = colour; o.misc = misc;
  return o;
}
@fragment fn fs(v: V) -> @location(0) vec4f {
  if (v.misc.x > 1.5) {
    let along = clamp(v.local.x / v.half.x * 0.5 + 0.5, 0.0, 1.0);
    let across = 1.0 - abs(v.local.y / v.half.y);
    let a = along * along * across * across * v.colour.a;
    return vec4f(v.colour.rgb * a, 0.0);
  }
  if (v.misc.x > 0.5) {
    let f = clamp(1.0 - length(v.local / v.half), 0.0, 1.0);
    let a = f * f * v.colour.a;
    return vec4f(v.colour.rgb * a, 0.0);
  }
  let r = min(v.misc.y, min(v.half.x, v.half.y));
  let q = abs(v.local) - v.half + vec2f(r);
  let d = length(max(q, vec2f(0.0))) + min(max(q.x, q.y), 0.0) - r;
  let a = clamp(0.5 - d, 0.0, 1.0) * v.colour.a;
  return vec4f(v.colour.rgb * a, a);
}`;

const VERTEX_GLSL = `#version 300 es
layout(location = 0) in vec4 rect;
layout(location = 1) in vec4 colour;
layout(location = 2) in vec2 misc;
uniform vec2 size;
out vec2 vLocal; out vec2 vHalf; out vec4 vColour; out vec2 vMisc;
const vec2 corners[6] = vec2[6](vec2(-1, -1), vec2(1, -1), vec2(-1, 1), vec2(-1, 1), vec2(1, -1), vec2(1, 1));
void main() {
  vec2 c = corners[gl_VertexID];
  vec2 half_ = rect.zw * 0.5;
  vec2 p = rect.xy + half_ + c * half_;
  gl_Position = vec4(p.x / size.x * 2.0 - 1.0, 1.0 - p.y / size.y * 2.0, 0.0, 1.0);
  vLocal = c * half_; vHalf = half_; vColour = colour; vMisc = misc;
}`;

const FRAGMENT_GLSL = `#version 300 es
precision highp float;
in vec2 vLocal; in vec2 vHalf; in vec4 vColour; in vec2 vMisc;
out vec4 outColour;
void main() {
  if (vMisc.x > 1.5) {
    float along = clamp(vLocal.x / vHalf.x * 0.5 + 0.5, 0.0, 1.0);
    float across = 1.0 - abs(vLocal.y / vHalf.y);
    float a = along * along * across * across * vColour.a;
    outColour = vec4(vColour.rgb * a, 0.0);
    return;
  }
  if (vMisc.x > 0.5) {
    float f = clamp(1.0 - length(vLocal / vHalf), 0.0, 1.0);
    float a = f * f * vColour.a;
    outColour = vec4(vColour.rgb * a, 0.0);
    return;
  }
  float r = min(vMisc.y, min(vHalf.x, vHalf.y));
  vec2 q = abs(vLocal) - vHalf + vec2(r);
  float d = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
  float a = clamp(0.5 - d, 0.0, 1.0) * vColour.a;
  outColour = vec4(vColour.rgb * a, a);
}`;

// The WebGPU names are not in TypeScript's own DOM types, and nothing may be installed to add them.
type Loose = any;
const BUFFER_VERTEX = 0x20;
const BUFFER_UNIFORM = 0x40;
const BUFFER_COPY_DST = 0x08;

async function webgpu(canvas: HTMLCanvasElement): Promise<Painter | null> {
  const gpu: Loose = (navigator as Loose).gpu;
  if (!gpu) return null;
  const adapter = await gpu.requestAdapter({ powerPreference: 'high-performance' }).catch(() => null);
  if (!adapter) return null;
  const device = await adapter.requestDevice().catch(() => null);
  if (!device) return null;
  const context: Loose = canvas.getContext('webgpu');
  if (!context) return null;
  const format = gpu.getPreferredCanvasFormat();
  context.configure({ device, format, alphaMode: 'opaque' });
  // A shader or pipeline WebGPU will not take is told later, not thrown: it is caught here, and the ladder goes on
  // down rather than leaving a black canvas.
  device.pushErrorScope('validation');
  const module = device.createShaderModule({ code: WGSL });
  const blend = { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' };
  const pipeline = device.createRenderPipeline({
    layout: 'auto',
    vertex: {
      module,
      entryPoint: 'vs',
      buffers: [
        {
          arrayStride: STRIDE * 4,
          stepMode: 'instance',
          attributes: [
            { shaderLocation: 0, offset: 0, format: 'float32x4' },
            { shaderLocation: 1, offset: 16, format: 'float32x4' },
            { shaderLocation: 2, offset: 32, format: 'float32x2' },
          ],
        },
      ],
    },
    fragment: { module, entryPoint: 'fs', targets: [{ format, blend: { color: blend, alpha: blend } }] },
    primitive: { topology: 'triangle-list' },
  });
  const uniform = device.createBuffer({ size: 16, usage: BUFFER_UNIFORM | BUFFER_COPY_DST });
  const group = device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: uniform } }] });
  const refused = await device.popErrorScope();
  if (refused) {
    device.destroy();
    throw new Error(refused.message);
  }
  let instances: Loose = null;
  let room = 0;
  const info = adapter.info ?? {};
  return {
    path: 'webgpu',
    detail: [info.vendor, info.architecture].filter(Boolean).join(' · ') || 'an adapter',
    draw(list, width, height, background) {
      const bytes = list.count * STRIDE * 4;
      if (bytes > room) {
        instances?.destroy();
        room = Math.max(bytes, 64 * 1024);
        instances = device.createBuffer({ size: room, usage: BUFFER_VERTEX | BUFFER_COPY_DST });
      }
      if (bytes) device.queue.writeBuffer(instances, 0, list.data.buffer, 0, bytes);
      device.queue.writeBuffer(uniform, 0, new Float32Array([width, height, 0, 0]));
      const encoder = device.createCommandEncoder();
      const pass = encoder.beginRenderPass({
        colorAttachments: [{ view: context.getCurrentTexture().createView(), clearValue: { r: background[0], g: background[1], b: background[2], a: 1 }, loadOp: 'clear', storeOp: 'store' }],
      });
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, group);
      pass.setVertexBuffer(0, instances);
      if (list.count) pass.draw(6, list.count);
      pass.end();
      device.queue.submit([encoder.finish()]);
    },
    dispose() {
      instances?.destroy();
      uniform.destroy();
      context.unconfigure();
      device.destroy();
    },
  };
}

function webgl2(canvas: HTMLCanvasElement): Painter | null {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, premultipliedAlpha: true });
  if (!gl) return null;
  const shader = (kind: number, source: string) => {
    const made = gl.createShader(kind)!;
    gl.shaderSource(made, source);
    gl.compileShader(made);
    if (!gl.getShaderParameter(made, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(made) ?? 'a shader did not compile');
    return made;
  };
  const program = gl.createProgram()!;
  gl.attachShader(program, shader(gl.VERTEX_SHADER, VERTEX_GLSL));
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, FRAGMENT_GLSL));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  const size = gl.getUniformLocation(program, 'size');
  const vao = gl.createVertexArray();
  const buffer = gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  for (const [location, count, offset] of [
    [0, 4, 0],
    [1, 4, 16],
    [2, 2, 32],
  ] as const) {
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, count, gl.FLOAT, false, STRIDE * 4, offset);
    gl.vertexAttribDivisor(location, 1);
  }
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const renderer = gl.getParameter(gl.RENDERER) as string;
  return {
    path: 'webgl2',
    detail: renderer || 'WebGL2',
    draw(list, width, height, background) {
      gl.viewport(0, 0, width, height);
      gl.clearColor(background[0], background[1], background[2], 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(program);
      gl.uniform2f(size, width, height);
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, list.data.subarray(0, list.count * STRIDE), gl.STREAM_DRAW);
      if (list.count) gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, list.count);
    },
    dispose() {
      gl.deleteBuffer(buffer);
      gl.deleteVertexArray(vao);
      gl.deleteProgram(program);
    },
  };
}

function canvas2d(canvas: HTMLCanvasElement): Painter {
  const g = canvas.getContext('2d', { alpha: false })!;
  const css = (c: ArrayLike<number>, a: number) => `rgba(${Math.round(c[0]! * 255)},${Math.round(c[1]! * 255)},${Math.round(c[2]! * 255)},${a})`;
  return {
    path: 'canvas2d',
    detail: "the browser's 2D canvas",
    draw(list, width, height, background) {
      g.globalCompositeOperation = 'source-over';
      g.fillStyle = css(background, 1);
      g.fillRect(0, 0, width, height);
      const d = list.data;
      for (let i = 0; i < list.count; i++) {
        const o = i * STRIDE;
        const [x, y, w, h] = [d[o]!, d[o + 1]!, d[o + 2]!, d[o + 3]!];
        const colour = d.subarray(o + 4, o + 7);
        const a = d[o + 7]!;
        const shape = d[o + 8]!;
        if (shape > 1.5) {
          g.globalCompositeOperation = 'lighter';
          const fill = g.createLinearGradient(x, 0, x + w, 0);
          fill.addColorStop(0, css(colour, 0));
          fill.addColorStop(1, css(colour, a));
          g.fillStyle = fill;
          g.fillRect(x, y, w, h);
        } else if (shape > 0.5) {
          g.globalCompositeOperation = 'lighter';
          const r = Math.max(w, h) / 2;
          const fill = g.createRadialGradient(x + w / 2, y + h / 2, 0, x + w / 2, y + h / 2, r);
          fill.addColorStop(0, css(colour, a));
          fill.addColorStop(1, css(colour, 0));
          g.fillStyle = fill;
          g.save();
          g.translate(x + w / 2, y + h / 2);
          g.scale(w / (2 * r), h / (2 * r));
          g.translate(-(x + w / 2), -(y + h / 2));
          g.fillRect(x + w / 2 - r, y + h / 2 - r, 2 * r, 2 * r);
          g.restore();
        } else {
          g.globalCompositeOperation = 'source-over';
          g.fillStyle = css(colour, a);
          const r = Math.min(d[o + 9]!, w / 2, h / 2);
          if (r > 0.5) {
            g.beginPath();
            g.roundRect(x, y, w, h, r);
            g.fill();
          } else g.fillRect(x, y, w, h);
        }
      }
    },
    dispose() {},
  };
}

const RUNGS: Path[] = ['webgpu', 'webgl2', 'canvas2d'];

/** Climbs the ladder from the rung asked for (the top where none is) and hands back the first painter that opens. */
export async function openPainter(make: () => HTMLCanvasElement, asked: Path | null): Promise<{ painter: Painter; canvas: HTMLCanvasElement; missed: string[] }> {
  const missed: string[] = [];
  for (const rung of RUNGS.slice(Math.max(0, RUNGS.indexOf(asked ?? 'webgpu')))) {
    const canvas = make();
    try {
      const painter = rung === 'webgpu' ? await webgpu(canvas) : rung === 'webgl2' ? webgl2(canvas) : canvas2d(canvas);
      if (painter) return { painter, canvas, missed };
      missed.push(`${rung}: not offered`);
    } catch (error) {
      missed.push(`${rung}: ${(error as Error).message}`);
    }
    canvas.remove();
  }
  const canvas = make();
  return { painter: canvas2d(canvas), canvas, missed };
}
