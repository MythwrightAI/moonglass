// The flowers on the 2D canvas (decisions 0015, 0176), the foot of the ladder: the same ground as the bubbles, and the same
// triangles the other rungs draw. The canvas has none of its own, so each petal is drawn by hand (`raster.ts`) into a small
// place of one sheet, only as large as it is, the sheet put up once a frame, and each copied from it to where it falls.

import { layPetals } from '../../core/flowers.ts';
import type { PetalField } from '../../core/flowers.ts';
import { PetalTriangles, VERTEX_FLOATS } from '../../core/petalmesh.ts';
import { scratchCanvas } from '../../gpu/canvas2d.ts';
import type { Canvas2dDevice } from '../../gpu/types.ts';
import { drawGround } from '../bubbles/canvas2d.ts';
import type { SceneSize } from '../scene.ts';
import type { FlowerPainter, FlowerPaintAsk } from './paint.ts';
import { drawTriangles } from './raster.ts';

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/** The box on the screen one petal is drawn in, and its place on the sheet. */
interface Placed {
  from: number;
  to: number;
  x: number;
  y: number;
  width: number;
  height: number;
  atX: number;
  atY: number;
  /** How many times as large it is drawn as it is on the sheet. */
  grain: number;
}

const SHEET_WIDTH = 1024;
/** Drawn by hand, a petal costs by the pixel: never more than one a CSS pixel and a quarter, and the soft ones coarsely. */
const MOST_RATIO = 1.25;

export function canvas2dFlowers(device: Canvas2dDevice): FlowerPainter {
  const ctx = device.raw.ctx;
  const laid = new PetalTriangles();
  let size: SceneSize | null = null;
  let ground: HTMLCanvasElement | OffscreenCanvas | null = null;
  let groundKey = '';
  let sheet: { canvas: HTMLCanvasElement | OffscreenCanvas; ctx: Ctx; image: ImageData; data: Float32Array } | null = null;

  /** Each petal's box, set side by side in rows on the sheet; how tall the sheet is. */
  const placeOn = (width: number, height: number): { placed: Placed[]; tall: number } => {
    const placed: Placed[] = [];
    let [x, y, row] = [0, 0, 0];
    for (let i = 0; i < laid.starts.length; i += 1) {
      const from = laid.starts[i]!;
      const to = laid.starts[i + 1] ?? laid.indexCount;
      let [left, top, right, foot] = [Infinity, Infinity, -Infinity, -Infinity];
      for (let k = from; k < to; k += 1) {
        const at = laid.indices[k]! * VERTEX_FLOATS;
        const [px, py] = [laid.vertices[at]!, laid.vertices[at + 1]!];
        if (px < left) left = px;
        if (px > right) right = px;
        if (py < top) top = py;
        if (py > foot) foot = py;
      }
      const [x0, y0] = [Math.max(0, Math.floor(left)), Math.max(0, Math.floor(top))];
      const grain = laid.grains[i] ?? 1;
      const wide = Math.min(SHEET_WIDTH, Math.min(Math.ceil(width / grain), Math.ceil(right)) - x0);
      const tall = Math.min(Math.ceil(height / grain), Math.ceil(foot)) - y0;
      if (wide <= 0 || tall <= 0) continue;
      if (x + wide > SHEET_WIDTH) [x, y, row] = [0, y + row, 0];
      placed.push({ from, to, x: x0, y: y0, width: wide, height: tall, atX: x, atY: y, grain });
      // A pixel between, so none is smoothed into its neighbour.
      x += wide + 1;
      row = Math.max(row, tall + 1);
    }
    return { placed, tall: y + row };
  };

  const paint = (field: PetalField, ask: FlowerPaintAsk) => {
    if (!size) return;
    const { pixelWidth: width, pixelHeight: height, ratio } = size;
    const key = `${width}x${height}:${ask.ground.join(',')}`;
    if (key !== groundKey || !ground) {
      groundKey = key;
      ground = scratchCanvas(width, height);
      drawGround(ground.getContext('2d') as Ctx, width, height, ask.ground);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.drawImage(ground, 0, 0);
    const own = Math.min(ratio, MOST_RATIO);
    const up = ratio / own;
    if (!layPetals(field, own, ask.quality, laid, true)) return;
    const { placed, tall } = placeOn(Math.ceil(width / up), Math.ceil(height / up));
    if (!placed.length) return;
    if (!sheet || sheet.image.height < tall) {
      const canvas = scratchCanvas(SHEET_WIDTH, Math.max(256, Math.ceil(tall * 1.4)));
      const on = canvas.getContext('2d', { willReadFrequently: true }) as Ctx;
      const image = on.createImageData(canvas.width, canvas.height);
      sheet = { canvas, ctx: on, image, data: new Float32Array(canvas.width * canvas.height * 4) };
    }
    const { image, data } = sheet;
    const used = SHEET_WIDTH * tall * 4;
    data.fill(0, 0, used);
    // Each kept to its own place: what is off the screen is off its box too.
    for (const one of placed) drawTriangles(laid, one.from, one.to, { data, width: SHEET_WIDTH, height: image.height }, one.atX - one.x, one.atY - one.y, { left: one.atX, top: one.atY, right: one.atX + one.width, foot: one.atY + one.height });
    const out = image.data;
    for (let i = 0; i < used; i += 4) {
      const alpha = data[i + 3]!;
      out[i + 3] = alpha * 255;
      if (alpha <= 0) continue;
      const k = 255 / alpha;
      out[i] = data[i]! * k;
      out[i + 1] = data[i + 1]! * k;
      out[i + 2] = data[i + 2]! * k;
    }
    sheet.ctx.putImageData(image, 0, 0, 0, 0, SHEET_WIDTH, tall);
    for (const one of placed) ctx.drawImage(sheet.canvas, one.atX, one.atY, one.width, one.height, one.x * up * one.grain, one.y * up * one.grain, one.width * up * one.grain, one.height * up * one.grain);
  };

  return {
    resize(next) {
      size = next;
      groundKey = '';
    },
    paint,
    async measure(field, ask) {
      const began = performance.now();
      paint(field, ask);
      ctx.getImageData(0, 0, 1, 1);
      return performance.now() - began;
    },
    dispose() {
      ground = null;
      sheet = null;
    },
  };
}
