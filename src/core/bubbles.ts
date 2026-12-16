// Soap bubbles as plain values (decision 0010): where each is, how big, how far into its life, and the droplets of one
// that popped. Pure and seeded, so a test can play it; the painters (`src/backdrop/bubbles/`) draw what it holds on
// each rung, and the backdrop layer steps it in the app's frames.
//
// A bubble comes one of two ways: it pops up in place, growing from small, or drifts in from an edge. It drifts with
// a little buoyancy along a curl-noise flow, so the bubbles swirl together without ever bunching (a curl is free of
// divergence: the flow neither gathers nor scatters them), each at a depth that makes it smaller and slower further
// back. It leaves by drifting out of the frame or, at the end of its life, by popping (a quick break that runs round
// its rim, and a few droplets flung out that fall and fade) or, where nothing may break, by fading.
//
// Places kept clear (the page's content) are obstacles in the flow (decision 0012, `flow.ts`): the flow goes round
// them, the lift slides along them, no bubble is born in them, and one a moved place finds itself in eases out or fades.

import type { Rect } from './flow.ts';
import { clearDistance, flowAround } from './flow.ts';
import type { Escape } from './evict.ts';
import { EVICT, evictStep, heldOut, stuck } from './evict.ts';
import { Regions } from './regions.ts';
import type { Shape, Wobble } from './wobble.ts';
import { kick, ring, ROUND, SHAPE_BOUND, shapeOf, stillWobble } from './wobble.ts';

/** No places: the free flow, as a passer goes. */
const NONE: readonly Rect[] = [];
/** A passer rises this many times as readily as the others, so it passes rather than lingers over the content. */
export const PASSER_LIFT = 3.5;

export type { Rect } from './flow.ts';
export { flowAt } from './flow.ts';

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
  /**
   * Places kept clear (the page's content), in CSS pixels, with `radius` for rounded corners: the flow goes round them
   * and no bubble's disc comes within `clearMargin` of one. Read about once a second, and again when told
   * (`clearChanged`).
   */
  keepClear?: () => readonly Rect[];
  /** How far outside a place kept clear a bubble's disc keeps, in pixels (18). */
  clearMargin?: number;
  /** How much of a bubble is drawn near a place kept clear, 0 to 1: 1 (no fading) unless an app wants it as well. */
  clearAlpha?: number;
  /**
   * Now and then one bubble, a passer, ignores the places kept clear and drifts across behind the content on the free
   * flow: the mean seconds of the scene's time between passers (75), 0 for never. One at a time, at full only.
   */
  passEvery?: number;
  /** How much of a passer is drawn while it is over a place kept clear, 0 to 1 (0.5), so text stays readable. */
  passAlpha?: number;
  /** The seed of everything random, for a scene that plays the same each time. */
  seed?: number;
}

/** The options with every default filled. */
export type BubblesSettings = Required<Omit<BubblesOptions, 'keepClear' | 'ground'>> & Pick<BubblesOptions, 'keepClear' | 'ground'>;

export const BUBBLES_DEFAULTS: Readonly<BubblesSettings> = { density: 1, speed: 1, hue: 0, pops: 0.5, clearMargin: 18, clearAlpha: 1, passEvery: 75, passAlpha: 0.5, seed: 7 };

