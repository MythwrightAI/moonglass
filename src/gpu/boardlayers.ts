// A board's GPU layers (decisions 0111 and 0193): canvases among its frames' HTML, every one drawn by one device. Which
// are set up, let go of and drawn is `planLayers` (core/framelayers.ts); here it is done. A layer in sight has its canvas
// configured from the device, and one that leaves gives back its surface and its pixels, so what the GPU holds is bounded
// by the window; a canvas begins with 300 by 150 of them, so one put on the board is emptied first. A zoom under way scales the pictures there are; once it has rested they are drawn again at their size, a
// slice a frame, each begun when the one before it is done and as large as the last ones say fits (core/settling.ts).
//
// It draws in the app's frame scheduler and asks for a frame only when something changed or is still to be drawn: a board
// that stands still asks for none, nor does the GPU's word that the last slice is done. The device is opened with the first layer, and opened again where it is lost.
//
// WebGPU, else the 2D canvas. WebGL2 has no device apart from a canvas's context and a browser keeps about sixteen of
// those, so it is passed over until the way 0111 recommends for it (one context, its pictures copied out) is measured.
//
//   const layers = () => boardLayers(app.frames, { report: setTrouble });
//   <FrameCanvas layers={layers} face={(frame) => <FrameLayer id={frame.id} box={box} draw={(device) => device.pass(cloth, { into: 'screen' })} />} … />

import type { FrameScheduler } from '../core/frames.ts';
import type { Picture } from '../core/framelayers.ts';
import { LAYERS, planLayers } from '../core/framelayers.ts';
import type { View2D } from '../core/navigate.ts';
import type { Due, Pace } from '../core/settling.ts';
import { paceAfter, SETTLE, sliceOf } from '../core/settling.ts';
import type { Box } from '../core/snapping.ts';
import type { AcquireAsk } from './acquire.ts';
import { acquireDevice } from './shared.ts';
import type { SharedDevice } from './shared.ts';
import type { Device } from './types.ts';

/** Draws a layer whole into its canvas, sized already: `device.pass(shader, { into: 'screen' })`, or the rung's own. */
export type LayerDraw = (device: Device, size: { width: number; height: number }) => void;

/** A layer as it is put on the board: its canvas, the frame it is in and its box there, in the board's pixels. */
export interface PutLayer {
  /** Its own on the whole board. */
  id: string;
  frame: string;
  canvas: HTMLCanvasElement;
  box: Box;
  draw: LayerDraw;
}

/** The board as it is seen: the frames drawn, the view, its room in the page's pixels and the screen's to each. */
export interface BoardSeen {
  frames: readonly { id: string; box: Box }[];
  view: View2D;
  width: number;
  height: number;
  ratio: number;
}

export interface BoardLayers {
  /**
   * Puts a layer on the board, or the same canvas again with another box or drawing, which draws nothing by itself
   * (`changed` does). What is handed back takes it away.
   */
  put(layer: PutLayer): () => void;
  /** The layer is to be drawn again: what it shows is another thing. */
  changed(id: string): void;
  look(seen: BoardSeen): void;
  /** Lets go of every surface and of the device. */
  dispose(): void;
}

export interface BoardLayersAsk {
  /** What is asked of the ladder: a power, WebGPU's features, a colour space. */
  ask?: Omit<AcquireAsk, 'force' | 'require' | 'prefer' | 'webgl2'>;
  /** Told, in a sentence, what cannot be drawn and why; null once a device is open. */
  report?: (trouble: string | null) => void;
  /** Stand-ins for a test. */
  open?: () => Promise<SharedDevice>;
  now?: () => number;
  after?: (ms: number, work: () => void) => () => void;
}

/** WebGPU where it is offered, else the 2D canvas: `?gpu=canvas2d` forces that, and WebGL2 is passed over. */
async function openDevice(ask: AcquireAsk = {}): Promise<SharedDevice> {
  try {
    return await acquireDevice({ ...ask, require: 'webgpu' });
  } catch {
    return acquireDevice({ ...ask, force: 'canvas2d' });
  }
}

/** Whether the board is seen as it was: its page drawn anew, with nothing moved. */
function sameSeen(a: BoardSeen, b: BoardSeen): boolean {
  if (a.width !== b.width || a.height !== b.height || a.ratio !== b.ratio || a.frames.length !== b.frames.length) return false;
  if (a.view.x !== b.view.x || a.view.y !== b.view.y || a.view.scale !== b.view.scale) return false;
  return a.frames.every(({ id, box }, i) => {
    const other = b.frames[i]!;
    return id === other.id && box.x === other.box.x && box.y === other.box.y && box.width === other.box.width && box.height === other.box.height;
  });
}

/** Gives back a canvas's pixels. */
const empty = (canvas: HTMLCanvasElement) => {
  canvas.width = 1;
  canvas.height = 1;
};

const later = (ms: number, work: () => void) => {
  const timer = setTimeout(work, ms);
  return () => clearTimeout(timer);
};

