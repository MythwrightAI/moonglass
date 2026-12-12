// A full-screen image shader (decision 0008): the forms the app wrote, which rungs they let it run on, and the vertex
// stage moon glass supplies on each GPU rung, one triangle over the whole target with `uv` (0,0) at the top left.
//
// On WebGL2 a target's first row in memory is kept as the picture's top row, as on WebGPU, by turning the triangle
// upside down when drawing into a target (`mgFlip`), never when drawing to the screen. So a texture is uploaded as it
// comes, a target is read back without turning it, and the app's `uv` means the same on every rung.

import { runsOn } from './rungs.ts';
import type { Shader, ShaderAsk } from './types.ts';

/** A shader from the forms the app wrote; which rungs it runs on is read from them. */
export function shader(ask: ShaderAsk): Shader {
  if (!ask.wgsl && !ask.glsl && !ask.canvas2d) throw new Error(`The shader ${ask.name} has no form at all: give it wgsl, glsl or canvas2d.`);
  if (ask.glsl && !ask.glsl.trimStart().startsWith('#version 300 es')) {
    throw new Error(`The shader ${ask.name}'s GLSL is to begin with \`#version 300 es\`: WebGL2 reads GLSL ES 3.0 only.`);
  }
  return { ...ask, runs: runsOn(ask) };
}

/** The vertex stage put before the app's WGSL. */
export const WGSL_VERTEX = /* wgsl */ `
struct MgVertexOut { @builtin(position) pos: vec4f, @location(0) uv: vec2f };
@vertex fn mgVertex(@builtin(vertex_index) i: u32) -> MgVertexOut {
  let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2.0 - 1.0;
  var o: MgVertexOut;
  o.pos = vec4f(p, 0.0, 1.0);
  o.uv = vec2f(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5);
  return o;
}
`;

/** The vertex shader a WebGL2 pass is linked with. */
export const GLSL_VERTEX = `#version 300 es
uniform float mgFlip;
out vec2 uv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)) * 2.0 - 1.0;
  gl_Position = vec4(p.x, p.y * mgFlip, 0.0, 1.0);
  uv = vec2(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5);
}`;
