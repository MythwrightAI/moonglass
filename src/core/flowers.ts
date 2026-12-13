// Falling petals and blossoms as plain values (decision 0015), the second backdrop scene's model: pure and seeded, as
// the bubbles' is. Each petal or blossom drifts on the same curl flow round the page's content (`flow.ts`), falls
// gently, is pushed by the wind, and tumbles in three dimensions (an orientation kept as a unit quaternion, turned by
// an angular velocity that wanders); a blossom opens slowly as it drifts. They come in at the top (and the upwind
// side) and fall out of the frame. The painters draw each in its own plane, projected: a petal seen edge-on is a sliver.

import type { Rect } from './flow.ts';
import { clearDistance, flowAround } from './flow.ts';
import type { Escape } from './evict.ts';
import { EVICT, evictStep, heldOut } from './evict.ts';
import { Regions } from './regions.ts';
import { random } from './bubbles.ts';

export type Palette = 'cherry' | 'autumn' | 'wildflower';
export const PALETTES: Readonly<Record<Palette, readonly (readonly [number, number, number])[]>> = {
  // Pale pinks and whites, as cherry blossom falls.
  cherry: [
    [1.0, 0.86, 0.9],
    [0.98, 0.76, 0.84],
    [1.0, 0.93, 0.95],
    [0.96, 0.7, 0.8],
    [1.0, 0.97, 0.97],
  ],
  // Leaf colours: amber, rust, gold, a deep red.
  autumn: [
    [0.93, 0.55, 0.18],
    [0.78, 0.3, 0.12],
    [0.96, 0.74, 0.24],
    [0.62, 0.17, 0.12],
    [0.86, 0.45, 0.2],
  ],
  // A meadow's: violet, buttercup, cornflower, white, a soft pink.
  wildflower: [
    [0.62, 0.45, 0.88],
    [0.98, 0.85, 0.3],
    [0.42, 0.58, 0.95],
    [0.97, 0.96, 0.92],
    [0.95, 0.6, 0.75],
  ],
};

export interface FlowersOptions {
  /** Which colours: cherry blossom (the default), autumn leaves, or wildflowers. */
  palette?: Palette;
  /** How many, as a share of the number the viewport's area is given (1). */
  density?: number;
  /** How fast they drift and tumble, as a share (1). */
  speed?: number;
  /** A steady wind across, in shorter sides a second at speed 1: positive to the right (0.04). */
  wind?: number;
  /** How often one is a whole blossom rather than a petal, 0 to 1 (0.12). */
  blossoms?: number;
  /** The colour they fall over; the page's background where none is given. */
  ground?: string;
  /** The page's content, which they drift round and never cross (decision 0012). */
  keepClear?: () => readonly Rect[];
  /** How far outside the content a petal keeps, in pixels (18). */
  clearMargin?: number;
  seed?: number;
}

export type FlowersSettings = Required<Omit<FlowersOptions, 'keepClear' | 'ground'>> & Pick<FlowersOptions, 'keepClear' | 'ground'>;

export const FLOWERS_DEFAULTS: Readonly<FlowersSettings> = { palette: 'cherry', density: 1, speed: 1, wind: 0.04, blossoms: 0.12, clearMargin: 18, seed: 11 };

export function flowersSettingsOf(options: FlowersOptions = {}): FlowersSettings {
  const clamp = (value: number | undefined, low: number, high: number, fallback: number) =>
    Number.isFinite(value) ? Math.min(high, Math.max(low, value as number)) : fallback;
  return {
    palette: options.palette && options.palette in PALETTES ? options.palette : FLOWERS_DEFAULTS.palette,
    density: clamp(options.density, 0, 4, FLOWERS_DEFAULTS.density),
    speed: clamp(options.speed, 0, 5, FLOWERS_DEFAULTS.speed),
    wind: clamp(options.wind, -0.5, 0.5, FLOWERS_DEFAULTS.wind),
    blossoms: clamp(options.blossoms, 0, 1, FLOWERS_DEFAULTS.blossoms),
    clearMargin: clamp(options.clearMargin, 0, 400, FLOWERS_DEFAULTS.clearMargin),
    seed: Number.isFinite(options.seed) ? Math.floor(options.seed as number) : FLOWERS_DEFAULTS.seed,
    keepClear: options.keepClear,
    ground: options.ground,
  };
}

