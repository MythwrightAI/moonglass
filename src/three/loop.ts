// What three's WebGPURenderer needs done so that a paused scene asks for no frames, written without importing three
// so it can be tested alone.
//
// three's WebGPURenderer runs a requestAnimationFrame loop of its own, begun by `init()` and begun again by every
// `render()`, and never ended: a paused scene with nobody touching it asks for sixty frames a second. The loop is a
// private member (`_animation`) with no switch to turn it off, so it is stopped and kept from starting again. What
// it did each frame must then be done for every frame drawn: the node frame moved on (`_nodes.nodeFrame.update()`)
// and `info.frame` set from it. Without that, post-processing (a bloom pass) draws black, silently.

import type { Tier } from '../core/tiers.ts';

interface Looped {
  _animation?: { stop(): void; start(): void };
  _nodes?: { nodeFrame: { update(): void; frameId: number } };
  info: { frame?: number };
  backend?: { isWebGPUBackend?: boolean };
}

/** Stops three's own frame loop and keeps it from starting again; whether there was one to stop. */
export function stopOwnLoop(renderer: object): boolean {
  const loop = (renderer as Looped)._animation;
  if (!loop) return false;
  loop.stop();
  loop.start = () => {};
  return true;
}

/** Does, for one frame drawn, the bookkeeping three's own loop did for each frame. */
export function frameBookkeeping(renderer: object): void {
  const inner = renderer as Looped;
  if (!inner._nodes) return;
  inner._nodes.nodeFrame.update();
  inner.info.frame = inner._nodes.nodeFrame.frameId;
}

/** The path three's renderer took. */
export function backendOf(renderer: object): 'webgpu' | 'webgl2' {
  return (renderer as Looped).backend?.isWebGPUBackend ? 'webgpu' : 'webgl2';
}

/** What a tier costs a three.js scene: antialiasing (fixed when the renderer is made), shadows, pixels and post. */
export interface ThreeLook {
  antialias: boolean;
  shadows: boolean;
  /** The pixel ratio drawn at, from the screen's. */
  ratio: (screen: number) => number;
  bloom: boolean;
}

export const THREE_LOOKS: Readonly<Record<Tier, ThreeLook>> = {
  full: { antialias: true, shadows: true, ratio: (screen) => Math.min(2, screen), bloom: true },
  reduced: { antialias: true, shadows: false, ratio: () => 1, bloom: false },
  flat: { antialias: false, shadows: false, ratio: (screen) => Math.min(1, screen) * 0.75, bloom: false },
};

/** Frames drawn after a renderer is made, while three compiles its materials and passes behind the first ones. */
export const WARM_UP_FRAMES = 12;
