// The effect chain's shaders, written here for this example (decision 0008: shaders are native to moon glass, none
// taken from elsewhere). Each is written three times, once for each rung it claims: WGSL for WebGPU, GLSL ES 3.0 for
// WebGL2, and what the 2D canvas can do instead. The three are held to one table of pixel expectations
// (`expect.ts`, run on every rung by `test/effects.mjs`), so a form that drifts from the others fails there.
//
// Uniforms are packed in rows of four floats, laid out the same in WGSL's struct `U` and GLSL's block `U`.

import { shader } from '../../src/gpu/index.ts';
import type { Canvas2dPass } from '../../src/gpu/index.ts';

type Ctx = Canvas2dPass['ctx'];

/** Draws the first input scaled over the whole target and hands back its pixels, for a 2D form's loop. */
function pixelsOf(pass: Canvas2dPass): ImageData {
  pass.ctx.drawImage(pass.inputs[0]!, 0, 0, pass.width, pass.height);
  return pass.ctx.getImageData(0, 0, pass.width, pass.height);
}

/** Vignette's factor at a point, in one place for the 2D form and the expectations: 1 at the middle, less at the corners. */
export function vignetteAt(u: number, v: number, strength: number, inner: number, outer: number): number {
  const d = Math.hypot(u - 0.5, v - 0.5) * Math.SQRT2;
  const t = Math.min(1, Math.max(0, (d - inner) / (outer - inner)));
  return 1 - strength * t * t * (3 - 2 * t);
}

/** Exposure: every channel times 2^ev. u = [gain]. */
export const exposure = shader({
  name: 'exposure',
  inputs: 1,
  uniforms: 4,
  wgsl: /* wgsl */ `
struct U { gain: f32, pad0: f32, pad1: f32, pad2: f32 };
@group(0) @binding(0) var<uniform> u: U;
@group(0) @binding(1) var s: sampler;
@group(0) @binding(2) var input0: texture_2d<f32>;
@fragment fn fs(@location(0) uv: vec2f) -> @location(0) vec4f {
  let c = textureSample(input0, s, uv);
  return vec4f(c.rgb * u.gain, c.a);
}`,
  glsl: `#version 300 es
precision highp float;
uniform U { float gain; float pad0; float pad1; float pad2; } u;
uniform sampler2D input0;
in vec2 uv;
out vec4 colour;
void main() {
  vec4 c = texture(input0, uv);
  colour = vec4(c.rgb * u.gain, c.a);
}`,
  canvas2d: (pass) => {
    const image = pixelsOf(pass);
    const gain = pass.u[0]!;
    const d = image.data;
    for (let i = 0; i < d.length; i += 4) {
      d[i] = d[i]! * gain;
      d[i + 1] = d[i + 1]! * gain;
      d[i + 2] = d[i + 2]! * gain;
    }
    pass.ctx.putImageData(image, 0, 0);
  },
});

/** The most taps a side the GPU blur takes: three standard deviations of a blur of 21 pixels. */
export const MOST_TAPS = 64;

/**
 * A Gaussian blur along one direction, run twice (across, then down). u = [stepX, stepY, sigma, taps]: the step is
 * one texel of the input along the direction, sigma and taps in texels.
 *
 * The 2D canvas blurs both ways at once (a CSS blur filter), so its form blurs whole on the pass across and copies
 * on the pass down. Beyond the picture's edge it repeats the edge pixels, as the GPU forms' clamped sampler does,
 * by padding the picture first: a CSS blur would otherwise darken the border with the transparency beyond it.
 */
export const blur = shader({
  name: 'blur',
  inputs: 1,
  uniforms: 4,
  wgsl: /* wgsl */ `
struct U { step: vec2f, sigma: f32, taps: f32 };
@group(0) @binding(0) var<uniform> u: U;
@group(0) @binding(1) var s: sampler;
@group(0) @binding(2) var input0: texture_2d<f32>;
@fragment fn fs(@location(0) uv: vec2f) -> @location(0) vec4f {
  let taps = i32(u.taps);
  var sum = vec4f(0.0);
  var weights = 0.0;
  for (var i = -${MOST_TAPS}; i <= ${MOST_TAPS}; i++) {
    if (i < -taps || i > taps) { continue; }
    let x = f32(i);
    let w = exp(-(x * x) / (2.0 * u.sigma * u.sigma));
    sum += textureSampleLevel(input0, s, uv + u.step * x, 0.0) * w;
    weights += w;
  }
  return sum / weights;
}`,
  glsl: `#version 300 es
precision highp float;
uniform U { vec2 step; float sigma; float taps; } u;
uniform sampler2D input0;
in vec2 uv;
out vec4 colour;
void main() {
  int taps = int(u.taps);
  vec4 sum = vec4(0.0);
  float weights = 0.0;
  for (int i = -${MOST_TAPS}; i <= ${MOST_TAPS}; i++) {
    if (i < -taps || i > taps) continue;
    float x = float(i);
    float w = exp(-(x * x) / (2.0 * u.sigma * u.sigma));
    sum += texture(input0, uv + u.step * x) * w;
    weights += w;
  }
  colour = sum / weights;
}`,
  canvas2d: (pass) => {
    const [, stepY, sigma] = pass.u;
    const input = pass.inputs[0]!;
    if (stepY! > 0) {
      pass.ctx.drawImage(input, 0, 0, pass.width, pass.height);
      return;
    }
    const pad = Math.ceil(sigma! * 3) + 1;
    const padded = clampPadded(input, pass.width, pass.height, pad);
    pass.ctx.filter = `blur(${sigma}px)`;
    pass.ctx.drawImage(padded, -pad, -pad);
    pass.ctx.filter = 'none';
  },
});

