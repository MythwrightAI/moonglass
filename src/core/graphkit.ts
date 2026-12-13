// A graph's layout as one function with nothing outside it (decision 0035): the same code lays a graph out on the
// page or in a worker made from its own text (`String(graphLayoutKit)`), so the two give the same places to the last
// bit. It works on arrays (each thing's x and y side by side, each link a pair of places in them), which is also what
// is sent to a worker and back. Nothing here may name anything outside its own body, not even a constant: a bundler's
// minified text of it must still run alone. `graph.ts` offers it by things' ids.

export interface LayoutKit {
  forces: { readonly spacing: number; readonly pull: number; readonly push: number; readonly damping: number; readonly most: number };
  steps: number;
  /** A number from a string, the same each time. */
  seeded(text: string, salt: number): number;
  /** Each thing's first place, from its id: x and y side by side. */
  firstPlaces(ids: readonly string[]): Float64Array;
  /** What moves a thing off another on the very same spot: from its id, the same each time. */
  jitterOf(ids: readonly string[]): Float64Array;
  /** One step of the forces on `xy` (moved in place); how far the most moved thing went. */
  step(xy: Float64Array, links: Int32Array, jitter: Float64Array, strength: number): number;
  strengthAt(step: number, steps?: number): number;
}

export function graphLayoutKit(): LayoutKit {
  const forces = { spacing: 60, pull: 0.04, push: 1600, damping: 0.6, most: 40 };
  const steps = 300;
  const seeded = (text: string, salt: number): number => {
    let h = 2166136261 ^ salt;
    for (let i = 0; i < text.length; i += 1) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
    return ((h >>> 0) % 100000) / 100000;
  };
  const firstPlaces = (ids: readonly string[]): Float64Array => {
    const radius = 40 * Math.sqrt(ids.length + 1);
    const xy = new Float64Array(ids.length * 2);
    ids.forEach((id, i) => {
      const angle = seeded(id, 1) * Math.PI * 2;
      const far = Math.sqrt(seeded(id, 2)) * radius;
      xy[i * 2] = Math.cos(angle) * far;
      xy[i * 2 + 1] = Math.sin(angle) * far;
    });
    return xy;
  };
  const jitterOf = (ids: readonly string[]): Float64Array => Float64Array.from(ids, (id) => seeded(id, 3) - 0.5);
  const step = (xy: Float64Array, links: Int32Array, jitter: Float64Array, strength: number): number => {
    const n = xy.length / 2;
    const moves = new Float64Array(n * 2);
    const cell = forces.spacing * 3;
    // Things by the cell of a grid they are in, in their order, so each pushes only those near it.
    const grid = new Map<number, number[]>();
    const keyOf = (gx: number, gy: number) => (gx + 32768) * 65536 + (gy + 32768);
    for (let i = 0; i < n; i += 1) {
      const key = keyOf(Math.floor(xy[i * 2]! / cell), Math.floor(xy[i * 2 + 1]! / cell));
      const bucket = grid.get(key);
      if (bucket) bucket.push(i);
      else grid.set(key, [i]);
    }
    for (let i = 0; i < n; i += 1) {
      const ax = xy[i * 2]!;
      const ay = xy[i * 2 + 1]!;
      const gx = Math.floor(ax / cell);
      const gy = Math.floor(ay / cell);
      let mx = 0;
      let my = 0;
      for (let dx = -1; dx <= 1; dx += 1) {
        for (let dy = -1; dy <= 1; dy += 1) {
          const bucket = grid.get(keyOf(gx + dx, gy + dy));
          if (!bucket) continue;
          for (const other of bucket) {
            if (other === i) continue;
            let x = ax - xy[other * 2]!;
            let y = ay - xy[other * 2 + 1]!;
            let d2 = x * x + y * y;
            if (d2 < 0.01) {
              x = jitter[i]!;
              y = jitter[other]!;
              d2 = 0.5;
            }
            if (d2 > cell * cell) continue;
            const push = forces.push / d2;
            const d = Math.sqrt(d2);
            mx += (x / d) * push;
            my += (y / d) * push;
          }
        }
      }
      moves[i * 2] = mx - ax * 0.002;
      moves[i * 2 + 1] = my - ay * 0.002;
    }
    for (let l = 0; l < links.length; l += 2) {
      const a = links[l]!;
      const b = links[l + 1]!;
      if (a === b) continue;
      const x = xy[b * 2]! - xy[a * 2]!;
      const y = xy[b * 2 + 1]! - xy[a * 2 + 1]!;
      const d = Math.max(0.01, Math.hypot(x, y));
      const pull = (d - forces.spacing) * forces.pull;
      moves[a * 2] = moves[a * 2]! + (x / d) * pull;
      moves[a * 2 + 1] = moves[a * 2 + 1]! + (y / d) * pull;
      moves[b * 2] = moves[b * 2]! - (x / d) * pull;
      moves[b * 2 + 1] = moves[b * 2 + 1]! - (y / d) * pull;
    }
    let most = 0;
    for (let i = 0; i < n; i += 1) {
      const mx = moves[i * 2]!;
      const my = moves[i * 2 + 1]!;
      const length = Math.hypot(mx, my);
      const kept = Math.min(length, forces.most) * forces.damping * strength;
      if (length > 0) {
        xy[i * 2] = xy[i * 2]! + (mx / length) * kept;
        xy[i * 2 + 1] = xy[i * 2 + 1]! + (my / length) * kept;
      }
      most = Math.max(most, kept);
    }
    return most;
  };
  const strengthAt = (at: number, of = steps): number => Math.max(0.05, 1 - at / of);
  return { forces, steps, seeded, firstPlaces, jitterOf, step, strengthAt };
}

