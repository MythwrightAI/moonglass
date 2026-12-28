// moon glass's GPU primitives (decisions 0008 and 0142): what an app builds its own canvas engine from, not an engine. A ladder
// (WebGPU, WebGL2, the 2D canvas) that says which rung it got and why; a small shared surface over each rung (textures
// in, a full-screen image pass with uniforms, a target out, read back) with each rung's own API beside it in `raw`;
// shaders the app writes in each form it wants, native here, with no translator; and a surface that draws in the
// app's frame scheduler. `examples/effects/` composes an effect chain from these and nothing else.

export { gpuAdapterGrid, gpuAdapterInfo } from './adapter.ts';
export type { GpuAdapterInfo } from './adapter.ts';
export { acquire, ladderAsk } from './acquire.ts';
export type { AcquireAsk } from './acquire.ts';
export { acquireDevice } from './shared.ts';
export { boardLayers } from './boardlayers.ts';
export type { BoardLayers, BoardLayersAsk, LayerDraw } from './boardlayers.ts';
export { colorSpaceFor, screenIsWide } from './colorspace.ts';
export type { ColorSpace, ColorSpaceAsk } from './colorspace.ts';
export type { ConfigureAsk, SharedDevice } from './shared.ts';
export {
  askedRung,
  bindingsOf,
  cannotRun,
  chooseRung,
  climbOrder,
  lineOf,
  missSaid,
  passedOver,
  reasonOf,
  refusalOf,
  RUNG_NAMES,
  RUNGS,
  rungSaid,
  runsOn,
  shadersLacking,
} from './rungs.ts';
export type { CapabilityReport, Chosen, LadderAsk, Miss, MissKind, Rung } from './rungs.ts';
export { GLSL_VERTEX, shader, WGSL_VERTEX } from './shader.ts';
export { CANVAS2D_CANNOT, scratchCanvas } from './canvas2d.ts';
export type { WebGpuAsk } from './webgpu.ts';
export { gpuSurface } from './surface.ts';
export { keepWhole } from './wholecanvas.ts';
export type { Engine, GpuHandle, GpuView } from './surface.ts';
export type {
  Canvas2dDevice,
  Canvas2dPass,
  Device,
  Lost,
  PassAsk,
  PixelSource,
  Pixels,
  Sampler,
  SamplerAsk,
  Shader,
  ShaderAsk,
  Target,
  Texture,
  WebGl2Device,
  WebGpuDevice,
} from './types.ts';