/** The colour at a place in a palette. */
export function colourOf(palette: Palette, tint: number): readonly [number, number, number] {
  const colours = PALETTES[palette];
  return colours[Math.min(colours.length - 1, Math.floor(tint * colours.length))]!;
}

/** Petals are smaller than bubbles: the area given one at density 1, and the most at once. */
export const AREA_PER_PETAL = 32_000;
export const MOST_PETALS = 90;

/** How many a viewport is given. */
export function petalCount(width: number, height: number, density: number, share = 1): number {
  if (density <= 0 || share <= 0 || width <= 0 || height <= 0) return 0;
  return Math.max(3, Math.min(MOST_PETALS, Math.round(((width * height) / AREA_PER_PETAL) * density * share)));
}

/** A unit quaternion (w, x, y, z): an orientation in three dimensions. */
export type Quaternion = [number, number, number, number];

/** Turns `q` by an angular velocity `(ax, ay, az)` (radians a second) for `dt` seconds, and keeps it a unit. */
export function turnBy(q: Quaternion, ax: number, ay: number, az: number, dt: number): Quaternion {
  const [w, x, y, z] = q;
  // dq/dt = ½·ω·q, with ω the pure quaternion (0, ax, ay, az).
  const h = dt / 2;
  const nw = w + h * (-ax * x - ay * y - az * z);
  const nx = x + h * (ax * w + ay * z - az * y);
  const ny = y + h * (ay * w + az * x - ax * z);
  const nz = z + h * (az * w + ax * y - ay * x);
  const length = Math.hypot(nw, nx, ny, nz) || 1;
  return [nw / length, nx / length, ny / length, nz / length];
}

/**
 * How a petal's plane is seen: its two in-plane axes on the screen (`ux, uy` and `vx, vy`, each a unit stretched by
 * how square-on it is) and its normal `(nx, ny, nz)`, z towards the viewer: the rotation matrix's first three columns.
 */
export function projectionOf(q: Quaternion): { ux: number; uy: number; vx: number; vy: number; nx: number; ny: number; nz: number } {
  const [w, x, y, z] = q;
  return {
    ux: 1 - 2 * (y * y + z * z),
    uy: 2 * (x * y + w * z),
    vx: 2 * (x * y - w * z),
    vy: 1 - 2 * (x * x + z * z),
    nx: 2 * (x * z + w * y),
    ny: 2 * (y * z - w * x),
    nz: 1 - 2 * (x * x + y * y),
  };
}

export type PetalKind = 'petal' | 'blossom';

export interface Petal {
  id: number;
  kind: PetalKind;
  x: number;
  y: number;
  /** Its half length, in CSS pixels. */
  size: number;
  depth: number;
  orientation: Quaternion;
  /** Its angular velocity, radians a second, wandering. */
  spin: [number, number, number];
  /** A blossom's opening, 0 to 1. */
  open: number;
  /** Its colour, from the palette, and where in the palette (0 to 1), kept across a change of palette. */
  colour: readonly [number, number, number];
  tint: number;
  seed: number;
  age: number;
  /** Fading out (a moved place covered it); seconds into the fade, or −1. */
  fading: number;
  /** How it moved last, in pixels a second. */
  vx: number;
  vy: number;
  /** On its way out of a place that came over it (decision 0019), or null. */
  escape: Escape | null;
}

export const PETAL_FADE = 1.2;
/** A blossom opens over this long. */
export const OPEN_SECONDS = 7;

