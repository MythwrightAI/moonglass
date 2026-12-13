// The flowers on the 2D canvas (decision 0015), the foot of the ladder: the same ground as the bubbles, and each petal
// a soft flat shape in its own plane (the canvas's transform carries the plane's axes, so a petal turned edge-on is a
// sliver), lit by the face it shows, a blossom five of them round a golden centre.

import { petalAlpha, projectionOf } from '../../core/flowers.ts';
import type { PetalField } from '../../core/flowers.ts';
import { scratchCanvas } from '../../gpu/canvas2d.ts';
import type { Canvas2dDevice } from '../../gpu/types.ts';
import { drawGround } from '../bubbles/canvas2d.ts';
import type { SceneSize } from '../scene.ts';
import type { FlowerPainter, FlowerPaintAsk } from './paint.ts';

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
const LIGHT: [number, number, number] = (() => {
  const n = Math.hypot(-0.35, -0.6, 0.72);
  return [-0.35 / n, -0.6 / n, 0.72 / n];
})();

/** A petal in its own unit space: its base at (0, 1), its tip at (0, −1), widest past the middle, a notch at the tip. */
function petalPath(ctx: Ctx): void {
  ctx.beginPath();
  ctx.moveTo(0, 1);
  ctx.bezierCurveTo(0.62, 0.55, 0.6, -0.75, 0.08, -0.98);
  ctx.lineTo(0, -0.9);
  ctx.lineTo(-0.08, -0.98);
  ctx.bezierCurveTo(-0.6, -0.75, -0.62, 0.55, 0, 1);
  ctx.closePath();
}

/** An axis made at least a pixel long on the screen, so an edge-on petal is a hairline. */
function atLeastAPixel(x: number, y: number, size: number): [number, number] {
  const length = Math.hypot(x, y);
  const wanted = Math.max(1 / size, length);
  return length > 1e-9 ? [(x / length) * wanted, (y / length) * wanted] : [wanted, 0];
}

export function canvas2dFlowers(device: Canvas2dDevice): FlowerPainter {
  const ctx = device.raw.ctx;
  let size: SceneSize | null = null;
  let ground: HTMLCanvasElement | OffscreenCanvas | null = null;
  let groundKey = '';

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
    for (const one of [...field.petals].sort((a, b) => a.depth - b.depth)) {
      const p = projectionOf(one.orientation);
      const s = one.size * ratio;
      const facing = Math.sign(p.nz || 1);
      const lit = (p.nx * LIGHT[0] + p.ny * LIGHT[1] + p.nz * LIGHT[2]) * facing;
      const shade = 0.62 + 0.38 * Math.max(lit, 0) + 0.3 * Math.max(-lit, 0);
      const [r, g, b] = one.colour.map((c) => Math.round(Math.min(1, c * shade) * 255)) as [number, number, number];
      ctx.globalAlpha = petalAlpha(one) * 0.92;
      const [ux, uy] = atLeastAPixel(p.ux, p.uy, s);
      const [vx, vy] = atLeastAPixel(p.vx, p.vy, s);
      ctx.setTransform(ux * s, uy * s, vx * s, vy * s, one.x * ratio, one.y * ratio);
      const fill = ctx.createLinearGradient(0, 1, 0, -1);
      fill.addColorStop(0, `rgb(${Math.round(r * 0.85)}, ${Math.round(g * 0.85)}, ${Math.round(b * 0.85)})`);
      fill.addColorStop(1, `rgb(${r}, ${g}, ${b})`);
      ctx.fillStyle = fill;
      if (one.kind === 'petal') {
        petalPath(ctx);
        ctx.fill();
        continue;
      }
      const reach = 0.4 + 0.6 * one.open;
      for (let i = 0; i < 5; i += 1) {
        ctx.save();
        ctx.rotate((i / 5) * Math.PI * 2 + one.seed);
        ctx.translate(0, -reach * 0.5);
        ctx.scale(reach * 0.5, reach * 0.5);
        petalPath(ctx);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = 'rgb(240, 196, 80)';
      ctx.beginPath();
      ctx.arc(0, 0, 0.14, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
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
    },
  };
}
