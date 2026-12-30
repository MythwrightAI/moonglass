// Empty space as plain values (decision 0233), a backdrop scene's model: pure and seeded, as the snow's is. Few stars at
// every depth, seen from something that drifts slowly forward: each moves out from the middle of the page, the near ones
// larger, clearer and quicker, and one that passes comes in again far away, faded in. About a third lie in one faint band
// across the page, a few are slightly blue or warm, and none twinkle. A rush takes the view forward for a moment, the
// stars drawn as short lines. They are veiled where they come near what is read. With motion reduced they stand still.

import type { Rect } from './flow.ts';
import { clearDistance } from './flow.ts';
import { random } from './bubbles.ts';
import type { Sprite } from './weather.ts';
import { countFor, SPRITE, veiled } from './weather.ts';

/** What is drawn over a light ground: fainter and fewer stars, or none. */
export type OnLight = 'faint' | 'none';

export interface SpaceOptions {
  /** How many, as a share of the number the viewport's area is given (1). */
  density?: number;
  /** How fast the view drifts, as a share (1). */
  speed?: number;
  /** How quiet it is, from 0 (bright, as on a first screen) to 1 (faint and slower, behind what is read). */
  quiet?: number;
  /** Over a light ground: `none` (the default), where grey specks would look like dust, or `faint`. */
  onLight?: OnLight;
  /** The colour behind them; the page's background where none is given. */
  ground?: string;
  /** The page's content, which they are veiled near. */
  keepClear?: () => readonly Rect[];
  seed?: number;
}

export type SpaceSettings = Required<Omit<SpaceOptions, 'keepClear' | 'ground'>> & Pick<SpaceOptions, 'keepClear' | 'ground'>;

export const SPACE_DEFAULTS: Readonly<SpaceSettings> = { density: 1, speed: 1, quiet: 0, onLight: 'none', seed: 11 };

const clamp = (value: number | undefined, low: number, high: number, fallback: number) => (Number.isFinite(value) ? Math.min(high, Math.max(low, value as number)) : fallback);

export function spaceSettingsOf(options: SpaceOptions = {}): SpaceSettings {
  return {
    density: clamp(options.density, 0, 3, SPACE_DEFAULTS.density),
    speed: clamp(options.speed, 0, 3, SPACE_DEFAULTS.speed),
    quiet: clamp(options.quiet, 0, 1, SPACE_DEFAULTS.quiet),
    onLight: options.onLight === 'faint' ? 'faint' : 'none',
    seed: Number.isFinite(options.seed) ? Math.floor(options.seed as number) : SPACE_DEFAULTS.seed,
    keepClear: options.keepClear,
    ground: options.ground,
  };
}

/** The area given a star at density 1, and the most at once. */
export const AREA_PER_STAR = 8000;
export const MOST_STARS = 260;
/** The nearest a star comes, the farthest being 1. */
export const NEAR = 0.06;
export const RUSH_SECONDS = 1.7;
/** How far the drift goes in a second, in depths: bright, and quiet. */
const DRIFT = [0.009, 0.0035] as const;
/** What a rush adds to it at its middle. */
const RUSH = 0.62;
/** How much quicker a star comes in during a rush. */
const RUSH_FADE = 8;
/** How strongly a star is drawn, as a share: bright, and quiet. */
const LEVEL = [1.6, 0.5] as const;
/** How far outside what is read a star is still veiled, in CSS pixels, to nothing at twice this. */
const VEIL = 24;

export function starCount(width: number, height: number, density: number, share = 1): number {
  return countFor(width, height, density, share, AREA_PER_STAR, MOST_STARS);
}

export interface Star {
  id: number;
  /** Where it is, across and down from the middle, and how far. */
  x: number;
  y: number;
  z: number;
  size: number;
  light: number;
  /** -1 slightly blue, 1 slightly warm, 0 neither. */
  tint: number;
  band: boolean;
  age: number;
  /** Where it is drawn, its radius there, and how strongly, as last stepped. */
  sx: number;
  sy: number;
  radius: number;
  alpha: number;
  veil: number;
  /** Where its line begins in a rush. */
  tx: number;
  ty: number;
}

