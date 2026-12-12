// What each effect is held to, on every rung it claims, in one table: the browser check (`test/effects.mjs`) runs
// every row on WebGPU, WebGL2 and the 2D canvas, so a WGSL, GLSL or 2D form that drifts from the others fails. Each
// row is the parameters and tier the chain runs with, and what its pixels must then be, read against the source's.

import type { Params } from './chain.ts';
import { IDENTITY, VIGNETTE_INNER, VIGNETTE_OUTER } from './chain.ts';
import { vignetteAt } from './shaders.ts';
import type { Tier } from '../../src/core/tiers.ts';
import { CARD, CORNERS, EDGE, MARKER } from './source.ts';

export interface Picture {
  width: number;
  height: number;
  data: ArrayLike<number>;
}

/** A row's verdict: whether it held, and what was measured. */
export interface Verdict {
  ok: boolean;
  said: string;
}

export interface Expectation {
  name: string;
  params: Params;
  tier: Tier;
  check(source: Picture, out: Picture): Verdict;
}

const at = (p: Picture, x: number, y: number, c: number) => p.data[(y * p.width + x) * 4 + c]!;
const grey = (p: Picture, x: number, y: number) => (at(p, x, y, 0) + at(p, x, y, 1) + at(p, x, y, 2)) / 3;

/** The largest difference over every pixel and channel between the output and `want(source value, x, y)`. */
function worstAgainst(source: Picture, out: Picture, want: (value: number, x: number, y: number) => number): { worst: number; where: string } {
  let worst = 0;
  let where = '';
  for (let y = 0; y < out.height; y += 1) {
    for (let x = 0; x < out.width; x += 1) {
      for (let c = 0; c < 3; c += 1) {
        const off = Math.abs(at(out, x, y, c) - Math.min(255, Math.max(0, want(at(source, x, y, c), x, y))));
        if (off > worst) {
          worst = off;
          where = `(${x}, ${y})`;
        }
      }
    }
  }
  return { worst, where };
}

/** The worst difference said, with where it was when there was any. */
const worstSaid = ({ worst, where }: { worst: number; where: string }) => `worst ${+worst.toFixed(2)}${where ? ` at ${where}` : ''}`;

/** Each corner shows its own marker's colour, within `slack`: the picture is the right way up and round. */
function cornersHeld(out: Picture, slack: number): string | null {
  const m = MARKER / 2;
  const points = { topLeft: [m, m], topRight: [out.width - m, m], bottomLeft: [m, out.height - m], bottomRight: [out.width - m, out.height - m] } as const;
  for (const [name, [x, y]] of Object.entries(points)) {
    const want = CORNERS[name as keyof typeof CORNERS];
    const got = [0, 1, 2].map((c) => at(out, x, y, c));
    if (got.some((v, c) => Math.abs(v - want[c]!) > slack)) return `${name} is ${got.join(',')}, not ${want.join(',')}`;
  }
  return null;
}

/** The steepest step between neighbours along the edge's middle row, in grey levels. */
function steepest(p: Picture): number {
  const y = Math.round((EDGE.top + EDGE.bottom) / 2);
  let most = 0;
  for (let x = EDGE.x - 12; x < EDGE.x + 12; x += 1) most = Math.max(most, Math.abs(grey(p, x + 1, y) - grey(p, x, y)));
  return most;
}

const sizeHeld = (out: Picture) => out.width === CARD.width && out.height === CARD.height;

export const EXPECTATIONS: readonly Expectation[] = [
  {
    name: 'with every effect at rest the picture comes out as it went in, the right way up',
    params: IDENTITY,
    tier: 'full',
    check(source, out) {
      const found = worstAgainst(source, out, (v) => v);
      const corners = cornersHeld(out, 2);
      return { ok: sizeHeld(out) && found.worst <= 2 && !corners, said: `${worstSaid(found)}${corners ? `; ${corners}` : '; every corner its own colour'}` };
    },
  },
  {
    name: 'exposure +1 doubles every channel, clamped at white',
    params: { ...IDENTITY, ev: 1 },
    tier: 'full',
    check(source, out) {
      const found = worstAgainst(source, out, (v) => v * 2);
      return { ok: found.worst <= 2, said: worstSaid(found) };
    },
  },
  {
    name: 'exposure −1 halves every channel',
    params: { ...IDENTITY, ev: -1 },
    tier: 'full',
    check(source, out) {
      const found = worstAgainst(source, out, (v) => v / 2);
      return { ok: found.worst <= 2, said: worstSaid(found) };
    },
  },
  {
    name: 'the vignette darkens towards the corners by its curve and leaves the middle',
    params: { ...IDENTITY, vignette: 0.8 },
    tier: 'full',
    check(source, out) {
      const f = (x: number, y: number) => vignetteAt((x + 0.5) / out.width, (y + 0.5) / out.height, 0.8, VIGNETTE_INNER, VIGNETTE_OUTER);
      const found = worstAgainst(source, out, (v, x, y) => v * f(x, y));
      const middle = Math.abs(grey(out, CARD.width / 2, CARD.height / 2) - grey(source, CARD.width / 2, CARD.height / 2));
      return { ok: found.worst <= 3 && middle <= 2, said: `${worstSaid(found)}, the middle off by ${middle.toFixed(1)}` };
    },
  },
  ...(['full', 'reduced'] as const).map(
    (tier): Expectation => ({
      name: `a blur of 4 softens the hard edge and keeps flat ground as it was (${tier}${tier === 'reduced' ? ', at half size' : ''})`,
      params: { ...IDENTITY, blur: 4 },
      tier,
      check(source, out) {
        const before = steepest(source);
        const after = steepest(out);
        const y = Math.round((EDGE.top + EDGE.bottom) / 2);
        const middle = grey(out, EDGE.x, y);
        // Far from any edge, on the sky's gradient, which a blur leaves as it is.
        const far = Math.abs(grey(out, 340, 150) - grey(source, 340, 150));
        const inside = Math.abs(grey(out, EDGE.x + 48, y) - EDGE.white);
        const ok = sizeHeld(out) && after <= before * 0.3 && middle > 60 && middle < 180 && far <= 3 && inside <= 3;
        return { ok, said: `steepest step ${before.toFixed(0)} → ${after.toFixed(0)}, ${middle.toFixed(0)} at the edge, ${far.toFixed(1)} off on flat sky, ${inside.toFixed(1)} off inside the white` };
      },
    }),
  ),
  {
    name: 'at flat the blur is left out, the cheapest picture that still looks right',
    params: { ...IDENTITY, blur: 4 },
    tier: 'flat',
    check(source, out) {
      const found = worstAgainst(source, out, (v) => v);
      return { ok: found.worst <= 2, said: worstSaid(found) };
    },
  },
  {
    name: 'the effects compose in order: exposure, then blur, then vignette',
    params: { ev: 0.5, blur: 2, vignette: 0.5 },
    tier: 'full',
    check(source, out) {
      // On the sky far from edges the blur keeps the exposed value, and the vignette then scales it.
      const [x, y] = [340, 150];
      const f = vignetteAt((x + 0.5) / out.width, (y + 0.5) / out.height, 0.5, VIGNETTE_INNER, VIGNETTE_OUTER);
      const want = Math.min(255, grey(source, x, y) * 2 ** 0.5) * f;
      const off = Math.abs(grey(out, x, y) - want);
      return { ok: off <= 3, said: `${grey(out, x, y).toFixed(1)} where ${want.toFixed(1)} was wanted` };
    },
  },
];
