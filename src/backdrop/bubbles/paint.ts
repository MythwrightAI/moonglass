// What a painter of the bubbles is: one for each rung, drawing a bubble field over its ground (decision 0010).

import type { BubbleField } from '../../core/bubbles.ts';
import type { SceneSize } from '../scene.ts';

/** What a frame is painted with. */
export interface PaintAsk {
  /** The ground's colour, 0 to 1 a channel. */
  ground: [number, number, number];
  /** Degrees the film's colours are turned round the hue circle. */
  hue: number;
  /** 1 at full, less at reduced: the painter's own detail (noise octaves, the window's frame). */
  quality: number;
}

export interface Painter {
  resize(size: SceneSize): void;
  paint(field: BubbleField, ask: PaintAsk): void;
  /** Paints, then waits for the device to have done it; the milliseconds from the first call to done. */
  measure?(field: BubbleField, ask: PaintAsk): Promise<number>;
  dispose(): void;
}

/** A CSS colour as three channels from 0 to 1, read by a 2D canvas (which says any colour as `#rrggbb` or `rgba(…)`). */
export function channelsOf(colour: string): [number, number, number] {
  const fallback: [number, number, number] = [0.043, 0.051, 0.071];
  if (typeof document === 'undefined') return fallback;
  const ctx = document.createElement('canvas').getContext('2d');
  if (!ctx) return fallback;
  ctx.fillStyle = '#0b0d12';
  ctx.fillStyle = colour;
  const said = String(ctx.fillStyle);
  const hex = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(said);
  if (hex) return [parseInt(hex[1]!, 16) / 255, parseInt(hex[2]!, 16) / 255, parseInt(hex[3]!, 16) / 255];
  const rgb = /rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/.exec(said);
  if (rgb) return [Number(rgb[1]) / 255, Number(rgb[2]) / 255, Number(rgb[3]) / 255];
  return fallback;
}
