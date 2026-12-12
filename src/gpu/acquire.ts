// The ladder (decision 0008): `acquire(canvas, ask)` opens a device on the best rung the browser offers and the app
// accepts, WebGPU, then WebGL2, then the 2D canvas, and says which rung and why each above was passed. One canvas
// is enough: WebGPU's adapter and device are asked for before the canvas's context, and a rung whose context is not
// offered leaves the canvas untaken, so the next rung can still take it. A canvas that already holds a context of
// another kind is said so (`taken`), and the ladder goes on down to the rung it holds, if the app accepts it.

import { askedRung, climbOrder, passedOver, reasonOf, refusalOf, shadersLacking } from './rungs.ts';
import type { LadderAsk, Miss, Rung } from './rungs.ts';
import { openCanvas2d } from './canvas2d.ts';
import type { Device, Shader } from './types.ts';
import { openWebGl2 } from './webgl2.ts';
import type { WebGpuAsk } from './webgpu.ts';
import { openWebGpu } from './webgpu.ts';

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
}

/** What the ladder is asked, from what the app asked and the address. */
export function ladderAsk(ask: AcquireAsk = {}): LadderAsk {
  const search = ask.search ?? (typeof location === 'undefined' ? '' : location.search);
  const fromAddress = ask.force === undefined ? askedRung(search) : null;
  const force = ask.force ?? fromAddress;
  const key = new URLSearchParams(search).has('gpu') ? 'gpu' : 'path';
  return { prefer: ask.prefer, require: ask.require, force, forcedBy: fromAddress ? `the address (?${key}=${fromAddress})` : force ? 'the app' : undefined };
}

/** Which context a canvas holds already, where it says (a canvas that took one kind can take no other). */
function heldKind(canvas: Loose): string | null {
  return typeof canvas.mgContextKind === 'string' ? canvas.mgContextKind : null;
}

export async function acquire(canvas: HTMLCanvasElement | OffscreenCanvas, ask: AcquireAsk = {}): Promise<Device> {
  const ladder = ladderAsk(ask);
  const missed: Miss[] = passedOver(ladder);
  const reason = (rung: Rung) => reasonOf(rung, missed, ladder);
  const held = heldKind(canvas);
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
      const got = await openWebGpu(canvas, missed, () => reason('webgpu'), ask.webgpu, ask.gpu === undefined ? (globalThis.navigator as Loose)?.gpu : ask.gpu);
      if ('opened' in got) return mark(canvas, got.opened);
      missed.push({ rung, ...got.miss });
    } else if (rung === 'webgl2') {
      const opened = openWebGl2(canvas, missed, reason('webgl2'), ask.webgl2);
      if (opened) return mark(canvas, opened);
      missed.push({ rung, kind: 'no-context' });
    } else {
      const opened = openCanvas2d(canvas, missed, reason('canvas2d'));
      if (opened) return mark(canvas, opened);
      missed.push({ rung, kind: 'no-context' });
    }
  }
  throw new Error(refusalOf(missed, ladder));
}

/** Remembers on the canvas which rung took it, so acquiring it again goes straight to that rung or says why not. */
function mark<D extends Device>(canvas: Loose, device: D): D {
  canvas.mgContextKind = device.rung;
  return device;
}
