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

/** Centres in a 1000 × 600 field. Paths use the kit's 24 × 24 icon grid. Angles, an arc's too, are radians. */
export type Mark = Common & (
  | (Point & { kind: 'circle' | 'box' | 'diamond' | 'triangle' | 'ring' | 'bar' | 'arc' | 'path' | 'icon' | 'text';
      height?: number; path?: string; icon?: string; start?: number; end?: number; value?: string | number;
      /** How far it stands turned about its centre (0); it glides by the number, so 2π more is a whole turn. */
      angle?: number;
      /** The mark it comes out of as it arrives, and goes back into as it leaves, by its key. */
      from?: string;
      /** Its path goes from the old one to the new as its place does, every point straight to where it will be: an arm and what it holds. */
      bends?: boolean })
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
  /** It is no longer in the list of marks, and is drawn only as it goes. */
  leaving?: true;
};

function settled(mark: Mark): Pose {
  return { key: mark.key, mark, x: 'x' in mark ? mark.x : 0, y: 'y' in mark ? mark.y : 0,
    size: mark.size, height: 'height' in mark && mark.height !== undefined ? mark.height : mark.size,
    at: mark.kind === 'dot' ? mark.at : 0, alpha: 1, angle: 'x' in mark && Number.isFinite(mark.angle) ? mark.angle! : 0,
    light: 0 };
}

/** What a path is written with: its letters, and its numbers. */
function written(path: string): { letters: string; numbers: number[] } {
  const numbers: number[] = [];
  const letters = path.replace(/-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/gi, n => (numbers.push(Number(n)), '#')).replace(/[\s,]+/g, '');
  return { letters, numbers };
}

/**
 * The path between two that are written alike, with the same letters and as many numbers to each, or nothing where they are
 * not, or are the same. An arc's flags have nothing between them, so one with an arc never bends.
 */
export function bending(from: string, to: string): ((t: number) => string) | undefined {
  if (from === to) return undefined;
  const a = written(from), b = written(to);
  if (a.letters !== b.letters || a.numbers.length !== b.numbers.length || /a/i.test(a.letters)) return undefined;
  const parts = a.letters.split('#');
  return t => parts.map((part,i) => part + (i < b.numbers.length ? ' ' + Number(mix(a.numbers[i]!,b.numbers[i]!,t).toFixed(3)) : '')).join('');
}

/** How the path of `was` bends into that of `mark`, where this one asks for it. */
const bendOf = (was: Mark | undefined, mark: Mark) =>
  was && 'x' in was && 'x' in mark && mark.bends && was.path !== undefined && mark.path !== undefined ? bending(was.path, mark.path) : undefined;

/** The key a mark with a place says it comes out of, where that is not its own; a link's `from` is its end. */
const source = (mark: Mark) => ('x' in mark && mark.from !== mark.key ? mark.from : undefined);

/** The place, size and angle of one pose, for another to begin or end at. */
const stands = ({ x, y, size, height, angle }: Pose) => ({ x, y, size, height, angle });

