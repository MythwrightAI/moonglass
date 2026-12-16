// Falling petals and blossoms as plain values (decisions 0015, 0176), the second backdrop scene's model: pure and seeded,
// as the bubbles' is. Each is a thin curved thing in three dimensions (`petalmesh.ts`) that flutters down as a real one
// does: it swings from side to side, tilting into each swing and slowing at its ends; a few spiral, and now and then one
// turns right over (`flutterOf`). A breeze brings them a few together, then a gap. A blossom opens slowly as it drifts.
//
// They fall at a few depths (decision 0166): the far ones smaller, slower, fainter and out of focus. Most pass behind what
// is read, veiled where they cross it (fainter and softer, `veil`); only the near ones, at the eye's depth, drift on the
// curl flow round the content (`flow.ts`) and never cross it, so none gather against an edge; two or three large soft ones
// fall close to the eye, beside it too. Their colours are a few close tones of the palette's, and a whole blossom is rare
// and never beside another.

import type { Rect } from './flow.ts';
import { clearDistance, flowAround } from './flow.ts';
import type { Escape } from './evict.ts';
import { EVICT, evictStep, heldOut, stuck } from './evict.ts';
import { Regions } from './regions.ts';
import { random } from './bubbles.ts';
import type { PetalShape, PetalTriangles } from './petalmesh.ts';
import { blurFade, drawBlossom, drawPetal, outlineOf, outOfFocus, shapeOf, towardsEye, turnOf } from './petalmesh.ts';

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

export const FLOWERS_DEFAULTS: Readonly<FlowersSettings> = { palette: 'cherry', density: 1, speed: 1, wind: 0.04, blossoms: 0.04, clearMargin: 18, seed: 11 };

/** The depths they fall at, far to near, each a little spread; at `NEAR_DEPTH` and nearer they turn aside from what is read. */
export const DEPTHS = [0.2, 0.5, 0.86] as const;
export const NEAR_DEPTH = 0.72;
/** The share falling at each depth, far to near. */
export const DEPTH_SHARES = [0.4, 0.36, 0.24] as const;
/** A few fall close to the eye, large and out of focus: at this depth, and never more of them than this. */
export const CLOSE_DEPTH = 1;
export const MOST_CLOSE = 3;
/** How far apart two close to the eye begin, as a share of the shorter side. */
export const CLOSE_APART = 0.35;
/** How near the room kept round the content a near petal is turned aside along its edge, in pixels. */
export const SLIDE_REACH = 70;

const smooth = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** A place along a side as long as `length`, one past either end turned back into it. */
const turnedBack = (at: number, length: number) => Math.min(length, at < 0 ? -at : at > length ? Math.max(0, 2 * length - at) : at);

/** No blossom is born nearer another than this share of the shorter side. */
export const BLOSSOMS_APART = 0.22;

/** Whether a petal falls near enough to turn aside from what is read, rather than pass behind it. */
export const isNear = (one: Pick<Petal, 'depth'>): boolean => one.depth >= NEAR_DEPTH;

/** How much a petal is veiled where it passes behind what is read, 0 to 1, by how far it is inside it (`d`, negative). */
export function veilOf(d: number, size: number): number {
  if (!Number.isFinite(d)) return 0;
  const t = Math.min(1, Math.max(0, (size - d) / (2 * Math.max(1, size))));
  return t * t * (3 - 2 * t);
}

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

/** A close tone of a palette's colour: a little lighter or darker by `shade` (−1 to 1), so no two petals are quite one. */
export function toneOf(palette: Palette, tint: number, shade: number): readonly [number, number, number] {
  const [r, g, b] = colourOf(palette, tint);
  const k = 1 + 0.06 * Math.max(-1, Math.min(1, shade));
  return [Math.min(1, r * k), Math.min(1, g * k), Math.min(1, b * k)];
}