/** The GPU layers of one board, drawn in `frames` by one device. */
export function boardLayers(frames: FrameScheduler, { ask, report, open = () => openDevice(ask), now = () => performance.now(), after = later }: BoardLayersAsk = {}): BoardLayers {
  const put = new Map<string, PutLayer>();
  const devices = new Map<string, Device>();
  const held = new Map<string, Picture>();
  const changed = new Set<string>();
  const failed = new Set<string>();
  let shared: SharedDevice | null = null;
  let opening = false;
  let gone = false;
  let seen: BoardSeen | null = null;
  // While a zoom moves, what calls off the wait for it to rest.
  let moving: (() => void) | null = null;
  let dirty = false;
  // The slice under way, if one is; a device lost leaves it unheard.
  let slice: object | null = null;
  // Whether there is more to draw once it is done: what did not fit it, or came due meanwhile.
  let more = false;
  let pace: Pace = SETTLE.start;

  const wake = () => {
    if (gone) return;
    dirty = true;
    frames.invalidate();
  };

  const openOnce = async (): Promise<void> => {
    if (shared || opening || gone) return;
    opening = true;
    try {
      const got = await open();
      opening = false;
      if (gone) return got.dispose();
      shared = got;
      report?.(null);
      void got.lost.then(async (lost) => {
        if (gone || shared !== got) return;
        shared = null;
        slice = null;
        devices.clear();
        // Its pictures went with it; emptied here, for one that leaves sight meanwhile is held no more.
        for (const id of held.keys()) empty(put.get(id)!.canvas);
        held.clear();
        await lost.again;
        got.dispose();
        void openOnce();
      });
      wake();
    } catch (error) {
      opening = false;
      if (!gone) report?.(`The layers cannot be drawn: ${(error as Error).message}`);
    }
  };

  /** Gives a layer's surface back, and its pixels with it. */
  const letGo = (id: string) => {
    const device = devices.get(id);
    device?.size(1, 1);
    device?.unconfigure();
    held.delete(id);
  };
  const paint = (on: SharedDevice, { id, w, h }: Due) => {
    const one = put.get(id)!;
    // Held whatever comes of it, so one that fails is not tried again every frame.
    held.set(id, { w, h });
    try {
      const device = on.configure(one.canvas);
      devices.set(id, device);
      device.size(w, h);
      one.draw(device, { width: w, height: h });
      failed.delete(id);
      delete one.canvas.dataset.failed;
    } catch (error) {
      one.canvas.dataset.failed = '';
      if (!failed.has(id)) report?.(`The layer ${id} could not be drawn: ${(error as Error).message}`);
      failed.add(id);
    }
  };

  const unhear = frames.onFrame(() => {
    if (!dirty || !shared || !seen) return;
    dirty = false;
    const on = shared;
    const at = new Map(seen.frames.map((one) => [one.id, one.box]));
    const layers = [...put.values()].flatMap(({ id, frame, box }) => {
      const its = at.get(frame);
      return its ? [{ id, box: { ...box, x: its.x + box.x, y: its.y + box.y } }] : [];
    });
    const plan = planLayers({ layers, view: seen.view, width: seen.width, height: seen.height, ratio: seen.ratio, held, moving: moving !== null, changed });
    changed.clear();
    plan.gone.forEach(letGo);
    for (const one of plan.now) paint(on, one);
    if (!plan.later.length) return;
    if (slice) {
      more = true;
      return;
    }
    const { now: drawn, left } = sliceOf(plan.later, pace);
    more = left.length > 0;
    const mine = (slice = {});
    const began = now();
    for (const one of drawn) paint(on, one);
    // Timed to when the GPU has done it; the 2D canvas has drawn by the time it is asked.
    const done: Promise<unknown> = on.raw ? on.raw.device.queue.onSubmittedWorkDone() : Promise.resolve();
    const over = () => {
      if (slice !== mine) return;
      slice = null;
      pace = paceAfter(pace, drawn, now() - began);
      if (more) wake();
    };
    void done.then(over, over);
  });

  return {
    put(layer) {
      const was = put.get(layer.id);
      if (was && was.canvas !== layer.canvas) {
        devices.get(layer.id)?.dispose();
        devices.delete(layer.id);
        held.delete(layer.id);
      }
      if (was?.canvas !== layer.canvas) empty(layer.canvas);
      put.set(layer.id, layer);
      void openOnce();
      wake();
      return () => {
        if (put.get(layer.id)?.canvas !== layer.canvas) return;
        devices.get(layer.id)?.dispose();
        for (const kept of [put, devices, held, changed, failed]) kept.delete(layer.id);
      };
    },
    changed(id) {
      changed.add(id);
      wake();
    },
    look(next) {
      if (seen && sameSeen(seen, next)) return;
      if (seen && seen.view.scale !== next.view.scale) {
        moving?.();
        moving = after(LAYERS.rest, () => {
          moving = null;
          wake();
        });
      }
      seen = next;
      wake();
    },
    dispose() {
      gone = true;
      unhear();
      moving?.();
      for (const one of devices.values()) one.dispose();
      for (const kept of [put, devices, held, changed, failed]) kept.clear();
      shared?.dispose();
      shared = null;
    },
  };
}
