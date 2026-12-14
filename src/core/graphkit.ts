// A graph's layout as one function with nothing outside it (decision 0035): the same code lays a graph out on the
// page or in a worker made from its own text (`String(graphLayoutKit)`), so the two give the same places to the last
// bit. It works on arrays (each thing's x and y side by side, each link a pair of places in them), which is also what
// is sent to a worker and back. Nothing here may name anything outside its own body, not even a constant: a bundler's
// minified text of it must still run alone. `graph.ts` offers it by things' ids.

/** How a layout's forces pull and push (decision 0035; gap 65 lets an app tune them): every one has the kit's usual. */
export interface LayoutForces {
  /** How far apart a link pulls its ends, in the layout's units. */
  readonly spacing: number;
  /** How hard a link pulls, as a share of how far it is from its spacing. */
  readonly pull: number;
  /** How hard every thing pushes off those near it (over the distance squared). */
  readonly push: number;
  /** How much of each step's move is kept. */
  readonly damping: number;
  /** The most a thing moves in a step. */
  readonly most: number;
  /** How hard everything is pulled to the middle, as a share of how far it is from it. */
  readonly centre: number;
}

export interface LayoutKit {
  forces: LayoutForces;
  steps: number;
  /** A number from a string, the same each time. */
  seeded(text: string, salt: number): number;
  /** Each thing's first place, from its id: x and y side by side (and z, in three dimensions). */
  firstPlaces(ids: readonly string[], dims?: 2 | 3): Float64Array;
  /** What moves a thing off another on the very same spot: from its id, the same each time. */
  jitterOf(ids: readonly string[]): Float64Array;
  /** One step of the forces on `xy` (moved in place, `dims` numbers a thing); how far the most moved thing went. */
  step(xy: Float64Array, links: Int32Array, jitter: Float64Array, strength: number, dims?: 2 | 3): number;
  strengthAt(step: number, steps?: number): number;
}

