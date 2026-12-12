// A path made of straights and arcs, and the point at a distance along it: for anything that moves along a line (a
// conveyor, a rail, a road, a lane). Plain numbers in a plane (x, y), headings in radians from +x towards +y.

export interface PathPoint {
  x: number;
  y: number;
  /** The direction of travel. */
  heading: number;
  /** Which piece it is on, counted from 0. */
  piece: number;
}

type Piece = { kind: 'straight'; length: number } | { kind: 'arc'; radius: number; angle: number; length: number };

export class Path {
  private pieces: Piece[] = [];
  private starts: { x: number; y: number; heading: number; s: number }[] = [];
  private end: { x: number; y: number; heading: number };

  constructor(x = 0, y = 0, heading = 0) {
    this.end = { x, y, heading };
  }

  /** The whole length. */
  get length(): number {
    return this.pieces.reduce((sum, one) => sum + one.length, 0);
  }

  /** A straight `length` long, on from where the path ends. */
  straight(length: number): this {
    return this.add({ kind: 'straight', length: Math.max(0, length) });
  }

  /** An arc of `radius` turning by `angle` radians (positive turns from +x towards +y), on from where the path ends. */
  arc(radius: number, angle: number): this {
    return this.add({ kind: 'arc', radius, angle, length: Math.abs(radius * angle) });
  }

  /** The point `s` along the path, held to its ends. */
  pointAt(s: number): PathPoint {
    if (!this.pieces.length) return { ...this.end, piece: 0 };
    const at = Math.max(0, Math.min(this.length, s));
    let i = this.starts.findIndex((start, k) => at < start.s + this.pieces[k]!.length);
    if (i < 0) i = this.pieces.length - 1;
    const start = this.starts[i]!;
    return { ...walk(start, this.pieces[i]!, at - start.s), piece: i };
  }

  private add(piece: Piece): this {
    this.starts.push({ ...this.end, s: this.length });
    this.pieces.push(piece);
    const next = walk(this.end, piece, piece.length);
    this.end = next;
    return this;
  }
}

function walk(from: { x: number; y: number; heading: number }, piece: Piece, d: number): { x: number; y: number; heading: number } {
  if (piece.kind === 'straight') return { x: from.x + Math.cos(from.heading) * d, y: from.y + Math.sin(from.heading) * d, heading: from.heading };
  const turn = Math.sign(piece.angle) || 1;
  const swept = (d / piece.radius) * turn;
  // The centre lies a radius to the side the arc turns towards.
  const cx = from.x - Math.sin(from.heading) * piece.radius * turn;
  const cy = from.y + Math.cos(from.heading) * piece.radius * turn;
  const heading = from.heading + swept;
  return { x: cx + Math.sin(heading) * piece.radius * turn, y: cy - Math.cos(heading) * piece.radius * turn, heading };
}
