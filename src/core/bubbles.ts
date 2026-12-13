// Soap bubbles as plain values (decision 0010): where each is, how big, how far into its life, and the droplets of one
// that popped. Pure and seeded, so a test can play it; the painters (`src/backdrop/bubbles/`) draw what it holds on
// each rung, and the backdrop layer steps it in the app's frames.
//
// A bubble comes one of two ways: it pops up in place, growing from small, or drifts in from an edge. It drifts with
// a little buoyancy along a curl-noise flow, so the bubbles swirl together without ever bunching (a curl is free of
// divergence: the flow neither gathers nor scatters them), each at a depth that makes it smaller and slower further
// back. It leaves by drifting out of the frame or, at the end of its life, by popping (a quick break that runs round
// its rim, and a few droplets flung out that fall and fade) or, where nothing may break, by fading.

/** A place kept clear, in CSS pixels: bubbles behind it are drawn fainter. */
export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface BubblesOptions {
  /** How many, as a share of the number the viewport's area is given (1). */
  density?: number;
  /** How fast they drift and swirl, as a share (1). */
  speed?: number;
  /** Turns the film's colours round the hue circle, in degrees: 0 is the colours light makes. */
  hue?: number;
  /** How likely a bubble is to pop at the end of its life rather than fade, 0 to 1 (where breaking is allowed). */
  pops?: number;
  /** The ground they float over, a CSS colour; the page's own background where none is given. */
  ground?: string;
  /** Places kept clear (a composer's field): bubbles passing behind one fade to `clearAlpha`. Read about once a second. */
  keepClear?: () => readonly Rect[];
  /** How much of a bubble is drawn behind a place kept clear, 0 to 1. */
  clearAlpha?: number;
  /** The seed of everything random, for a scene that plays the same each time. */
  seed?: number;
}

/** The options with every default filled. */
export type BubblesSettings = Required<Omit<BubblesOptions, 'keepClear' | 'ground'>> & Pick<BubblesOptions, 'keepClear' | 'ground'>;

export const BUBBLES_DEFAULTS: Readonly<BubblesSettings> = { density: 1, speed: 1, hue: 0, pops: 0.5, clearAlpha: 0.4, seed: 7 };

export function settingsOf(options: BubblesOptions = {}): BubblesSettings {
  const clamp = (value: number | undefined, low: number, high: number, fallback: number) =>
    Number.isFinite(value) ? Math.min(high, Math.max(low, value as number)) : fallback;
  return {
    density: clamp(options.density, 0, 4, BUBBLES_DEFAULTS.density),
    speed: clamp(options.speed, 0, 5, BUBBLES_DEFAULTS.speed),
    hue: Number.isFinite(options.hue) ? (((options.hue as number) % 360) + 360) % 360 : BUBBLES_DEFAULTS.hue,
    pops: clamp(options.pops, 0, 1, BUBBLES_DEFAULTS.pops),
    clearAlpha: clamp(options.clearAlpha, 0, 1, BUBBLES_DEFAULTS.clearAlpha),
    seed: Number.isFinite(options.seed) ? Math.floor(options.seed as number) : BUBBLES_DEFAULTS.seed,
    keepClear: options.keepClear,
    ground: options.ground,
  };
}

/** The area of the viewport, in CSS pixels squared, given one bubble at density 1. */
export const AREA_PER_BUBBLE = 85_000;
/** The most bubbles at once, whatever the viewport and density. */
export const MOST_BUBBLES = 48;
/** The most droplets at once. */
export const MOST_DROPLETS = 96;

/** How many bubbles a viewport is given: by its area, at the density and the share the tier allows. */
export function bubbleCount(width: number, height: number, density: number, share = 1): number {
  if (density <= 0 || share <= 0 || width <= 0 || height <= 0) return 0;
  return Math.max(2, Math.min(MOST_BUBBLES, Math.round(((width * height) / AREA_PER_BUBBLE) * density * share)));
}

export type BubbleState = 'live' | 'popping' | 'fading';

export interface Bubble {
  id: number;
  x: number;
  y: number;
  /** Its radius grown, in CSS pixels, at its depth. */
  radius: number;
  /** 0 at the back, 1 at the front: smaller and slower further back. */
  depth: number;
  /** Seconds of its own time so far. */
  age: number;
  /** How long it takes to grow, in seconds; 0 for one that drifted in grown. */
  grow: number;
  /** Seconds it lives before it pops or fades. */
  life: number;
  state: BubbleState;
  /** Seconds into popping or fading. */
  since: number;
  /** The angle on its rim where a pop begins. */
  breakAt: number;
  /** The film's mean thickness, in nanometres: which colours it shows. */
  thickness: number;
  /** A number of its own, for its film's swirl. */
  seed: number;
  /** How much of it is drawn behind a place kept clear: eased, so it fades as it passes behind. */
  clear: number;
}

