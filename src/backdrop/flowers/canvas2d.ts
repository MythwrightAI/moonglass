// The flowers on the 2D canvas (decisions 0015, 0166), the foot of the ladder: the same ground as the bubbles, and each
// petal a shape in its own plane (the canvas's transform carries the plane's axes, so a petal turned edge-on is a
// sliver), deeper at its base and paler at its tip, lit by the face it shows and flashing lighter as it turns edge-on,
// a faint vein along it at full; fainter far off and where it passes behind what is read; a blossom five of them round a
// golden centre.

import { petalAlpha, petalStrength, projectionOf } from '../../core/flowers.ts';
import type { PetalField } from '../../core/flowers.ts';
import { scratchCanvas } from '../../gpu/canvas2d.ts';
import type { Canvas2dDevice } from '../../gpu/types.ts';
import { drawGround } from '../bubbles/canvas2d.ts';
import type { SceneSize } from '../scene.ts';
import type { FlowerPainter, FlowerPaintAsk } from './paint.ts';

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
const LIGHT: [number, number, number] = (() => {
  const n = Math.hypot(-0.55, -0.45, 0.7);
  return [-0.55 / n, -0.45 / n, 0.7 / n];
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
      const flash = 0.26 * Math.pow(1 - Math.abs(p.nz), 4);
      const shade = 0.6 + 0.4 * Math.max(lit, 0) + 0.3 * Math.max(-lit, 0);
      const ink = (k: number, pale = 0) => one.colour.map((c) => Math.round(Math.min(1, (c + (1 - c) * pale) * k + flash) * 255)).join(', ');
      ctx.globalAlpha = petalAlpha(one) * petalStrength(one) * 0.9;
      const [ux, uy] = atLeastAPixel(p.ux, p.uy, s);
      const [vx, vy] = atLeastAPixel(p.vx, p.vy, s);
      ctx.setTransform(ux * s, uy * s, vx * s, vy * s, one.x * ratio, one.y * ratio);
      // Deeper at its base, paler at its tip.
      const fill = ctx.createLinearGradient(0, 1, 0, -1);
      fill.addColorStop(0, `rgb(${ink(shade * 0.8)})`);
      fill.addColorStop(1, `rgb(${ink(shade, 0.22)})`);
      ctx.fillStyle = fill;
      if (one.kind === 'petal') {
        petalPath(ctx);
        ctx.fill();
        if (ask.quality >= 1 && s > 6) {
          // A faint vein along its middle.
          ctx.strokeStyle = `rgba(${ink(shade * 0.7)}, 0.35)`;
          ctx.lineWidth = 1 / s;
          ctx.beginPath();
          ctx.moveTo(0, 0.85);
          ctx.lineTo(0, -0.55);
          ctx.stroke();
        }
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
