// A petal as a thin curved thing in three dimensions (decision 0176): its outline a closed curve of its own (a cherry's
// broad round petal with its notch, three autumn leaves, a meadow's five), its surface cupped across and along, its tip
// curled back and its edge lightly waved, each a little different by its seed. Turned any way it shows its curve: from
// the side a rim and some of its face, never a straight line.
//
// It is made once for each petal (`shapeOf`) and turned, lit and laid out as triangles each frame (`drawPetal`,
// `drawBlossom`), here and not in a shader, so every rung draws the same picture and a test can measure it. The light
// comes from the upper left and in front: soft over the bend, coming through the thin of a petal lit from behind, the
// inside of the cup a shade deeper. The edge fades over a width of its own, which is also how one out of focus is drawn.

/** The outlines: the cherry's petal; a beech, a maple and a ginkgo leaf; a violet's, a buttercup's, a cornflower's, a
 *  daisy's and a cosmos's petal. */
export type Outline = 'cherry' | 'beech' | 'maple' | 'ginkgo' | 'violet' | 'buttercup' | 'cornflower' | 'daisy' | 'cosmos';

type Point = readonly [number, number];
interface OutlineMade {
  /** The right side, from its base (y −1) to the middle of its tip; the left is its mirror. */
  side: readonly Point[];
  /** How far it is bent: across, along, its tip back, and its edge's wave. */
  across: number;
  along: number;
  curl: number;
  wave: number;
  /** Veins: how many to a fan (a petal), or along a midrib (a leaf), and how strong. */
  veins: number;
  rib: number;
  strength: number;
  /** How thin it is: how much light comes through. */
  thin: number;
  /** What its shade is tinged with: a petal's shadow is a deeper petal, never grey. */
  shadow: readonly [number, number, number];
}

const OUTLINES: Readonly<Record<Outline, OutlineMade>> = {
  cherry: { side: [[0.17, -0.97], [0.34, -0.84], [0.58, -0.54], [0.79, -0.1], [0.88, 0.32], [0.8, 0.67], [0.55, 0.92], [0.22, 1], [0, 0.87]], across: 0.52, along: 0.42, curl: 0.8, wave: 0.07, veins: 15, rib: 0, strength: 0.035, thin: 1, shadow: [0.86, 0.62, 0.72] },
  beech: { side: [[0.025, -1.3], [0.03, -0.96], [0.3, -0.72], [0.52, -0.3], [0.56, 0.08], [0.44, 0.46], [0.22, 0.78], [0.07, 0.95], [0, 1.06]], across: 0.66, along: 0.3, curl: 0.75, wave: 0.1, veins: 7, rib: 1, strength: 0.15, thin: 0.6, shadow: [0.72, 0.5, 0.46] },
  maple: { side: [[0.025, -1.25], [0.03, -0.62], [0.36, -0.74], [0.48, -0.5], [0.4, -0.36], [0.78, -0.3], [1.02, 0.1], [0.7, 0.06], [0.72, 0.26], [0.42, 0.2], [0.34, 0.5], [0.2, 0.6], [0, 1.04]], across: 0.46, along: 0.34, curl: 0.8, wave: 0.12, veins: 5, rib: 1, strength: 0.1, thin: 0.6, shadow: [0.72, 0.48, 0.44] },
  ginkgo: { side: [[0.03, -1.35], [0.035, -0.8], [0.3, -0.42], [0.74, -0.04], [1.02, 0.3], [0.9, 0.5], [0.58, 0.62], [0.26, 0.64], [0.05, 0.56], [0, 0.22]], across: 0.4, along: 0.3, curl: 0.9, wave: 0.15, veins: 27, rib: 0, strength: 0.06, thin: 0.75, shadow: [0.76, 0.56, 0.4] },
  violet: { side: [[0.16, -0.99], [0.34, -0.8], [0.55, -0.42], [0.66, 0.02], [0.62, 0.42], [0.44, 0.76], [0.2, 0.94], [0, 0.97]], across: 0.66, along: 0.34, curl: 0.95, wave: 0.07, veins: 9, rib: 0, strength: 0.09, thin: 0.9, shadow: [0.55, 0.46, 0.74] },
  buttercup: { side: [[0.17, -0.89], [0.4, -0.72], [0.72, -0.3], [0.9, 0.16], [0.84, 0.56], [0.58, 0.84], [0.26, 0.93], [0, 0.94]], across: 0.62, along: 0.5, curl: 0.1, wave: 0.04, veins: 11, rib: 0, strength: 0.03, thin: 0.8, shadow: [0.82, 0.6, 0.36] },
  cornflower: { side: [[0.05, -1], [0.1, -0.6], [0.22, -0.1], [0.46, 0.4], [0.62, 0.86], [0.4, 0.62], [0.28, 0.98], [0.12, 0.66], [0, 1.04]], across: 1.0, along: 0.3, curl: 0.8, wave: 0.06, veins: 7, rib: 0, strength: 0.06, thin: 0.9, shadow: [0.46, 0.5, 0.78] },
  daisy: { side: [[0.12, -0.99], [0.19, -0.7], [0.26, -0.2], [0.3, 0.3], [0.27, 0.72], [0.17, 0.95], [0.06, 1], [0, 0.94]], across: 1.6, along: 0.4, curl: 0.7, wave: 0.04, veins: 5, rib: 0, strength: 0.06, thin: 0.95, shadow: [0.72, 0.66, 0.74] },
  cosmos: { side: [[0.14, -0.99], [0.26, -0.74], [0.46, -0.28], [0.68, 0.24], [0.74, 0.66], [0.56, 0.93], [0.36, 0.86], [0.18, 1], [0, 0.88]], across: 0.56, along: 0.34, curl: 0.9, wave: 0.07, veins: 11, rib: 0, strength: 0.05, thin: 1, shadow: [0.74, 0.42, 0.58] },
};

