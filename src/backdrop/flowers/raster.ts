// The petals' triangles drawn by hand into a picture (decision 0176), for the rung with no triangles of its own: the same
// colours, edges and veins as the shaders draw, a pixel at a time, only where a petal is.

import type { PetalTriangles } from '../../core/petalmesh.ts';
import { VERTEX_FLOATS, veinAt } from '../../core/petalmesh.ts';

/** A picture being drawn, its colours times their alpha: `width` across, four floats a pixel. */
export interface Picture {
  data: Float32Array;
  width: number;
  height: number;
}

/** The part of a picture drawn in: from its left and top up to its right and foot. */
export interface Within {
  left: number;
  top: number;
  right: number;
  foot: number;
}

/**
 * Draws what was laid out from one index to another over a picture, moved by `(dx, dy)`, nothing outside `within`. A pixel is a triangle's where its
 * middle is in it; one on the line between two is the one's or the other's, never both.
 */
export function drawTriangles(laid: PetalTriangles, from: number, to: number, into: Picture, dx: number, dy: number, within: Within = { left: 0, top: 0, right: into.width, foot: into.height }): void {
  const { vertices: v, indices } = laid;
  const { data, width } = into;
  for (let i = from; i < to; i += 3) {
    const a = indices[i]! * VERTEX_FLOATS;
    let b = indices[i + 1]! * VERTEX_FLOATS;
    let c = indices[i + 2]! * VERTEX_FLOATS;
    const ax = v[a]! + dx;
    const ay = v[a + 1]! + dy;
    let area = (v[b]! + dx - ax) * (v[c + 1]! + dy - ay) - (v[c]! + dx - ax) * (v[b + 1]! + dy - ay);
    if (area < 0) {
      [b, c] = [c, b];
      area = -area;
    }
    if (area < 1e-6) continue;
    const [bx, by, cx, cy] = [v[b]! + dx, v[b + 1]! + dy, v[c]! + dx, v[c + 1]! + dy];
    const left = Math.max(within.left, Math.ceil(Math.min(ax, bx, cx) - 0.5));
    const right = Math.min(within.right - 1, Math.floor(Math.max(ax, bx, cx) - 0.5));
    const top = Math.max(within.top, Math.ceil(Math.min(ay, by, cy) - 0.5));
    const foot = Math.min(within.foot - 1, Math.floor(Math.max(ay, by, cy) - 0.5));
    // A pixel right on an edge goes to the triangle whose edge runs up, or right along a top: the other has it running back.
    const mine = (ex: number, ey: number) => ey < 0 || (ey === 0 && ex > 0);
    const [onA, onB, onC] = [mine(cx - bx, cy - by), mine(ax - cx, ay - cy), mine(bx - ax, by - ay)];
    const veined = v[a + 7]! > 0 || v[b + 7]! > 0 || v[c + 7]! > 0;
    for (let y = top; y <= foot; y += 1) {
      for (let x = left; x <= right; x += 1) {
        const px = x + 0.5;
        const py = y + 0.5;
        const wa = (cx - bx) * (py - by) - (cy - by) * (px - bx);
        const wb = (ax - cx) * (py - cy) - (ay - cy) * (px - cx);
        const wc = (bx - ax) * (py - ay) - (by - ay) * (px - ax);
        if (wa < 0 || wb < 0 || wc < 0 || (wa === 0 && !onA) || (wb === 0 && !onB) || (wc === 0 && !onC)) continue;
        const [p, q, r] = [wa / area, wb / area, wc / area];
        const alpha = v[a + 5]! * p + v[b + 5]! * q + v[c + 5]! * r;
        const dark = veined ? veinAt(v[a + 6]! * p + v[b + 6]! * q + v[c + 6]! * r, v[a + 7]! * p + v[b + 7]! * q + v[c + 7]! * r, v[a + 8]! * p + v[b + 8]! * q + v[c + 8]! * r) : 1;
        const at = (y * width + x) * 4;
        const under = 1 - alpha;
        for (let k = 0; k < 3; k += 1) data[at + k] = (v[a + 2 + k]! * p + v[b + 2 + k]! * q + v[c + 2 + k]! * r) * dark + data[at + k]! * under;
        data[at + 3] = alpha + data[at + 3]! * under;
      }
    }
  }
}
