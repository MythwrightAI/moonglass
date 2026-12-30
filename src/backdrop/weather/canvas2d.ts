// The snow and the rain on the 2D canvas (decision 0167), the foot of the ladder: the same ground as the bubbles, a
// flake a soft disc (a crystal's six arms at full), a drop a thin line fainter at its tail, a splash half a ring.

import { SPRITE } from '../../core/weather.ts';
import { scratchCanvas } from '../../gpu/canvas2d.ts';
import type { Canvas2dDevice } from '../../gpu/types.ts';
import { drawGround } from '../bubbles/canvas2d.ts';
import type { SceneSize } from '../scene.ts';
import type { SpritePainter } from './paint.ts';

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/** A tinted star's ink, as the shaders mix it: below nought slightly blue, above slightly warm. */
const hueOf = (tint: number) => (tint < 0 ? 'rgb(178, 204, 255)' : 'rgb(255, 224, 190)');

export function canvas2dSprites(device: Canvas2dDevice): SpritePainter {
  const ctx = device.raw.ctx;
  let size: SceneSize | null = null;
  let ground: HTMLCanvasElement | OffscreenCanvas | null = null;
  let groundKey = '';

  const paint: SpritePainter['paint'] = (sprites, ask) => {
    if (!size) return;
    const { pixelWidth: width, pixelHeight: height, ratio } = size;
    const key = `${width}x${height}:${ask.ground.join(',')}:${ask.plain}`;
    if (key !== groundKey || !ground) {
      groundKey = key;
      ground = scratchCanvas(width, height);
      const onGround = ground.getContext('2d') as Ctx;
      if (ask.plain) {
        onGround.fillStyle = `rgb(${ask.ground.map((c) => Math.round(c * 255)).join(', ')})`;
        onGround.fillRect(0, 0, width, height);
      } else drawGround(onGround, width, height, ask.ground);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.drawImage(ground, 0, 0);
    const [r, g, b] = ask.ink.map((c) => Math.round(c * 255));
    const ink = `rgb(${r}, ${g}, ${b})`;
    ctx.fillStyle = ink;
    ctx.strokeStyle = ink;
    ctx.lineCap = 'round';
    // Streaks gathered by how strong and how wide they are, each gathering one stroke: its tail half fainter than its
    // head, so a drop fades towards its tail with no gradient made a drop.
    const streaks = new Map<string, number[]>();
    for (const one of sprites) {
      const x = one.x * ratio;
      const y = one.y * ratio;
      if (one.kind === SPRITE.streak) {
        const level = Math.max(1, Math.round(Math.min(1, one.alpha) * 12));
        const wide = Math.max(1, Math.round(Math.hypot(one.vx, one.vy) * ratio * 2));
        const [ux, uy] = [one.ux * ratio, one.uy * ratio];
        const tail = `${level}:${wide}:0:${one.tint ?? 0}`;
        const head = `${level}:${wide}:1:${one.tint ?? 0}`;
        (streaks.get(tail) ?? streaks.set(tail, []).get(tail)!).push(x - ux, y - uy, x, y);
        (streaks.get(head) ?? streaks.set(head, []).get(head)!).push(x, y, x + ux, y + uy);
        continue;
      }
      ctx.globalAlpha = Math.min(1, one.alpha);
      const reach = Math.hypot(one.ux, one.uy) * ratio;
      if (one.kind === SPRITE.splash) {
        ctx.lineWidth = Math.max(1, ratio * 0.8);
        ctx.beginPath();
        ctx.ellipse(x, y, reach * 0.85, Math.hypot(one.vx, one.vy) * ratio * 0.85, 0, Math.PI, Math.PI * 2);
        ctx.stroke();
        continue;
      }
      if (one.kind === SPRITE.flake && ask.quality >= 1) {
        ctx.lineWidth = Math.max(1, reach * 0.12);
        ctx.beginPath();
        for (let arm = 0; arm < 6; arm += 1) {
          const angle = one.turn + (arm * Math.PI) / 3;
          ctx.moveTo(x, y);
          ctx.lineTo(x + Math.cos(angle) * reach * 0.9, y + Math.sin(angle) * reach * 0.9);
        }
        ctx.stroke();
        continue;
      }
      if (one.tint) ctx.fillStyle = hueOf(one.tint);
      ctx.beginPath();
      ctx.arc(x, y, Math.max(0.6, reach), 0, Math.PI * 2);
      ctx.fill();
      if (one.tint) ctx.fillStyle = ink;
    }
    for (const [key, lines] of streaks) {
      const [level, wide, half, tint] = key.split(':').map(Number) as [number, number, number, number];
      ctx.strokeStyle = tint ? hueOf(tint) : ink;
      ctx.globalAlpha = (level / 12) * (half ? 1 : 0.4);
      ctx.lineWidth = wide / 2;
      ctx.beginPath();
      for (let i = 0; i < lines.length; i += 4) {
        ctx.moveTo(lines[i]!, lines[i + 1]!);
        ctx.lineTo(lines[i + 2]!, lines[i + 3]!);
      }
      ctx.stroke();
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
    async measure(sprites, ask) {
      const began = performance.now();
      paint(sprites, ask);
      ctx.getImageData(0, 0, 1, 1);
      return performance.now() - began;
    },
    dispose() {
      ground = null;
    },
  };
}