export function settingsOf(options: BubblesOptions = {}): BubblesSettings {
  const clamp = (value: number | undefined, low: number, high: number, fallback: number) =>
    Number.isFinite(value) ? Math.min(high, Math.max(low, value as number)) : fallback;
  return {
    density: clamp(options.density, 0, 4, BUBBLES_DEFAULTS.density),
    speed: clamp(options.speed, 0, 5, BUBBLES_DEFAULTS.speed),
    hue: Number.isFinite(options.hue) ? (((options.hue as number) % 360) + 360) % 360 : BUBBLES_DEFAULTS.hue,
    pops: clamp(options.pops, 0, 1, BUBBLES_DEFAULTS.pops),
    clearMargin: clamp(options.clearMargin, 0, 400, BUBBLES_DEFAULTS.clearMargin),
    clearAlpha: clamp(options.clearAlpha, 0, 1, BUBBLES_DEFAULTS.clearAlpha),
    passEvery: clamp(options.passEvery, 0, 3600, BUBBLES_DEFAULTS.passEvery),
    passAlpha: clamp(options.passAlpha, 0, 1, BUBBLES_DEFAULTS.passAlpha),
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
  /** A passer: it goes on the free flow, behind the content, drawn fainter while over it. */
  passer: boolean;
  /** How its life ends where breaking is allowed, cast as it is born (`pops` the chance of a pop). */
  fate: 'pop' | 'fade';
  /** On its way out of a place that came over it (decision 0019), or null. */
  escape: Escape | null;
  /** Its surface's ringing (decision 0014), and how it moved last, in pixels a second. */
  wobble: Wobble;
  vx: number;
  vy: number;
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

/** How far out from a place kept clear the flow bends round it, as a share of the shorter side (Bridson's d₀). */
export const REACH = 0.3;
/** A bubble whose middle a moved place now covers fades; one only overlapping its edge eases out over this long. */
export const EASE_OUT_SECONDS = 1;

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
  /** The places kept clear, morphing from one set to the next (decision 0019). */
  private regions = new Regions();
  private clearReadIn = 0;
  /** Seconds left before the places are read again, held by the app while its content animates. */
  private holdFor = 0;
  /** Seconds of the scene's time until the next passer is due; drawn as it is first needed. */
  private passIn = Number.NaN;
  /** Passers sent so far. */
  passersSent = 0;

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
    this.readClear(Infinity);
    // Half are there already, part way through their lives; the rest pop up over the first seconds.
    for (let i = 0; i < Math.ceil(this.target(pace.count) / 2); i += 1) {
      const one = this.born('appear');
      if (!one) continue;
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
    const real = Math.min(0.1, Math.max(0, dt));
    this.readClear(dt);
    this.regions.step(real);
    const scale = this.scale;
    const lift = scale * 0.012;
    const reach = this.reach;
    for (const one of this.bubbles) {
      one.age += t;
      if (one.state !== 'live') one.since += t;
      // A passer is only at full: on another tier, or with calm motion, it is an ordinary bubble again, kept out.
      if (one.passer && !pace.breaks) one.passer = false;
      const keep = this.settings.clearMargin + one.radius * SHAPE_BOUND;
      // Out of a place that came over it first (it may set out on its way out now), then its drift.
      // Out by the clock: the frame's whole time, even a long one (decision 0025).
      if (!one.passer) this.keepOut(one, keep, Math.min(EVICT.longest, Math.max(0, dt)), pace);
      let flow = flowAround(one.x, one.y, this.time, scale, one.passer ? NONE : this.regions.obstacles, keep, reach);
      // Inside a place's sweep as it morphs there is no flow round it to follow (it would stop dead and start again as
      // the sweep passed, a jolt each way): it follows the flow along the sweep's edge, nearest it, as it did just
      // outside, and is eased out besides.
      if (flow.d < 0 && Number.isFinite(flow.d)) {
        const out = -flow.d + 0.5;
        flow = flowAround(one.x + flow.nx * out, one.y + flow.ny * out, this.time, scale, this.regions.obstacles, keep, reach);
      }
      const drift = 0.55 + 0.6 * one.depth;
      // The lift has divergence, so it is not bent by the ramp: near a place it loses what would press it in, and slides.
      let bx = 0;
      let by = -lift * (one.passer ? PASSER_LIFT : 1);
      const inward = bx * flow.nx + by * flow.ny;
      if (inward < 0 && flow.ramp < 1) {
        bx -= (1 - flow.ramp) * inward * flow.nx;
        by -= (1 - flow.ramp) * inward * flow.ny;
      }
      let vx = (flow.vx + bx) * drift;
      let vy = (flow.vy + by) * drift;
      if (one.escape) {
        // On its way out, nothing carries it back: what of its drift points back in is set aside until it is out.
        const back = vx * one.escape.dx + vy * one.escape.dy;
        if (back < 0) {
          vx -= back * one.escape.dx;
          vy -= back * one.escape.dy;
        }
      }
      // In the band round the edge nothing carries it in (decision 0022).
      if (!one.passer && one.state === 'live') ({ vx, vy } = heldOut(vx, vy, one.x, one.y, keep, this.regions.target));
      one.x += vx * t;
      one.y += vy * t;
      this.wobbles(one, vx, vy, t, pace);
      if (one.state === 'live' && one.age >= one.grow + one.life && !one.passer) {
        one.state = this.ends(pace, one);
        one.since = 0;
      }
      const shown = one.passer ? this.passingAlpha(one) : this.clearOf(one);
      // A passer crosses a line of text in a moment: its fading follows it closely.
      one.clear += (shown - one.clear) * Math.min(1, t * (one.passer ? 10 : 3));
    }
    for (const one of this.bubbles) {
      if (one.state === 'popping' && one.since >= POP_SECONDS) this.burst(one);
    }
    if (pace.breaks) this.nearKicks(t);
    this.lively = pace.breaks;
    this.bubbles = this.bubbles.filter((one) => this.stays(one));
    for (const drop of this.droplets) {
      drop.age += t;
      drop.vy += GRAVITY * t;
      drop.x += drop.vx * t;
      drop.y += drop.vy * t;
    }
    this.droplets = this.droplets.filter((drop) => drop.age < drop.life);
    this.spawn(t, pace);
    this.pass(t, pace);
  }

  /** Whether the full tier's liveliness is on (pops, passers, the wobble): the painters draw round bubbles otherwise. */
  lively = true;

  /**
   * A bubble's surface rings on, kicked a little as its course bends (an acceleration of a shorter side a second
   * squared rings it by about 1%); with nothing lively it is still.
   */
  private wobbles(one: Bubble, vx: number, vy: number, t: number, pace: StepPace): void {
    if (!pace.breaks) {
      one.wobble = stillWobble();
    } else if (t > 0) {
      const ax = (vx - one.vx) / t;
      const ay = (vy - one.vy) / t;
      const bend = Math.hypot(ax, ay);
      // Only a natural bend rings it: none while the places move or it is being eased out of one.
      if ((one.vx || one.vy) && !this.regions.moving && !(one.escape && one.escape.speed > 0)) kick(one.wobble, Math.atan2(ay, ax), Math.min(0.01, (bend / this.scale) * 0.01) * t * 10);
      ring(one.wobble, t);
    }
    one.vx = vx;
    one.vy = vy;
  }

  /** Two bubbles passing close ring each other, the more the closer, pressed in on the sides that face. */
  private nearKicks(t: number): void {
    const live = this.bubbles.filter((one) => one.state === 'live');
    for (let i = 0; i < live.length; i += 1) {
      for (let j = i + 1; j < live.length; j += 1) {
        const a = live[i]!;
        const b = live[j]!;
        const reach = (a.radius + b.radius) * 1.1;
        const apart = Math.hypot(a.x - b.x, a.y - b.y);
        if (apart >= reach) continue;
        const strength = 0.12 * (1 - apart / reach) * t;
        const angle = Math.atan2(b.y - a.y, b.x - a.x);
        kick(a.wobble, angle, strength);
        kick(b.wobble, angle + Math.PI, strength);
      }
    }
  }

  /** The outline a painter draws a bubble with: its wobble and squash where the tier is lively, round elsewhere. */
  shapeOf(one: Bubble): Shape {
    return this.lively ? shapeOf(one.wobble, one.vx, one.vy) : ROUND;
  }

  /** The passer on screen, if there is one. */
  get passer(): Bubble | undefined {
    return this.bubbles.find((one) => one.passer);
  }

  /**
   * Passers come as a Poisson process in the scene's time, a mean of `passEvery` seconds apart: one is due after an
   * exponential wait. One due while another is still on screen waits for it to leave, so there is never more than one;
   * none comes where nothing may break (the reduced tier, calm motion) or where nothing is kept clear (it would pass
   * nothing).
   */
  private pass(t: number, pace: StepPace): void {
    const every = this.settings.passEvery;
    if (every <= 0) return;
    if (Number.isNaN(this.passIn)) this.passIn = this.waitFor(every);
    this.passIn -= t;
    if (this.passIn > 0 || !pace.breaks || this.passer) return;
    if (!this.clearRects.length) {
      this.passIn = this.waitFor(every);
      return;
    }
    const one = this.passerBorn();
    if (!one) {
      // No path across the content from here just now: try again shortly, the passer still due.
      this.passIn = 2;
      return;
    }
    this.bubbles.push(one);
    this.passersSent += 1;
    this.passIn = this.waitFor(every);
  }

  /** An exponential wait of mean `every`: the time to a Poisson process's next event. */
  private waitFor(every: number): number {
    return -Math.log(1 - this.rand()) * every;
  }

  /**
   * A passer: a bubble of modest size (never the nearest, largest), at an edge upstream of the content, on a path the
   * free flow and the lift carry across a place kept clear; null where none of a few tries crosses one.
   */
  private passerBorn(): Bubble | null {
    for (let tries = 0; tries < 12; tries += 1) {
      const one = this.born('drift', 0.15 + this.rand() * 0.4);
      if (!one || !this.crossesClear(one)) continue;
      one.passer = true;
      one.life = 600;
      one.clear = 1;
      return one;
    }
    return null;
  }

  /** Whether a bubble on the free flow from where it is now crosses behind a place kept clear before it leaves. */
  private crossesClear(one: Bubble): boolean {
    const scale = this.scale;
    const lift = scale * 0.012 * PASSER_LIFT;
    const drift = 0.55 + 0.6 * one.depth;
    let { x, y } = one;
    for (let at = 0, time = this.time; at < 90; at += 0.25, time += 0.25) {
      const flow = flowAround(x, y, time, scale, NONE, 0, 1);
      x += flow.vx * drift * 0.25;
      y += (flow.vy - lift) * drift * 0.25;
      if (clearDistance(x, y, this.clearRects) < -one.radius * 0.25) return true;
      const margin = one.radius * 1.2 + 4;
      if (at > 2 && (x < -margin || x > this.width + margin || y < -margin || y > this.height + margin)) return false;
    }
    return false;
  }

  /** How much of a passer is drawn: `passAlpha` while its disc is over a place kept clear, all of it away from one. */
  private passingAlpha(one: Bubble): number {
    if (!this.clearRects.length) return 1;
    // Fainter from when its disc first touches the content, and all the way (`passAlpha`) once its middle is over it:
    // whenever a passer's middle is over a line of text it is as faint as asked. (It reached `passAlpha` only half a
    // radius in before, so a passer crossing a thin line with its middle barely inside was drawn at 0.7 or more.)
    const over = Math.min(1, Math.max(0, (one.radius - clearDistance(one.x, one.y, this.clearRects)) / one.radius));
    return 1 - (1 - this.settings.passAlpha) * over * over * (3 - 2 * over);
  }

  /** How far out the flow bends round a place kept clear, in pixels. */
  get reach(): number {
    return Math.max(60, REACH * this.scale);
  }

  /**
   * A bubble a moved place (or a step's own error) left inside the room it keeps (decision 0019): within a hair of the
   * edge it is out; further in it is eased out, gently and one way only, towards where the place will be (never chasing
   * it as it morphs); one whose middle the content covers by more than its radius fades. With calm motion nothing
   * moves: it is taken away at once.
   */
  private keepOut(one: Bubble, keep: number, dt: number, pace: StepPace): void {
    // A bubble already going (popping or fading) is left to go where it is: moving it now would only jolt it.
    if (one.state !== 'live') return;
    const places = this.regions.target;
    if (!places.length) {
      one.escape = null;
      return;
    }
    const edge = clearDistance(one.x, one.y, places);
    // Out, and not on its way or settling: nothing to do. (One that is goes on through evictStep, which lets it go
    // once it is well clear.)
    if (edge - keep >= 0 && !one.escape) return;
    if (pace.speed < 0.1 && edge - keep < -1) {
      one.since = Infinity;
      one.state = 'fading';
      return;
    }
    if (edge < -one.radius && one.state === 'live') {
      one.state = 'fading';
      one.since = 0;
      one.escape = null;
      return;
    }
    const moved = evictStep(one.x, one.y, keep, places, one.escape, dt);
    one.x = moved.x;
    one.y = moved.y;
    one.escape = moved.escape;
    // In a gap narrower than itself there is no way out: it fades where it is, and does not stand on the words.
    if (stuck(one.escape)) {
      one.state = 'fading';
      one.since = 0;
      one.escape = null;
    }
  }

  /**
   * The app's content is animating (a slide's crossfade): the places are not read again for `seconds`, and are read
   * once at its end, so the bubbles go round the content where it comes to rest.
   */
  holdClear(seconds: number): void {
    this.holdFor = Math.max(this.holdFor, seconds);
    this.clearReadIn = 0;
  }

  /** The places kept clear moved (a resize, a new slide): they are read again at the next step. */
  clearChanged(): void {
    this.clearReadIn = 0;
  }

  /**
   * Reads the places now (unless content is held while it animates) and says whether a bubble is in the room kept
   * round them: a layer resting asks, so it draws again only when there is something to move out (0.19.1).
   */
  clearInside(): boolean {
    this.clearReadIn = 0;
    this.readClear(0);
    return this.holdFor > 0 || this.bubbles.some((one) => one.state === 'live' && !one.passer && this.roomOf(one) < -EVICT.tolerance);
  }

  /** The places kept clear as last read: where the content is coming to rest. */
  get clear(): readonly Rect[] {
    return this.regions.target;
  }

  /** The places as the flow goes round them now, part way through a morph. */
  get clearNow(): readonly Rect[] {
    return this.regions.current;
  }

  private get clearRects(): readonly Rect[] {
    return this.regions.target;
  }

  /** How a life ends: a pop where breaking is allowed and the dice say so, else a fade. */
  private ends(pace: StepPace, one: Bubble): BubbleState {
    // Its fate was cast as it was born, so how it will end is known all its life (the inspector's time to rupture).
    return pace.breaks && one.fate === 'pop' ? 'popping' : 'fading';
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

  /**
   * A bubble put where a check or a demo asks (`radius` in CSS pixels), grown, long-lived, kept out of the content like
   * any other; its id. For showing or checking one thing in a known place, never for a page in use.
   */
  place(x: number, y: number, radius: number): number {
    const one = this.born('appear');
    if (!one) return -1;
    Object.assign(one, { x, y, radius, grow: 0, age: 1, life: 600, fate: 'fade', state: 'live', escape: null, vx: 0, vy: 0, passer: false });
    one.wobble = stillWobble();
    this.bubbles.push(one);
    return one.id;
  }

  /** A pop's droplets, flung from its rim. */
  private burst(one: Bubble): void {
    // Those near a pop ring with it.
    for (const other of this.bubbles) {
      if (other === one || !this.lively) continue;
      const apart = Math.hypot(other.x - one.x, other.y - one.y);
      if (apart < one.radius * 3) kick(other.wobble, Math.atan2(one.y - other.y, one.x - other.x), 0.045 * (1 - apart / (one.radius * 3)));
    }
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
    const one = this.born(this.rand() < 0.62 ? 'appear' : 'drift');
    if (one) this.bubbles.push(one);
    this.spawnIn = 0.35 + this.rand() * 0.9;
  }

  /** How far a bubble's disc is from the room it keeps round the places kept clear (negative: inside it). */
  roomOf(one: Pick<Bubble, 'x' | 'y' | 'radius'>): number {
    // Its outline may reach out to SHAPE_BOUND of its radius as it wobbles: that is the disc kept out.
    return clearDistance(one.x, one.y, this.clearRects) - this.settings.clearMargin - one.radius * SHAPE_BOUND;
  }

  /**
   * A new bubble: popping up in place, or drifting in from an edge, never in the room kept round the places kept
   * clear (nor so near it that it grows into it); null where no place for it was found this time.
   */
  private born(how: 'appear' | 'drift', depthAsked?: number): Bubble | null {
    const scale = this.scale;
    const depth = depthAsked ?? this.rand();
    // A few large, many small: the radius's square is spread evenly, at the depth's size.
    const size = Math.sqrt(0.04 + this.rand() * 0.96);
    const radius = scale * (0.022 + 0.07 * size) * (0.55 + 0.7 * depth);
    const one: Bubble = {
      id: 0,
      x: 0,
      y: 0,
      radius,
      depth,
      age: 0,
      grow: 0,
      life: 14 + this.rand() * 22,
      fate: this.rand() < this.settings.pops ? 'pop' : 'fade',
      state: 'live',
      since: 0,
      breakAt: this.rand() * Math.PI * 2,
      thickness: 400 + this.rand() * 280,
      seed: this.rand() * 100,
      passer: false,
      escape: null,
      wobble: stillWobble(),
      vx: 0,
      vy: 0,
      clear: 1,
    };
    let placed = false;
    if (how === 'appear') {
      one.grow = 1.1 + this.rand() * 0.9;
      for (let tries = 0; tries < 16 && !placed; tries += 1) {
        one.x = radius + this.rand() * Math.max(1, this.width - 2 * radius);
        one.y = radius + this.rand() * Math.max(1, this.height - 2 * radius);
        placed = this.roomOf(one) > radius * 0.5;
      }
    } else {
      for (let tries = 0; tries < 8 && !placed; tries += 1) {
        const edge = Math.floor(this.rand() * 3); // the bottom, the left or the right: the lift carries them up and in
        const along = this.rand();
        if (edge === 0) [one.x, one.y] = [along * this.width, this.height + radius];
        else if (edge === 1) [one.x, one.y] = [-radius, this.height * (0.3 + 0.7 * along)];
        else [one.x, one.y] = [this.width + radius, this.height * (0.3 + 0.7 * along)];
        // Its way in starts outside the room kept, and so does the first stretch of it.
        const inward = edge === 0 ? { x: one.x, y: one.y - 3 * radius } : { x: one.x + (edge === 1 ? 3 : -3) * radius, y: one.y };
        placed = this.roomOf(one) > 0 && this.roomOf({ ...inward, radius }) > 0;
      }
    }
    if (!placed) return null;
    // It swells with a wobble: kicked as it is born, harder as it pops up than as it drifts in.
    kick(one.wobble, this.rand() * Math.PI * 2, how === 'appear' ? 0.05 : 0.02);
    one.id = this.next++;
    one.clear = this.clearOf(one);
    return one;
  }

  /** Reads the places kept clear about once a second (a layout read, so not every frame). */
  private readClear(dt: number): void {
    if (this.holdFor > 0) {
      this.holdFor -= dt;
      if (this.holdFor > 0) return;
    }
    this.clearReadIn -= dt;
    if (this.clearReadIn > 0) return;
    this.clearReadIn = 1;
    // The first read is taken at once; every later one is morphed to.
    this.regions.set(this.settings.keepClear?.() ?? [], !Number.isFinite(dt));
  }

  /**
   * How much of a bubble is drawn where it is, for an app that wants bubbles near its content faded as well as kept
   * out (`clearAlpha` under 1): less the nearer its disc is to the room kept round a place, `clearAlpha` within it.
   */
  clearOf(one: Pick<Bubble, 'x' | 'y' | 'radius'>): number {
    const alpha = this.settings.clearAlpha;
    if (alpha >= 1 || !this.clearRects.length) return 1;
    const d = clearDistance(one.x, one.y, this.clearRects) - this.settings.clearMargin;
    const reach = one.radius * 0.5 + 16;
    const inside = d <= 0 ? 1 : d >= reach ? 0 : 1 - d / reach;
    return 1 - (1 - alpha) * inside * inside * (3 - 2 * inside);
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

/** The bubbles from the farthest to the nearest, the order they are drawn in, so a nearer one is drawn over. */
export function backToFront(bubbles: readonly Bubble[]): Bubble[] {
  return [...bubbles].sort((a, b) => a.depth - b.depth);
}

/** Floats per instance a painter is handed: four of four. */
export const INSTANCE_FLOATS = 16;

/**
 * What the painters draw, packed for a GPU, in device pixels: per bubble `(x, y, radius, alpha)`, `(seed, pop, breakAt,
 * thickness)`, its outline `(c₂, s₂, c₃, s₃)` and `(life, 0, 0, 0)`, `life` its share of its life gone (the film thins
 * towards its end); then per droplet `(x, y, size, alpha)` and `(seed, −2, 0, 0)` and noughts. Hands back how many.
 */
export function pack(field: BubbleField, ratio: number, into: Float32Array): { bubbles: number; droplets: number } {
  let at = 0;
  let bubbles = 0;
  for (const one of backToFront(field.bubbles)) {
    if (at + INSTANCE_FLOATS > into.length) break;
    const grown = grownOf(one);
    const fading = one.state === 'fading' ? Math.max(0, 1 - one.since / FADE_SECONDS) : 1;
    const shape = field.shapeOf(one);
    const life = one.passer ? 0 : Math.min(1, one.age / Math.max(1e-6, one.grow + one.life));
    into.set(
      [one.x * ratio, one.y * ratio, one.radius * ratio * (0.08 + 0.92 * grown) * (0.9 + 0.1 * fading), alphaOf(one), one.seed, popOf(one), one.breakAt, one.thickness, shape.c2, shape.s2, shape.c3, shape.s3, life, 0, 0, 0],
      at,
    );
    at += INSTANCE_FLOATS;
    bubbles += 1;
  }
  let droplets = 0;
  for (const drop of field.droplets) {
    if (at + INSTANCE_FLOATS > into.length) break;
    const left = 1 - drop.age / drop.life;
    into.set([drop.x * ratio, drop.y * ratio, drop.size * ratio, left * left, drop.size * 13.7, -2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], at);
    at += INSTANCE_FLOATS;
    droplets += 1;
  }
  return { bubbles, droplets };
}
