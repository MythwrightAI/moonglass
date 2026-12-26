// The WebGPU rung (decisions 0008 and 0142): a device opened once with no canvas, each canvas's surface configured from
// it (`webGpuCanvas`) and unconfigured again; opening it (with the reason when it does not open), textures uploaded with
// `copyExternalImageToTexture` (or `writeTexture` for ImageData), targets, samplers, a full-screen pass whose bind
// group layout is written out (uniforms at 0, the sampler at 1, input i at 2 + i), and a target read back through a
// buffer with rows padded to 256 bytes. Each pass is its own command buffer, submitted at once: simple and in order,
// and an app that wants one encoder for a frame has the device in `raw`.
//
// No WebGPU types are used: TypeScript's own DOM types lack them, and nothing may be installed to add them.

import type { ColorSpace } from './colorspace.ts';
import { tookSpace } from './colorspace.ts';
import { cannotRun, paddedRow, RUNG_NAMES, uniformBytes } from './rungs.ts';
import type { Miss, MissKind } from './rungs.ts';
import { WGSL_VERTEX } from './shader.ts';
import type { Lost, PassAsk, PixelSource, Sampler, SamplerAsk, Shader, Target, Texture, WebGpuDevice } from './types.ts';
import { configureAgain, feedbackSaid, inputsSaid, notTargetSaid, sizeOf, unconfiguredSaid, uniformsOf } from './types.ts';

type Loose = any;

// GPUTextureUsage and GPUBufferUsage, by value, so nothing here needs the globals at load.
const COPY_SRC = 0x01;
const COPY_DST = 0x02;
const TEXTURE_BINDING = 0x04;
const RENDER_ATTACHMENT = 0x10;
const BUFFER_MAP_READ = 0x0001;
const BUFFER_COPY_DST = 0x0008;
const BUFFER_UNIFORM = 0x0040;
const MAP_READ = 0x0001;
const FRAGMENT = 0x2;
const TARGET_FORMAT = 'rgba8unorm';

export interface WebGpuAsk {
  power?: 'high-performance' | 'low-power';
  /** Features the app cannot do without; an adapter lacking one is passed, said so. */
  features?: string[];
  /** Limits asked of the device (`requiredLimits`). */
  limits?: Record<string, number>;
}

export type Opened<T> = { opened: T } | { miss: { kind: MissKind; detail?: string } };

/** What a WebGPU device is opened with, before any canvas: the adapter, the device and the canvases' format. */
export interface GpuOpened {
  adapter: Loose;
  device: Loose;
  format: string;
}

export async function requestGpuAdapter(ask: Pick<WebGpuAsk, 'power'>, gpu: Loose): Promise<Opened<Loose>> {
  if (!gpu) return { miss: { kind: 'no-api' } };
  const adapter = await gpu.requestAdapter({ powerPreference: ask.power ?? 'high-performance' }).catch(() => null);
  if (!adapter) return { miss: { kind: 'no-adapter' } };
  return { opened: adapter };
}

/** Opens a WebGPU adapter and device with no canvas at all; a miss says why (decision 0142). */
export async function openGpuDevice(ask: WebGpuAsk = {}, gpu: Loose = (globalThis.navigator as Loose)?.gpu): Promise<Opened<GpuOpened>> {
  const got = await requestGpuAdapter(ask, gpu);
  if ('miss' in got) return got;
  const adapter = got.opened;
  const lacking = (ask.features ?? []).filter((one) => !adapter.features?.has(one));
  if (lacking.length) return { miss: { kind: 'missing-features', detail: lacking.join(', ') } };
  let device: Loose;
  try {
    device = await adapter.requestDevice({ requiredFeatures: ask.features ?? [], requiredLimits: ask.limits ?? {} });
  } catch (error) {
    return { miss: { kind: 'no-device', detail: (error as Error).message } };
  }
  if (!device) return { miss: { kind: 'no-device' } };
  return { opened: { adapter, device, format: gpu.getPreferredCanvasFormat() } };
}