/** Which outline a petal of a palette has: the cherry's own; a leaf by its seed; a meadow's by the flower its colour is. */
export function outlineOf(palette: string, tint: number, seed: number): Outline {
  if (palette === 'autumn') return (['beech', 'maple', 'beech', 'ginkgo', 'maple'] as const)[Math.floor(Math.abs(seed) * 7.3) % 5]!;
  if (palette === 'wildflower') return (['violet', 'buttercup', 'cornflower', 'daisy', 'cosmos'] as const)[Math.min(4, Math.floor(tint * 5))]!;
  return 'cherry';
}

/** The share of the way from its middle to its edge each ring of points stands at. */
const RINGS = [0.36, 0.66, 0.88] as const;

/** A petal's own shape: its points and normals in its own space (x across, y towards its tip, z into the cup). */
export interface PetalShape {
  outline: Outline;
  /** Points round its edge. */
  round: number;
  /** x, y, z, nx, ny, nz, towards the edge (0 to 1) a point: its middle, then ring by ring, its edge the last. */
  points: Float32Array;
  thin: number;
  veins: number;
  rib: number;
  strength: number;
  shadow: readonly [number, number, number];
}

function random(seed: number): () => number {
  let state = Math.floor(Math.abs(seed) * 65_537) >>> 0 || 1;
  return () => {
    state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
    return state / 4_294_967_296;
  };
}

/** A smooth curve through the side's points (Catmull and Rom's), `each` points a stretch. */
function smoothSide(side: readonly Point[], each: number): Point[] {
  const out: Point[] = [];
  const at = (i: number): Point => (i < 0 ? [-side[1]![0], side[1]![1]] : i >= side.length ? [-side[side.length - 2]![0], side[side.length - 2]![1]] : side[i]!);
  for (let i = 0; i < side.length - 1; i += 1) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let k = 0; k < each; k += 1) {
      const t = k / each;
      const mix = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t);
      out.push([Math.max(0, mix(0)), mix(1)]);
    }
  }
  out.push(side[side.length - 1]!);
  return out;
}

/** A petal's shape from its outline and its seed: how deep its cup, how far its tip is curled, the wave of its edge. */
export function shapeOf(outline: Outline, seed: number, fine = true, bend = 1): PetalShape {
  const made = OUTLINES[outline];
  const rand = random(seed);
  const vary = (by: number) => 1 + (rand() * 2 - 1) * by;
  const [across, along, curl, wave] = [made.across * vary(0.25) * bend, made.along * vary(0.4) * bend, made.curl * vary(0.45) * bend, made.wave * vary(0.5) * bend];
  const [wide, lean, twist] = [vary(0.09), (rand() - 0.5) * 0.14, (rand() - 0.5) * 0.3];
  const phase = rand() * Math.PI * 2;
  const right = smoothSide(made.side, fine ? 3 : 2);
  // Round from the base up the right side, over the tip and down the left; the two ends are one point each.
  const edge: Point[] = [...right, ...right.slice(1, -1).reverse().map(([x, y]): Point => [-x, y])];
  const bent = edge.map(([x, y]): Point => [(x + lean * (1 - y * y) * 0.5) * wide, y]);
  const [cos, sin] = [Math.cos(phase), Math.sin(phase)];
  const height = (x: number, y: number) => {
    const tip = Math.max(0, y - 0.25);
    const ripple = (x * x * x - 3 * x * y * y) * cos - (3 * x * x * y - y * y * y) * sin;
    // The bend eases off towards either end, so neither its tip nor its base is drawn out to a thread or a hook from the side.
    const back = (curl * tip * tip) / (1 + 1.4 * tip);
    const bow = y < 0 ? (along * y * y) / (1 + 0.8 * y * y) : along * y * y;
    return across * x * x + bow - back + twist * x * y * 0.5 + wave * ripple - 0.12;
  };
  const round = bent.length;
  const points = new Float32Array((1 + round * (RINGS.length + 1)) * 7);
  const middle: Point = [0, outline === 'maple' ? -0.1 : outline === 'ginkgo' ? -0.1 : 0.05];
  const put = (at: number, x: number, y: number, out: number) => {
    const e = 0.01;
    const fx = (height(x + e, y) - height(x - e, y)) / (2 * e);
    const fy = (height(x, y + e) - height(x, y - e)) / (2 * e);
    const n = Math.hypot(fx, fy, 1);
    points.set([x, y, height(x, y), -fx / n, -fy / n, 1 / n, out], at * 7);
  };
  put(0, middle[0], middle[1], 0);
  [...RINGS, 1].forEach((ring, r) => bent.forEach(([x, y], i) => put(1 + r * round + i, middle[0] + (x - middle[0]) * ring, middle[1] + (y - middle[1]) * ring, ring)));
  return { outline, round, points, thin: made.thin, veins: made.veins, rib: made.rib, strength: made.strength, shadow: made.shadow };
}