/** A picture drawn at `width` by `height` with `pad` pixels round it repeating its edge pixels. */
function clampPadded(input: HTMLCanvasElement | OffscreenCanvas, width: number, height: number, pad: number): OffscreenCanvas | HTMLCanvasElement {
  const out = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(width + 2 * pad, height + 2 * pad) : Object.assign(document.createElement('canvas'), { width: width + 2 * pad, height: height + 2 * pad });
  const ctx = out.getContext('2d') as Ctx;
  const [w, h] = [input.width, input.height];
  ctx.drawImage(input, 0, 0, w, h, pad, pad, width, height);
  ctx.imageSmoothingEnabled = false;
  // The edges, each a row or column of the picture stretched outward; then the corners, each one pixel.
  const from = out as CanvasImageSource;
  ctx.drawImage(from, pad, pad, width, 1, pad, 0, width, pad);
  ctx.drawImage(from, pad, pad + height - 1, width, 1, pad, pad + height, width, pad);
  ctx.drawImage(from, pad, 0, 1, height + 2 * pad, 0, 0, pad, height + 2 * pad);
  ctx.drawImage(from, pad + width - 1, 0, 1, height + 2 * pad, pad + width, 0, pad, height + 2 * pad);
  return out;
}

/** Vignette: darker towards the corners. u = [strength, inner, outer]: the distance (0 middle, 1 corner) it begins and is whole at. */
export const vignette = shader({
  name: 'vignette',
  inputs: 1,
  uniforms: 4,
  wgsl: /* wgsl */ `
struct U { strength: f32, inner: f32, outer: f32, pad: f32 };
@group(0) @binding(0) var<uniform> u: U;
@group(0) @binding(1) var s: sampler;
@group(0) @binding(2) var input0: texture_2d<f32>;
@fragment fn fs(@location(0) uv: vec2f) -> @location(0) vec4f {
  let c = textureSample(input0, s, uv);
  let d = length(uv - vec2f(0.5)) * 1.41421356;
  let f = 1.0 - u.strength * smoothstep(u.inner, u.outer, d);
  return vec4f(c.rgb * f, c.a);
}`,
  glsl: `#version 300 es
precision highp float;
uniform U { float strength; float inner; float outer; float pad; } u;
uniform sampler2D input0;
in vec2 uv;
out vec4 colour;
void main() {
  vec4 c = texture(input0, uv);
  float d = length(uv - vec2(0.5)) * 1.41421356;
  float f = 1.0 - u.strength * smoothstep(u.inner, u.outer, d);
  colour = vec4(c.rgb * f, c.a);
}`,
  canvas2d: (pass) => {
    const image = pixelsOf(pass);
    const [strength, inner, outer] = pass.u;
    const d = image.data;
    for (let y = 0; y < pass.height; y += 1) {
      for (let x = 0; x < pass.width; x += 1) {
        const f = vignetteAt((x + 0.5) / pass.width, (y + 0.5) / pass.height, strength!, inner!, outer!);
        const i = (y * pass.width + x) * 4;
        d[i] = d[i]! * f;
        d[i + 1] = d[i + 1]! * f;
        d[i + 2] = d[i + 2]! * f;
      }
    }
    pass.ctx.putImageData(image, 0, 0);
  },
});

/** The picture fitted into the screen, the rest the background. u = [offX, offY, scaleX, scaleY, r, g, b, a], in uv. */
export const present = shader({
  name: 'present',
  inputs: 1,
  uniforms: 8,
  wgsl: /* wgsl */ `
struct U { off: vec2f, scale: vec2f, bg: vec4f };
@group(0) @binding(0) var<uniform> u: U;
@group(0) @binding(1) var s: sampler;
@group(0) @binding(2) var input0: texture_2d<f32>;
@fragment fn fs(@location(0) uv: vec2f) -> @location(0) vec4f {
  let at = (uv - u.off) / u.scale;
  let c = textureSampleLevel(input0, s, clamp(at, vec2f(0.0), vec2f(1.0)), 0.0);
  let inside = all(at >= vec2f(0.0)) && all(at <= vec2f(1.0));
  return select(u.bg, c, inside);
}`,
  glsl: `#version 300 es
precision highp float;
uniform U { vec2 off; vec2 scale; vec4 bg; } u;
uniform sampler2D input0;
in vec2 uv;
out vec4 colour;
void main() {
  vec2 at = (uv - u.off) / u.scale;
  bool inside = all(greaterThanEqual(at, vec2(0.0))) && all(lessThanEqual(at, vec2(1.0)));
  colour = inside ? texture(input0, at) : u.bg;
}`,
  canvas2d: (pass) => {
    const [ox, oy, sx, sy, r, g, b] = pass.u;
    pass.ctx.fillStyle = `rgb(${Math.round(r! * 255)}, ${Math.round(g! * 255)}, ${Math.round(b! * 255)})`;
    pass.ctx.fillRect(0, 0, pass.width, pass.height);
    pass.ctx.drawImage(pass.inputs[0]!, ox! * pass.width, oy! * pass.height, sx! * pass.width, sy! * pass.height);
  },
});