/** Opens WebGPU on a canvas: the adapter and device first, the canvas's context last, so a miss leaves it untaken. */
export async function openWebGpu(
  canvas: HTMLCanvasElement | OffscreenCanvas,
  missed: Miss[],
  reason: (rung: 'webgpu') => string,
  ask: WebGpuAsk = {},
  gpu: Loose = (globalThis.navigator as Loose)?.gpu,
): Promise<Opened<WebGpuDevice>> {
  const got = await openGpuDevice(ask, gpu);
  if ('miss' in got) return got;
  const context: Loose = canvas.getContext('webgpu' as '2d');
  if (!context) {
    got.opened.device.destroy();
    return { miss: { kind: 'no-context' } };
  }
  const core = webGpuCore(got.opened);
  return { opened: webGpuCanvas(core, canvas, context, 'opaque', missed, reason('webgpu'), () => core.dispose()) };
}

export interface GpuTexture extends Texture {
  target?: true;
  tex: Loose;
  view: Loose;
  width: number;
  height: number;
}

export interface Made {
  layout: Loose;
  pipelines: Map<string, Loose>;
  module: Loose;
  uniforms: Loose | null;
}

/**
 * What every canvas configured from one WebGPU device shares (decision 0142): the device and its queue, the shaders'
 * pipelines, the fallback sampler, the frames in flight and the loss. A texture made through one canvas's device is
 * read by a pass on any other, since they are the same GPUDevice.
 */
export interface WebGpuCore extends GpuOpened {
  lost: Promise<Lost>;
  madeFor(shader: Shader): Made;
  pipelineOf(shader: Shader, into: string): Loose;
  make(width: number, height: number, isTarget: boolean): GpuTexture;
  sampler(ask: Required<SamplerAsk>): GpuSampler;
  fallback: GpuSampler;
  prepare(shader: Shader): Promise<void>;
  read(target: Target): Promise<{ width: number; height: number; data: Uint8Array }>;
  fence(): void;
  inFlight(): number;
  gone(): boolean;
  dispose(): void;
}