/** What a page sends a worker: a graph to lay out from step `from`, or to stop. */
export type LayoutAsk = { kind: 'lay'; round: number; xy: Float64Array; links: Int32Array; jitter: Float64Array; from: number; steps: number } | { kind: 'stop'; round: number };
/** What a worker sends back as it goes: the places after `step` steps. */
export interface LayoutTold {
  kind: 'places';
  round: number;
  step: number;
  xy: Float64Array;
}

/**
 * A worker's body: lays out what it is asked a slice at a time (12 ms), sending the places after each slice, so a new
 * ask or a stop is heard between them. Run in the worker as `(${graphWorkerMain})(self, ${graphLayoutKit})`.
 */
export function graphWorkerMain(scope: { onmessage: ((event: { data: LayoutAsk }) => void) | null; postMessage(told: LayoutTold, transfer: Transferable[]): void }, kitOf: () => LayoutKit): void {
  const kit = kitOf();
  let round = -1;
  const go = (job: { round: number; xy: Float64Array; links: Int32Array; jitter: Float64Array; at: number; steps: number }) => {
    if (job.round !== round) return;
    const began = performance.now();
    while (job.at < job.steps && performance.now() - began < 12) {
      kit.step(job.xy, job.links, job.jitter, kit.strengthAt(job.at, job.steps));
      job.at += 1;
    }
    const xy = job.xy.slice();
    scope.postMessage({ kind: 'places', round: job.round, step: job.at, xy }, [xy.buffer]);
    if (job.at < job.steps) setTimeout(() => go(job), 0);
  };
  scope.onmessage = (event) => {
    const ask = event.data;
    round = ask.round;
    if (ask.kind === 'lay') go({ round: ask.round, xy: ask.xy, links: ask.links, jitter: ask.jitter, at: ask.from, steps: ask.steps });
  };
}

/** The text a worker is made from: the kit and the body, nothing else. */
export function layoutWorkerText(): string {
  return `(${graphWorkerMain.toString()})(self, ${graphLayoutKit.toString()});`;
}