/** Floats a vertex: x, y in device pixels; r, g, b, a, the colour already times its alpha; the veins' phase and strength,
 *  and how far across from a midrib. */
export const VERTEX_FLOATS = 9;

/** Triangles laid out for a painter, its room grown as it is needed and kept between frames. */
export class PetalTriangles {
  vertices = new Float32Array(6000 * VERTEX_FLOATS);
  indices = new Uint32Array(30_000);
  vertexCount = 0;
  indexCount = 0;
  /** Where each petal or blossom begins among the indices. */
  starts: number[] = [];
  /** How coarsely each is laid: 1 at the picture's own pixels, 3 at a third of its size, to be drawn three times as large. */
  grains: number[] = [];

  clear(): void {
    this.starts = [];
    this.grains = [];
    this.vertexCount = 0;
    this.indexCount = 0;
  }

  /** Room for so many more; the arrays are made again, twice as long, where there is none. */
  room(vertices: number, indices: number): void {
    if ((this.vertexCount + vertices) * VERTEX_FLOATS > this.vertices.length) {
      const grown = new Float32Array(Math.max(this.vertices.length * 2, (this.vertexCount + vertices) * VERTEX_FLOATS));
      grown.set(this.vertices);
      this.vertices = grown;
    }
    if (this.indexCount + indices > this.indices.length) {
      const grown = new Uint32Array(Math.max(this.indices.length * 2, this.indexCount + indices));
      grown.set(this.indices);
      this.indices = grown;
    }
  }

  vertex(x: number, y: number, r: number, g: number, b: number, alpha: number, phase = 0, strength = 0, rib = 9): number {
    const v = this.vertices;
    const at = this.vertexCount * VERTEX_FLOATS;
    v[at] = x;
    v[at + 1] = y;
    v[at + 2] = r * alpha;
    v[at + 3] = g * alpha;
    v[at + 4] = b * alpha;
    v[at + 5] = alpha;
    v[at + 6] = phase;
    v[at + 7] = strength;
    v[at + 8] = rib;
    return this.vertexCount++;
  }

  triangle(a: number, b: number, c: number): void {
    this.indices[this.indexCount] = a;
    this.indices[this.indexCount + 1] = b;
    this.indices[this.indexCount + 2] = c;
    this.indexCount += 3;
  }
}

/** How many times one out of focus by `radius` pixels is laid over itself, at most `most`. */
export function copiesOf(radius: number, most: number): number {
  return Math.round(Math.min(most, Math.max(5, 4 + radius * 2.6)));
}

/** How wide the edge of one laid out of focus fades: as far as its copies stand apart, so no copy's own edge is seen. */
export function blurFade(radius: number, most: number): number {
  return 1.5 + radius * Math.max(0.75, 3.6 / Math.sqrt(copiesOf(radius, most)));
}

/**
 * Puts what was laid since `(vertex, index)` out of focus, as a lens does: laid again over a disc of `radius` pixels, each
 * time so faint that together they come to `alpha` where all of them lie, no more than `most` times. It was laid whole, at
 * full strength.
 */