/** Falling petals and blossoms in a viewport: stepped, and read by the painters. */
export class PetalField {
  petals: Petal[] = [];
  time = 0;
  width = 0;
  height = 0;
  settings: FlowersSettings;
  private next = 1;
  private rand: () => number;
  private spawnIn = 0;
  private regions = new Regions();
  private clearReadIn = 0;
  private holdFor = 0;

  constructor(options: FlowersOptions = {}) {
    this.settings = flowersSettingsOf(options);
    this.rand = random(this.settings.seed);
  }

  configure(options: FlowersOptions): void {
    const was = this.settings;
    this.settings = flowersSettingsOf(options);
    if (this.settings.seed !== was.seed) this.rand = random(this.settings.seed);
    // Another palette colours those falling now too, each keeping its place in the palette.
    if (this.settings.palette !== was.palette) for (const one of this.petals) one.colour = colourOf(this.settings.palette, one.tint);
    this.clearReadIn = 0;
  }

  get scale(): number {
    return Math.max(1, Math.min(this.width, this.height));
  }

  target(share: number): number {
    return petalCount(this.width, this.height, this.settings.density, share);
  }

  /** The viewport, in CSS pixels; the first size scatters some already on their way down. */
  resize(width: number, height: number, share = 1): void {
    const first = this.width === 0 && this.height === 0;
    this.width = width;
    this.height = height;
    this.clearReadIn = 0;
    if (!first) return;
    this.readClear(Infinity);
    for (let i = 0; i < Math.ceil(this.target(share) * 0.7); i += 1) {
      const one = this.born(true);
      if (one) this.petals.push(one);
    }
  }

  clearChanged(): void {
    this.clearReadIn = 0;
  }

  /** Reads the places now (unless held) and says whether a petal still falling is in the room kept round them. */
  clearInside(): boolean {
    this.clearReadIn = 0;
    this.readClear(0);
    return this.holdFor > 0 || this.petals.some((one) => one.fading < 0 && this.roomOf(one) < 0);
  }

  get clear(): readonly Rect[] {
    return this.regions.target;
  }

  /** How far a petal's reach is from the room kept round the content (negative: inside it). */
  roomOf(one: Pick<Petal, 'x' | 'y' | 'size'>): number {
    return clearDistance(one.x, one.y, this.regions.target) - this.settings.clearMargin - one.size;
  }

