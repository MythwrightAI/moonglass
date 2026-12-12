// The graphics ladder, a part of the kit: WebGPU, then WebGL2, then the 2D canvas, the first that opens (decision
// 0001: the canvas falls back between technologies, and moon glass reads the path it got). The rungs are the app's
// own (each opens its renderer on a canvas); the ladder climbs down from the rung asked for, says why each rung above
// was passed, and always ends on the 2D canvas, which is always there. `?gpu=webgpu|webgl2|canvas2d` in the address
// (or the older `?path=`) asks for a rung, so every rung can be forced and seen to work; the one key forces every
// viewport of the page alike, this ladder's, `src/gpu`'s and the three.js module's (decision 0008).
//
// No WebGPU types are used: TypeScript's own DOM types lack them, and nothing may be installed to add them.

import type { Path } from '../core/tiers.ts';

export const RUNGS: readonly Path[] = ['webgpu', 'webgl2', 'canvas2d'];
export const PATH_NAMES: Readonly<Record<Path, string>> = { webgpu: 'WebGPU', webgl2: 'WebGL2', canvas2d: 'Canvas 2D' };

/** What a rung opens on a canvas: a renderer, or `null` where the rung is not offered; a throw says why it failed. */
export interface Rungs<T, C> {
  webgpu?: (canvas: C) => Promise<T | null> | T | null;
  webgl2?: (canvas: C) => Promise<T | null> | T | null;
  canvas2d: (canvas: C) => T;
}

export interface Climbed<T, C> {
  path: Path;
  opened: T;
  canvas: C;
  /** Each rung passed on the way down, and why. */
  missed: string[];
}

/** The rung an address asks for (`?gpu=webgl2`, or the older `?path=webgl2`), or `null`. */
export function askedPath(search: string): Path | null {
  const params = new URLSearchParams(search);
  for (const key of ['gpu', 'path']) {
    const asked = params.get(key);
    if (RUNGS.includes(asked as Path)) return asked as Path;
  }
  return null;
}

/**
 * Climbs down from `asked` (the top where none is) and hands back the first rung that opens. A canvas that took one
 * kind of context can take no other, so each rung is given a fresh one from `make`, and a canvas a rung did not open
 * on is removed.
 */
export async function climb<T, C extends { remove(): void }>(make: () => C, rungs: Rungs<T, C>, asked: Path | null = null): Promise<Climbed<T, C>> {
  const missed: string[] = [];
  for (const path of RUNGS.slice(Math.max(0, RUNGS.indexOf(asked ?? 'webgpu')))) {
    const open = rungs[path];
    if (!open) {
      missed.push(`${PATH_NAMES[path]}: this app has no renderer for it`);
      continue;
    }
    const canvas = make();
    try {
      const opened = await open(canvas);
      if (opened) return { path, opened, canvas, missed };
      missed.push(`${PATH_NAMES[path]}: not offered`);
    } catch (error) {
      missed.push(`${PATH_NAMES[path]}: ${(error as Error).message}`);
    }
    canvas.remove();
  }
  const canvas = make();
  return { path: 'canvas2d', opened: rungs.canvas2d(canvas), canvas, missed };
}

type Loose = any;

export interface Gpu {
  adapter: Loose;
  device: Loose;
  context: Loose;
  format: string;
  /** The adapter's vendor and architecture, as far as it says. */
  detail: string;
}

/** Opens WebGPU on a canvas, or `null` where the browser offers no adapter or device. */
export async function openGpu(canvas: HTMLCanvasElement, power: 'high-performance' | 'low-power' = 'high-performance'): Promise<Gpu | null> {
  const gpu: Loose = (navigator as Loose).gpu;
  if (!gpu) return null;
  const adapter = await gpu.requestAdapter({ powerPreference: power }).catch(() => null);
  if (!adapter) return null;
  const device = await adapter.requestDevice().catch(() => null);
  if (!device) return null;
  const context: Loose = canvas.getContext('webgpu');
  if (!context) {
    device.destroy();
    return null;
  }
  const format = gpu.getPreferredCanvasFormat();
  context.configure({ device, format, alphaMode: 'opaque' });
  const info = adapter.info ?? {};
  return { adapter, device, context, format, detail: [info.vendor, info.architecture].filter(Boolean).join(' · ') || 'an adapter' };
}

/**
 * Builds what WebGPU may refuse (shaders, pipelines) inside a validation error scope. A refusal is told later, not
 * thrown, and would leave a black canvas; here it is thrown, the device let go, and the ladder goes on down.
 */
export async function checked<T>(device: Loose, build: () => T): Promise<T> {
  device.pushErrorScope('validation');
  const built = build();
  const refused = await device.popErrorScope();
  if (refused) {
    device.destroy();
    throw new Error(refused.message);
  }
  return built;
}
