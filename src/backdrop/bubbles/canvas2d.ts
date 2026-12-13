// The bubbles on the 2D canvas (decision 0010), the foot of the ladder and far cheaper: no film and no bending, but
// soft radial gradients, clear in the middle and tinted towards the rim, an iridescent rim drawn with a conic gradient
// whose colours turn slowly, the window's highlight and the small one opposite, a pop as an arc left of the rim and its
// droplets. The ground is drawn once a size into a canvas of its own and copied each frame.

import { alphaOf, backToFront, grownOf, popOf } from '../../core/bubbles.ts';
import type { BubbleField } from '../../core/bubbles.ts';
import { scratchCanvas } from '../../gpu/canvas2d.ts';
import type { Canvas2dDevice } from '../../gpu/types.ts';
import type { Shape } from '../../core/wobble.ts';
import { radiusAt } from '../../core/wobble.ts';
import type { SceneSize } from '../scene.ts';
import type { Painter, PaintAsk } from './paint.ts';

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/** The rim's colours, as a film shows them from thin to thick, round a conic gradient. */
const RIM = [
  [255, 120, 200],
  [255, 214, 120],
  [140, 255, 200],
  [110, 190, 255],
  [190, 130, 255],
  [255, 120, 200],
] as const;

/** A bubble's outline as it wobbles: sixteen points on r(θ), joined by curves through their midpoints. */
function outline(ctx: Ctx, x: number, y: number, radius: number, shape: Shape): void {
  const points: [number, number][] = [];
  for (let i = 0; i < 16; i += 1) {
    const angle = (i / 16) * Math.PI * 2;
    const r = radius * radiusAt(shape, angle);
    points.push([x + Math.cos(angle) * r, y + Math.sin(angle) * r]);
  }
  ctx.beginPath();
  const mid = (a: [number, number], b: [number, number]): [number, number] => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const start = mid(points[15]!, points[0]!);
  ctx.moveTo(start[0], start[1]);
  for (let i = 0; i < 16; i += 1) {
    const to = mid(points[i]!, points[(i + 1) % 16]!);
    ctx.quadraticCurveTo(points[i]![0], points[i]![1], to[0], to[1]);
  }
  ctx.closePath();
}

export function drawGround(ctx: Ctx, width: number, height: number, ground: readonly number[]): void {
  const [r, g, b] = ground.map((one) => Math.round(one * 255)) as [number, number, number];
  ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
  ctx.fillRect(0, 0, width, height);
  const light = ctx.createRadialGradient(width * 0.12, -height * 0.12, 0, width * 0.12, -height * 0.12, Math.max(width, height) * 0.8);
  light.addColorStop(0, 'rgba(255, 255, 255, 0.055)');
  light.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, width, height);
  const edge = ctx.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.3, width / 2, height / 2, Math.max(width, height) * 0.75);
  edge.addColorStop(0, 'rgba(0, 0, 0, 0)');
  edge.addColorStop(1, 'rgba(0, 0, 0, 0.18)');
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, width, height);
}

export function canvas2dPainter(device: Canvas2dDevice): Painter {
  const ctx = device.raw.ctx;
  let size: SceneSize | null = null;
  let ground: HTMLCanvasElement | OffscreenCanvas | null = null;
  let groundKey = '';

  const paint = (field: BubbleField, ask: PaintAsk) => {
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
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(ground, 0, 0);
    const turn = (ask.hue * Math.PI) / 180;
    for (const one of backToFront(field.bubbles)) {
      const alpha = alphaOf(one);
      if (alpha <= 0.01) continue;
      const x = one.x * ratio;
      const y = one.y * ratio;
      const radius = one.radius * ratio * (0.08 + 0.92 * grownOf(one));
      const pop = popOf(one);
      ctx.globalAlpha = alpha * (pop >= 0 ? 1 - pop : 1);
      // The body: clear in the middle, a faint cool tint gathering towards the rim.
      const body = ctx.createRadialGradient(x, y, radius * 0.2, x, y, radius);
      body.addColorStop(0, 'rgba(200, 220, 255, 0)');
      body.addColorStop(0.72, 'rgba(200, 225, 255, 0.03)');
      body.addColorStop(0.93, 'rgba(225, 235, 255, 0.11)');
      body.addColorStop(1, 'rgba(255, 255, 255, 0.2)');
      ctx.fillStyle = body;
      const shape = field.shapeOf(one);
      outline(ctx, x, y, radius, shape);
      ctx.fill();
      // The rim's colours, turning slowly with the film.
      const rim = ctx.createConicGradient(one.seed + field.time * 0.25 + turn, x, y);
      RIM.forEach(([r, g, b], i) => rim.addColorStop(i / (RIM.length - 1), `rgba(${r}, ${g}, ${b}, 0.38)`));
      ctx.strokeStyle = rim;
      ctx.lineWidth = Math.max(1, radius * 0.045);
      if (pop >= 0) {
        ctx.beginPath();
        ctx.arc(x, y, radius * 0.965, one.breakAt + pop * Math.PI, one.breakAt + Math.PI * 2 - pop * Math.PI);
      } else outline(ctx, x, y, radius * 0.965, shape);
      ctx.stroke();
      if (pop >= 0) continue;
      // The window's highlight, up and to the left, and the small one from the far side.
      const hx = x - radius * 0.42;
      const hy = y - radius * 0.46;
      const shine = ctx.createRadialGradient(hx, hy, 0, hx, hy, radius * 0.24);
      shine.addColorStop(0, 'rgba(255, 255, 255, 0.75)');
      shine.addColorStop(0.45, 'rgba(255, 255, 255, 0.25)');
      shine.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = shine;
      ctx.beginPath();
      ctx.ellipse(hx, hy, radius * 0.24, radius * 0.17, -0.7, 0, Math.PI * 2);
      ctx.fill();
      const sx = x + radius * 0.5;
      const sy = y + radius * 0.54;
      const small = ctx.createRadialGradient(sx, sy, 0, sx, sy, Math.max(1, radius * 0.07));
      small.addColorStop(0, 'rgba(255, 255, 255, 0.32)');
      small.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = small;
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(1, radius * 0.07), 0, Math.PI * 2);
      ctx.fill();
    }
    for (const drop of field.droplets) {
      const left = 1 - drop.age / drop.life;
      ctx.globalAlpha = left * left;
      ctx.fillStyle = 'rgba(240, 245, 255, 0.85)';
      ctx.beginPath();
      ctx.arc(drop.x * ratio, drop.y * ratio, drop.size * ratio * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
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
      // Reading one pixel waits for the canvas to have drawn everything before it.
      ctx.getImageData(0, 0, 1, 1);
      return performance.now() - began;
    },
    dispose() {
      ground = null;
    },
  };
}