export interface Droplet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  age: number;
  life: number;
}

/** How long a pop takes: the break running round the rim. */
export const POP_SECONDS = 0.2;
/** How long a bubble that may not pop takes to fade. */
export const FADE_SECONDS = 1.4;
/** Droplets fall at this, in CSS pixels a second squared. */
export const GRAVITY = 420;

/** mulberry32: small, quick and good enough for where bubbles go. */
export function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The waves the flow is made of: a stream function, a sum of slow sines, whose curl is the flow. */
const WAVES = [
  { kx: 1.1, ky: 0.7, w: 0.11, p: 0.3, a: 1 },
  { kx: -0.8, ky: 1.3, w: 0.07, p: 1.9, a: 0.8 },
  { kx: 1.9, ky: -1.4, w: 0.16, p: 4.1, a: 0.45 },
  { kx: -2.6, ky: -2.1, w: 0.21, p: 2.6, a: 0.25 },
];

/**
 * The flow at a point, in units of the viewport's shorter side a second: the curl of the stream function ψ, so
 * (∂ψ/∂y, −∂ψ/∂x), which has no divergence. `scale` is the shorter side, in pixels.
 */
export function flowAt(x: number, y: number, time: number, scale: number): { vx: number; vy: number } {
  const u = (x / scale) * Math.PI;
  const v = (y / scale) * Math.PI;
  let vx = 0;
  let vy = 0;
  for (const wave of WAVES) {
    const c = Math.cos(wave.kx * u + wave.ky * v + wave.w * time + wave.p) * wave.a;
    vx += c * wave.ky;
    vy -= c * wave.kx;
  }
  return { vx: vx * 0.022, vy: vy * 0.022 };
}

/** The pace a step is taken at: its share of time, whether bubbles may pop, and the share of them drawn. */
export interface StepPace {
  speed: number;
  breaks: boolean;
  count: number;
}

/** Soap bubbles in a viewport: stepped, and read by the painters. */
export class BubbleField {
  bubbles: Bubble[] = [];
  droplets: Droplet[] = [];
  /** Seconds of the field's own time. */
  time = 0;
  width = 0;
  height = 0;
  settings: BubblesSettings;
  private next = 1;
  private rand: () => number;
  private spawnIn = 0;
  private clearRects: readonly Rect[] = [];
  private clearReadIn = 0;

  constructor(options: BubblesOptions = {}) {
    this.settings = settingsOf(options);
    this.rand = random(this.settings.seed);
  }

  /** New options: the bubbles there stay; a change of seed is felt by those still to come. */
  configure(options: BubblesOptions): void {
    const was = this.settings.seed;
    this.settings = settingsOf(options);
    if (this.settings.seed !== was) this.rand = random(this.settings.seed);
    this.clearReadIn = 0;
  }

  /** The viewport, in CSS pixels. The first size fills it at once: some grown, some just appearing. */
  resize(width: number, height: number, pace: StepPace = { speed: 1, breaks: true, count: 1 }): void {
    const first = this.width === 0 && this.height === 0;
    this.width = width;
    this.height = height;
    this.clearReadIn = 0;
    if (!first) return;
    // Half are there already, part way through their lives; the rest pop up over the first seconds.
    for (let i = 0; i < Math.ceil(this.target(pace.count) / 2); i += 1) {
      const one = this.born('appear');
      one.age = one.grow + this.rand() * one.life * 0.5;
      this.bubbles.push(one);
    }
    this.spawnIn = 0.4;
  }

  /** How many there are to be, at the share drawn. */
  target(share: number): number {
    return bubbleCount(this.width, this.height, this.settings.density, share);
  }

  /** The shorter side, the scale of the flow and of the bubbles. */
  get scale(): number {
    return Math.max(1, Math.min(this.width, this.height));
  }