export function outOfFocus(into: PetalTriangles, vertex: number, index: number, radius: number, alpha: number, most = 28): void {
  const copies = copiesOf(radius, most);
  const vertices = into.vertexCount - vertex;
  const indices = into.indexCount - index;
  into.room(vertices * (copies - 1), indices * (copies - 1));
  const { vertices: v, indices: order } = into;
  const each = 1 - Math.pow(1 - Math.min(0.985, alpha), 1 / copies);
  for (let at = vertex * VERTEX_FLOATS; at < into.vertexCount * VERTEX_FLOATS; at += VERTEX_FLOATS) for (let k = 2; k < 6; k += 1) v[at + k] = v[at + k]! * each;
  // The copies first, from the laid one, then the laid one moved to its own place on the disc.
  for (let copy = copies - 1; copy >= 0; copy -= 1) {
    const far = radius * Math.sqrt((copy + 0.5) / copies);
    const [dx, dy] = [Math.cos(copy * 2.39996) * far, Math.sin(copy * 2.39996) * far];
    const shift = copy * vertices;
    const to = (vertex + shift) * VERTEX_FLOATS;
    if (copy > 0) {
      v.copyWithin(to, vertex * VERTEX_FLOATS, (vertex + vertices) * VERTEX_FLOATS);
      for (let i = 0; i < indices; i += 1) order[index + copy * indices + i] = order[index + i]! + shift;
    }
    for (let at = to; at < to + vertices * VERTEX_FLOATS; at += VERTEX_FLOATS) {
      v[at] = v[at]! + dx;
      v[at + 1] = v[at + 1]! + dy;
    }
  }
  into.vertexCount += vertices * (copies - 1);
  into.indexCount += indices * (copies - 1);
}

/** Three axes as columns: where a petal's across, its way to the tip and its cup point on the screen (y down, z near). */
export type Turn = readonly [number, number, number, number, number, number, number, number, number];

/** How a petal is drawn: where (device pixels), how large (its half length), how strongly, and its edge's fade. */
export interface PetalLook {
  x: number;
  y: number;
  size: number;
  alpha: number;
  colour: readonly [number, number, number];
  /** How wide its edge fades, in device pixels: about 1.5 in focus, more out of it. */
  fade: number;
  /** How far behind what is read, 0 to 1: a little greyer. */
  veil: number;
  /** Veins drawn: at full only. */
  veins: boolean;
}

const LIGHT = (() => {
  const n = Math.hypot(-0.52, -0.62, 0.59);
  return [-0.52 / n, -0.62 / n, 0.59 / n] as const;
})();
/** A little of the nearness of near things: how much larger what is nearer the eye is drawn. */
const NEARNESS = 0.1;

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const ease = (from: number, to: number, x: number) => {
  const t = clamp((x - from) / (to - from));
  return t * t * (3 - 2 * t);
};

// Room for one petal's points as they are turned, kept between calls: nothing is made a frame.
const turned = new Float32Array(600 * 4);
const BUCKETS = 24;
/** The most edges of a fold one petal is given, and how wide its edge fades there, in device pixels. */
const FOLDS_MOST = 160;
const FOLD_FADE = 1.3;
const heads = new Int32Array(BUCKETS);
const nexts = new Int32Array(2000);
/** Which side of each stretch of the edge is away from the petal, along the edge's own way round. */
const sides = new Int8Array(600);
/** Which way each face's two triangles lie on the screen: their doubled areas, signed. */
const facing = new Float32Array(2000);
/** The folds' edges: the two points of each, and the third of the triangle it bounds. */
const folds = new Int32Array(FOLDS_MOST * 3);

/**
 * Lays one petal out as triangles: its points turned by `turn` about `(x, y)`, lit, and its faces the farthest first, so a
 * petal that folds over itself is drawn right. `lift` raises it off a blossom's middle (`base`, along its own length).
 */