/** Old enough to be wholly there. */
const GROWN = 60;
const FADE_IN = 3;

export class SpaceField {
  stars: Star[] = [];
  time = 0;
  width = 0;
  height = 0;
  settings: SpaceSettings;
  /** How quiet it is now, eased towards the settings' `quiet`. */
  quiet: number;
  private next = 1;
  private rand: () => number;
  private places: readonly Rect[] = [];
  private readIn = 0;
  private rushed: number | null = null;
  private pointer = { x: 0, y: 0 };
  private view = { x: 0, y: 0 };
  private moves = true;

  constructor(options: SpaceOptions = {}) {
    this.settings = spaceSettingsOf(options);
    this.rand = random(this.settings.seed);
    this.quiet = this.settings.quiet;
  }

  configure(options: SpaceOptions): void {
    const was = this.settings;
    this.settings = spaceSettingsOf(options);
    if (this.settings.seed !== was.seed) this.rand = random(this.settings.seed);
    this.readIn = 0;
  }

  get clear(): readonly Rect[] {
    return this.places;
  }

  get rushing(): boolean {
    return this.rushed !== null;
  }

  target(share: number): number {
    return starCount(this.width, this.height, this.settings.density, share);
  }

  /** The view goes forward for a moment and comes to rest; nothing where the last step was still. */
  rush(): void {
    if (this.moves) this.rushed = 0;
  }

  /** Where a mouse is, from the middle of the page: -0.5 to 0.5 each way. */
  point(x: number, y: number): void {
    this.pointer = { x, y };
  }

  /** A new size: the stars there are spread over it, so a page turned round keeps none of its sides empty. */
  resize(width: number, height: number, share = 1): void {
    if (width === this.width && height === this.height) return;
    const [wide, tall, was] = [this.width, this.height, this.focal];
    this.width = width;
    this.height = height;
    this.readIn = 0;
    if (!wide || !tall) {
      if (!this.stars.length) this.fill(share, GROWN);
      return;
    }
    const focal = this.focal;
    this.read(Infinity);
    for (const one of this.stars) {
      one.x *= ((width / wide) * was) / focal;
      one.y *= ((height / tall) * was) / focal;
      this.project(one);
      one.tx = one.sx;
      one.ty = one.sy;
      this.shade(one);
    }
  }

  /** A rush under way is given up, its lines with it (the layer came to rest meanwhile). */
  halt(): void {
    this.rushed = null;
    for (const one of this.stars) {
      one.tx = one.sx;
      one.ty = one.sy;
    }
  }

  clearChanged(): void {
    this.readIn = 0;
  }

  /** Whether what is read has come over a star not yet veiled for it: a resting layer asks. */
  uncleared(): boolean {
    this.readIn = 0;
    this.read(0);
    return this.stars.some((one) => this.veilOf(one) > one.veil + 0.2);
  }