  /** Moves on by `dt` seconds of the page's time, at the pace allowed. */
  step(dt: number, pace: StepPace): void {
    if (!this.width || !this.height) return;
    const t = Math.min(0.1, Math.max(0, dt)) * pace.speed * this.settings.speed;
    if (t <= 0) return;
    this.time += t;
    this.readClear(dt);
    const scale = this.scale;
    const lift = scale * 0.012;
    for (const one of this.bubbles) {
      one.age += t;
      if (one.state !== 'live') one.since += t;
      const flow = flowAt(one.x, one.y, this.time, scale);
      const drift = 0.55 + 0.6 * one.depth;
      one.x += flow.vx * scale * drift * t;
      one.y += (flow.vy * scale - lift) * drift * t;
      if (one.state === 'live' && one.age >= one.grow + one.life) {
        one.state = this.ends(pace);
        one.since = 0;
      }
      one.clear += (this.clearOf(one) - one.clear) * Math.min(1, t * 3);
    }
    for (const one of this.bubbles) {
      if (one.state === 'popping' && one.since >= POP_SECONDS) this.burst(one);
    }
    this.bubbles = this.bubbles.filter((one) => this.stays(one));
    for (const drop of this.droplets) {
      drop.age += t;
      drop.vy += GRAVITY * t;
      drop.x += drop.vx * t;
      drop.y += drop.vy * t;
    }
    this.droplets = this.droplets.filter((drop) => drop.age < drop.life);
    this.spawn(t, pace);
  }

  /** How a life ends: a pop where breaking is allowed and the dice say so, else a fade. */
  private ends(pace: StepPace): BubbleState {
    return pace.breaks && this.rand() < this.settings.pops ? 'popping' : 'fading';
  }

  /** Pops a bubble now (the one of that id, else the largest whole one), whatever the dice say; false where none is. */
  pop(id?: number): boolean {
    const live = this.bubbles.filter((one) => one.state === 'live' && grownOf(one) >= 1 && (id === undefined || one.id === id));
    const one = live.sort((a, b) => b.radius - a.radius)[0];
    if (!one) return false;
    one.state = 'popping';
    one.since = 0;
    return true;
  }

  /** A pop's droplets, flung from its rim. */
  private burst(one: Bubble): void {
    const count = 6 + Math.floor(this.rand() * 5);
    const room = MOST_DROPLETS - this.droplets.length;
    for (let i = 0; i < Math.min(count, room); i += 1) {
      const angle = one.breakAt + Math.PI + (this.rand() - 0.5) * Math.PI * 1.6;
      const speed = (0.25 + this.rand() * 0.5) * one.radius * 3;
      this.droplets.push({
        x: one.x + Math.cos(angle) * one.radius,
        y: one.y + Math.sin(angle) * one.radius,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - one.radius * 0.6,
        size: 0.9 + this.rand() * 1.4,
        age: 0,
        life: 0.35 + this.rand() * 0.4,
      });
    }
    one.since = Infinity;
  }

  /** Whether a bubble is still there: not popped, not faded, and not wholly out of the frame. */
  private stays(one: Bubble): boolean {
    if (one.state === 'popping' && one.since === Infinity) return false;
    if (one.state === 'fading' && one.since >= FADE_SECONDS) return false;
    const margin = one.radius * 1.2 + 4;
    return one.x > -margin && one.x < this.width + margin && one.y > -margin && one.y < this.height + margin;
  }

  /** New bubbles, one at a time, while there are fewer than there are to be. */
  private spawn(t: number, pace: StepPace): void {
    this.spawnIn -= t;
    if (this.spawnIn > 0) return;
    const live = this.bubbles.filter((one) => one.state === 'live');
    const target = this.target(pace.count);
    if (live.length > target) {
      // Fewer are wanted (a lower tier, a lower density, a smaller window): the oldest fade away.
      for (const one of live.sort((a, b) => b.age - a.age).slice(0, live.length - target)) {
        one.state = 'fading';
        one.since = 0;
      }
    }
    if (live.length >= target) {
      this.spawnIn = 0.5;
      return;
    }
    this.bubbles.push(this.born(this.rand() < 0.62 ? 'appear' : 'drift'));
    this.spawnIn = 0.35 + this.rand() * 0.9;
  }