export function webGpuCore(opened: GpuOpened): WebGpuCore {
  const { adapter, device, format } = opened;
  const made = new Map<Shader, Made>();
  const fallback = makeSampler(device, { filter: 'linear', wrap: 'clamp' });
  let gone = false;
  /** Frames marked and not yet said done by the queue. */
  let inFlight = 0;
  const lost = new Promise<Lost>((resolve) => {
    void device.lost.then((info: Loose) => {
      inFlight = 0;
      if (gone) return;
      resolve({ why: `The WebGPU device was lost (${info?.reason ?? 'unknown'}${info?.message ? `: ${info.message}` : ''}); acquire it again.`, again: Promise.resolve() });
    });
  });

  const madeFor = (shader: Shader): Made => {
    const kept = made.get(shader);
    if (kept) return kept;
    if (!shader.wgsl) throw new Error(cannotRun(shader, 'webgpu'));
    const entries: Loose[] = [];
    if (shader.uniforms > 0) entries.push({ binding: 0, visibility: FRAGMENT, buffer: { type: 'uniform' } });
    if (shader.inputs > 0) entries.push({ binding: 1, visibility: FRAGMENT, sampler: { type: 'filtering' } });
    for (let i = 0; i < shader.inputs; i += 1) entries.push({ binding: 2 + i, visibility: FRAGMENT, texture: { sampleType: 'float' } });
    const one: Made = {
      layout: device.createBindGroupLayout({ label: shader.name, entries }),
      pipelines: new Map(),
      module: device.createShaderModule({ label: shader.name, code: WGSL_VERTEX + shader.wgsl }),
      uniforms: shader.uniforms > 0 ? device.createBuffer({ label: `${shader.name} uniforms`, size: uniformBytes(shader.uniforms), usage: BUFFER_UNIFORM | BUFFER_COPY_DST }) : null,
    };
    made.set(shader, one);
    return one;
  };
  const pipelineOf = (shader: Shader, into: string): Loose => {
    const one = madeFor(shader);
    let pipeline = one.pipelines.get(into);
    if (!pipeline) {
      pipeline = device.createRenderPipeline({
        label: `${shader.name} → ${into}`,
        layout: device.createPipelineLayout({ bindGroupLayouts: [one.layout] }),
        vertex: { module: one.module, entryPoint: 'mgVertex' },
        fragment: { module: one.module, entryPoint: 'fs', targets: [{ format: into }] },
        primitive: { topology: 'triangle-list' },
      });
      one.pipelines.set(into, pipeline);
    }
    return pipeline;
  };

  const make = (width: number, height: number, isTarget: boolean): GpuTexture => {
    const create = (w: number, h: number) =>
      device.createTexture({
        size: [Math.max(1, w), Math.max(1, h)],
        format: TARGET_FORMAT,
        usage: TEXTURE_BINDING | COPY_DST | RENDER_ATTACHMENT | (isTarget ? COPY_SRC : 0),
      });
    const tex = create(width, height);
    const one: GpuTexture = {
      tex,
      view: tex.createView(),
      width,
      height,
      ...(isTarget ? { target: true as const } : {}),
      update(source: PixelSource) {
        const size = sizeOf(source);
        if (size.width !== one.width || size.height !== one.height) {
          one.tex.destroy();
          one.tex = create(size.width, size.height);
          one.view = one.tex.createView();
          one.width = size.width;
          one.height = size.height;
        }
        if (source instanceof ImageData) {
          device.queue.writeTexture({ texture: one.tex }, source.data, { bytesPerRow: source.width * 4, rowsPerImage: source.height }, [source.width, source.height]);
        } else {
          device.queue.copyExternalImageToTexture({ source, flipY: false }, { texture: one.tex }, [size.width, size.height]);
        }
      },
      dispose() {
        one.tex.destroy();
      },
    };
    return one;
  };

  return {
    adapter,
    device,
    format,
    lost,
    madeFor,
    pipelineOf,
    make,
    fallback,
    sampler: (ask) => makeSampler(device, ask),
    async prepare(shader) {
      if (!shader.wgsl) throw new Error(cannotRun(shader, 'webgpu'));
      device.pushErrorScope('validation');
      const one = madeFor(shader);
      const info = await one.module.getCompilationInfo?.();
      const errors = (info?.messages ?? []).filter((m: Loose) => m.type === 'error');
      pipelineOf(shader, TARGET_FORMAT);
      pipelineOf(shader, format);
      const refused = await device.popErrorScope();
      if (errors.length || refused) {
        made.delete(shader);
        const said = errors.length ? errors.map((m: Loose) => `line ${m.lineNum}: ${m.message}`).join('; ') : refused.message;
        throw new Error(`The shader ${shader.name}'s WGSL was refused: ${said}`);
      }
    },
    async read(target) {
      const one = target as GpuTexture;
      const row = paddedRow(one.width);
      const buffer = device.createBuffer({ size: row * one.height, usage: BUFFER_MAP_READ | BUFFER_COPY_DST });
      const encoder = device.createCommandEncoder({ label: 'read' });
      encoder.copyTextureToBuffer({ texture: one.tex }, { buffer, bytesPerRow: row, rowsPerImage: one.height }, [one.width, one.height]);
      device.queue.submit([encoder.finish()]);
      await buffer.mapAsync(MAP_READ);
      const padded = new Uint8Array(buffer.getMappedRange());
      const data = new Uint8Array(one.width * one.height * 4);
      for (let y = 0; y < one.height; y += 1) data.set(padded.subarray(y * row, y * row + one.width * 4), y * one.width * 4);
      buffer.unmap();
      buffer.destroy();
      return { width: one.width, height: one.height, data };
    },
    fence() {
      inFlight += 1;
      // Told when everything submitted so far is done; a lost device may never tell, and counts nothing from then.
      void device.queue.onSubmittedWorkDone().then(
        () => (inFlight = Math.max(0, inFlight - 1)),
        () => (inFlight = 0),
      );
    },
    inFlight: () => (gone ? 0 : inFlight),
    gone: () => gone,
    dispose() {
      if (gone) return;
      gone = true;
      for (const one of made.values()) one.uniforms?.destroy();
      made.clear();
      device.destroy();
    },
  };
}

/**
 * One canvas's surface configured from a WebGPU core (decision 0142): its context configured with the device, the
 * canvases' format and the alpha mode asked (`premultiplied` for a canvas among a page's HTML, `opaque` for one alone),
 * and unconfigured again with its pixels let go. `release` is what letting it go also does: nothing for a canvas
 * configured from a shared device, the device destroyed for one `acquire` opened for it alone.
 */
