// An effect chain, composed from moon glass's GPU primitives and nothing else: how an app builds its own engine on
// `src/gpu` (decision 0008). Not part of the kit's API. A picture goes through exposure, a two-pass blur and a
// vignette, each a full-screen pass from one target into the next, and is fitted onto the screen.
//
// The chain is planned first, as plain data (`planOf`, tested alone), then run on whatever rung the device is on.
// The tier decides what it costs: at full every pass at the picture's size; at reduced the blur at half the size
// (a quarter of the pixels, its radius halved to match); at flat no blur at all, the cheapest that still looks right.
// Nothing moves on its own, so a still picture is drawn once and calm motion has nothing to calm.

import type { Device, Target, Texture } from '../../src/gpu/index.ts';
import type { Tier } from '../../src/core/tiers.ts';
import { blur, exposure, MOST_TAPS, present, vignette } from './shaders.ts';

export interface Params {
  /** Exposure in stops: +1 doubles every channel. */
  ev: number;
  /** The blur's standard deviation, in the picture's pixels; 0 for none. */
  blur: number;
  /** How dark the corners go, 0 to 1. */
  vignette: number;
}

export const IDENTITY: Params = { ev: 0, blur: 0, vignette: 0 };
/** Where the vignette begins and where it is whole, as a share of the way from the middle to a corner. */
export const VIGNETTE_INNER = 0.3;
export const VIGNETTE_OUTER = 1.0;

export interface PlannedPass {
  shader: 'exposure' | 'blur' | 'vignette';
  /** The share of the picture's size it draws at. */
  scale: number;
  uniforms: number[];
}

/** The passes the chain runs for these parameters at this tier, on a picture `width` by `height`. */
export function planOf(params: Params, tier: Tier, width: number, height: number): PlannedPass[] {
  const passes: PlannedPass[] = [{ shader: 'exposure', scale: 1, uniforms: [2 ** params.ev] }];
  if (params.blur > 0 && tier !== 'flat') {
    const scale = tier === 'full' ? 1 : 0.5;
    const sigma = params.blur * scale;
    const taps = Math.min(MOST_TAPS, Math.ceil(sigma * 3));
    const [w, h] = [Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale))];
    passes.push({ shader: 'blur', scale, uniforms: [1 / w, 0, sigma, taps] });
    passes.push({ shader: 'blur', scale, uniforms: [0, 1 / h, sigma, taps] });
  }
  passes.push({ shader: 'vignette', scale: 1, uniforms: [params.vignette, VIGNETTE_INNER, VIGNETTE_OUTER] });
  return passes;
}

/** Where a picture `w` by `h` sits fitted in a screen `width` by `height`, in the screen's uv: offset and scale. */
export function fitted(w: number, h: number, width: number, height: number, margin = 0.06): [number, number, number, number] {
  const k = Math.min(width / w, height / h) * (1 - margin);
  const [sx, sy] = [(w * k) / width, (h * k) / height];
  return [(1 - sx) / 2, (1 - sy) / 2, sx, sy];
}

const SHADERS = { exposure, blur, vignette };
export const CHAIN_SHADERS = [exposure, blur, vignette, present];

export interface Chain {
  /** Runs the chain on the picture and hands back the target that holds the result. */
  run(params: Params, tier: Tier): Target;
  /** Fits the last result onto the screen, on a background of `rgb` (0 to 1 each). */
  present(width: number, height: number, background: [number, number, number]): void;
  /** The last result's pixels. */
  read(): Promise<{ width: number; height: number; data: Uint8Array }>;
  /** A new picture (a video's next frame, an edited canvas). */
  source(picture: Parameters<Device['texture']>[0]): void;
  dispose(): void;
}

export function effectChain(device: Device, picture: Parameters<Device['texture']>[0]): Chain {
  let input: Texture = device.texture(picture);
  const targets = new Map<string, Target>();
  const sampler = device.sampler({ filter: 'linear', wrap: 'clamp' });
  let last: Target | null = null;
  /** Two targets of each size, taken in turn, so no pass reads what it draws into. */
  const targetOf = (w: number, h: number, turn: number): Target => {
    const key = `${w}x${h}:${turn % 2}`;
    let one = targets.get(key);
    if (!one || one.width !== w || one.height !== h) {
      one?.dispose();
      one = device.target(w, h);
      targets.set(key, one);
    }
    return one;
  };
  return {
    run(params, tier) {
      let from: Texture = input;
      let turn = 0;
      for (const step of planOf(params, tier, input.width, input.height)) {
        const w = Math.max(1, Math.round(input.width * step.scale));
        const h = Math.max(1, Math.round(input.height * step.scale));
        // The blur's two passes take their own pair at their size; the full-size passes theirs.
        const into = targetOf(w, h, turn++);
        device.pass(SHADERS[step.shader], { into, inputs: [from], uniforms: step.uniforms, sampler });
        from = into;
      }
      last = from as Target;
      return last;
    },
    present(width, height, background) {
      if (!last) return;
      device.pass(present, { into: 'screen', inputs: [last], uniforms: [...fitted(last.width, last.height, width, height), ...background, 1], sampler });
    },
    read() {
      if (!last) throw new Error('The chain has not run yet: run it before reading what it made.');
      return device.read(last);
    },
    source(next) {
      input.update(next);
    },
    dispose() {
      input.dispose();
      for (const one of targets.values()) one.dispose();
      sampler.dispose();
    },
  };
}
