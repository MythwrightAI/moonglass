// What a device is, on every rung (decision 0008). The shared surface is small on purpose, only what each rung does
// honestly: textures in (an image, a video frame, a canvas, pixels), a full-screen image pass with uniforms into a
// target or the screen, and a target read back. Everything else is the rung's own, through `raw`: WebGPU's device
// (compute, storage buffers, bind groups of the app's own), WebGL2's context and its state, the 2D canvas's context.
//
// No WebGPU types are used: TypeScript's own DOM types lack them, and nothing may be installed to add them.

import type { ColorSpace } from './colorspace.ts';
import type { Miss, Rung } from './rungs.ts';

type Loose = any;

/** Where a texture's pixels come from. A video is read at the frame it shows. */
export type PixelSource = ImageData | ImageBitmap | HTMLImageElement | HTMLVideoElement | HTMLCanvasElement | OffscreenCanvas | VideoFrame;

/** Pixels read back: RGBA, eight bits a channel, the top row first, on every rung. */
export interface Pixels {
  width: number;
  height: number;
  data: Uint8Array;
}

/** A texture a pass reads: its size, and its pixels replaced from a source (a video's next frame). */
export interface Texture {
  readonly width: number;
  readonly height: number;
  /** Uploads a source's pixels again; a source of another size makes the texture that size. */
  update(source: PixelSource): void;
  dispose(): void;
}

/** A texture a pass draws into, which a later pass reads and `read` reads back. */
export interface Target extends Texture {
  readonly target: true;
}

export interface SamplerAsk {
  /** `linear` (the default) blends neighbouring pixels; `nearest` takes the nearest. */
  filter?: 'linear' | 'nearest';
  /** `clamp` (the default) repeats the edge; `repeat` tiles. The 2D canvas cannot repeat, and says so. */
  wrap?: 'clamp' | 'repeat';
}

export interface Sampler {
  readonly ask: Required<SamplerAsk>;
  dispose(): void;
}

/** What a full-screen pass hands a shader's 2D form. */
export interface Canvas2dPass {
  /** The context of what is drawn into, its size set; cleared and with no filter or transform. */
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
  width: number;
  height: number;
  /** The inputs, each a canvas to draw from. */
  inputs: readonly (HTMLCanvasElement | OffscreenCanvas)[];
  /** The uniforms, as the GPU forms are given them. */
  u: Float32Array;
  /** Whether the sampler asked for smoothing. */
  smooth: boolean;
}

/**
 * A full-screen image shader, in the forms the app wrote (no translator: each form is the app's own). moon glass
 * supplies the vertex stage, one triangle over the whole target with `uv` (0,0) at the top left on every rung.
 *
 * - `wgsl`: a fragment entry `fs(@location(0) uv: vec2f) -> @location(0) vec4f`, reading `@group(0)` bindings as
 *   `bindingsOf` says: the uniforms (a struct `U`) at 0, the sampler at 1, input i at 2 + i.
 * - `glsl`: a GLSL ES 3.0 fragment shader (`#version 300 es` first) with `in vec2 uv;`, an `out vec4`, the uniform
 *   block `U` and `uniform sampler2D input0, input1, …`.
 * - `canvas2d`: what the 2D canvas can do instead (drawImage, a CSS filter, a loop over ImageData), drawing into
 *   `ctx`.
 */
export interface ShaderAsk {
  name: string;
  /** How many textures it reads. */
  inputs: number;
  /** How many floats of uniforms it reads (laid out by the app as the struct `U` and the block `U` say). */
  uniforms: number;
  wgsl?: string;
  glsl?: string;
  canvas2d?: (pass: Canvas2dPass) => void;
}

export interface Shader extends ShaderAsk {
  /** The rungs it can run on: those it has a form for. */
  readonly runs: readonly Rung[];
}

export interface PassAsk {
  /** A target, or the canvas itself. */
  into: Target | 'screen';
  inputs?: readonly Texture[];
  /** As many floats as the shader said, packed as its `U` is laid out. */
  uniforms?: ArrayLike<number>;
  /** The sampler the inputs are read with; linear and clamped where none is given. */
  sampler?: Sampler;
}

/** What a device is lost with: why, and when the same canvas may be acquired again. */
export interface Lost {
  why: string;
  /** Resolves when `acquire` may be called again on this canvas (at once on WebGPU; once WebGL2's is restored). */
  again: Promise<void>;
}