export function drawPetal(into: PetalTriangles, shape: PetalShape, turn: Turn, look: PetalLook, base = 0): void {
  const { points, round } = shape;
  const rings = RINGS.length + 1;
  const count = 1 + round * rings;
  const [ux, uy, uz, vx, vy, vz, wx, wy, wz] = turn;
  const { size, alpha, colour, veil } = look;
  into.room(count + round * 2 + FOLDS_MOST * 2, (round + round * rings * 2 + FOLDS_MOST * 4) * 3);
  const first = into.vertexCount;
  for (let i = 0; i < count; i += 1) {
    const x = points[i * 7]!;
    const y = points[i * 7 + 1]! + base;
    const z = points[i * 7 + 2]!;
    const near = ux === undefined ? 0 : uz * x + vz * y + wz * z;
    const k = size * (1 + near * NEARNESS);
    turned[i * 4] = look.x + (ux * x + vx * y + wx * z) * k;
    turned[i * 4 + 1] = look.y + (uy * x + vy * y + wy * z) * k;
    turned[i * 4 + 2] = near;
  }
  const half = look.fade / 2;
  const edge = 1 + round * (rings - 1);
  for (let i = 0; i < count; i += 1) {
    const at = i * 7;
    const [px, py] = [points[at]!, points[at + 1]!];
    const [a, b, c] = [points[at + 3]!, points[at + 4]!, points[at + 5]!];
    const out = points[at + 6]!;
    let nx = ux * a + vx * b + wx * c;
    let ny = uy * a + vy * b + wy * c;
    let nz = uz * a + vz * b + wz * c;
    // The face seen: into the cup, or its back.
    const inside = nz >= 0;
    if (!inside) [nx, ny, nz] = [-nx, -ny, -nz];
    const lit = nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2];
    const soft = clamp((lit + 0.35) / 1.35);
    const through = clamp(-lit + 0.12) * shape.thin * (0.55 + 0.45 * out);
    // Into the cup less of the sky is seen; from above a little more.
    const cup = inside ? 1 - 0.2 * (1 - out * out) : 1;
    const sky = 0.5 - 0.5 * ny;
    const shade = clamp((0.2 + 0.2 * sky + 0.78 * soft * soft) * cup);
    // Deeper towards its base, paler towards its tip.
    const along = ease(-1, 0.35, py);
    const shine = 0.1 * Math.pow(clamp(nz * 0.62 + lit * 0.5), 10);
    const ink = (one: number, deep: number, shadow: number) => {
      const own = one * (deep + (1 - deep) * along);
      const pale = own + (1 - own) * 0.2 * along;
      // From its shade (a deeper petal) to its light.
      const under = pale * shadow * 0.86;
      return Math.min(1, under + (pale - under) * shade + pale * pale * through * 0.42 + shine);
    };
    let [r, g, bl] = [ink(colour[0], 0.98, shape.shadow[0]), ink(colour[1], 0.76, shape.shadow[1]), ink(colour[2], 0.85, shape.shadow[2])];
    if (veil > 0) {
      const grey = 0.3 * r + 0.5 * g + 0.2 * bl;
      [r, g, bl] = [r + (grey - r) * 0.3 * veil, g + (grey - g) * 0.3 * veil, bl + (grey - bl) * 0.3 * veil];
    }
    // How far in from its edge it is, as drawn: over the fade's half it comes to its whole strength.
    let cover = 1;
    const ring = i === 0 ? -1 : Math.floor((i - 1) / round);
    if (i >= edge) cover = 0.5;
    else if (half > 1) {
      const rim = edge + (i === 0 ? 0 : (i - 1) % round);
      const from = ring < 0 ? Infinity : Math.hypot(turned[rim * 4]! - turned[i * 4]!, turned[rim * 4 + 1]! - turned[i * 4 + 1]!);
      cover = 0.5 + 0.5 * ease(0, half, from);
    }
    const body = 0.98 - 0.07 * along * shape.thin;
    // An end seen from its side dissolves rather than standing out as a thread.
    const end = shape.rib ? 1 : half > 1 ? 1 - ease(0.2, 0.8, Math.abs(py)) * (1 - ease(0.1, 0.75, nz)) : 1 - ease(0.5, 0.95, Math.abs(py)) * (1 - ease(0.04, 0.4, nz));
    const veins = look.veins ? shape.strength : 0;
    const phase = shape.rib ? (py - Math.abs(px) * 0.85) * shape.veins : Math.atan2(px, py + 1.25) * shape.veins;
    into.vertex(turned[i * 4]!, turned[i * 4 + 1]!, r, g, bl, alpha * body * cover * end, phase, veins * (shape.rib ? 1 : ease(0.1, 0.5, out)), shape.rib ? px : 9);
  }
  // Its edge let out over the fade, off along the way the edge faces on the screen: each stretch of it to the side away
  // from the petal, which where the petal is seen from its side is not the same side all along.
  const skirt = into.vertexCount;
  const v = into.vertices;
  const ring = first + edge;
  for (let i = 0; i < round; i += 1) {
    const [here, next] = [(ring + i) * VERTEX_FLOATS, (ring + ((i + 1) % round)) * VERTEX_FLOATS];
    const [inner, innerNext] = [here - round * VERTEX_FLOATS, next - round * VERTEX_FLOATS];
    const out = (v[next + 1]! - v[here + 1]!) * (v[here]! + v[next]! - v[inner]! - v[innerNext]!) - (v[next]! - v[here]!) * (v[here + 1]! + v[next + 1]! - v[inner + 1]! - v[innerNext + 1]!);
    sides[i] = out < 0 ? -1 : 1;
  }
  for (let i = 0; i < round; i += 1) {
    const [before, after] = [edge + ((i + round - 1) % round), edge + ((i + 1) % round)];
    const [tx, ty] = [turned[after * 4]! - turned[before * 4]!, turned[after * 4 + 1]! - turned[before * 4 + 1]!];
    const length = Math.hypot(tx, ty) || 1;
    const [ox, oy] = [(ty / length) * half, (-tx / length) * half];
    const at = (ring + i) * VERTEX_FLOATS;
    const [x, y] = [v[at]!, v[at + 1]!];
    into.vertex(x + ox, y + oy, 0, 0, 0, 0, v[at + 6]!, v[at + 7]!, v[at + 8]!);
    into.vertex(x - ox, y - oy, 0, 0, 0, 0, v[at + 6]!, v[at + 7]!, v[at + 8]!);
  }
  // In focus the edge itself is drawn in by the same half, whole: a crisp edge about a pixel wide.
  if (half <= 1) {
    for (let i = 0; i < round; i += 1) {
      const at = (ring + i) * VERTEX_FLOATS;
      const out = (skirt + i * 2) * VERTEX_FLOATS;
      const [ox, oy] = [v[out]! - v[at]!, v[out + 1]! - v[at + 1]!];
      const [ix, iy] = [v[at]! - v[at - round * VERTEX_FLOATS]!, v[at + 1]! - v[at - round * VERTEX_FLOATS + 1]!];
      // Never past the points within it, where the edge is seen from its side: it would come out on the other side.
      const most = Math.min(1, (0.8 * Math.abs(ox * ix + oy * iy)) / Math.max(1e-6, ox * ox + oy * oy));
      const side = ((sides[i]! + sides[(i + round - 1) % round]!) / 2) * most;
      v[at] = v[at]! - ox * side;
      v[at + 1] = v[at + 1]! - oy * side;
      for (let k = 2; k < 6; k += 1) v[at + k] = v[at + k]! * 2;
    }
  }
  // The farthest faces first, sorted into a few bands of depth.
  heads.fill(-1);
  const faces = round * (rings + 1);
  const depthOf = (a: number, b: number) => turned[a * 4 + 2]! + turned[b * 4 + 2]!;
  let [low, high] = [Infinity, -Infinity];
  for (let i = 0; i < count; i += 1) {
    const z = turned[i * 4 + 2]!;
    if (z < low) low = z;
    if (z > high) high = z;
  }
  const scale = (BUCKETS - 1) / Math.max(1e-6, (high - low) * 2);
  const folded = foldsOf(v, first, round, rings);
  const strips = into.vertexCount;
  const reach = Math.max(FOLD_FADE, half);
  for (let f = 0; f < folded; f += 1) {
    const [a, b, c] = [folds[f * 3]!, folds[f * 3 + 1]!, folds[f * 3 + 2]!];
    const [ax, ay] = [v[(first + a) * VERTEX_FLOATS]!, v[(first + a) * VERTEX_FLOATS + 1]!];
    const [bx, by] = [v[(first + b) * VERTEX_FLOATS]!, v[(first + b) * VERTEX_FLOATS + 1]!];
    const long = Math.hypot(bx - ax, by - ay) || 1;
    let [ox, oy] = [((by - ay) / long) * reach, (-(bx - ax) / long) * reach];
    if (ox * (v[(first + c) * VERTEX_FLOATS]! - ax) + oy * (v[(first + c) * VERTEX_FLOATS + 1]! - ay) > 0) [ox, oy] = [-ox, -oy];
    into.vertex(ax + ox, ay + oy, 0, 0, 0, 0);
    into.vertex(bx + ox, by + oy, 0, 0, 0, 0);
    const bucket = Math.min(BUCKETS - 1, Math.max(0, Math.floor((depthOf(a, b) - 2 * low) * scale)));
    nexts[faces + f] = heads[bucket]!;
    heads[bucket] = faces + f;
  }
  for (let face = faces - 1; face >= 0; face -= 1) {
    const ring = Math.floor(face / round);
    const i = face % round;
    const inner = ring === 0 ? 0 : 1 + (ring - 1) * round + i;
    const outer = ring === rings ? inner : 1 + ring * round + i;
    const bucket = Math.min(BUCKETS - 1, Math.max(0, Math.floor((depthOf(inner, outer) - 2 * low) * scale)));
    nexts[face] = heads[bucket]!;
    heads[bucket] = face;
  }
  for (let bucket = 0; bucket < BUCKETS; bucket += 1) {
    for (let face = heads[bucket]!; face >= 0; face = nexts[face]!) {
      if (face >= faces) {
        const f = face - faces;
        const [a, b] = [first + folds[f * 3]!, first + folds[f * 3 + 1]!];
        // Two layers of the petal end at a fold. Laid faintly, as one out of focus is, each shows through the other, so each
        // is faded out there: with one strip for both the fold would be a step from two layers to one.
        for (let layer = half > 1 ? 2 : 1; layer > 0; layer -= 1) {
          into.triangle(a, b, strips + f * 2 + 1);
          into.triangle(a, strips + f * 2 + 1, strips + f * 2);
        }
        continue;
      }
      const ring = Math.floor(face / round);
      const i = face % round;
      const j = (i + 1) % round;
      if (ring === 0) {
        into.triangle(first, first + 1 + i, first + 1 + j);
        continue;
      }
      const inner = first + 1 + (ring - 1) * round;
      if (ring === rings) {
        const side = sides[i]! > 0 ? 0 : 1;
        into.triangle(inner + i, skirt + i * 2 + side, skirt + j * 2 + side);
        into.triangle(inner + i, skirt + j * 2 + side, inner + j);
        continue;
      }
      const outer = first + 1 + ring * round;
      into.triangle(inner + i, outer + i, outer + j);
      into.triangle(inner + i, outer + j, inner + j);
    }
  }
}

