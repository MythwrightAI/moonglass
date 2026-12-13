// Inspecting a backdrop's things (decision 0016), pure: which thing is under a point, where the targeting label goes so
// it stays on screen, and what the readout says, every figure the model's own. A bubble's structural integrity is
// derived from its film, as the shaders draw it, and its life:
//
//   fresh     = 0.47·T             the film's thinnest point at birth (its top, at the noise's middle: 0.85 − 0.38 of
//                                  the mean thickness T, as `thicknessAt` draws it)
//   thinnest  = fresh·(1 − 0.94·smoothstep(0.7, 1, L))   thinning towards black film in the last 30% of its life L
//   integrity = clamp((thinnest − 30 nm) / (fresh − 30 nm), 0, 1) · (1 − L)
//
// 30 nm is where a soap film turns black and is about to break. A bubble popping has none left. Its time to rupture
// is known for one whose fate is to pop (cast as it is born): the rest of its life, in the page's seconds.

import type { Bubble } from './bubbles.ts';
import { grownOf } from './bubbles.ts';
import type { Rect } from './flow.ts';
import { clearDistance } from './flow.ts';
import type { Petal } from './flowers.ts';
import { amplitudeOf, SHAPE_BOUND } from './wobble.ts';

/** A thing that can be hit: where it is, how far its outline reaches, how near it is (higher is nearer). */
export interface Hittable {
  id: number;
  x: number;
  y: number;
  /** Its outline's furthest reach, in CSS pixels. */
  reach: number;
  depth: number;
}

/**
 * The thing at a point: of those whose outline reaches it, the nearest; none where the point is over the page's
 * content (`rects`), which the reticle never covers.
 */
export function hitAt(things: readonly Hittable[], x: number, y: number, rects: readonly Rect[] = []): Hittable | null {
  if (rects.length && clearDistance(x, y, rects) < 0) return null;
  let best: Hittable | null = null;
  for (const one of things) {
    if (Math.hypot(x - one.x, y - one.y) > one.reach) continue;
    if (!best || one.depth > best.depth) best = one;
  }
  return best;
}

/** A bubble's hittable outline: its radius as drawn (growing), out to the wobble's bound. */
export function bubbleHittable(one: Bubble): Hittable {
  return { id: one.id, x: one.x, y: one.y, reach: one.radius * (0.08 + 0.92 * grownOf(one)) * SHAPE_BOUND, depth: one.depth };
}

/** Where the label goes: the leader from the rim out at 45°, then level, to the label's near edge. */
export interface Placement {
  /** The leader's three points: on the rim, the elbow, and the label's edge. */
  from: { x: number; y: number };
  elbow: { x: number; y: number };
  to: { x: number; y: number };
  /** The label's top left corner. */
  box: { x: number; y: number };
  /** The side it is on, and whether it went below. */
  side: 'right' | 'left';
  below: boolean;
}

/** The leader's diagonal and level runs, in CSS pixels, and the least room kept to the window's edge. */
export const LEADER = { diagonal: 26, level: 30, margin: 8 } as const;

/**
 * The label's place for a thing at (x, y) of radius `r`: up and to the right, flipped left near the right edge and
 * below near the top, and held inside the window whatever happens.
 */
export function placeLabel(x: number, y: number, r: number, label: { width: number; height: number }, view: { width: number; height: number }): Placement {
  const { diagonal, level, margin } = LEADER;
  const reach = diagonal + level + label.width + margin;
  const side: 'right' | 'left' = x + r * Math.SQRT1_2 + reach <= view.width || x - r * Math.SQRT1_2 - reach < 0 ? 'right' : 'left';
  const below = y - r * Math.SQRT1_2 - diagonal - label.height / 2 < margin;
  const sx = side === 'right' ? 1 : -1;
  const sy = below ? 1 : -1;
  const from = { x: x + sx * r * Math.SQRT1_2, y: y + sy * r * Math.SQRT1_2 };
  const elbow = { x: from.x + sx * diagonal, y: from.y + sy * diagonal };
  const to = { x: elbow.x + sx * level, y: elbow.y };
  const box = {
    x: Math.min(view.width - margin - label.width, Math.max(margin, side === 'right' ? to.x : to.x - label.width)),
    y: Math.min(view.height - margin - label.height, Math.max(margin, to.y - label.height / 2)),
  };
  return { from, elbow, to, box, side, below };
}

/** The black-film threshold: thinner than this a soap film breaks. */
export const RUPTURE_NM = 30;

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** A bubble's film: its mean, its thinnest at birth and now, in nanometres, as the shaders draw it (see the top). */
export function filmOf(thickness: number, lifeUsed: number): { mean: number; fresh: number; thinnest: number } {
  const fresh = 0.47 * thickness;
  return { mean: 0.85 * thickness, fresh, thinnest: fresh * (1 - 0.94 * smoothstep(0.7, 1, lifeUsed)) };
}

