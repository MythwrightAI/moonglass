// Falling snow as plain values (decision 0167), a backdrop scene's model: pure and seeded, as the bubbles' and the
// petals' are. Flakes of a few sizes fall at three depths (the far ones smaller, slower, fainter), each swaying as it
// drifts on a slow wind that changes now and then (`Gusts`), turning as it falls. The nearest are a little soft, as if
// near the eye's focus; at the reduced tier none are. They pass behind what is read, veiled there (fainter and softer),
// so none gathers at its edge. They come in at the top (and the upwind side) and fall out of the frame.

import type { Rect } from './flow.ts';
import { clearDistance } from './flow.ts';
import { random } from './bubbles.ts';
import type { Readout } from './inspect.ts';
import type { Sprite } from './weather.ts';
import { countFor, Gusts, SPRITE, veiled } from './weather.ts';

export interface SnowOptions {
  /** How many, as a share of the number the viewport's area is given (1). */
  density?: number;
  /** How fast they fall and drift, as a share (1). */
  speed?: number;
  /** The wind's mean, in shorter sides a second: positive to the right (0.02). */
  wind?: number;
  /** How far the wind wanders from its mean, in shorter sides a second (0.04). */
  gusts?: number;
  /** The colour they fall over; the page's background where none is given. */
  ground?: string;
  /** The page's content, which they pass behind, veiled (decision 0167). */
  keepClear?: () => readonly Rect[];
  seed?: number;
}

export type SnowSettings = Required<Omit<SnowOptions, 'keepClear' | 'ground'>> & Pick<SnowOptions, 'keepClear' | 'ground'>;

export const SNOW_DEFAULTS: Readonly<SnowSettings> = { density: 1, speed: 1, wind: 0.02, gusts: 0.04, seed: 5 };

const clamp = (value: number | undefined, low: number, high: number, fallback: number) => (Number.isFinite(value) ? Math.min(high, Math.max(low, value as number)) : fallback);

export function snowSettingsOf(options: SnowOptions = {}): SnowSettings {
  return {
    density: clamp(options.density, 0, 4, SNOW_DEFAULTS.density),
    speed: clamp(options.speed, 0, 5, SNOW_DEFAULTS.speed),
    wind: clamp(options.wind, -0.3, 0.3, SNOW_DEFAULTS.wind),
    gusts: clamp(options.gusts, 0, 0.3, SNOW_DEFAULTS.gusts),
    seed: Number.isFinite(options.seed) ? Math.floor(options.seed as number) : SNOW_DEFAULTS.seed,
    keepClear: options.keepClear,
    ground: options.ground,
  };
}

/** The area given a flake at density 1, and the most at once. */
export const AREA_PER_FLAKE = 13_000;
export const MOST_FLAKES = 200;
/** The depths they fall at, far to near, and the share at each. */
export const SNOW_DEPTHS = [0.18, 0.5, 0.88] as const;
export const SNOW_SHARES = [0.45, 0.35, 0.2] as const;
/** At this depth and nearer a flake is drawn as a six-armed crystal and a little soft, at full. */
export const CRYSTAL_DEPTH = 0.75;

export function flakeCount(width: number, height: number, density: number, share = 1): number {
  return countFor(width, height, density, share, AREA_PER_FLAKE, MOST_FLAKES);
}

export interface Flake {
  id: number;
  x: number;
  y: number;
  /** Its radius, in CSS pixels. */
  size: number;
  depth: number;
  /** Its turn, radians, and how fast it turns, radians a second. */
  turn: number;
  spin: number;
  /** Where in its sway it is, and how wide it sways, in CSS pixels a second. */
  phase: number;
  sway: number;
  /** How much it is veiled now, passing behind what is read. */
  veil: number;
  vx: number;
  vy: number;
  age: number;
}

/** Falling snow in a viewport: stepped, and read by the painters. */
export class SnowField {
  flakes: Flake[] = [];
  time = 0;
  width = 0;
  height = 0;
  settings: SnowSettings;
  readonly gusts: Gusts;
  private next = 1;
  private rand: () => number;
  private spawnIn = 0;
  private places: readonly Rect[] = [];
  private readIn = 0;