/**
 * Where a petal turns away from the eye within its outline: the edges between a triangle seen from its front and one seen
 * from its back, kept in `folds`; how many. An edge left as the triangles end there would be steps, not a line, so each is
 * given a strip that fades over about a pixel, as the outline is.
 */
function foldsOf(v: Float32Array, first: number, round: number, rings: number): number {
  const area = (a: number, b: number, c: number) => {
    const [p, q, r] = [(first + a) * VERTEX_FLOATS, (first + b) * VERTEX_FLOATS, (first + c) * VERTEX_FLOATS];
    return (v[q]! - v[p]!) * (v[r + 1]! - v[p + 1]!) - (v[r]! - v[p]!) * (v[q + 1]! - v[p + 1]!);
  };
  const point = (ring: number, i: number) => (ring === 0 ? 0 : 1 + (ring - 1) * round + (i % round));
  // Two triangles a face, from the middle out: (inner, outer, outer's next) and (inner, outer's next, inner's next).
  for (let ring = 0; ring < rings; ring += 1) {
    for (let i = 0; i < round; i += 1) {
      const at = (ring * round + i) * 2;
      facing[at] = area(point(ring, i), point(ring + 1, i), point(ring + 1, i + 1));
      facing[at + 1] = ring === 0 ? 0 : area(point(ring, i), point(ring + 1, i + 1), point(ring, i + 1));
    }
  }
  let found = 0;
  const between = (one: number, other: number, a: number, b: number, ofOne: number, ofOther: number) => {
    const [p, q] = [facing[one]!, facing[other]!];
    if (p * q >= 0 || found >= FOLDS_MOST) return;
    folds[found * 3] = a;
    folds[found * 3 + 1] = b;
    folds[found * 3 + 2] = Math.abs(p) > Math.abs(q) ? ofOne : ofOther;
    found += 1;
  };
  for (let ring = 0; ring < rings; ring += 1) {
    for (let i = 0; i < round; i += 1) {
      const at = (ring * round + i) * 2;
      const beside = (ring * round + ((i + 1) % round)) * 2;
      const [inner, outer, outerNext, innerNext] = [point(ring, i), point(ring + 1, i), point(ring + 1, i + 1), point(ring, i + 1)];
      // With the face beside it, with its own other half, and with the ring further out.
      between(ring === 0 ? at : at + 1, beside, innerNext, outerNext, ring === 0 ? outer : inner, point(ring + 1, i + 2));
      if (ring > 0) between(at, at + 1, inner, outerNext, outer, innerNext);
      if (ring < rings - 1) between(at, ((ring + 1) * round + i) * 2 + 1, outer, outerNext, inner, point(ring + 2, i + 1));
    }
  }
  return found;
}

