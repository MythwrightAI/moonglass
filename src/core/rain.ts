// Falling rain as plain values (decision 0167), a backdrop scene's model: pure and seeded. Thin streaks fall at three
// depths at the slant of a wind that changes now and then (`Gusts`): the near ones faster, longer and clearer, the far
// ones slower and fainter. A near drop that reaches the window's foot breaks into a small splash that spreads and fades.
// Quiet, not stormy: few, thin, and soft. They pass behind what is read, veiled there.

import type { Rect } from './flow.ts';
import { clearDistance } from './flow.ts';
import { random } from './bubbles.ts';
import type { Sprite } from './weather.ts';
import { countFor, Gusts, SPRITE, veiled } from './weather.ts';

export interface RainOptions {
  /** How many, as a share of the number the viewport's area is given (1). */
  density?: number;
  /** How fast they fall, as a share (1). */
  speed?: number;
  /** The wind's mean, as the slant's run over its fall: positive to the right (0.12). */
  wind?: number;
  /** How far the wind wanders from its mean, as a slant (0.08). */
  gusts?: number;
  /** The colour it falls over; the page's background where none is given. */
  ground?: string;
  /** The page's content, which it passes behind, veiled (decision 0167). */
  keepClear?: () => readonly Rect[];
  seed?: number;
}

export type RainSettings = Required<Omit<RainOptions, 'keepClear' | 'ground'>> & Pick<RainOptions, 'keepClear' | 'ground'>;

export const RAIN_DEFAULTS: Readonly<RainSettings> = { density: 1, speed: 1, wind: 0.12, gusts: 0.08, seed: 9 };

const clamp = (value: number | undefined, low: number, high: number, fallback: number) => (Number.isFinite(value) ? Math.min(high, Math.max(low, value as number)) : fallback);

export function rainSettingsOf(options: RainOptions = {}): RainSettings {
  return {
    density: clamp(options.density, 0, 4, RAIN_DEFAULTS.density),
    speed: clamp(options.speed, 0, 5, RAIN_DEFAULTS.speed),
    wind: clamp(options.wind, -0.6, 0.6, RAIN_DEFAULTS.wind),
    gusts: clamp(options.gusts, 0, 0.4, RAIN_DEFAULTS.gusts),
    seed: Number.isFinite(options.seed) ? Math.floor(options.seed as number) : RAIN_DEFAULTS.seed,
    keepClear: options.keepClear,
    ground: options.ground,
  };
}

export const AREA_PER_DROP = 10_000;
export const MOST_DROPS = 240;
export const MOST_SPLASHES = 40;
export const RAIN_DEPTHS = [0.2, 0.5, 0.85] as const;
export const RAIN_SHARES = [0.45, 0.35, 0.2] as const;
/** A splash lasts this long, in seconds; only drops at this depth and nearer splash. */
export const SPLASH_SECONDS = 0.35;
export const SPLASH_DEPTH = 0.65;

export function dropCount(width: number, height: number, density: number, share = 1): number {
  return countFor(width, height, density, share, AREA_PER_DROP, MOST_DROPS);
}

export interface Drop {
  id: number;
  x: number;
  y: number;
  depth: number;
  /** Its streak's length, in CSS pixels. */
  length: number;
  /** How fast it falls, in CSS pixels a second. */
  fall: number;
  veil: number;
}

export interface Splash {
  x: number;
  y: number;
  /** Seconds since it broke. */
  age: number;
  /** Its widest, in CSS pixels. */
  size: number;
  depth: number;
}

/** Falling rain in a viewport: stepped, and read by the painters. */
export class RainField {
  drops: Drop[] = [];
  splashes: Splash[] = [];
  time = 0;
  width = 0;
  height = 0;
  settings: RainSettings;
  readonly gusts: Gusts;
  private next = 1;
  private rand: () => number;
  private places: readonly Rect[] = [];
  private readIn = 0;

  constructor(options: RainOptions = {}) {
    this.settings = rainSettingsOf(options);
    this.rand = random(this.settings.seed);
    this.gusts = new Gusts(this.settings.wind, this.settings.gusts, this.settings.seed);
  }

  configure(options: RainOptions): void {
    const was = this.settings;
    this.settings = rainSettingsOf(options);
    if (this.settings.seed !== was.seed) this.rand = random(this.settings.seed);
    this.gusts.set(this.settings.wind, this.settings.gusts);
    this.readIn = 0;
  }

  get scale(): number {
    return Math.max(1, Math.min(this.width, this.height));
  }

  get clear(): readonly Rect[] {
    return this.places;
  }

  target(share: number): number {
    return dropCount(this.width, this.height, this.settings.density, share);
  }

  /** The slant now: run over fall. */
  get slant(): number {
    return this.gusts.now;
  }

  resize(width: number, height: number, share = 1): void {
    const first = this.width === 0 && this.height === 0;
    this.width = width;
    this.height = height;
    this.readIn = 0;
    if (!first) return;
    this.read(Infinity);
    for (let i = 0; i < this.target(share); i += 1) insertByDepth(this.drops, this.born(true));
  }

  clearChanged(): void {
    this.readIn = 0;
  }