interface DeviceShared {
  readonly rung: Rung;
  /** `WebGPU`, `WebGL2` or `Canvas 2D`. */
  readonly name: string;
  /** Why it is on this rung: `WebGL2, since WebGPU: …`. */
  readonly reason: string;
  /** Each rung above passed, and why. */
  readonly missed: readonly Miss[];
  readonly canvas: HTMLCanvasElement | OffscreenCanvas;
  /** What this rung cannot do of the shared surface, in sentences (empty on the GPU rungs). */
  readonly cannot: readonly string[];
  /** The colour space the canvas's context took (moonglass-174): sRGB unless display-p3 was asked for and given. */
  readonly colorSpace: ColorSpace;
  /** Resolves if the device is lost (a driver reset, a context taken back); never once it is disposed. */
  readonly lost: Promise<Lost>;
  /** Sets the canvas's size in pixels; a pass into the screen draws at it. */
  size(width: number, height: number): void;
  texture(source: PixelSource): Texture;
  target(width: number, height: number): Target;
  sampler(ask?: SamplerAsk): Sampler;
  /** Draws a full-screen pass. Throws a sentence where the shader has no form for this rung. */
  pass(shader: Shader, ask: PassAsk): void;
  /** Compiles a shader's form for this rung now, rejecting with what the compiler said, instead of at its first pass. */
  prepare(shader: Shader): Promise<void>;
  /** A target's pixels, the top row first. */
  read(target: Target): Promise<Pixels>;
  /**
   * Marks the end of a frame's work: what has been asked of the device so far is one frame, which `inFlight` counts
   * until the GPU has finished it. A layer that draws in frames marks each, and draws no more while the GPU is behind.
   */
  fence(): void;
  /**
   * The frames marked by `fence` that the GPU has not finished yet, as last told (WebGL2 hears it between tasks, WebGPU
   * when the queue says so). Always 0 on the 2D canvas, which draws as it is asked.
   */
  inFlight(): number;
  /** Whether the canvas's surface is configured now: false once `unconfigure` let it go, until configured again. */
  configured(): boolean;
  /**
   * Lets the canvas's surface go (its pixels and what the GPU holds for them), keeping the device it was configured
   * from and what was made through it (decision 0142): for a canvas leaving sight. A pass into the screen is refused
   * until the shared device's `configure` is asked for the same canvas again, which gives back this device.
   */
  unconfigure(): void;
  /** Lets go of everything made through it and its surface; a device from `acquire` lets go of its device too. */
  dispose(): void;
}

/** The WebGPU rung; `raw` is the adapter, device and configured context, for what the shared surface leaves out. */
export interface WebGpuDevice extends DeviceShared {
  readonly rung: 'webgpu';
  readonly raw: { adapter: Loose; device: Loose; context: Loose; format: string };
  /** The GPUTexture behind a texture or target, to bind in a pipeline of the app's own. */
  gpuTexture(texture: Texture): Loose;
}

/** The WebGL2 rung; `raw.gl` is the context, whose state a pass leaves as it found only where it says. */
export interface WebGl2Device extends DeviceShared {
  readonly rung: 'webgl2';
  readonly raw: { gl: WebGL2RenderingContext };
  /** The WebGLTexture behind a texture or target. */
  glTexture(texture: Texture): WebGLTexture;
}

/** The 2D canvas rung; `raw.ctx` is the canvas's context. */
export interface Canvas2dDevice extends DeviceShared {
  readonly rung: 'canvas2d';
  readonly raw: { ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D };
  /** The canvas behind a texture or target, to draw from. */
  canvasOf(texture: Texture): HTMLCanvasElement | OffscreenCanvas;
}

export type Device = WebGpuDevice | WebGl2Device | Canvas2dDevice;

/** The size of a source, whatever kind it is. */
export function sizeOf(source: PixelSource): { width: number; height: number } {
  const any = source as Loose;
  if (typeof any.videoWidth === 'number') return { width: any.videoWidth, height: any.videoHeight };
  if (typeof any.displayWidth === 'number') return { width: any.displayWidth, height: any.displayHeight };
  if (typeof any.naturalWidth === 'number' && any.naturalWidth) return { width: any.naturalWidth, height: any.naturalHeight };
  return { width: any.width, height: any.height };
}

/** The uniforms as a Float32Array of the shader's length, the rest zero. */
export function uniformsOf(shader: ShaderAsk, given: ArrayLike<number> | undefined): Float32Array {
  const out = new Float32Array(Math.max(4, Math.ceil(shader.uniforms / 4) * 4));
  if (given) out.set(Array.from(given).slice(0, shader.uniforms));
  return out;
}

/** The error a pass throws where a target is both read and drawn into. */
export function feedbackSaid(shader: ShaderAsk): string {
  return `The pass ${shader.name} reads the target it draws into; draw into another target and swap them (ping-pong).`;
}

/** The error a pass throws where it is given the wrong number of inputs. */
export function inputsSaid(shader: ShaderAsk, given: number): string {
  return `The shader ${shader.name} reads ${shader.inputs} ${shader.inputs === 1 ? 'input' : 'inputs'} and the pass gave it ${given}.`;
}

/** The error a pass throws where it is told to draw into a texture made from a source, not a target. */
export function notTargetSaid(shader: ShaderAsk): string {
  return `The pass ${shader.name} was told to draw into a texture made from a source; draw into a target (device.target(width, height)).`;
}

/** The error a pass into the screen throws once its canvas was unconfigured. */
export function unconfiguredSaid(shader: ShaderAsk): string {
  return `The pass ${shader.name} draws into a canvas that was unconfigured; configure the canvas again from its shared device first.`;
}

/** How each rung configures a canvas again that it unconfigured, kept out of the device's own surface. */
export const configureAgain = new WeakMap<object, () => void>();

/**
 * A canvas's surface on a rung whose context is the canvas's own (WebGL2, the 2D canvas): its pixels let go by making
 * it one pixel, and given back at the size it had, or the size asked while it was let go.
 */
export function heldSurface(canvas: HTMLCanvasElement | OffscreenCanvas) {
  let configured = true;
  let kept = { width: canvas.width, height: canvas.height };
  const set = (width: number, height: number) => {
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
  };
  return {
    configured: () => configured,
    size(width: number, height: number) {
      if (configured) set(width, height);
      else kept = { width, height };
    },
    letGo() {
      if (!configured) return;
      configured = false;
      kept = { width: canvas.width, height: canvas.height };
      set(1, 1);
    },
    again() {
      if (configured) return;
      configured = true;
      set(kept.width, kept.height);
    },
  };
}