/**
 * A turn brought round towards the eye by `by`, for one close to it and out of focus: the nearer to edge-on the more, so it
 * goes through its thin side quickly and is never long a line of blurred folds. Nothing jumps: face on and edge on stay.
 */
export function towardsEye(turn: Turn, by: number): Turn {
  const [nx, ny, nz] = [turn[6], turn[7], turn[8]];
  const flat = Math.hypot(nx, ny);
  if (flat < 1e-4 || by <= 0) return turn;
  const angle = Math.atan2(flat, nz);
  const less = by * Math.sin(2 * angle);
  // Round the axis on the screen that the lean is about.
  const [ax, ay] = [-ny / flat, nx / flat];
  const [c, s] = [Math.cos(-less), Math.sin(-less)];
  const out: number[] = [];
  for (let axis = 0; axis < 3; axis += 1) {
    const [x, y, z] = [turn[axis * 3]!, turn[axis * 3 + 1]!, turn[axis * 3 + 2]!];
    const along = (ax * x + ay * y) * (1 - c);
    out.push(x * c + ay * z * s + ax * along, y * c - ax * z * s + ay * along, z * c + (ax * y - ay * x) * s);
  }
  return out as unknown as Turn;
}

/** The turn of a unit quaternion (w, x, y, z), a petal's own y (towards its tip) pointing up the screen when unturned. */
export function turnOf(q: readonly [number, number, number, number]): Turn {
  const [w, x, y, z] = q;
  return [
    1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y),
    -2 * (x * y - w * z), -(1 - 2 * (x * x + z * z)), -2 * (y * z + w * x),
    2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y),
  ];
}

/** One turn, then another within it: `inner`'s axes carried by `outer`. */
function within(outer: Turn, inner: Turn): Turn {
  const out: number[] = [];
  for (let axis = 0; axis < 3; axis += 1) {
    const [a, b, c] = [inner[axis * 3]!, inner[axis * 3 + 1]!, inner[axis * 3 + 2]!];
    for (let k = 0; k < 3; k += 1) out.push(outer[k]! * a + outer[3 + k]! * b + outer[6 + k]! * c);
  }
  return out as unknown as Turn;
}