  /** A new bubble: popping up in place, away from places kept clear, or drifting in from an edge. */
  private born(how: 'appear' | 'drift'): Bubble {
    const scale = this.scale;
    const depth = this.rand();
    // A few large, many small: the radius's square is spread evenly, at the depth's size.
    const size = Math.sqrt(0.04 + this.rand() * 0.96);
    const radius = scale * (0.022 + 0.07 * size) * (0.55 + 0.7 * depth);
    const one: Bubble = {
      id: this.next++,
      x: 0,
      y: 0,
      radius,
      depth,
      age: 0,
      grow: 0,
      life: 14 + this.rand() * 22,
      state: 'live',
      since: 0,
      breakAt: this.rand() * Math.PI * 2,
      thickness: 380 + this.rand() * 320,
      seed: this.rand() * 100,
      clear: 1,
    };
    if (how === 'appear') {
      one.grow = 1.1 + this.rand() * 0.9;
      for (let tries = 0; tries < 6; tries += 1) {
        one.x = radius + this.rand() * Math.max(1, this.width - 2 * radius);
        one.y = radius + this.rand() * Math.max(1, this.height - 2 * radius);
        if (this.clearOf(one) > 0.95) break;
      }
    } else {
      const edge = Math.floor(this.rand() * 3); // the bottom, the left or the right: the lift carries them up and in
      const along = this.rand();
      if (edge === 0) [one.x, one.y] = [along * this.width, this.height + radius];
      else if (edge === 1) [one.x, one.y] = [-radius, this.height * (0.3 + 0.7 * along)];
      else [one.x, one.y] = [this.width + radius, this.height * (0.3 + 0.7 * along)];
    }
    one.clear = this.clearOf(one);
    return one;
  }

  /** Reads the places kept clear about once a second (a layout read, so not every frame). */
  private readClear(dt: number): void {
    this.clearReadIn -= dt;
    if (this.clearReadIn > 0) return;
    this.clearReadIn = 1;
    this.clearRects = this.settings.keepClear?.() ?? [];
  }

  /** How much of a bubble is drawn where it is: less the further it is inside a place kept clear. */
  clearOf(one: Pick<Bubble, 'x' | 'y' | 'radius'>): number {
    let least = 1;
    for (const rect of this.clearRects) {
      // How far the bubble's middle is outside the place (negative inside), against its radius.
      const dx = Math.max(rect.x - one.x, 0, one.x - (rect.x + rect.width));
      const dy = Math.max(rect.y - one.y, 0, one.y - (rect.y + rect.height));
      const outside = Math.hypot(dx, dy);
      const reach = one.radius * 0.5 + 16;
      const inside = outside >= reach ? 0 : 1 - outside / reach;
      const eased = inside * inside * (3 - 2 * inside);
      least = Math.min(least, 1 - (1 - this.settings.clearAlpha) * eased);
    }
    return least;
  }
}

/** How grown a bubble is, 0 to 1, eased out: it grows quickly and settles. */
export function grownOf(one: Bubble): number {
  if (one.grow <= 0) return 1;
  const k = Math.min(1, one.age / one.grow);
  return 1 - (1 - k) ** 3;
}

/** How much of a bubble is drawn, 0 to 1: as it grows, as it fades, and behind a place kept clear. */
export function alphaOf(one: Bubble): number {
  const grown = grownOf(one);
  const fade = one.state === 'fading' ? Math.max(0, 1 - one.since / FADE_SECONDS) : 1;
  return Math.min(1, grown * 1.4) * fade * one.clear;
}

/** How far a pop has run round the rim, 0 to 1; −1 for one not popping. */
export function popOf(one: Bubble): number {
  return one.state === 'popping' ? Math.min(1, one.since / POP_SECONDS) : -1;
}

/** Floats per instance a painter is handed: two of four. */
export const INSTANCE_FLOATS = 8;

/**
 * What the painters draw, packed for a GPU: per bubble `(x, y, radius, alpha)` and `(seed, pop, breakAt, thickness)`
 * in device pixels; then per droplet `(x, y, size, alpha)` and `(seed, −2, 0, 0)`. Hands back how many of each.
 */
export function pack(field: BubbleField, ratio: number, into: Float32Array): { bubbles: number; droplets: number } {
  let at = 0;
  let bubbles = 0;
  for (const one of field.bubbles) {
    if (at + INSTANCE_FLOATS > into.length) break;
    const grown = grownOf(one);
    const fading = one.state === 'fading' ? Math.max(0, 1 - one.since / FADE_SECONDS) : 1;
    into.set([one.x * ratio, one.y * ratio, one.radius * ratio * (0.08 + 0.92 * grown) * (0.9 + 0.1 * fading), alphaOf(one), one.seed, popOf(one), one.breakAt, one.thickness], at);
    at += INSTANCE_FLOATS;
    bubbles += 1;
  }
  let droplets = 0;
  for (const drop of field.droplets) {
    if (at + INSTANCE_FLOATS > into.length) break;
    const left = 1 - drop.age / drop.life;
    into.set([drop.x * ratio, drop.y * ratio, drop.size * ratio, left * left, drop.size * 13.7, -2, 0, 0], at);
    at += INSTANCE_FLOATS;
    droplets += 1;
  }
  return { bubbles, droplets };
}
