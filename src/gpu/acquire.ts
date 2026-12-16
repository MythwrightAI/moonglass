// The ladder (decisions 0008 and 0142): `acquire(canvas, ask)` opens a device for one canvas on the best rung the
// browser offers and the app accepts, WebGPU, then WebGL2, then the 2D canvas, and says which rung and why each above was passed. One canvas
// is enough: WebGPU's adapter and device are asked for before the canvas's context, and a rung whose context is not
// offered leaves the canvas untaken, so the next rung can still take it. A canvas that already holds a context of
// another kind is said so (`taken`), and the ladder goes on down to the rung it holds, if the app accepts it.

import type { ColorSpaceAsk } from './colorspace.ts';
import { askedRung } from './rungs.ts';
import type { LadderAsk, Rung } from './rungs.ts';
import { acquireDevice } from './shared.ts';
import type { Device, Shader } from './types.ts';
import type { WebGpuAsk } from './webgpu.ts';

type Loose = any;

export interface AcquireAsk {
  /** The rung to start from (the top where none is said). */
  prefer?: Rung;
  /** The lowest rung the app accepts; below it `acquire` throws, with every reason. */
  require?: Rung;
  /**
   * A rung forced. Where it is not given, the address's `?gpu=` (or the older `?path=`) is read from `search`; `null`
   * forces nothing and reads no address.
   */
  force?: Rung | null;
  /** The address read for a forced rung: `location.search` where there is one. */
  search?: string;
  /** The app's shaders: a rung none of them, or not all, can run on is passed, said so. */
  shaders?: readonly Shader[];
  webgpu?: WebGpuAsk;
  webgl2?: WebGLContextAttributes;
  /** Stands in for `navigator.gpu`, for tests and for a browser's own. */
  gpu?: Loose;
  /**
   * How the first canvas's surface is configured: `opaque` for `acquire`'s one canvas, `premultiplied` (the default)
   * for `acquireDevice`'s, whose WebGL2 context takes its alpha when it is opened (decision 0142).
   */
  alphaMode?: 'premultiplied' | 'opaque';
  /**
   * The colour space each canvas is drawn in (moonglass-174): `srgb` (the default), `display-p3`, or `screen` for
   * display-p3 where the screen shows that gamut. The device says the one its context took.
   */
  colorSpace?: ColorSpaceAsk;
}

/** What the ladder is asked, from what the app asked and the address. */
export function ladderAsk(ask: AcquireAsk = {}): LadderAsk {
  const search = ask.search ?? (typeof location === 'undefined' ? '' : location.search);
  const fromAddress = ask.force === undefined ? askedRung(search) : null;
  const force = ask.force ?? fromAddress;
  const key = new URLSearchParams(search).has('gpu') ? 'gpu' : 'path';
  return { prefer: ask.prefer, require: ask.require, force, forcedBy: fromAddress ? `the address (?${key}=${fromAddress})` : force ? 'the app' : undefined };
}

/**
 * A device for one canvas, configured opaque: the ladder climbed for it alone (`acquireDevice` with the canvas), and
 * its device let go with it. Canvases that share a device are configured from `acquireDevice` (decision 0142).
 */
export async function acquire(canvas: HTMLCanvasElement | OffscreenCanvas, ask: AcquireAsk = {}): Promise<Device> {
  const shared = await acquireDevice({ ...ask, alphaMode: ask.alphaMode ?? 'opaque' }, canvas);
  const device = shared.configure(canvas, { alphaMode: ask.alphaMode ?? 'opaque', ...(ask.colorSpace ? { colorSpace: ask.colorSpace } : {}) });
  const letGo = device.dispose.bind(device);
  (device as { dispose: () => void }).dispose = () => {
    letGo();
    shared.dispose();
  };
  return device;
}