/** How a blossom of a palette stands: how many petals, its middle's colour, and how many stamens. */
const HEART = { cherry: [1, 0.84, 0.45], other: [0.98, 0.78, 0.25] } as const;

/**
 * Lays a whole blossom out: five of the same petals round its middle, lifted as a cup while it opens (`open`, 0 to 1), the
 * farther first, its stamens over them where it faces the eye and under them where it does not.
 */
export function drawBlossom(into: PetalTriangles, shapes: readonly PetalShape[], turn: Turn, look: PetalLook, open: number, seed: number): void {
  const lift = ((1 - ease(0, 1, open)) * 62 + 16) * (Math.PI / 180);
  const petals = shapes.map((shape, i) => {
    const round = (i / shapes.length) * Math.PI * 2 + seed;
    const [c, s, cl, sl] = [Math.cos(round), Math.sin(round), Math.cos(lift), Math.sin(lift)];
    // Its way to the tip leans from the blossom's plane towards its face; its cup leans in over the middle.
    const own = within(turn, [c, s, 0, -s * cl, c * cl, sl, s * sl, -c * sl, cl]);
    return { shape, own, near: own[5] };
  });
  petals.sort((a, b) => a.near - b.near);
  const facing = turn[8] > 0;
  const stamens = () => drawStamens(into, turn, look, open, seed, shapes[0]?.outline === 'cherry' ? HEART.cherry : HEART.other);
  if (!facing) stamens();
  for (const one of petals) drawPetal(into, one.shape, one.own, { ...look, size: look.size * 0.54 }, 1.06);
  if (facing) stamens();
}

/** A blossom's stamens: fine threads fanned from its middle, each with its bead. */
function drawStamens(into: PetalTriangles, turn: Turn, look: PetalLook, open: number, seed: number, heart: readonly [number, number, number]): void {
  const rand = random(seed + 1);
  const at = (x: number, y: number, z: number): [number, number] => [look.x + (turn[0] * x + turn[3] * y + turn[6] * z) * look.size, look.y + (turn[1] * x + turn[4] * y + turn[7] * z) * look.size];
  const count = look.size > 14 ? 15 : 8;
  const spread = 0.12 + 0.22 * open;
  const bead = Math.max(0.8, look.size * 0.032);
  const line = Math.max(0.6, look.size * 0.013);
  into.room(count * 14, count * 40);
  for (let i = 0; i < count; i += 1) {
    const round = (i / count) * Math.PI * 2 + rand() * 0.5;
    const far = spread * (0.45 + 0.55 * rand());
    const [ax, ay] = at(0, 0, 0.04);
    const [bx, by] = at(Math.cos(round) * far, Math.sin(round) * far, 0.3 - far * 0.35);
    const length = Math.hypot(bx - ax, by - ay) || 1;
    const [ox, oy] = [(-(by - ay) / length) * line, ((bx - ax) / length) * line];
    const thread = look.alpha * 0.75;
    const a = into.vertex(ax + ox, ay + oy, 0.95, 0.72, 0.74, 0);
    const b = into.vertex(ax, ay, 0.86, 0.5, 0.56, thread);
    const c = into.vertex(ax - ox, ay - oy, 0.95, 0.72, 0.74, 0);
    const d = into.vertex(bx + ox, by + oy, 1, 0.9, 0.86, 0);
    const e = into.vertex(bx, by, 1, 0.92, 0.88, thread);
    const f = into.vertex(bx - ox, by - oy, 1, 0.9, 0.86, 0);
    for (const [p, q, r, s] of [[a, b, d, e], [b, c, e, f]] as const) {
      into.triangle(p, q, s);
      into.triangle(p, s, r);
    }
    const middle = into.vertex(bx, by, heart[0], heart[1], heart[2], look.alpha);
    const ring: number[] = [];
    for (let k = 0; k < 7; k += 1) {
      const turn7 = (k / 7) * Math.PI * 2;
      ring.push(into.vertex(bx + Math.cos(turn7) * bead * 1.5, by + Math.sin(turn7) * bead * 1.5, heart[0] * 0.8, heart[1] * 0.75, heart[2] * 0.6, k < 0 ? 0 : look.alpha * 0.12));
    }
    for (let k = 0; k < 7; k += 1) into.triangle(middle, ring[k]!, ring[(k + 1) % 7]!);
  }
}

/** How dark a vein is at a point of a triangle, from its phase, its strength and how far it is from a midrib: what every
 *  rung's last step takes off the colour (`VEIN_GLSL` says the same to a shader). */
export function veinAt(phase: number, strength: number, rib: number): number {
  const wave = 0.5 + 0.5 * Math.cos(phase * Math.PI * 2);
  const fine = wave * wave * wave * wave * wave * wave;
  return 1 - strength * (fine + 1.6 * Math.exp(-rib * rib * 900));
}
