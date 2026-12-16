// The 2D canvas rung (decision 0008), the foot of the ladder, always there: textures and targets are canvases, a
// pass runs the shader's 2D form (drawImage, a CSS filter, a loop over ImageData) into the target's context, and a
// target is read back with getImageData. What it cannot do of the shared surface it says, in `cannot`.

import type { ColorSpace } from './colorspace.ts';
import { tookSpace } from './colorspace.ts';
import { cannotRun, RUNG_NAMES } from './rungs.ts';
import type { Miss } from './rungs.ts';
import type { Canvas2dDevice, Lost, PassAsk, PixelSource, SamplerAsk, Target, Texture } from './types.ts';
import { configureAgain, feedbackSaid, heldSurface, inputsSaid, notTargetSaid, sizeOf, unconfiguredSaid, uniformsOf } from './types.ts';

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
type Surface = HTMLCanvasElement | OffscreenCanvas;

interface CanvasTexture extends Texture {
  target?: true;
  surface: Surface;
  ctx: Ctx;
}

/** What the 2D canvas cannot do of the shared surface. */
export const CANVAS2D_CANNOT: readonly string[] = [
  'It runs no shaders: a pass runs the shader’s canvas2d form, a function drawing with the 2D context.',
  'A sampler cannot repeat: only its filter is kept, as image smoothing on or off.',
  'It has no compute, storage buffers or bind groups; an app needing them requires WebGL2 or WebGPU.',
];

/** A canvas of a size: an OffscreenCanvas where the browser has one, else an element no one sees. */
export function scratchCanvas(width: number, height: number): Surface {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(Math.max(1, width), Math.max(1, height));
  const made = document.createElement('canvas');
  made.width = Math.max(1, width);
  made.height = Math.max(1, height);
  return made;
}

/** Opens the 2D canvas on a canvas, or `null` where it gives no 2D context (it holds another kind). */
export function openCanvas2d(canvas: Surface, missed: Miss[], reason: string, colorSpace: ColorSpace = 'srgb'): Canvas2dDevice | null {
  const ctx = canvas.getContext('2d', { colorSpace }) as Ctx | null;
  if (!ctx) return null;
  const took = tookSpace((ctx as { getContextAttributes?: () => { colorSpace?: string } }).getContextAttributes?.().colorSpace);
  let gone = false;
  const surface = heldSurface(canvas);
  // A 2D context can be lost too (the GPU behind an accelerated canvas reset); the browser restores it itself.
  let tellLost: (lost: Lost) => void = () => {};
  const lost = new Promise<Lost>((resolve) => (tellLost = resolve));
  const onLost = () => {
    if (gone) return;
    const again = new Promise<void>((resolve) => canvas.addEventListener('contextrestored', () => resolve(), { once: true }));
    tellLost({ why: 'The 2D canvas’s context was lost; it will be acquired again once the browser restores it.', again });
  };
  canvas.addEventListener('contextlost', onLost);

  const make = (width: number, height: number, isTarget: boolean): CanvasTexture => {
    const surface = scratchCanvas(width, height);
    const one: CanvasTexture = {
      surface,
      ctx: surface.getContext('2d', { willReadFrequently: isTarget }) as Ctx,
      get width() {
        return one.surface.width;
      },
      get height() {
        return one.surface.height;
      },
      ...(isTarget ? { target: true as const } : {}),
      update(source: PixelSource) {
        const size = sizeOf(source);
        if (one.surface.width !== size.width) one.surface.width = size.width;
        if (one.surface.height !== size.height) one.surface.height = size.height;
        if (source instanceof ImageData) one.ctx.putImageData(source, 0, 0);
        else {
          one.ctx.clearRect(0, 0, size.width, size.height);
          one.ctx.drawImage(source as CanvasImageSource, 0, 0);
        }
      },
      dispose() {
        one.surface.width = 1;
        one.surface.height = 1;
      },
    };
    return one;
  };

  const device: Canvas2dDevice = {
    rung: 'canvas2d',
    name: RUNG_NAMES.canvas2d,
    reason,
    missed,
    colorSpace: took,
    canvas,
    cannot: CANVAS2D_CANNOT,
    lost,
    raw: { ctx },
    size(width, height) {
      surface.size(width, height);
    },
    texture(source) {
      const size = sizeOf(source);
      const one = make(size.width, size.height, false);
      one.update(source);
      return one;
    },
    target(width, height) {
      return make(width, height, true) as Target;
    },
    sampler(ask: SamplerAsk = {}) {
      return { ask: { filter: ask.filter ?? 'linear', wrap: ask.wrap ?? 'clamp' }, dispose: () => {} };
    },
    canvasOf(texture) {
      return (texture as CanvasTexture).surface;
    },
    pass(shader, ask: PassAsk) {
      if (!shader.canvas2d) throw new Error(cannotRun(shader, 'canvas2d'));
      const inputs = (ask.inputs ?? []) as CanvasTexture[];
      if (inputs.length !== shader.inputs) throw new Error(inputsSaid(shader, inputs.length));
      if (ask.into !== 'screen' && inputs.includes(ask.into as CanvasTexture)) throw new Error(feedbackSaid(shader));
      const into = ask.into === 'screen' ? null : (ask.into as CanvasTexture);
      if (into && !into.target) throw new Error(notTargetSaid(shader));
      if (!into && !surface.configured()) throw new Error(unconfiguredSaid(shader));
      const target = into?.ctx ?? ctx;
      const width = into?.width ?? canvas.width;
      const height = into?.height ?? canvas.height;
      target.save();
      target.setTransform(1, 0, 0, 1, 0, 0);
      target.filter = 'none';
      target.globalAlpha = 1;
      target.globalCompositeOperation = 'source-over';
      target.clearRect(0, 0, width, height);
      const smooth = (ask.sampler?.ask.filter ?? 'linear') === 'linear';
      target.imageSmoothingEnabled = smooth;
      shader.canvas2d({ ctx: target, width, height, inputs: inputs.map((one) => one.surface), u: uniformsOf(shader, ask.uniforms), smooth });
      target.restore();
    },
    async prepare(shader) {
      if (!shader.canvas2d) throw new Error(cannotRun(shader, 'canvas2d'));
    },
    async read(target) {
      const one = target as CanvasTexture;
      const image = one.ctx.getImageData(0, 0, one.width, one.height);
      return { width: one.width, height: one.height, data: new Uint8Array(image.data.buffer, image.data.byteOffset, image.data.byteLength) };
    },
    fence() {},
    inFlight: () => 0,
    configured: () => surface.configured(),
    unconfigure: () => surface.letGo(),
    dispose() {
      gone = true;
      canvas.removeEventListener('contextlost', onLost);
    },
  };
  configureAgain.set(device, () => surface.again());
  return device;
}