/** The area given one at density 1, and the most at once: few and large enough to be seen for what they are. */
export const AREA_PER_PETAL = 50_000;
export const MOST_PETALS = 60;
/** How many come together on a breeze, at the fewest and the most, and how far about its middle, as a share of the
 *  shorter side. */
export const GATHERED = [3, 7] as const;
export const GATHER_SPREAD = 0.13;

/** How many a viewport is given. */
export function petalCount(width: number, height: number, density: number, share = 1): number {
  if (density <= 0 || share <= 0 || width <= 0 || height <= 0) return 0;
  return Math.max(3, Math.min(MOST_PETALS, Math.round(((width * height) / AREA_PER_PETAL) * density * share)));
}

/** A unit quaternion (w, x, y, z): an orientation in three dimensions. */
export type Quaternion = [number, number, number, number];

/** A turn by `angle` about an axis of its own length one, after `q`. */
function turnedAbout(q: Quaternion, x: number, y: number, z: number, angle: number): Quaternion {
  const [c, k] = [Math.cos(angle / 2), Math.sin(angle / 2)];
  const [aw, ax, ay, az] = [c, x * k, y * k, z * k];
  const [w, bx, by, bz] = q;
  return [aw * w - ax * bx - ay * by - az * bz, aw * bx + ax * w + ay * bz - az * by, aw * by - ax * bz + ay * w + az * bx, aw * bz + ax * by - ay * bx + az * w];
}

/** How one petal flutters, its own from its seed. */
export interface Flutter {
  /** A swing there and back, in seconds. */
  period: number;
  /** How far it swings to either side, in its own half lengths. */
  reach: number;
  /** How far it tilts into a swing, in radians. */
  tilt: number;
  /** How round it swings, 0 (side to side) to 1 (a spiral). */
  spiral: number;
  phase: number;
  /** How it lies: turned in its own plane, leaning towards the eye or away, and how fast it comes round, radians a second. */
  lies: number;
  lean: number;
  round: number;
  /** Every how many seconds it turns right over, or 0: rare. */
  over: number;
}

/** The bounds a flutter is drawn from: its period (s), its reach (half lengths) and its tilt (radians). */
export const FLUTTER = { period: [2.6, 4.4], reach: [0.9, 2], tilt: [0.42, 0.95] } as const;
/** How long a turn right over takes, in seconds. */
export const OVER_SECONDS = 2.2;

export function flutterOf(seed: number): Flutter {
  const rand = random(Math.floor(Math.abs(seed) * 7919) + 1);
  const between = ([low, high]: readonly [number, number]) => low + (high - low) * rand();
  const spirals = rand() < 0.18;
  const way = rand() < 0.5 ? -1 : 1;
  return {
    period: between(FLUTTER.period),
    reach: between(FLUTTER.reach),
    tilt: between(FLUTTER.tilt),
    spiral: spirals ? 0.75 + 0.25 * rand() : 0.3 * rand(),
    phase: rand() * Math.PI * 2,
    lies: rand() * Math.PI * 2,
    lean: (rand() < 0.6 ? 1 : -1) * (0.25 + 0.95 * rand()),
    round: way * (spirals ? 0.5 + 0.5 * rand() : 0.06 + 0.2 * rand()),
    over: rand() < 0.12 ? 13 + 9 * rand() : 0,
  };
}