  /** Moves on by `dt` seconds at the pace allowed; with none asked for (reduced motion), none are left. */
  step(dt: number, pace: { speed: number; count: number }): void {
    if (!this.width || !this.height) return;
    if (pace.count <= 0) {
      this.drops = [];
      this.splashes = [];
    }
    const t = Math.min(0.1, Math.max(0, dt)) * pace.speed * this.settings.speed;
    if (t <= 0) return;
    this.time += t;
    this.read(dt);
    const slant = this.gusts.step(t);
    const foot = this.height - 2;
    const kept: Drop[] = [];
    for (const one of this.drops) {
      one.y += one.fall * t;
      one.x += one.fall * slant * t;
      one.veil = veiled(clearDistance(one.x, one.y, this.places), 2);
      if (one.y >= foot) {
        if (one.depth >= SPLASH_DEPTH && this.splashes.length < MOST_SPLASHES) this.splashes.push({ x: one.x, y: foot, age: 0, size: 3 + 6 * one.depth, depth: one.depth });
        continue;
      }
      if (one.x < -this.scale * 0.5 || one.x > this.width + this.scale * 0.5) continue;
      kept.push(one);
    }
    this.drops = kept;
    for (const one of this.splashes) one.age += t;
    this.splashes = this.splashes.filter((one) => one.age < SPLASH_SECONDS);
    const target = this.target(pace.count);
    if (this.drops.length > target) this.drops.splice(0, this.drops.length - target);
    while (this.drops.length < target) insertByDepth(this.drops, this.born(false));
  }

  private born(anywhere: boolean): Drop {
    const scale = this.scale;
    const pick = this.rand();
    const layer = RAIN_DEPTHS[pick < RAIN_SHARES[0] ? 0 : pick < RAIN_SHARES[0] + RAIN_SHARES[1] ? 1 : 2]!;
    const depth = Math.max(0, Math.min(1, layer + (this.rand() - 0.5) * 0.12));
    // Nearer, faster and longer: far off it seems to fall slowly.
    const fall = scale * (0.7 + 1.1 * depth) * (0.9 + 0.2 * this.rand());
    const one: Drop = { id: this.next++, x: 0, y: 0, depth, length: scale * (0.018 + 0.04 * depth), fall, veil: 0 };
    const slant = this.gusts.now;
    if (anywhere) {
      one.x = this.rand() * this.width;
      one.y = this.rand() * this.height;
    } else {
      // From above the top, far enough upwind that the slant brings it over the window.
      one.y = -one.length - this.rand() * scale * 0.2;
      const across = slant * this.height;
      one.x = -Math.max(0, across) + this.rand() * (this.width + Math.abs(across));
    }
    return one;
  }

  private read(dt: number): void {
    this.readIn -= dt;
    if (this.readIn > 0) return;
    this.readIn = 1;
    this.places = this.settings.keepClear?.() ?? [];
  }
}

/** Puts a thing among others kept farthest first, in its place. */
function insertByDepth<T extends { depth: number }>(list: T[], one: T): void {
  let at = list.length;
  while (at > 0 && list[at - 1]!.depth > one.depth) at -= 1;
  list.splice(at, 0, one);
}

/** How strongly a drop is drawn: faint far off, a little clearer near, veiled where it passes behind what is read. */
export const dropStrength = (one: Pick<Drop, 'depth' | 'veil'>): number => (0.16 + 0.36 * one.depth) * (1 - 0.65 * one.veil);

/** The drops as streaks along the slant and the splashes as spreading arcs, the farthest first. */
export function rainSprites(field: RainField, quality: number, into: Sprite[] = []): Sprite[] {
  const slant = field.slant;
  const norm = Math.hypot(slant, 1);
  const [dx, dy] = [slant / norm, 1 / norm];
  const drops = field.drops;
  for (let i = 1; i < drops.length; i += 1) if (drops[i]!.depth < drops[i - 1]!.depth) {
    drops.sort((a, b) => a.depth - b.depth);
    break;
  }
  const count = drops.length + field.splashes.length;
  into.length = count;
  // Each frame's sprites written over the last frame's, so a frame makes none.
  const at = (i: number) => (into[i] ??= { x: 0, y: 0, ux: 0, uy: 0, vx: 0, vy: 0, alpha: 0, kind: SPRITE.streak, soft: 0, veil: 0, turn: 0 });
  for (let i = 0; i < drops.length; i += 1) {
    const one = drops[i]!;
    const half = one.length / 2;
    const width = 0.45 + 0.6 * one.depth;
    const sprite = at(i);
    // Its middle half its length behind its head.
    sprite.x = one.x - dx * half;
    sprite.y = one.y - dy * half;
    sprite.ux = dx * half;
    sprite.uy = dy * half;
    sprite.vx = -dy * width;
    sprite.vy = dx * width;
    sprite.alpha = dropStrength(one);
    sprite.kind = SPRITE.streak;
    sprite.soft = quality >= 1 ? 0.5 : 0.35;
    sprite.veil = one.veil;
    sprite.turn = 0;
  }
  field.splashes.forEach((one, k) => {
    const grown = one.age / SPLASH_SECONDS;
    const wide = one.size * (0.4 + 0.6 * grown);
    const sprite = at(drops.length + k);
    Object.assign(sprite, { x: one.x, y: one.y, ux: wide, uy: 0, vx: 0, vy: -wide * 0.45, alpha: (1 - grown) * (0.25 + 0.35 * one.depth), kind: SPRITE.splash, soft: 0.25, veil: 0, turn: 0 });
  });
  return into;
}
