// The bubbles' flow (decision 0012), pure: a curl-noise field that goes round the places kept clear instead of
// through them, after Bridson, Hourihan and Nordenstam, "Curl-Noise for Procedural Fluid Flow" (SIGGRAPH 2007).
//
// The flow is the curl of a stream function ψ, a sum of slow sines: v = (∂ψ/∂y, −∂ψ/∂x), which has no divergence, so
// bubbles swirl without gathering or scattering. Near a place kept clear, ψ is multiplied by a smooth ramp of the
// distance to it, ψ' = ramp(d/d₀)·ψ, and the flow is the curl of ψ'. It still has no divergence, so the swirl keeps its
// character; and at the place's edge (d = 0, the ramp nought) only ψ·ramp'(0)/d₀ times the edge's own direction is
// left, so the flow runs along the edge and never into it. Far from every place (d ≥ d₀) it is the free flow.
//
// The distance is a signed distance field: of a rounded rectangle exactly, of several by a smooth minimum (so the
// field has no crease between two places), less a margin and the bubble's own radius, so a bubble's disc, not its
// middle, keeps out.

/** A place kept clear, in CSS pixels; `radius` rounds its corners. */
export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
  radius?: number;
}

/** The waves the stream function is made of: slow sines in a few directions. */
const WAVES = [
  { kx: 1.1, ky: 0.7, w: 0.11, p: 0.3, a: 1 },
  { kx: -0.8, ky: 1.3, w: 0.07, p: 1.9, a: 0.8 },
  { kx: 1.9, ky: -1.4, w: 0.16, p: 4.1, a: 0.45 },
  { kx: -2.6, ky: -2.1, w: 0.21, p: 2.6, a: 0.25 },
];

/** How fast the free flow is, in shorter sides a second, at a wave's crest. */
const STRENGTH = 0.022;

/** The stream function and its gradient at a point, in pixels: ψ in pixels squared a second. */
export function streamAt(x: number, y: number, time: number, scale: number): { psi: number; dx: number; dy: number } {
  const k = Math.PI / scale;
  const size = (STRENGTH * scale * scale) / Math.PI;
  let psi = 0;
  let dx = 0;
  let dy = 0;
  for (const wave of WAVES) {
    const phase = wave.kx * x * k + wave.ky * y * k + wave.w * time + wave.p;
    psi += wave.a * Math.sin(phase);
    const c = wave.a * Math.cos(phase) * k;
    dx += c * wave.kx;
    dy += c * wave.ky;
  }
  return { psi: psi * size, dx: dx * size, dy: dy * size };
}

/** The free flow at a point, in shorter sides a second: the curl of ψ, as the bubbles drifted before obstacles. */
export function flowAt(x: number, y: number, time: number, scale: number): { vx: number; vy: number } {
  const s = streamAt(x, y, time, scale);
  return { vx: s.dy / scale, vy: -s.dx / scale };
}

/** The signed distance from a point to a rounded rectangle: negative inside. */
export function rectDistance(px: number, py: number, rect: Rect): number {
  const hw = rect.width / 2;
  const hh = rect.height / 2;
  const r = Math.max(0, Math.min(rect.radius ?? 0, hw, hh));
  const qx = Math.abs(px - (rect.x + hw)) - (hw - r);
  const qy = Math.abs(py - (rect.y + hh)) - (hh - r);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

/** How soft the smooth minimum between places is, in pixels: the crease between two places is rounded this much. */
const SOFT = 16;

/**
 * The signed distance to the nearest of the places, a smooth minimum (never more than the nearest's, so never less
 * room than the plain minimum gives); Infinity where there are none.
 */
export function clearDistance(px: number, py: number, rects: readonly Rect[]): number {
  if (!rects.length) return Infinity;
  let least = Infinity;
  const each = rects.map((rect) => rectDistance(px, py, rect));
  for (const d of each) least = Math.min(least, d);
  if (each.length === 1) return least;
  let sum = 0;
  for (const d of each) sum += Math.exp(-(d - least) / SOFT);
  return least - SOFT * Math.log(sum);
}

/** The distance's gradient, by central differences: a unit vector where one place is nearest, shorter where two blend. */
export function clearGradient(px: number, py: number, rects: readonly Rect[]): { gx: number; gy: number } {
  const h = 0.5;
  return {
    gx: (clearDistance(px + h, py, rects) - clearDistance(px - h, py, rects)) / (2 * h),
    gy: (clearDistance(px, py + h, rects) - clearDistance(px, py - h, rects)) / (2 * h),
  };
}

/** The way out of the places, a unit vector. */
export function clearNormal(px: number, py: number, rects: readonly Rect[]): { nx: number; ny: number } {
  const { gx, gy } = clearGradient(px, py, rects);
  const length = Math.hypot(gx, gy);
  return length > 1e-9 ? { nx: gx / length, ny: gy / length } : { nx: 0, ny: -1 };
}

/** Bridson's ramp: nought at the edge, one from `d₀` out, smooth (its first two derivatives nought at one). */
export function ramp(r: number): number {
  if (r <= 0) return 0;
  if (r >= 1) return 1;
  return (15 * r) / 8 - (10 * r ** 3) / 8 + (3 * r ** 5) / 8;
}

/** The ramp's derivative. */
export function rampSlope(r: number): number {
  if (r <= 0 || r >= 1) return 0;
  return 15 / 8 - (30 * r * r) / 8 + (15 * r ** 4) / 8;
}

/** The flow round the places at a point, and what a bubble there needs to know of them. */
export interface FlowAround {
  /** The flow, in pixels a second. */
  vx: number;
  vy: number;
  /** The distance from the bubble's disc to the padded places (negative: its disc is in them). */
  d: number;
  /** The way out, a unit vector. */
  nx: number;
  ny: number;
  /** The ramp there: nought at the edge, one from `reach` out. */
  ramp: number;
}

/**
 * The flow at a point round the places, for a bubble whose disc is to keep `offset` pixels (its radius and the
 * margin) outside them, the ramp reaching `reach` pixels out: v = curl(ramp(d/reach)·ψ).
 */
export function flowAround(x: number, y: number, time: number, scale: number, rects: readonly Rect[], offset: number, reach: number): FlowAround {
  const s = streamAt(x, y, time, scale);
  const d = clearDistance(x, y, rects) - offset;
  if (!Number.isFinite(d) || d >= reach) return { vx: s.dy, vy: -s.dx, d, nx: 0, ny: 0, ramp: 1 };
  // The distance's own gradient, not made a unit vector: a gradient's curl is nought, so the flow keeps no divergence.
  const g = clearGradient(x, y, rects);
  const length = Math.hypot(g.gx, g.gy) || 1;
  const r = d / reach;
  const k = ramp(r);
  const slope = rampSlope(r) / reach;
  // ∇ψ' = ramp·∇ψ + ψ·ramp'·∇d, and the flow is (∂ψ'/∂y, −∂ψ'/∂x).
  const gx = k * s.dx + s.psi * slope * g.gx;
  const gy = k * s.dy + s.psi * slope * g.gy;
  return { vx: gy, vy: -gx, d, nx: g.gx / length, ny: g.gy / length, ramp: k };
}