/** Its structural integrity, 0 to 1: the film's margin over the black-film threshold, times the life it has left. */
export function integrityOf(thickness: number, lifeUsed: number): number {
  const film = filmOf(thickness, lifeUsed);
  const margin = Math.min(1, Math.max(0, (film.thinnest - RUPTURE_NM) / (film.fresh - RUPTURE_NM)));
  return margin * (1 - Math.min(1, Math.max(0, lifeUsed)));
}

/** What the targeting label says of a thing. */
export interface Readout {
  id: number;
  /** Where it is and how far its outline reaches, in CSS pixels, for the reticle. */
  x: number;
  y: number;
  reach: number;
  /** `BUBBLE`, `PETAL`, `BLOSSOM`. */
  kind: string;
  /** `PASSER`, where it is one. */
  tag?: string;
  /** Each field's name and value, as shown. */
  fields: [string, string][];
  /** A bar under the fields: its name, its share, and what it says. */
  bar?: { name: string; share: number; said: string; alarm?: boolean };
  /** Gone since it was last read: `rupture` for a pop, `gone` else. */
  ended?: 'rupture' | 'gone';
}

const fixed = (value: number, digits: number) => value.toFixed(digits);
const id4 = (id: number) => String(id).padStart(4, '0');

/** A bubble's readout; `rate` turns the scene's seconds into the page's (its speed); `lively` whether pops can come. */
export function bubbleReadout(one: Bubble, rate: number, lively: boolean): Readout {
  const lifeUsed = one.passer ? 0 : Math.min(1, one.age / Math.max(1e-6, one.grow + one.life));
  const film = filmOf(one.thickness, lifeUsed);
  const integrity = one.state === 'popping' ? 0 : one.passer ? 1 : integrityOf(one.thickness, lifeUsed);
  const left = (one.grow + one.life - one.age) / Math.max(1e-6, rate);
  const end = one.passer || one.state !== 'live' ? '—' : `${lively && one.fate === 'pop' ? 'RUPTURE' : 'FADE'} ${fixed(Math.max(0, left), 1)} s`;
  return {
    id: one.id,
    x: one.x,
    y: one.y,
    reach: bubbleHittable(one).reach,
    kind: 'BUBBLE',
    tag: one.passer ? 'PASSER' : undefined,
    fields: [
      ['radius', `${fixed(one.radius, 1)} px`],
      ['depth', fixed(one.depth, 2)],
      ['velocity', `${fixed(Math.hypot(one.vx, one.vy), 1)} px/s`],
      ['age', `${fixed(one.age, 1)} s`],
      ['life used', `${fixed(lifeUsed * 100, 0)}%`],
      ['film mean', `${fixed(film.mean, 0)} nm`],
      ['film min', `${fixed(film.thinnest, 0)} nm`],
      ['wobble', `${fixed(amplitudeOf(one.wobble) * 100, 2)}%`],
      ['ends', end],
    ],
    // Under a quarter of its integrity left, the bar is drawn as a warning.
    bar: { name: 'structural integrity', share: integrity, said: `${fixed(integrity * 100, 0)}%`, alarm: integrity < 0.25 },
  };
}

/**
 * A petal's or blossom's readout. Petals do not wilt in the model, so no integrity is made up: the bar says how far
 * down the window it has come (its descent), which the model does know.
 */
export function petalReadout(one: Petal, height: number): Readout {
  const spin = Math.hypot(one.spin[0], one.spin[1], one.spin[2]);
  const descent = Math.min(1, Math.max(0, one.y / Math.max(1, height)));
  const fields: [string, string][] = [
    ['size', `${fixed(one.size * 2, 1)} px`],
    ['depth', fixed(one.depth, 2)],
    ['spin', `${fixed((spin * 180) / Math.PI, 0)}°/s`],
    ['fall', `${fixed(one.vy, 1)} px/s`],
    ['drift', `${fixed(one.vx, 1)} px/s`],
    ['age', `${fixed(one.age, 1)} s`],
  ];
  if (one.kind === 'blossom') fields.splice(3, 0, ['open', `${fixed(one.open * 100, 0)}%`]);
  return {
    id: one.id,
    x: one.x,
    y: one.y,
    reach: one.size * 1.15,
    kind: one.kind === 'blossom' ? 'BLOSSOM' : 'PETAL',
    fields,
    bar: { name: 'descent', share: descent, said: `${fixed(descent * 100, 0)}%` },
  };
}

/** The label's header line: `BUBBLE · 0007`. */
export function headerOf(readout: Readout): string {
  return `${readout.kind} · ${id4(readout.id)}`;
}