  constructor(options: SnowOptions = {}) {
    this.settings = snowSettingsOf(options);
    this.rand = random(this.settings.seed);
    this.gusts = new Gusts(this.settings.wind, this.settings.gusts, this.settings.seed);
  }

  configure(options: SnowOptions): void {
    const was = this.settings;
    this.settings = snowSettingsOf(options);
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
    return flakeCount(this.width, this.height, this.settings.density, share);
  }

  /** The viewport, in CSS pixels; the first size scatters some already on their way down. */
  resize(width: number, height: number, share = 1): void {
    const first = this.width === 0 && this.height === 0;
    this.width = width;
    this.height = height;
    this.readIn = 0;
    if (!first) return;
    this.read(Infinity);
    for (let i = 0; i < Math.ceil(this.target(share) * 0.8); i += 1) insertByDepth(this.flakes, this.born(true));
  }

  clearChanged(): void {
    this.readIn = 0;
  }

  /** Moves on by `dt` seconds of the page's time at the pace allowed; with none asked for (reduced motion), none are left. */
  step(dt: number, pace: { speed: number; count: number }): void {
    if (!this.width || !this.height) return;
    if (pace.count <= 0) this.flakes = [];
    const t = Math.min(0.1, Math.max(0, dt)) * pace.speed * this.settings.speed;
    if (t <= 0) return;
    this.time += t;
    this.read(dt);
    const scale = this.scale;
    const wind = this.gusts.step(t) * scale;
    for (const one of this.flakes) {
      one.age += t;
      // Nearer, faster: a flake far off seems to fall slowly; the wind carries the near ones more.
      const fall = scale * (0.025 + 0.045 * one.depth);
      one.vx = wind * (0.5 + 0.7 * one.depth) + Math.sin(this.time * (0.8 + one.depth * 0.6) + one.phase) * one.sway;
      one.vy = fall;
      one.x += one.vx * t;
      one.y += one.vy * t;
      one.turn += one.spin * t;
      one.veil = veiled(clearDistance(one.x, one.y, this.places), one.size);
    }
    this.flakes = this.flakes.filter((one) => one.y < this.height + one.size * 3 && one.x > -scale * 0.3 && one.x < this.width + scale * 0.3);
    this.spawn(t, pace.count);
  }

  private spawn(t: number, share: number): void {
    const target = this.target(share);
    if (this.flakes.length > target) this.flakes.splice(0, this.flakes.length - target);
    this.spawnIn -= t;
    while (this.spawnIn <= 0 && this.flakes.length < target) {
      insertByDepth(this.flakes, this.born(false));
      // Enough come to keep the number: a flake takes about the height over its fall to cross.
      this.spawnIn += (0.3 + this.rand() * 0.5) * (30 / Math.max(10, target));
    }
    if (this.spawnIn <= 0) this.spawnIn = 0.2;
  }

  /** A flake put where a check or a demo asks (`size` its radius); its id. */
  place(x: number, y: number, size: number): number {
    const one = this.born(true);
    Object.assign(one, { x, y, size, depth: SNOW_DEPTHS[2] });
    insertByDepth(this.flakes, one);
    return one.id;
  }

  private born(anywhere: boolean): Flake {
    const scale = this.scale;
    const pick = this.rand();
    const layer = SNOW_DEPTHS[pick < SNOW_SHARES[0] ? 0 : pick < SNOW_SHARES[0] + SNOW_SHARES[1] ? 1 : 2]!;
    const depth = Math.max(0, Math.min(1, layer + (this.rand() - 0.5) * 0.12));
    const size = scale * (0.0022 + 0.0028 * this.rand()) * (0.6 + 1.6 * depth);
    const one: Flake = { id: this.next++, x: 0, y: 0, size, depth, turn: this.rand() * Math.PI * 2, spin: (this.rand() - 0.5) * 1.2, phase: this.rand() * Math.PI * 2, sway: scale * (0.006 + 0.01 * this.rand()), veil: 0, vx: 0, vy: 0, age: 0 };
    if (anywhere) {
      one.x = this.rand() * this.width;
      one.y = this.rand() * this.height;
    } else if (Math.abs(this.gusts.now) > 0.01 && this.rand() < Math.min(0.4, Math.abs(this.gusts.now) * 6)) {
      one.x = this.gusts.now > 0 ? -size * 2 : this.width + size * 2;
      one.y = this.rand() * this.height * 0.6;
    } else {
      one.x = this.rand() * this.width;
      one.y = -size * 2;
    }
    one.veil = veiled(clearDistance(one.x, one.y, this.places), one.size);
    return one;
  }