  /** Moves on by `dt` seconds of the page's time; at no speed (reduced motion) nothing moves and the stars stay. */
  step(dt: number, pace: { speed: number; count: number }): void {
    if (!this.width || !this.height) return;
    const real = Math.min(0.1, Math.max(0, dt));
    this.moves = pace.speed > 0;
    const t = real * pace.speed * this.settings.speed;
    this.time += t;
    this.read(real);
    if (!this.moves) {
      this.quiet = this.settings.quiet;
      this.rushed = null;
    } else this.quiet += (this.settings.quiet - this.quiet) * Math.min(1, real * 1.6);

    // A rush is timed by the page's clock, so it takes as long at every tier.
    let push = 0;
    if (this.rushed !== null) {
      this.rushed += real;
      if (this.rushed >= RUSH_SECONDS) this.rushed = null;
      else push = Math.sin((Math.PI * this.rushed) / RUSH_SECONDS) ** 2 * RUSH * Math.min(1, this.settings.speed);
    }
    const drift = DRIFT[0] + (DRIFT[1] - DRIFT[0]) * this.quiet;
    const forward = drift * t + push * real;
    if (this.moves) {
      const ease = Math.min(1, real * 1.2);
      this.view.x += (this.pointer.x - this.view.x) * ease;
      this.view.y += (this.pointer.y - this.view.y) * ease;
    }

    for (let i = 0; i < this.stars.length; i += 1) {
      let one = this.stars[i]!;
      one.z -= forward;
      // By the page's seconds, whatever the speed, and quickly in a rush, where many pass; standing still, all are there.
      one.age = this.moves ? one.age + real * (this.rushed === null ? 1 : RUSH_FADE) : GROWN;
      this.project(one);
      const out = one.sx < -40 || one.sy < -40 || one.sx > this.width + 40 || one.sy > this.height + 40;
      if (one.z <= NEAR || (out && forward > 0)) {
        one = this.stars[i] = this.born(0.55 + this.rand() * 0.45, 0);
        this.project(one);
      }
      // The line it left behind in about a tenth of a second of the rush.
      const from = push > 0.03 ? this.at(one, Math.min(1.2, one.z + push * 0.09)) : null;
      one.tx = from ? from.x : one.sx;
      one.ty = from ? from.y : one.sy;
      this.shade(one);
    }

    const target = this.target(pace.count);
    if (this.stars.length > target) this.stars.length = target;
    else if (this.stars.length < target) this.fill(pace.count, this.moves ? 0 : GROWN);
  }

  /** A star put where a check asks, at a depth, as bright as any is; its id. */
  place(x: number, y: number, z: number): number {
    const one = this.born(z, GROWN);
    const focal = this.focal;
    Object.assign(one, { x: ((x - this.width / 2) * z) / focal, y: ((y - this.height / 2) * z) / focal, size: 1.4, light: 0.9 });
    this.project(one);
    this.shade(one);
    // In the place of another, so the number stays.
    if (this.stars.length) this.stars[0] = one;
    else this.stars.push(one);
    this.stars.push(this.stars.shift()!);
    return one.id;
  }

  private get focal(): number {
    return Math.max(1, this.width, this.height) * 0.4;
  }

  private at(one: Pick<Star, 'x' | 'y'>, z: number): { x: number; y: number } {
    const focal = this.focal;
    // The mouse moves the view a very little: the near stars by some pixels, the far ones by hardly any.
    const lean = 14 * (1 - z * 0.8);
    return { x: this.width / 2 + (one.x / z) * focal - this.view.x * lean * 2, y: this.height / 2 + (one.y / z) * focal - this.view.y * lean * 2 };
  }

  private project(one: Star): void {
    const at = this.at(one, Math.max(NEAR, one.z));
    one.sx = at.x;
    one.sy = at.y;
    one.radius = one.size * (0.62 + (1 - one.z) * 0.75);
  }

  private veilOf(one: Star): number {
    let most = veiled(clearDistance(one.sx, one.sy, this.places) - VEIL, VEIL);
    // A rush's line may cross what is read with both ends outside it.
    if (one.tx !== one.sx || one.ty !== one.sy) {
      for (const share of [0.5, 1]) most = Math.max(most, veiled(clearDistance(one.sx + (one.tx - one.sx) * share, one.sy + (one.ty - one.sy) * share, this.places) - VEIL, VEIL));
    }
    return most;
  }

  private shade(one: Star): void {
    one.veil = this.places.length ? this.veilOf(one) : 0;
    const come = Math.min(1, one.age / FADE_IN) * Math.min(1, Math.max(0, (one.z - NEAR) / 0.04));
    const level = LEVEL[0] + (LEVEL[1] - LEVEL[0]) * this.quiet;
    one.alpha = Math.min(1, one.light * (0.3 + (1 - one.z) * 0.7) * come * level) * (1 - 0.9 * one.veil);
  }