export function webGpuCanvas(
  core: WebGpuCore,
  canvas: HTMLCanvasElement | OffscreenCanvas,
  context: Loose,
  alphaMode: 'premultiplied' | 'opaque',
  missed: Miss[],
  reason: string,
  release: () => void = () => {},
  colorSpace: ColorSpace = 'srgb',
): WebGpuDevice {
  const { adapter, device, format } = core;
  context.configure({ device, format, alphaMode, colorSpace });
  const took = tookSpace(context.getConfiguration?.()?.colorSpace ?? colorSpace);
  let configured = true;
  let gone = false;
  const lost = new Promise<Lost>((resolve) => void core.lost.then((said) => !gone && resolve(said)));
  const letGo = () => {
    if (!configured) return;
    configured = false;
    context.unconfigure?.();
  };

  const self: WebGpuDevice = {
    rung: 'webgpu',
    name: RUNG_NAMES.webgpu,
    reason,
    missed,
    canvas,
    cannot: [],
    colorSpace: took,
    lost,
    raw: { adapter, device, context, format },
    size(width, height) {
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
    },
    texture(source) {
      const size = sizeOf(source);
      const one = core.make(size.width, size.height, false);
      one.update(source);
      return one;
    },
    target(width, height) {
      return core.make(width, height, true) as Target;
    },
    sampler(ask: SamplerAsk = {}) {
      return core.sampler({ filter: ask.filter ?? 'linear', wrap: ask.wrap ?? 'clamp' });
    },
    gpuTexture(texture) {
      return (texture as GpuTexture).tex;
    },
    pass(shader, ask: PassAsk) {
      const inputs = (ask.inputs ?? []) as GpuTexture[];
      if (inputs.length !== shader.inputs) throw new Error(inputsSaid(shader, inputs.length));
      if (ask.into !== 'screen' && inputs.includes(ask.into as GpuTexture)) throw new Error(feedbackSaid(shader));
      const into = ask.into === 'screen' ? null : (ask.into as GpuTexture);
      if (into && !into.target) throw new Error(notTargetSaid(shader));
      if (!into && !configured) throw new Error(unconfiguredSaid(shader));
      const one = core.madeFor(shader);
      const pipeline = core.pipelineOf(shader, into ? TARGET_FORMAT : format);
      if (one.uniforms) device.queue.writeBuffer(one.uniforms, 0, uniformsOf(shader, ask.uniforms));
      const entries: Loose[] = [];
      if (one.uniforms) entries.push({ binding: 0, resource: { buffer: one.uniforms } });
      if (inputs.length) entries.push({ binding: 1, resource: ((ask.sampler as GpuSampler | undefined) ?? core.fallback).sampler });
      inputs.forEach((input, i) => entries.push({ binding: 2 + i, resource: input.view }));
      const group = device.createBindGroup({ layout: one.layout, entries });
      const view = into ? into.view : context.getCurrentTexture().createView();
      const encoder = device.createCommandEncoder({ label: shader.name });
      const pass = encoder.beginRenderPass({ colorAttachments: [{ view, loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, alphaMode === 'opaque' ? 1 : 0] }] });
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, group);
      pass.draw(3);
      pass.end();
      device.queue.submit([encoder.finish()]);
    },
    prepare: (shader) => core.prepare(shader),
    read: (target) => core.read(target),
    fence: () => core.fence(),
    inFlight: () => (gone ? 0 : core.inFlight()),
    configured: () => configured,
    unconfigure: letGo,
    dispose() {
      if (gone) return;
      gone = true;
      letGo();
      release();
    },
  };
  configureAgain.set(self, () => {
    if (configured || gone) return;
    context.configure({ device, format, alphaMode, colorSpace });
    configured = true;
  });
  return self;
}

export interface GpuSampler extends Sampler {
  sampler: Loose;
}

function makeSampler(device: Loose, ask: Required<SamplerAsk>): GpuSampler {
  const wrap = ask.wrap === 'repeat' ? 'repeat' : 'clamp-to-edge';
  const sampler = device.createSampler({ magFilter: ask.filter, minFilter: ask.filter, addressModeU: wrap, addressModeV: wrap });
  return { ask, sampler, dispose: () => {} };
}
