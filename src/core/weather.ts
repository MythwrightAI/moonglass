// What the snow and rain backdrops share (decision 0167), pure: a wind that changes now and then, the ink they are drawn
// in (light over a dark ground, darker over a light one), how much a thing is veiled where it passes behind what is
// read, and the sprites the painters draw: each a quad of its own shape, one layout for every rung.

import { random } from './bubbles.ts';

/** A wind that changes now and then: it eases towards a new strength every few seconds, about its mean. */
export class Gusts {
  now: number;
  private toward: number;
  private nextIn = 0;
  private readonly rand: () => number;
  private mean: number;
  private spread: number;

  constructor(mean: number, spread: number, seed: number) {
    this.mean = mean;
    this.spread = spread;
    this.rand = random(seed * 7 + 3);
    this.now = mean;
    this.toward = mean;
  }

  /** A new mean and spread, the strength now kept. */
  set(mean: number, spread: number): void {
    this.mean = mean;
    this.spread = spread;
    this.nextIn = 0;
  }

  /** Moves on by `t` seconds of the scene's time: a new strength to ease to every 5 to 11 seconds. */
  step(t: number): number {
    this.nextIn -= t;
    if (this.nextIn <= 0) {
      this.nextIn = 5 + this.rand() * 6;
      this.toward = this.mean + (this.rand() * 2 - 1) * this.spread;
    }
    this.now += (this.toward - this.now) * Math.min(1, t * 0.35);
    return this.now;
  }
}

/** A colour's lightness, 0 to 1 (Rec. 709 weights), its channels 0 to 255 or 0 to 1. */
export function lightnessOf(rgb: readonly [number, number, number]): number {
  const scale = Math.max(...rgb) > 1 ? 255 : 1;
  return (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / scale;
}

/** The ink snow or rain is drawn in over a ground: light over a dark ground, a deep slate over a light one (0 to 1). */
export function inkOver(ground: readonly [number, number, number]): [number, number, number] {
  return lightnessOf(ground) < 0.5 ? [0.92, 0.95, 1] : [0.28, 0.33, 0.42];
}

/** How much a thing is veiled where it passes behind what is read, 0 to 1, by how far inside it it is (`d`, negative). */
export function veiled(d: number, size: number): number {
  if (!Number.isFinite(d)) return 0;
  const t = Math.min(1, Math.max(0, (size - d) / (2 * Math.max(1, size))));
  return t * t * (3 - 2 * t);
}

/** The shapes a sprite is drawn as. */
export const SPRITE = { disc: 0, flake: 1, streak: 2, splash: 3 } as const;
export type SpriteKind = (typeof SPRITE)[keyof typeof SPRITE];

/**
 * A sprite as the painters take it, 12 floats: `(x, y, ux, uy)` its middle and half its first axis, `(vx, vy, alpha,
 * kind)` half its second axis, how strongly it is drawn and its shape, `(soft, veil, turn, tint)` how soft its edge is
 * in its own units, how much it is veiled, a flake's turn and a star's tint (-1 slightly blue, 1 slightly warm). Axes
 * are in canvas pixels.
 */
export const SPRITE_FLOATS = 12;

export interface Sprite {
  x: number;
  y: number;
  ux: number;
  uy: number;
  vx: number;
  vy: number;
  alpha: number;
  kind: SpriteKind;
  soft: number;
  veil: number;
  turn: number;
  tint?: number;
}

/** Sprites packed for the painters, scaled to canvas pixels by `ratio`; how many fitted. */
export function packSprites(sprites: readonly Sprite[], ratio: number, into: Float32Array): number {
  let count = 0;
  for (const one of sprites) {
    const at = count * SPRITE_FLOATS;
    if (at + SPRITE_FLOATS > into.length) break;
    into.set([one.x * ratio, one.y * ratio, one.ux * ratio, one.uy * ratio, one.vx * ratio, one.vy * ratio, one.alpha, one.kind, one.soft, one.veil, one.turn, one.tint ?? 0], at);
    count += 1;
  }
  return count;
}

/** How many things a viewport is given: one an `area` of CSS pixels at density 1, at least `least`, at most `most`. */
export function countFor(width: number, height: number, density: number, share: number, area: number, most: number, least = 3): number {
  if (density <= 0 || share <= 0 || width <= 0 || height <= 0) return 0;
  return Math.max(least, Math.min(most, Math.round(((width * height) / area) * density * share)));
}