  private read(dt: number): void {
    this.readIn -= dt;
    if (this.readIn > 0) return;
    this.readIn = 1;
    this.places = this.settings.keepClear?.() ?? [];
  }
}

/** Puts a flake among the others, kept farthest first, in its place. */
function insertByDepth(list: Flake[], one: Flake): void {
  let at = list.length;
  while (at > 0 && list[at - 1]!.depth > one.depth) at -= 1;
  list.splice(at, 0, one);
}

/** How strongly a flake is drawn: fainter far off, and veiled where it passes behind what is read. */
export const flakeStrength = (one: Pick<Flake, 'depth' | 'veil'>): number => (0.35 + 0.65 * one.depth) * (1 - 0.65 * one.veil);

/**
 * The flakes as sprites, the farthest first: a soft disc far off, a six-armed crystal near at full; the nearest a little
 * soft at full (`soft` read only there), softer where veiled.
 */
export function snowSprites(field: SnowField, quality: number, into: Sprite[] = []): Sprite[] {
  // The flakes are kept farthest first as they are born; a sort a frame only where that has slipped.
  const flakes = field.flakes;
  for (let i = 1; i < flakes.length; i += 1) if (flakes[i]!.depth < flakes[i - 1]!.depth) {
    flakes.sort((a, b) => a.depth - b.depth);
    break;
  }
  into.length = flakes.length;
  for (let i = 0; i < flakes.length; i += 1) {
    const one = flakes[i]!;
    const crystal = quality >= 1 && one.depth >= CRYSTAL_DEPTH && one.size >= 2.5;
    const reach = crystal ? one.size * 1.6 : one.size;
    const blur = quality >= 1 ? Math.max(0, one.depth - 0.8) * 1.2 : 0;
    const cos = Math.cos(one.turn) * reach;
    const sin = Math.sin(one.turn) * reach;
    // Each frame's sprites written over the last frame's, so a frame makes none.
    const sprite = (into[i] ??= { x: 0, y: 0, ux: 0, uy: 0, vx: 0, vy: 0, alpha: 0, kind: SPRITE.disc, soft: 0, veil: 0, turn: 0 });
    sprite.x = one.x;
    sprite.y = one.y;
    sprite.ux = cos;
    sprite.uy = sin;
    sprite.vx = -sin;
    sprite.vy = cos;
    sprite.alpha = flakeStrength(one);
    sprite.kind = crystal ? SPRITE.flake : SPRITE.disc;
    sprite.soft = 0.25 + blur + 0.3 * one.veil;
    sprite.veil = one.veil;
    sprite.turn = one.turn;
  }
  return into;
}

/** A flake's readout for the inspector (decision 0016): its size, depth, fall and drift, and how far down it has come. */
export function flakeReadout(one: Flake, height: number): Readout {
  const descent = Math.min(1, Math.max(0, one.y / Math.max(1, height)));
  return {
    id: one.id,
    x: one.x,
    y: one.y,
    reach: Math.max(one.size * 1.6, 4),
    kind: 'FLAKE',
    fields: [
      ['size', `${(one.size * 2).toFixed(1)} px`],
      ['depth', one.depth.toFixed(2)],
      ['turn', `${((one.spin * 180) / Math.PI).toFixed(0)}°/s`],
      ['fall', `${one.vy.toFixed(1)} px/s`],
      ['drift', `${one.vx.toFixed(1)} px/s`],
      ['age', `${one.age.toFixed(1)} s`],
    ],
    bar: { name: 'descent', share: descent, said: `${(descent * 100).toFixed(0)}%` },
  };
}