/** Where a petal is in its flutter at an age: how it is turned, and how fast it swings and falls just then. */
export function flutterAt(own: Flutter, age: number): { orientation: Quaternion; across: number; fall: number; spin: [number, number, number] } {
  const rate = (Math.PI * 2) / own.period;
  const at = own.phase + age * rate;
  // It leans into the way it goes, the tilt following the swing by a little; round the upright as it spirals.
  const tilt = own.tilt * Math.cos(at - 0.4);
  const pitch = own.lean + own.tilt * (0.22 + 0.4 * own.spiral) * Math.sin(at);
  const yaw = own.tilt * (0.35 + 0.3 * own.spiral) * Math.sin(at + 0.5);
  let over = 0;
  if (own.over > 0) {
    const t = smooth(0, 1, ((age + own.phase) % own.over) / OVER_SECONDS);
    over = t * Math.PI * 2;
  }
  let q = turnedAbout([1, 0, 0, 0], 0, 0, 1, own.lies + own.round * age);
  q = turnedAbout(q, 1, 0, 0, pitch + over);
  q = turnedAbout(q, 0, 1, 0, yaw);
  q = turnedAbout(q, 0, 0, 1, tilt);
  return {
    orientation: q,
    // Fastest through the middle of a swing, still at its ends, where its fall is held up too.
    across: own.reach * rate * Math.cos(at),
    fall: 1 + 0.42 * Math.cos(2 * at),
    spin: [own.tilt * (0.22 + 0.4 * own.spiral) * rate * Math.cos(at), own.round, -own.tilt * rate * Math.sin(at - 0.4)],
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
  /** How fast it turns now, radians a second. */
  spin: [number, number, number];
  /** How it flutters, its own from its seed. */
  flutter?: Flutter;
  /** A blossom's opening, 0 to 1. */
  open: number;
  /** Its colour, a close tone of the palette's, where in the palette (0 to 1) and how much lighter or darker (−1 to 1),
   *  kept across a change of palette. */
  colour: readonly [number, number, number];
  tint: number;
  shade: number;
  /** How much it is veiled now, passing behind what is read, 0 to 1. */
  veil: number;
  seed: number;
  age: number;
  /** Fading out (a moved place covered it); seconds into the fade, or −1. */
  fading: number;
  /** How it moved last, in pixels a second. */
  vx: number;
  vy: number;
  /** On its way out of a place that came over it (decision 0019), or null. */
  escape: Escape | null;
  /** The way it slides along an edge it came to, kept while it is there: 1 or −1, or 0 away from any. */
  slide?: number;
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
  /** The breeze bringing some now: where about, and how many more. */
  private breeze = { x: 0, y: 0, left: 0, side: false };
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
    if (this.settings.palette !== was.palette) for (const one of this.petals) one.colour = toneOf(this.settings.palette, one.tint, one.shade);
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
    for (let i = 0; i < Math.ceil(this.target(share) * 0.85); i += 1) {
      if (this.breeze.left <= 0) this.breezeUp(true);
      const one = this.born(true);
      if (one) this.petals.push(one);
      this.breeze.left -= 1;
    }
  }

  clearChanged(): void {
    this.clearReadIn = 0;
  }

  /** Reads the places now (unless held) and says whether a near petal still falling is in the room kept round them. */
  clearInside(): boolean {
    this.clearReadIn = 0;
    this.readClear(0);
    return this.holdFor > 0 || this.petals.some((one) => one.fading < 0 && isNear(one) && this.roomOf(one) < 0);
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
    // None asked for (reduced motion): all are taken away at once.
    if (pace.count <= 0) this.petals = [];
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
      // Only a near one turns aside; the rest pass behind what is read, on the open flow, veiled where they cross it.
      const near = isNear(one);
      if (near) this.keepOut(one, keep, Math.min(EVICT.longest, Math.max(0, dt)), pace.speed);
      else one.escape = null;
      const obstacles = near ? this.regions.obstacles : [];
      let flow = flowAround(one.x, one.y, this.time, scale, obstacles, keep, reach);
      // Inside a place's sweep as it morphs: the flow along its edge, nearest it, so nothing stops dead (decision 0019).
      if (flow.d < 0 && Number.isFinite(flow.d)) {
        const out = -flow.d + 0.5;
        flow = flowAround(one.x + flow.nx * out, one.y + flow.ny * out, this.time, scale, obstacles, keep, reach);
      }
      // The far ones fall slower, as things far off seem to.
      const drift = 0.45 + 0.75 * one.depth;
      // It flutters: swinging across and falling by turns, a whole blossom less than a petal.
      one.flutter ??= flutterOf(one.seed);
      const flutter = flutterAt(one.flutter, one.age);
      one.orientation = flutter.orientation;
      one.spin = flutter.spin;
      const sway = flutter.across * one.size * (one.kind === 'petal' ? 1 : 0.45);
      // The fall, the wind and the sway have divergence: near the content a near one loses what would press it in.
      let gx = wind + sway;
      let gy = fall * (one.kind === 'petal' ? flutter.fall : 1);
      const inward = gx * flow.nx + gy * flow.ny;
      // Close to the room kept, what would press it in turns it aside along the edge instead, the shorter way round, at
      // more than its fall, so a near one is soon past the content rather than gliding the length of it or hanging over
      // it; farther off it falls as it would. The way is chosen as it comes close and kept while it is there: a sway or a
      // box read a fraction off never turns it back.
      const close = Number.isFinite(flow.d) ? 1 - smooth(0, SLIDE_REACH, flow.d) : 0;
      if (close <= 0) one.slide = 0;
      if (inward < 0 && close > 0) {
        const lost = close * inward;
        const push = 1.6 * Math.hypot(gx, gy) * close;
        gx -= lost * flow.nx;
        gy -= lost * flow.ny;
        if (!one.slide) one.slide = slideWay(one, flow.nx, flow.ny, this.regions.target);
        gx += push * -flow.ny * one.slide;
        gy += push * flow.nx * one.slide;
      }
      one.vx = (flow.vx * 0.8 + gx) * drift;
      one.vy = (flow.vy * 0.8 + gy) * drift;
      // Beside the content the flow runs along its edge, up a side as often as down, and under a corner it can hold the
      // fall up: a near one there keeps falling at half its fall at least (what is left of it on an edge it is pressed
      // against), or one that slid round a corner would hover by what is read, rising and falling again across the same
      // few pixels (`test/resting.mjs`). In the open it may rise in a gust as before.
      if (near && close > 0) one.vy = Math.max(one.vy, 0.5 * close * gy * drift);
      if (one.escape) {
        // On its way out, nothing carries it back in.
        const back = one.vx * one.escape.dx + one.vy * one.escape.dy;
        if (back < 0) {
          one.vx -= back * one.escape.dx;
          one.vy -= back * one.escape.dy;
        }
      }
      // In the band round the edge nothing carries it in (decision 0022).
      if (one.fading < 0 && near) ({ vx: one.vx, vy: one.vy } = heldOut(one.vx, one.vy, one.x, one.y, keep, this.regions.target));
      one.x += one.vx * t;
      one.y += one.vy * t;
      one.veil = near ? 0 : veilOf(clearDistance(one.x, one.y, this.regions.target), one.size);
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
      if (stuck(one.escape)) {
        one.fading = 0;
        one.escape = null;
      }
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
    return one.x > -margin * 2 && one.x < this.width + margin * 2 && one.y > -margin * 4 && one.y < this.height + margin;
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
    if (this.breeze.left <= 0) this.breezeUp(false);
    const one = this.born(false);
    if (one) this.petals.push(one);
    this.breeze.left -= 1;
    // A few together, one soon after another, then a gap as long as keeps the number: each takes about half a minute to cross.
    const gap = ((GATHERED[0] + GATHERED[1]) / 2) * (26 / Math.max(6, target)) * (live.length < target * 0.8 ? 0.35 : 1);
    this.spawnIn = this.breeze.left > 0 ? 0.1 + this.rand() * 0.45 : gap * (0.5 + this.rand() * 0.8);
  }

  /** A breeze with some more: about one place along the top or the upwind side, or anywhere at the first size. */
  private breezeUp(anywhere: boolean): void {
    const [fewest, most] = GATHERED;
    const wind = this.settings.wind;
    const side = !anywhere && wind !== 0 && this.rand() < Math.min(0.5, Math.abs(wind) * 6);
    this.breeze = {
      x: side ? (wind > 0 ? 0 : this.width) : this.rand() * this.width,
      y: side ? this.rand() * this.height * 0.6 : anywhere ? this.rand() * this.height : 0,
      left: fewest + Math.floor(this.rand() * (most - fewest + 1)),
      side,
    };
  }

  /** About the breeze's middle, most near it. */
  private about(spread: number): number {
    return (this.rand() + this.rand() + this.rand() - 1.5) * 1.35 * spread * this.scale;
  }

  /** A petal put where a check or a demo asks (`size` its half length), kept out like any other; its id. */
  place(x: number, y: number, size: number): number {
    const one = this.born(true) ?? this.born(false);
    if (!one) return -1;
    Object.assign(one, { x, y, size, kind: 'petal', depth: Math.max(NEAR_DEPTH, one.depth), fading: -1, escape: null, vx: 0, vy: 0, veil: 0 });
    this.petals.push(one);
    return one.id;
  }

  /**
   * A new petal or blossom at one of the depths: at the top (and the upwind side), or anywhere at the first size; a near
   * one never in the room kept, and a blossom never beside another.
   */
  private born(anywhere: boolean): Petal | null {
    const scale = this.scale;
    // Fewer near than far: the near are the few that turn aside; and two or three close to the eye where there is room.
    const pick = this.rand();
    const layer = DEPTHS[pick < DEPTH_SHARES[0] ? 0 : pick < DEPTH_SHARES[0] + DEPTH_SHARES[1] ? 1 : 2]!;
    const close = this.petals.filter((one) => one.depth >= CLOSE_DEPTH && one.fading < 0).length;
    const closer = this.rand() < 0.3 && close < Math.min(MOST_CLOSE, Math.round((this.width * this.height) / 450_000));
    const depth = closer ? CLOSE_DEPTH : Math.max(0, Math.min(0.95, layer + (this.rand() - 0.5) * 0.14));
    // A whole blossom is seen for what it is: never at the far depth, nor too close to the eye to be in focus; and autumn's
    // are leaves, which fall one by one.
    let blossom = this.rand() < this.settings.blossoms && depth > 0.4 && !closer && this.settings.palette !== 'autumn';
    const grow = this.rand();
    const sized = (deep: number) => scale * (deep >= CLOSE_DEPTH ? 0.044 + grow * 0.012 : (blossom ? 0.038 : 0.026 + grow * 0.009) * (0.27 + 0.93 * deep));
    const size = sized(depth);
    const tint = this.rand();
    const shade = this.rand() * 2 - 1;
    const seed = this.rand() * 100;
    const flutter = flutterOf(seed);
    const one: Petal = {
      id: 0,
      kind: blossom ? 'blossom' : 'petal',
      x: 0,
      y: 0,
      size,
      depth,
      orientation: flutterAt(flutter, 0).orientation,
      spin: [0, 0, 0],
      flutter,
      open: 0.2,
      colour: toneOf(this.settings.palette, tint, shade),
      tint,
      shade,
      veil: 0,
      seed,
      age: 0,
      fading: -1,
      vx: 0,
      vy: 0,
      escape: null,
    };
    for (let tries = 0; tries < 30; tries += 1) {
      // A near one with no clear fall beside the content after many tries falls at the middle depth instead.
      if (tries === 24 && isNear(one)) {
        one.depth = DEPTHS[1] + (this.rand() - 0.5) * 0.14;
        one.size = sized(one.depth);
      }
      // About the breeze that brings it; a near one not finding its way beside the content there looks all along the edge.
      const spread = GATHER_SPREAD;
      if (tries >= 4 && isNear(one)) {
        const side = !anywhere && this.rand() < 0.5;
        one.x = side ? (this.settings.wind >= 0 ? -one.size * 1.4 : this.width + one.size * 1.4) : this.rand() * this.width;
        one.y = anywhere || side ? this.rand() * this.height * (side ? 0.8 : 1) : -one.size * 1.5;
      } else if (anywhere) {
        one.x = turnedBack(this.breeze.x + this.about(spread), this.width);
        one.y = turnedBack(this.breeze.y + this.about(spread), this.height);
      } else if (this.breeze.side) {
        one.x = this.settings.wind > 0 ? -one.size * 1.4 : this.width + one.size * 1.4;
        one.y = turnedBack(this.breeze.y + this.about(spread), this.height);
      } else {
        one.x = turnedBack(this.breeze.x + this.about(spread), this.width);
        one.y = -one.size * (1.3 + 1.2 * this.rand());
      }
      // One close to the eye is seen alone: never begun beside another, where the two would be one blur.
      if (one.depth >= CLOSE_DEPTH && this.petals.some((other) => other.depth >= CLOSE_DEPTH && other.fading < 0 && Math.hypot(other.x - one.x, other.y - one.y) < CLOSE_APART * scale)) continue;
      if (!isNear(one) || (this.roomOf(one) > one.size && this.fallsClear(one))) {
        if (blossom && this.petals.some((other) => other.kind === 'blossom' && other.fading < 0 && Math.hypot(other.x - one.x, other.y - one.y) < BLOSSOMS_APART * scale)) {
          blossom = false;
          one.kind = 'petal';
        }
        one.veil = isNear(one) ? 0 : veilOf(clearDistance(one.x, one.y, this.regions.target), one.size);
        one.id = this.next++;
        return one;
      }
    }
    return null;
  }

  /**
   * Whether a near one's fall, carried by the wind, passes the content by: near ones fall in the room beside what is read,
   * so few have to turn aside at all.
   */
  private fallsClear(one: Pick<Petal, 'x' | 'y' | 'size' | 'depth'>): boolean {
    const places = this.regions.target;
    if (!places.length) return true;
    const scale = this.scale;
    const slope = (this.settings.wind * scale) / (scale * 0.035);
    const keep = this.settings.clearMargin + one.size + scale * 0.03;
    for (let y = Math.max(0, one.y); y <= this.height; y += 12) {
      const x = one.x + slope * (y - one.y);
      if (clearDistance(x, y, places) < keep) return false;
    }
    return true;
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

/**
 * The way a near petal slides along the edge it came to (1 or −1 along the edge's tangent `(−ny, nx)`): along a top or a
 * foot, towards the nearer end of the place's edge, the shorter way round; down a side.
 */
export function slideWay(one: Pick<Petal, 'x' | 'y' | 'seed'>, nx: number, ny: number, places: readonly Rect[]): number {
  const tx = -ny;
  const ty = nx;
  if (Math.abs(ny) >= Math.abs(nx)) {
    let nearest: Rect | null = null;
    let best = Infinity;
    for (const place of places) {
      const d = clearDistance(one.x, one.y, [place]);
      if (d < best) {
        best = d;
        nearest = place;
      }
    }
    if (!nearest) return one.seed % 2 < 1 ? -1 : 1;
    // Each its own way round, half one way and half the other, unless one end is much the nearer: a stream coming off
    // one place is not all sent round the same end of the next.
    const toLeft = one.x - nearest.x;
    const toRight = nearest.x + nearest.width - one.x;
    const left = toLeft < toRight * 0.35 ? true : toRight < toLeft * 0.35 ? false : one.seed % 2 < 1;
    return (left ? -1 : 1) * tx >= 0 ? 1 : -1;
  }
  return ty >= 0 ? 1 : -1;
}

/** How much of a petal is drawn: all of it, less as it fades. */
export function petalAlpha(one: Petal): number {
  return one.fading < 0 ? 1 : Math.max(0, 1 - one.fading / PETAL_FADE);
}

/** How strongly it is drawn: fainter far off, a little so close to the eye, and veiled where it passes behind what is read. */
export function petalStrength(one: Pick<Petal, 'depth' | 'veil'>): number {
  return (one.depth >= CLOSE_DEPTH ? 0.86 : 0.66 + 0.34 * Math.min(1, one.depth / 0.86)) * (1 - 0.62 * one.veil);
}

/** How far out of focus it is, as a share of its half length: in focus about the near depth, softer the farther off and
 *  close to the eye, and where it is veiled. */
export function petalSoftness(one: Pick<Petal, 'depth' | 'veil'>): number {
  return 0.38 * Math.max(0, 0.6 - one.depth) + (one.depth >= CLOSE_DEPTH ? 0.17 : 0) + 0.14 * one.veil;
}

const shapes = new WeakMap<Petal, { key: string; shapes: PetalShape[] }>();

/** A petal's own shape, or a blossom's five, made once and kept as long as it falls. */
function shapesOf(one: Petal, palette: Palette, fine: boolean): PetalShape[] {
  const key = `${palette}:${one.kind}:${fine}`;
  const kept = shapes.get(one);
  if (kept?.key === key) return kept.shapes;
  // A blossom falling as the palette is turned to autumn keeps petals: leaves do not stand in a ring.
  const outline = one.kind === 'blossom' && palette === 'autumn' ? 'buttercup' : outlineOf(palette, one.tint, one.seed);
  // One close to the eye is bent less: it is a soft shape there, and its folds would only be lines in the blur.
  const bend = one.depth >= CLOSE_DEPTH ? 0.6 : 1;
  const made = Array.from({ length: one.kind === 'blossom' ? 5 : 1 }, (_, i) => shapeOf(outline, one.seed + i * 0.37, fine, bend));
  shapes.set(one, { key, shapes: made });
  return made;
}

/**
 * What every painter draws, in device pixels: each petal and blossom turned, lit and laid out as triangles (`petalmesh.ts`),
 * the farthest first. `quality` under 1 (the reduced tier) leaves out the veins and takes fewer points. `coarse` lays one far
 * out of focus at a share of its size (`into.grains`), for a painter that pays by the pixel: there is nothing sharp in it
 * to lose. How many were laid.
 */
export function layPetals(field: PetalField, ratio: number, quality: number, into: PetalTriangles, coarse = false): number {
  into.clear();
  const ordered = [...field.petals].sort((a, b) => a.depth - b.depth);
  for (const one of ordered) {
    const spread = petalSoftness(one) * one.size * ratio;
    const grain = coarse ? Math.max(1, Math.min(4, Math.floor(spread / 2))) : 1;
    const scale = ratio / grain;
    const size = one.size * scale;
    const blur = spread / grain;
    const soft = blur > 0.8;
    const copies = quality < 1 ? 8 : coarse ? (grain > 1 ? 18 : 7) : 28;
    const alpha = petalAlpha(one) * petalStrength(one);
    const fine = quality >= 1 && size > 14 && !soft;
    const look = { x: one.x * scale, y: one.y * scale, size, alpha: soft ? 1 : alpha, colour: one.colour, fade: soft ? blurFade(blur, copies) : 1.5, veil: one.veil, veins: quality >= 1 && size > 12 && !soft };
    const made = shapesOf(one, field.settings.palette, fine);
    const [vertex, index] = [into.vertexCount, into.indexCount];
    into.starts.push(index);
    into.grains.push(grain);
    if (one.kind === 'blossom') drawBlossom(into, made, turnOf(one.orientation), look, one.open, one.seed);
    else drawPetal(into, made[0]!, one.depth >= CLOSE_DEPTH ? towardsEye(turnOf(one.orientation), 0.4) : turnOf(one.orientation), look);
    if (soft) outOfFocus(into, vertex, index, blur, alpha, copies);
  }
  return ordered.length;
}
