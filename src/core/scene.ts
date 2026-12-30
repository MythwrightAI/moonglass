import type { SimLook } from './simstage.ts';

export type Tone = keyof SimLook['tints'] | 'ink' | 'dim' | 'accent' | 'faint' | 'error';
export type Route = 'straight' | 'curve' | 'step';
type Point = { x: number; y: number };
type Common = {
  key: string;
  words: string;
  size: number;
  tone?: Tone;
  effect?: 'pulse' | 'spin' | 'shake' | 'light';
};

/** Centres in a 1000 × 600 field. Paths use the kit's 24 × 24 icon grid. Arc angles are radians. */
export type Mark = Common & (
  | (Point & { kind: 'circle' | 'box' | 'diamond' | 'triangle' | 'ring' | 'bar' | 'arc' | 'path' | 'icon' | 'text';
      height?: number; path?: string; icon?: string; start?: number; end?: number; value?: string | number })
  | { kind: 'link'; from: string; to: string; route?: Route; arrow?: boolean }
  | { kind: 'dot'; link: string; at: number }
);

export type Pose = Point & {
  key: string;
  mark: Mark;
  size: number;
  height: number;
  at: number;
  alpha: number;
  angle: number;
  light: number;
};

function settled(mark: Mark): Pose {
  return { key: mark.key, mark, x: 'x' in mark ? mark.x : 0, y: 'y' in mark ? mark.y : 0,
    size: mark.size, height: 'height' in mark && mark.height !== undefined ? mark.height : mark.size,
    at: mark.kind === 'dot' ? mark.at : 0, alpha: 1, angle: 0, light: 0 };
}

export function changes(before: readonly Pose[], marks: readonly Mark[]) {
  // Most simulation steps keep the same roster in the same order.
  const ordered = before.length === marks.length && before.every((p,i) => p.key === marks[i]!.key);
  const old = new Map<string, Pose>();
  if (!ordered) for (const p of before) old.set(p.key,p);
  let moving = false;
  const rows = marks.map((mark,i) => {
    const to = settled(mark);
    const was = ordered ? before[i] : old.get(mark.key);
    if (!ordered) old.delete(mark.key);
    const from = was ?? { ...to, alpha: 0 };
    const effect = was?.mark.effect !== mark.effect ? mark.effect : undefined;
    moving ||= !!effect || from.alpha !== 1 || from.x !== to.x || from.y !== to.y ||
      from.size !== to.size || from.height !== to.height || from.at !== to.at || !!from.angle || !!from.light;
    return { from, to, effect };
  });
  for (const from of old.values()) rows.push({ from, to: { ...from, alpha: 0 }, effect: undefined });
  return { rows, moving: moving || old.size > 0 };
}

const mix = (a: number, b: number, t: number) => a + (b-a)*t;

/** How a glide goes: at one pace, starting softly, ending softly, or both. */
export type Ease = 'linear' | 'in' | 'out' | 'in-out';

/** The share of the way gone at the share `t` of the time: nought at nought and exactly one at one. */
export function eased(t: number, ease: Ease = 'linear'): number {
  if (ease === 'in') return t*t;
  if (ease === 'out') return 1 - (1-t)*(1-t);
  if (ease === 'in-out') return t < .5 ? 2*t*t : 1 - 2*(1-t)*(1-t);
  return t;
}

/**
 * The exact target at completion, including after interrupting a glide. Places, sizes, fading and the dots go by the
 * eased time; a gesture (pulse, shake, light, spin) by the plain one, so that it keeps its shape.
 */
export function picture(move: ReturnType<typeof changes>, fraction: number, ease: Ease = 'linear'): Pose[] {
  const t = Math.max(0, Math.min(1, fraction));
  const e = eased(t, ease);
  const wave = Math.sin(Math.PI*t);
  const out: Pose[] = [];
  for (const { from, to, effect } of move.rows) {
    if (t === 1) {
      if (to.alpha) out.push(to);
      continue;
    }
    const scale = effect === 'pulse' ? 1 + wave*.35 : 1;
    out.push({ key: to.key, mark: to.mark,
      x: mix(from.x,to.x,e) + (effect === 'shake' ? wave*Math.sin(t*8*Math.PI)*8 : 0),
      y: mix(from.y,to.y,e), size: mix(from.size,to.size,e)*scale,
      height: mix(from.height,to.height,e)*scale, at: mix(from.at,to.at,e),
      angle: mix(from.angle,effect === 'spin' ? Math.PI*2 : 0,t),
      light: from.light*(1-t) + (effect === 'light' ? wave : 0), alpha: mix(from.alpha,to.alpha,e) });
  }
  return out;
}

/** One step of a picture that plays: its shapes, how the glide into them goes, and how long it then stands. */
export interface Step {
  marks: readonly Mark[];
  /** How long the glide into it takes, in milliseconds (0 is there at once); the first step has none. */
  ms?: number;
  ease?: Ease;
  /** How long it stands before the next, in milliseconds; the last stands for good. */
  rest?: number;
}

/** What a step that says nothing takes. */
export const STEP = { ms: 600, ease: 'in-out', rest: 250 } as const;

/** A number of milliseconds, or what stands where none is given: one below nought or that is none counts as not given. */
const given = (value: number | undefined, usual: number) => (value !== undefined && Number.isFinite(value) && value >= 0 ? value : usual);

/**
 * What `steps` show `time` milliseconds after they began, and whether they are done: the first stands for its rest, then
 * each glides in from the one before and stands for its own. When done it is exactly the last step, standing still.
 */
export function played(steps: readonly Step[], time: number): { poses: Pose[]; done: boolean } {
  let was = (steps[0]?.marks ?? []).map(settled);
  if (steps.length < 2) return { poses: was, done: true };
  let left = Math.max(0, time) - given(steps[0]!.rest, STEP.rest);
  if (left < 0) return { poses: was, done: false };
  for (let i = 1; i < steps.length; i++) {
    const step = steps[i]!;
    const ms = given(step.ms, STEP.ms);
    if (left < ms) return { poses: picture(changes(was, step.marks), left/ms, step.ease ?? STEP.ease), done: false };
    was = step.marks.map(settled);
    left -= ms;
    if (i === steps.length-1) break;
    const rest = given(step.rest, STEP.rest);
    if (left < rest) return { poses: was, done: false };
    left -= rest;
  }
  return { poses: was, done: true };
}

/** A quadratic bow, a three-leg elbow or a line. The painter samples the same route as each packet. */
export function along(a: Point, b: Point, route: Route = 'straight', at = .5): Point {
  const t = Math.min(1, Math.max(0, at));
  const x = mix(a.x,b.x,t), y = mix(a.y,b.y,t);
  if (route === 'step') {
    const mid = (a.x+b.x)/2;
    if (t < .25) return { x: mix(a.x,mid,t*4), y: a.y };
    if (t > .75) return { x: mix(mid,b.x,t*4-3), y: b.y };
    return { x: mid, y: mix(a.y,b.y,t*2-.5) };
  }
  const bend = route === 'curve' ? t*(1-t)*.65 : 0;
  return { x: x-(b.y-a.y)*bend, y: y+(b.x-a.x)*bend };
}