  private fill(share: number, age: number): void {
    this.read(Infinity);
    const target = this.target(share);
    while (this.stars.length < target) {
      const one = this.born(NEAR * 2 + this.rand() * (1 - NEAR * 2), age);
      this.project(one);
      one.tx = one.sx;
      one.ty = one.sy;
      this.shade(one);
      this.stars.push(one);
    }
  }

  /** A star at a depth, somewhere on the page: a third of them in the band, which falls from left to right. */
  private born(z: number, age: number): Star {
    const rand = this.rand;
    const band = rand() < 0.34;
    const across = (rand() - 0.5) * this.width;
    let down = (rand() - 0.5) * this.height;
    if (band) {
      const spread = (rand() + rand() + rand() + rand() - 2) * this.height * 0.13;
      const inBand = across * Math.min(0.32, (this.height / Math.max(1, this.width)) * 0.6) + spread;
      if (Math.abs(inBand) <= this.height / 2) down = inBand;
    }
    const tint = rand();
    const focal = this.focal;
    return {
      id: this.next++,
      x: (across * z) / focal,
      y: (down * z) / focal,
      z,
      size: 0.5 + rand() ** 3 * 1.1,
      light: 0.28 + rand() ** 2 * 0.72,
      tint: tint < 0.13 ? -1 : tint > 0.9 ? 1 : 0,
      band,
      age,
      sx: 0,
      sy: 0,
      radius: 0,
      alpha: 0,
      veil: 0,
      tx: 0,
      ty: 0,
    };
  }

  private read(dt: number): void {
    this.readIn -= dt;
    if (this.readIn > 0) return;
    this.readIn = 1;
    this.places = this.settings.keepClear?.() ?? [];
  }
}

/**
 * The stars as sprites: a soft disc, or in a rush a short line. Over a light ground fewer and fainter, or none. None is
 * drawn with a radius under `least` (CSS pixels): a smaller star is drawn that large and fainter for it, so every rung
 * shows it alike (the GPU's draw nothing thinner than a pixel and a half of the canvas).
 */
export function spaceSprites(field: SpaceField, over: 'dark' | OnLight, into: Sprite[] = [], least = 0): Sprite[] {
  let count = 0;
  if (over !== 'none') {
    const faint = over === 'faint';
    for (const one of field.stars) {
      if (faint && one.id % 5 >= 3) continue;
      const radius = Math.max(one.radius, least);
      const alpha = one.alpha * (faint ? 0.45 : 1) * (one.radius / radius) ** 1.5;
      if (alpha < 0.012) continue;
      // Each frame's sprites written over the last frame's, so a frame makes none.
      const sprite = (into[count] ??= { x: 0, y: 0, ux: 0, uy: 0, vx: 0, vy: 0, alpha: 0, kind: SPRITE.disc, soft: 0, veil: 0, turn: 0 });
      const dx = one.sx - one.tx;
      const dy = one.sy - one.ty;
      const long = Math.hypot(dx, dy);
      const line = long > 2;
      sprite.x = line ? (one.sx + one.tx) / 2 : one.sx;
      sprite.y = line ? (one.sy + one.ty) / 2 : one.sy;
      sprite.ux = line ? dx / 2 : radius;
      sprite.uy = line ? dy / 2 : 0;
      sprite.vx = line ? (-dy / long) * radius : 0;
      sprite.vy = line ? (dx / long) * radius : radius;
      sprite.alpha = alpha;
      sprite.kind = line ? SPRITE.streak : SPRITE.disc;
      sprite.soft = 0.2;
      sprite.veil = one.veil;
      sprite.turn = 0;
      sprite.tint = faint ? 0 : one.tint;
      count += 1;
    }
  }
  into.length = count;
  return into;
}