  /** Moves on by `dt` seconds of the page's time, at the pace allowed (`lively`: full, tumbling at its whole rate). */
  step(dt: number, pace: { speed: number; count: number; lively: boolean }): void {
    if (!this.width || !this.height) return;
    const real = Math.min(0.1, Math.max(0, dt));
    const t = real * pace.speed * this.settings.speed;
    if (t <= 0) return;
    this.time += t;
    this.readClear(dt);
    this.regions.step(real);
    const scale = this.scale;
    const fall = scale * 0.035;
    const wind = this.settings.wind * scale;
    const reach = Math.max(60, 0.3 * scale);
    for (const one of this.petals) {
      one.age += t;
      if (one.fading >= 0) one.fading += t;
      if (one.kind === 'blossom') one.open = Math.min(1, 0.2 + one.age / OPEN_SECONDS);
      const keep = this.settings.clearMargin + one.size;
      this.keepOut(one, keep, Math.min(EVICT.longest, Math.max(0, dt)), pace.speed);
      let flow = flowAround(one.x, one.y, this.time, scale, this.regions.obstacles, keep, reach);
      // Inside a place's sweep as it morphs: the flow along its edge, nearest it, so nothing stops dead (decision 0019).
      if (flow.d < 0 && Number.isFinite(flow.d)) {
        const out = -flow.d + 0.5;
        flow = flowAround(one.x + flow.nx * out, one.y + flow.ny * out, this.time, scale, this.regions.obstacles, keep, reach);
      }
      const drift = 0.6 + 0.6 * one.depth;
      // A petal flutters across as it falls: a sway at its own pace, more for a petal than a blossom.
      const sway = Math.sin(this.time * (1.3 + one.seed * 0.01) + one.seed) * scale * (one.kind === 'petal' ? 0.03 : 0.012);
      // The fall, the wind and the sway have divergence: near the content they lose what would press them in.
      let gx = wind + sway;
      let gy = fall;
      const inward = gx * flow.nx + gy * flow.ny;
      if (inward < 0 && flow.ramp < 1) {
        gx -= (1 - flow.ramp) * inward * flow.nx;
        gy -= (1 - flow.ramp) * inward * flow.ny;
      }
      one.vx = (flow.vx * 0.8 + gx) * drift;
      one.vy = (flow.vy * 0.8 + gy) * drift;
      if (one.escape) {
        // On its way out, nothing carries it back in.
        const back = one.vx * one.escape.dx + one.vy * one.escape.dy;
        if (back < 0) {
          one.vx -= back * one.escape.dx;
          one.vy -= back * one.escape.dy;
        }
      }
      // In the band round the edge nothing carries it in (decision 0022).
      if (one.fading < 0) ({ vx: one.vx, vy: one.vy } = heldOut(one.vx, one.vy, one.x, one.y, keep, this.regions.target));
      one.x += one.vx * t;
      one.y += one.vy * t;
      // It tumbles; its spin wanders a little, so no two turn alike for long.
      const wander = (this.rand() - 0.5) * 1.2 * t;
      one.spin = [one.spin[0] + wander, one.spin[1] - wander * 0.6, one.spin[2] + wander * 0.3];
      const rate = pace.lively ? 1 : 0.5;
      one.orientation = turnBy(one.orientation, one.spin[0] * rate, one.spin[1] * rate, one.spin[2] * rate, t);
    }
    this.petals = this.petals.filter((one) => this.stays(one));
    this.spawn(t, pace.count);
  }

  /** As the bubbles keep out (decision 0019): eased out gently and one way only, one deep in faded, calm taken away. */
  private keepOut(one: Petal, keep: number, dt: number, speed: number): void {
    const places = this.regions.target;
    if (!places.length || one.fading >= 0) {
      one.escape = null;
      return;
    }
    const edge = clearDistance(one.x, one.y, places);
    if (edge - keep >= 0 && !one.escape) return;
    if (speed < 0.1 && edge - keep < -1) one.fading = PETAL_FADE;
    else if (edge < -one.size) one.fading = 0;
    else {
      const moved = evictStep(one.x, one.y, keep, places, one.escape, dt);
      one.x = moved.x;
      one.y = moved.y;
      one.escape = moved.escape;
    }
  }

  /** The app's content is animating: the places are not read again for `seconds`, then once. */
  holdClear(seconds: number): void {
    this.holdFor = Math.max(this.holdFor, seconds);
    this.clearReadIn = 0;
  }

  private stays(one: Petal): boolean {
    if (one.fading >= PETAL_FADE) return false;
    const margin = one.size * 1.5 + 4;
    return one.x > -margin * 3 && one.x < this.width + margin * 3 && one.y > -margin * 4 && one.y < this.height + margin;
  }

  private spawn(t: number, share: number): void {
    this.spawnIn -= t;
    if (this.spawnIn > 0) return;
    const target = this.target(share);
    const live = this.petals.filter((one) => one.fading < 0);
    if (live.length > target) {
      for (const one of live.slice(0, live.length - target)) one.fading = 0;
    }
    if (live.length >= target) {
      this.spawnIn = 0.4;
      return;
    }
    const one = this.born(false);
    if (one) this.petals.push(one);
    // Enough come to keep the number: a petal takes about the screen's height over its fall to cross.
    this.spawnIn = (0.4 + this.rand() * 0.6) * (40 / Math.max(10, target));
  }

