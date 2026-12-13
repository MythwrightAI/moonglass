// A soap bubble's wobble (decision 0014), pure: the surface's two lowest modes of oscillation, l = 2 (a squash and
// stretch) and l = 3 (a three-lobed ripple), each a damped oscillator kept as cosine and sine parts so it can point
// any way. A bubble is kicked at birth, as another passes close, as one nearby pops, and a little as its course
// bends; the modes ring for a second or two and settle. It is squashed a touch along the way it moves. The outline
// is r(θ) = R·(1 + c₂cos2θ + s₂sin2θ + c₃cos3θ + s₃sin3θ), held within ±8% of R, which the painters draw on every rung.

/** The most the outline strays from the circle, as a share of the radius. */
export const WOBBLE_BOUND = 0.08;
/** How far out the outline may reach, as a share of the radius: what the room kept round the content allows for. */
export const SHAPE_BOUND = 1 + WOBBLE_BOUND;

/** Each mode's frequency, in radians a second: a large soap bubble's low modes ring at a few hertz. */
const OMEGA = { 2: 2 * Math.PI * 1.7, 3: 2 * Math.PI * 2.9 };
/** How quickly a ring dies, a second's share: e^(−t/0.55), so a kick is gone in about a second and a half. */
const DAMPING = 1 / 0.55;
/** The squash along the way it moves, at most, and the speed (pixels a second) at which it is reached. */
const SQUASH = 0.025;
const SQUASH_SPEED = 70;

/** The two modes, each its cosine and sine parts and their rates. */
export interface Wobble {
  c2: number;
  s2: number;
  c3: number;
  s3: number;
  vc2: number;
  vs2: number;
  vc3: number;
  vs3: number;
}

export function stillWobble(): Wobble {
  return { c2: 0, s2: 0, c3: 0, s3: 0, vc2: 0, vs2: 0, vc3: 0, vs3: 0 };
}

/** The outline's four numbers: r(θ)/R − 1 = c₂cos2θ + s₂sin2θ + c₃cos3θ + s₃sin3θ. */
export interface Shape {
  c2: number;
  s2: number;
  c3: number;
  s3: number;
}

export const ROUND: Readonly<Shape> = { c2: 0, s2: 0, c3: 0, s3: 0 };

/** Rings the modes on by `dt` seconds, in small steps (each a sixtieth at most) so a long frame stays steady. */
export function ring(wobble: Wobble, dt: number): void {
  const steps = Math.max(1, Math.ceil(dt * 60));
  const h = dt / steps;
  const w2 = OMEGA[2] * OMEGA[2];
  const w3 = OMEGA[3] * OMEGA[3];
  for (let i = 0; i < steps; i += 1) {
    // Semi-implicit Euler: the rate first, then the place with the new rate, which keeps an oscillator from gaining.
    wobble.vc2 += (-w2 * wobble.c2 - 2 * DAMPING * wobble.vc2) * h;
    wobble.vs2 += (-w2 * wobble.s2 - 2 * DAMPING * wobble.vs2) * h;
    wobble.vc3 += (-w3 * wobble.c3 - 2 * DAMPING * wobble.vc3) * h;
    wobble.vs3 += (-w3 * wobble.s3 - 2 * DAMPING * wobble.vs3) * h;
    wobble.c2 += wobble.vc2 * h;
    wobble.s2 += wobble.vs2 * h;
    wobble.c3 += wobble.vc3 * h;
    wobble.s3 += wobble.vs3 * h;
  }
}

/**
 * A kick from the direction `angle` of `strength` (the share of the radius the l = 2 mode would swing to): it presses
 * the near side in and the sides out, and rings the l = 3 mode at a third of it.
 */
export function kick(wobble: Wobble, angle: number, strength: number): void {
  wobble.vc2 -= strength * OMEGA[2] * Math.cos(2 * angle);
  wobble.vs2 -= strength * OMEGA[2] * Math.sin(2 * angle);
  wobble.vc3 -= (strength / 3) * OMEGA[3] * Math.cos(3 * angle);
  wobble.vs3 -= (strength / 3) * OMEGA[3] * Math.sin(3 * angle);
}

/** How far the modes swing now (the outline's largest stray from its mean, as a share of the radius, at most). */
export function amplitudeOf(wobble: Wobble): number {
  // Each mode's swing: where it is, and how far its rate would still carry it.
  const a2 = Math.hypot(wobble.c2, wobble.s2, wobble.vc2 / OMEGA[2], wobble.vs2 / OMEGA[2]);
  const a3 = Math.hypot(wobble.c3, wobble.s3, wobble.vc3 / OMEGA[3], wobble.vs3 / OMEGA[3]);
  return a2 + a3;
}

/** The outline: the modes, the squash along `vx, vy` (pixels a second), held within the bound. */
export function shapeOf(wobble: Wobble, vx: number, vy: number): Shape {
  const speed = Math.hypot(vx, vy);
  const squash = SQUASH * Math.min(1, speed / SQUASH_SPEED);
  // Shorter along the way it moves: −squash·cos 2(θ − θv), in cosine and sine parts.
  const along = Math.atan2(vy, vx);
  let c2 = wobble.c2 - squash * Math.cos(2 * along);
  let s2 = wobble.s2 - squash * Math.sin(2 * along);
  let c3 = wobble.c3;
  let s3 = wobble.s3;
  const stray = Math.hypot(c2, s2) + Math.hypot(c3, s3);
  if (stray > WOBBLE_BOUND) {
    const k = WOBBLE_BOUND / stray;
    c2 *= k;
    s2 *= k;
    c3 *= k;
    s3 *= k;
  }
  return { c2, s2, c3, s3 };
}

/** The outline's radius at an angle, as a share of R. */
export function radiusAt(shape: Shape, angle: number): number {
  return 1 + shape.c2 * Math.cos(2 * angle) + shape.s2 * Math.sin(2 * angle) + shape.c3 * Math.cos(3 * angle) + shape.s3 * Math.sin(3 * angle);
}