export function changes(before: readonly Pose[], marks: readonly Mark[]) {
  // Most simulation steps keep the same roster in the same order.
  const ordered = before.length === marks.length && before.every((p,i) => p.key === marks[i]!.key);
  const old = new Map<string, Pose>();
  if (!ordered) for (const p of before) old.set(p.key,p);
  let moving = false;
  // What marks come out of and go back into, looked up only where one says so.
  let seen: Map<string,Pose> | undefined;
  let listed: Map<string,Mark> | undefined;
  const parents = new Set<string>();
  const returnedTo = new Set<string>();
  const rows = marks.map((mark,i) => {
    const to = settled(mark);
    const was = ordered ? before[i] : old.get(mark.key);
    if (!ordered) old.delete(mark.key);
    let from = was ?? { ...to, alpha: 0 };
    const key = was ? undefined : source(mark);
    if (key !== undefined && 'x' in mark) {
      const parent = (seen ??= new Map(before.map(p => [p.key,p]))).get(key);
      if (parent && 'x' in parent.mark) {
        // As strong as that one is seen, so that nothing springs up out of one half faded in.
        from = { ...to, ...stands(parent), alpha: parent.alpha };
        parents.add(key);
      }
    }
    const effect = was?.mark.effect !== mark.effect ? mark.effect : undefined;
    // `shows` is the alpha it goes to on the way; at the end, `to` alone says what is there.
    return { from, to, effect, bend: bendOf(was?.mark, mark), shows: to.alpha, unseen: !was?.alpha };
  });
  for (const was of old.values()) {
    const row = { from: was, to: { ...was, alpha: 0, leaving: true } as Pose, effect: undefined, bend: undefined, shows: 0, unseen: false };
    const key = source(was.mark);
    if (parents.has(was.key)) {
      // It has become those that came out of it: kept unseen, for the links that end at it.
      row.from = { ...was, alpha: 0, light: 0 };
    } else if (key !== undefined) {
      const into = (listed ??= new Map(marks.map(m => [m.key,m]))).get(key);
      if (into && 'x' in into) {
        row.to = { ...was, ...stands(settled(into)), alpha: 0, leaving: true };
        row.shows = 1;
        returnedTo.add(key);
      }
    }
    rows.push(row);
  }
  for (const row of rows) {
    const { from, to } = row;
    // One that others go back into, and that was not to be seen, is there at the end and not before.
    if (row.unseen && returnedTo.has(to.key)) {
      row.from = { ...to, alpha: 0 };
      row.shows = 0;
      row.effect = undefined;
    }
    moving ||= !!row.effect || !!row.bend || from.alpha !== 1 || from.x !== to.x || from.y !== to.y || from.size !== to.size ||
      from.height !== to.height || from.at !== to.at || from.angle !== to.angle || !!from.light;
  }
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
 * The exact target at completion, including after interrupting a glide. Places, sizes, angles, paths that bend, fading and
 * the dots go by the eased time; a gesture (pulse, shake, light, spin) by the plain one, so that it keeps its shape.
 */
export function picture(move: ReturnType<typeof changes>, fraction: number, ease: Ease = 'linear'): Pose[] {
  const t = Math.max(0, Math.min(1, fraction));
  const e = eased(t, ease);
  const wave = Math.sin(Math.PI*t);
  const out: Pose[] = [];
  for (const { from, to, effect, bend, shows } of move.rows) {
    if (t === 1) {
      if (to.alpha) out.push(to);
      continue;
    }
    const scale = effect === 'pulse' ? 1 + wave*.35 : 1;
    out.push({ key: to.key, mark: bend ? { ...to.mark, path: bend(e) } as Mark : to.mark,
      x: mix(from.x,to.x,e) + (effect === 'shake' ? wave*Math.sin(t*8*Math.PI)*8 : 0),
      y: mix(from.y,to.y,e), size: mix(from.size,to.size,e)*scale,
      height: mix(from.height,to.height,e)*scale, at: mix(from.at,to.at,e),
      angle: mix(from.angle,to.angle,e) + (effect === 'spin' ? Math.PI*2*t : 0),
      light: from.light*(1-t) + (effect === 'light' ? wave : 0), alpha: mix(from.alpha,shows,e),
      ...(to.leaving && { leaving: true }) });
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

/** Where a mark is in a picture: its box in the field's units, turned by `angle` about its middle. */
export interface MarkPlace {
  /** The mark's key. */
  id: string;
  /** Its words. */
  name: string;
  box: { x: number; y: number; width: number; height: number };
  angle: number;
  /** It keeps its proportions as it is pulled: every kind but a box and a bar, which have a height of their own. */
  even?: true;
}

/**
 * Where each mark of a picture is, in the order they are drawn, as `poses` have them: half way through a glide, in a
 * pulse or a shake too. A box and a bar are as high as their height, the others as high as wide, a dot is where it is on
 * its link and a text is as wide as `wide` measures it, its letters never under `smallest` units. A link has no place,
 * nor has a mark that is leaving or is not to be seen.
 */
export function placesOf(poses: readonly Pose[], wide: (text: string, size: number) => number, smallest = 0): MarkPlace[] {
  const all = new Map(poses.map(p => [p.key, p]));
  const places: MarkPlace[] = [];
  for (const p of poses) {
    const m = p.mark;
    if (m.kind === 'link' || p.leaving || !p.alpha) continue;
    let at: Point = p;
    if (m.kind === 'dot') {
      const link = all.get(m.link);
      if (link?.mark.kind !== 'link') continue;
      const a = all.get(link.mark.from), b = all.get(link.mark.to);
      if (!a || !b) continue;
      at = along(a, b, link.mark.route, p.at);
    }
    let width = p.size, height = p.size;
    if (m.kind === 'box' || m.kind === 'bar') height = p.height;
    if (m.kind === 'text') {
      height = Math.max(p.size, smallest);
      width = wide(String(m.value ?? m.words), height);
    }
    // A circle and a dot are drawn alike however far they are turned.
    const angle = m.kind === 'circle' || m.kind === 'dot' ? 0 : p.angle;
    places.push({ id: p.key, name: m.words, box: { x: at.x - width/2, y: at.y - height/2, width, height }, angle,
      ...(m.kind !== 'box' && m.kind !== 'bar' && { even: true }) });
  }
  return places;
}