  /** A petal put where a check or a demo asks (`size` its half length), kept out like any other; its id. */
  place(x: number, y: number, size: number): number {
    const one = this.born(true) ?? this.born(false);
    if (!one) return -1;
    Object.assign(one, { x, y, size, kind: 'petal', fading: -1, escape: null, vx: 0, vy: 0 });
    this.petals.push(one);
    return one.id;
  }

  /** A new petal or blossom: at the top (and the upwind side), or anywhere at the first size; never in the room kept. */
  private born(anywhere: boolean): Petal | null {
    const scale = this.scale;
    const depth = this.rand();
    const blossom = this.rand() < this.settings.blossoms;
    const size = scale * (blossom ? 0.022 : 0.012 + this.rand() * 0.01) * (0.6 + 0.6 * depth);
    const tint = this.rand();
    const axis = [this.rand() - 0.5, this.rand() - 0.5, this.rand() - 0.5];
    const one: Petal = {
      id: 0,
      kind: blossom ? 'blossom' : 'petal',
      x: 0,
      y: 0,
      size,
      depth,
      orientation: turnBy([1, 0, 0, 0], axis[0]!, axis[1]!, axis[2]!, 4 * this.rand() + 1),
      spin: [(this.rand() - 0.5) * 3, (this.rand() - 0.5) * 3, (this.rand() - 0.5) * 1.5],
      open: 0.2,
      colour: colourOf(this.settings.palette, tint),
      tint,
      seed: this.rand() * 100,
      age: 0,
      fading: -1,
      vx: 0,
      vy: 0,
      escape: null,
    };
    for (let tries = 0; tries < 10; tries += 1) {
      if (anywhere) {
        one.x = this.rand() * this.width;
        one.y = this.rand() * this.height;
      } else if (this.settings.wind !== 0 && this.rand() < Math.min(0.5, Math.abs(this.settings.wind) * 6)) {
        one.x = this.settings.wind > 0 ? -size * 2 : this.width + size * 2;
        one.y = this.rand() * this.height * 0.7;
      } else {
        one.x = this.rand() * this.width;
        one.y = -size * 2;
      }
      if (this.roomOf(one) > size) {
        one.id = this.next++;
        return one;
      }
    }
    return null;
  }

  private readClear(dt: number): void {
    if (this.holdFor > 0) {
      this.holdFor -= dt;
      if (this.holdFor > 0) return;
    }
    this.clearReadIn -= dt;
    if (this.clearReadIn > 0) return;
    this.clearReadIn = 1;
    this.regions.set(this.settings.keepClear?.() ?? [], !Number.isFinite(dt));
  }
}

/** How much of a petal is drawn: all of it, less as it fades. */
export function petalAlpha(one: Petal): number {
  return one.fading < 0 ? 1 : Math.max(0, 1 - one.fading / PETAL_FADE);
}

export const PETAL_FLOATS = 16;

/**
 * What the painters draw, in device pixels: per petal `(x, y, size, alpha)`, its plane's axes on the screen `(ux, uy,
 * vx, vy)`, its normal and kind `(nx, ny, nz, open)` (open 0 for a petal, a blossom's opening else) and its colour
 * and seed `(r, g, b, seed)`, the farthest first.
 */
export function packPetals(field: PetalField, ratio: number, into: Float32Array): number {
  let at = 0;
  let count = 0;
  for (const one of [...field.petals].sort((a, b) => a.depth - b.depth)) {
    if (at + PETAL_FLOATS > into.length) break;
    const p = projectionOf(one.orientation);
    const [r, g, b] = one.colour;
    into.set([one.x * ratio, one.y * ratio, one.size * ratio, petalAlpha(one), p.ux, p.uy, p.vx, p.vy, p.nx, p.ny, p.nz, one.kind === 'blossom' ? one.open : 0, r, g, b, one.seed], at);
    at += PETAL_FLOATS;
    count += 1;
  }
  return count;
}
