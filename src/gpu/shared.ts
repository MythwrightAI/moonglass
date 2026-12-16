// A device acquired once, and each canvas's surface configured from it (decision 0142, amending 0008's one device per
// canvas). `acquireDevice(ask)` climbs the ladder as `acquire` does and opens the device the page's canvases share;
// `configure(canvas, { alphaMode })` gives each canvas its surface, `premultiplied` by default so a canvas among a
// page's HTML shows what lies under it, and the device's `unconfigure()` lets that surface go again as the canvas
// leaves sight, keeping what was made through it. `acquire(canvas)` is this with one canvas, configured opaque.
//
// On WebGPU every canvas is configured from one GPUDevice, so textures, targets and pipelines are made once and read
// from any canvas. WebGL2 and the 2D canvas have no device apart from a canvas's context: each configured canvas opens
// its own context on the rung the ladder chose (a browser keeps about sixteen WebGL2 contexts at once), and a texture
// made through one is that canvas's alone. How WebGL2 hands one context's pictures to many canvases is open (0111).

import type { ColorSpaceAsk } from './colorspace.ts';
import { colorSpaceFor, screenIsWide } from './colorspace.ts';
import { climbOrder, passedOver, RUNG_NAMES, reasonOf, refusalOf, shadersLacking } from './rungs.ts';
import type { Miss, Rung } from './rungs.ts';
import type { AcquireAsk } from './acquire.ts';
import { ladderAsk } from './acquire.ts';
import { CANVAS2D_CANNOT, openCanvas2d, scratchCanvas } from './canvas2d.ts';
import type { Device, Lost, WebGpuDevice } from './types.ts';
import { configureAgain } from './types.ts';
import { openWebGl2 } from './webgl2.ts';
import { openGpuDevice, webGpuCanvas, webGpuCore } from './webgpu.ts';
import type { WebGpuCore } from './webgpu.ts';

type Loose = any;
type AnyCanvas = HTMLCanvasElement | OffscreenCanvas;

export interface ConfigureAsk {
  /**
   * `premultiplied` (the default): what is drawn is blended over what lies under the canvas, its colours already
   * multiplied by their alpha. `opaque`: the canvas covers what lies under it, whatever alpha is drawn.
   */
  alphaMode?: 'premultiplied' | 'opaque';
  /** Its colour space (moonglass-174): the device's ask's where none is said, sRGB where neither says. */
  colorSpace?: ColorSpaceAsk;
}

/** A device acquired once, from which each canvas's surface is configured. */
export interface SharedDevice {
  readonly rung: Rung;
  /** `WebGPU`, `WebGL2` or `Canvas 2D`. */
  readonly name: string;
  /** Why it is on this rung: `WebGL2, since WebGPU: …`. */
  readonly reason: string;
  readonly missed: readonly Miss[];
  /** What this rung cannot do of the shared surface, in sentences (empty on the GPU rungs). */
  readonly cannot: readonly string[];
  /**
   * Resolves if the WebGPU device is lost; every canvas configured from it is lost with it, and the device is acquired
   * again. On WebGL2 and the 2D canvas each canvas's own context is lost alone, told by its device's `lost`.
   */
  readonly lost: Promise<Lost>;
  /** WebGPU's adapter, device and canvas format; nothing on the rungs whose context is the canvas's own. */
  readonly raw: { adapter: Loose; device: Loose; format: string } | null;
  /**
   * The canvas's surface configured from this device: a device for drawing into it, on this rung. A canvas configured
   * already is given back its device (configured again where it was unconfigured). Throws a sentence where the canvas
   * gives no context of this rung's kind.
   */
  configure(canvas: AnyCanvas, ask?: ConfigureAsk): Device;
  /** How many canvases are configured now (unconfigured ones not counted). */
  configured(): number;
  /** Lets go of every canvas's device and the device itself. */
  dispose(): void;
}

/** Which context a canvas holds already, where it says (a canvas that took one kind can take no other). */
function heldKind(canvas: Loose): string | null {
  return typeof canvas.mgContextKind === 'string' ? canvas.mgContextKind : null;
}

/** Remembers on the canvas which rung took it, so acquiring it again goes straight to that rung or says why not. */
function mark(canvas: Loose, rung: Rung): void {
  canvas.mgContextKind = rung;
}

/**
 * Climbs the ladder for a device a page's canvases share, with no canvas (WebGL2 and the 2D canvas are tried on a
 * scratch canvas let go at once) or with the first canvas it will configure, which must then take the rung's context
 * as `acquire`'s canvas must.
 */
export async function acquireDevice(ask: AcquireAsk = {}, first?: AnyCanvas): Promise<SharedDevice> {
  const ladder = ladderAsk(ask);
  const missed: Miss[] = passedOver(ladder);
  const held = first ? heldKind(first) : null;
  for (const rung of climbOrder(ladder)) {
    const lacking = shadersLacking(ask.shaders ?? [], rung);
    if (lacking) {
      missed.push({ rung, kind: 'no-shader', detail: lacking });
      continue;
    }
    if (held && held !== rung) {
      missed.push({ rung, kind: 'taken', detail: held });
      continue;
    }
    if (rung === 'webgpu') {
      const got = await openGpuDevice(ask.webgpu, ask.gpu === undefined ? (globalThis.navigator as Loose)?.gpu : ask.gpu);
      if ('miss' in got) {
        missed.push({ rung, ...got.miss });
        continue;
      }
      // The first canvas's context last, so a canvas that gives none is left untaken and the rung below may have it.
      if (first && !first.getContext('webgpu' as '2d')) {
        got.opened.device.destroy();
        missed.push({ rung, kind: 'no-context' });
        continue;
      }
      return sharedWebGpu(webGpuCore(got.opened), missed, reasonOf(rung, missed, ladder), ask);
    }
    const reason = reasonOf(rung, missed, ladder);
    if (first) {
      // The first canvas is opened on the rung now, and handed back by `configure`, as `acquire` always opened it.
      const alphaMode = ask.alphaMode ?? 'premultiplied';
      const space = colorSpaceFor(ask.colorSpace, screenIsWide());
      const opened = rung === 'webgl2' ? openWebGl2(first, missed, reason, contextAttributes(alphaMode, ask), alphaMode, space) : openCanvas2d(first, missed, reason, space);
      if (opened) {
        mark(first, rung);
        return sharedOwn(rung, missed, reason, ask, [first, opened]);
      }
    } else if (offered(rung)) return sharedOwn(rung, missed, reason, ask);
    missed.push({ rung, kind: 'no-context' });
  }
  throw new Error(refusalOf(missed, ladder));
}