export function graphLayoutKit(given?: Partial<LayoutForces>): LayoutKit {
  const forces: LayoutForces = { spacing: 60, pull: 0.04, push: 1600, damping: 0.6, most: 40, centre: 0.002, ...given };
  const steps = 300;
  const seeded = (text: string, salt: number): number => {
    let h = 2166136261 ^ salt;
    for (let i = 0; i < text.length; i += 1) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
    return ((h >>> 0) % 100000) / 100000;
  };
  const firstPlaces = (ids: readonly string[], dims: 2 | 3 = 2): Float64Array => {
    if (dims === 3) {
      // In a ball as wide as the graph needs: a direction and a distance from the id.
      const radius = 40 * Math.cbrt(ids.length + 1) * 1.6;
      const xyz = new Float64Array(ids.length * 3);
      ids.forEach((id, i) => {
        const angle = seeded(id, 1) * Math.PI * 2;
        const up = Math.acos(2 * seeded(id, 4) - 1);
        const far = Math.cbrt(seeded(id, 2)) * radius;
        xyz[i * 3] = Math.cos(angle) * Math.sin(up) * far;
        xyz[i * 3 + 1] = Math.sin(angle) * Math.sin(up) * far;
        xyz[i * 3 + 2] = Math.cos(up) * far;
      });
      return xyz;
    }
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
  const step = (xy: Float64Array, links: Int32Array, jitter: Float64Array, strength: number, dims: 2 | 3 = 2): number => {
    if (dims === 3) return step3(xy, links, jitter, strength);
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
      moves[i * 2] = mx - ax * forces.centre;
      moves[i * 2 + 1] = my - ay * forces.centre;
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
  // The same forces in three dimensions: a grid of cubes, and z beside x and y.
  const step3 = (xyz: Float64Array, links: Int32Array, jitter: Float64Array, strength: number): number => {
    const n = xyz.length / 3;
    const moves = new Float64Array(n * 3);
    const cell = forces.spacing * 3;
    const grid = new Map<number, number[]>();
    const keyOf = (gx: number, gy: number, gz: number) => ((gx + 1024) * 2048 + (gy + 1024)) * 2048 + (gz + 1024);
    const cellOf = (v: number) => Math.max(-1023, Math.min(1023, Math.floor(v / cell)));
    for (let i = 0; i < n; i += 1) {
      const key = keyOf(cellOf(xyz[i * 3]!), cellOf(xyz[i * 3 + 1]!), cellOf(xyz[i * 3 + 2]!));
      const bucket = grid.get(key);
      if (bucket) bucket.push(i);
      else grid.set(key, [i]);
    }
    for (let i = 0; i < n; i += 1) {
      const ax = xyz[i * 3]!;
      const ay = xyz[i * 3 + 1]!;
      const az = xyz[i * 3 + 2]!;
      const gx = cellOf(ax);
      const gy = cellOf(ay);
      const gz = cellOf(az);
      let mx = 0;
      let my = 0;
      let mz = 0;
      for (let dx = -1; dx <= 1; dx += 1) {
        for (let dy = -1; dy <= 1; dy += 1) {
          for (let dz = -1; dz <= 1; dz += 1) {
            const bucket = grid.get(keyOf(gx + dx, gy + dy, gz + dz));
            if (!bucket) continue;
            for (const other of bucket) {
              if (other === i) continue;
              let x = ax - xyz[other * 3]!;
              let y = ay - xyz[other * 3 + 1]!;
              let z = az - xyz[other * 3 + 2]!;
              let d2 = x * x + y * y + z * z;
              if (d2 < 0.01) {
                x = jitter[i]!;
                y = jitter[other]!;
                z = jitter[i]! - jitter[other]!;
                d2 = 0.5;
              }
              if (d2 > cell * cell) continue;
              const push = forces.push / d2;
              const d = Math.sqrt(d2);
              mx += (x / d) * push;
              my += (y / d) * push;
              mz += (z / d) * push;
            }
          }
        }
      }
      moves[i * 3] = mx - ax * forces.centre;
      moves[i * 3 + 1] = my - ay * forces.centre;
      moves[i * 3 + 2] = mz - az * forces.centre;
    }
    for (let l = 0; l < links.length; l += 2) {
      const a = links[l]!;
      const b = links[l + 1]!;
      if (a === b) continue;
      const x = xyz[b * 3]! - xyz[a * 3]!;
      const y = xyz[b * 3 + 1]! - xyz[a * 3 + 1]!;
      const z = xyz[b * 3 + 2]! - xyz[a * 3 + 2]!;
      const d = Math.max(0.01, Math.hypot(x, y, z));
      const pull = (d - forces.spacing) * forces.pull;
      const px = (x / d) * pull;
      const py = (y / d) * pull;
      const pz = (z / d) * pull;
      moves[a * 3] = moves[a * 3]! + px;
      moves[a * 3 + 1] = moves[a * 3 + 1]! + py;
      moves[a * 3 + 2] = moves[a * 3 + 2]! + pz;
      moves[b * 3] = moves[b * 3]! - px;
      moves[b * 3 + 1] = moves[b * 3 + 1]! - py;
      moves[b * 3 + 2] = moves[b * 3 + 2]! - pz;
    }
    let most = 0;
    for (let i = 0; i < n; i += 1) {
      const mx = moves[i * 3]!;
      const my = moves[i * 3 + 1]!;
      const mz = moves[i * 3 + 2]!;
      const length = Math.hypot(mx, my, mz);
      const kept = Math.min(length, forces.most) * forces.damping * strength;
      if (length > 0) {
        xyz[i * 3] = xyz[i * 3]! + (mx / length) * kept;
        xyz[i * 3 + 1] = xyz[i * 3 + 1]! + (my / length) * kept;
        xyz[i * 3 + 2] = xyz[i * 3 + 2]! + (mz / length) * kept;
      }
      most = Math.max(most, kept);
    }
    return most;
  };
  const strengthAt = (at: number, of = steps): number => Math.max(0.05, 1 - at / of);
  return { forces, steps, seeded, firstPlaces, jitterOf, step, strengthAt };
}

/** What a page sends a worker: a graph to lay out from step `from`, or to stop. */
export type LayoutAsk = { kind: 'lay'; round: number; xy: Float64Array; links: Int32Array; jitter: Float64Array; from: number; steps: number; forces?: Partial<LayoutForces>; dims?: 2 | 3 } | { kind: 'stop'; round: number };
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
export function graphWorkerMain(scope: { onmessage: ((event: { data: LayoutAsk }) => void) | null; postMessage(told: LayoutTold, transfer: Transferable[]): void }, kitOf: (given?: Partial<LayoutForces>) => LayoutKit): void {
  let round = -1;
  const go = (job: { round: number; kit: LayoutKit; dims: 2 | 3; xy: Float64Array; links: Int32Array; jitter: Float64Array; at: number; steps: number }) => {
    if (job.round !== round) return;
    const { kit } = job;
    const began = performance.now();
    while (job.at < job.steps && performance.now() - began < 12) {
      kit.step(job.xy, job.links, job.jitter, kit.strengthAt(job.at, job.steps), job.dims);
      job.at += 1;
    }
    const xy = job.xy.slice();
    scope.postMessage({ kind: 'places', round: job.round, step: job.at, xy }, [xy.buffer]);
    if (job.at < job.steps) setTimeout(() => go(job), 0);
  };
  scope.onmessage = (event) => {
    const ask = event.data;
    round = ask.round;
    if (ask.kind === 'lay') go({ round: ask.round, kit: kitOf(ask.forces), dims: ask.dims ?? 2, xy: ask.xy, links: ask.links, jitter: ask.jitter, at: ask.from, steps: ask.steps });
  };
}

/** The text a worker is made from: the kit and the body, nothing else. */
export function layoutWorkerText(): string {
  return `(${graphWorkerMain.toString()})(self, ${graphLayoutKit.toString()});`;
}