/** Whether a rung whose context is the canvas's own opens here, tried on a scratch canvas let go at once. */
function offered(rung: 'webgl2' | 'canvas2d'): boolean {
  if (rung === 'canvas2d') return true;
  let probe: AnyCanvas;
  try {
    probe = scratchCanvas(1, 1);
  } catch {
    return false;
  }
  const gl = probe.getContext('webgl2') as WebGL2RenderingContext | null;
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  return Boolean(gl);
}

function contextAttributes(alphaMode: 'premultiplied' | 'opaque', ask: AcquireAsk): WebGLContextAttributes {
  const alpha = alphaMode === 'premultiplied';
  return { alpha, antialias: false, depth: false, stencil: false, premultipliedAlpha: alpha, ...ask.webgl2 };
}

/** The canvases configured from a device, each kept so asking again gives back its device. */
function kept(make: (canvas: AnyCanvas, ask: ConfigureAsk) => Device) {
  const devices = new Map<AnyCanvas, Device>();
  const seed = (canvas: AnyCanvas, device: Device) => {
    const letGo = device.dispose.bind(device);
    // A device let go is forgotten, so the canvas may be configured anew.
    (device as { dispose: () => void }).dispose = () => {
      devices.delete(canvas);
      letGo();
    };
    devices.set(canvas, device);
  };
  return {
    seed,
    configure(canvas: AnyCanvas, ask: ConfigureAsk = {}): Device {
      const had = devices.get(canvas);
      if (had) {
        configureAgain.get(had)?.();
        return had;
      }
      const made = make(canvas, ask);
      seed(canvas, made);
      return made;
    },
    configured: () => [...devices.values()].filter((one) => one.configured()).length,
    disposeAll() {
      for (const one of [...devices.values()]) one.dispose();
      devices.clear();
    },
  };
}

function sharedWebGpu(core: WebGpuCore, missed: Miss[], reason: string, shared: AcquireAsk = {}): SharedDevice {
  const canvases = kept((canvas, ask) => {
    const held = heldKind(canvas);
    if (held && held !== 'webgpu') throw new Error(`The canvas already holds a ${held} context, so it cannot be configured from a WebGPU device; give it a fresh canvas.`);
    const context: Loose = canvas.getContext('webgpu' as '2d');
    if (!context) throw new Error('The canvas gave no WebGPU context, so it cannot be configured from this device; give it a fresh canvas.');
    mark(canvas, 'webgpu');
    return webGpuCanvas(core, canvas, context, ask.alphaMode ?? 'premultiplied', missed, reason, undefined, colorSpaceFor(ask.colorSpace ?? shared.colorSpace, screenIsWide())) as WebGpuDevice;
  });
  return {
    rung: 'webgpu',
    name: RUNG_NAMES.webgpu,
    reason,
    missed,
    cannot: [],
    lost: core.lost,
    raw: { adapter: core.adapter, device: core.device, format: core.format },
    configure: canvases.configure,
    configured: canvases.configured,
    dispose() {
      canvases.disposeAll();
      core.dispose();
    },
  };
}

function sharedOwn(rung: 'webgl2' | 'canvas2d', missed: Miss[], reason: string, ask: AcquireAsk, first?: [AnyCanvas, Device]): SharedDevice {
  const canvases = kept((canvas, how) => {
    const held = heldKind(canvas);
    if (held && held !== rung) throw new Error(`The canvas already holds a ${held} context, so it cannot be configured on ${RUNG_NAMES[rung]}; give it a fresh canvas.`);
    const alphaMode = how.alphaMode ?? 'premultiplied';
    const space = colorSpaceFor(how.colorSpace ?? ask.colorSpace, screenIsWide());
    const opened = rung === 'webgl2' ? openWebGl2(canvas, missed, reason, contextAttributes(alphaMode, ask), alphaMode, space) : openCanvas2d(canvas, missed, reason, space);
    if (!opened) {
      throw new Error(
        rung === 'webgl2'
          ? 'The canvas gave no WebGL2 context: the browser may hold as many as it keeps at once; unconfigure canvases out of sight, or dispose them.'
          : 'The canvas gave no 2D context; give it a fresh canvas.',
      );
    }
    mark(canvas, rung);
    return opened;
  });
  if (first) canvases.seed(...first);
  return {
    rung,
    name: RUNG_NAMES[rung],
    reason,
    missed,
    cannot: rung === 'canvas2d' ? CANVAS2D_CANNOT : [],
    lost: new Promise<Lost>(() => {}),
    raw: null,
    configure: canvases.configure,
    configured: canvases.configured,
    dispose: canvases.disposeAll,
  };
}
