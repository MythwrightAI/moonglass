import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Rect } from '../src/core/flow.ts';
import type { Candidate, Kept } from '../src/core/placement.ts';
import { BETTER_AFTER, bestOf, candidateOf, CORNERS, crosses, fits, LEADS, orderOf, steadyPlacement } from '../src/core/placement.ts';

const view = { width: 1440, height: 860 };
const sizes = { full: { width: 214, height: 180 }, short: { width: 214, height: 54 } };

/** Whether a candidate's label (with the margin) meets a place, or its leader crosses one. */
function meets(candidate: Candidate, rects: readonly Rect[]): boolean {
  const m = LEADS.content;
  const { box } = candidate;
  return rects.some(
    (r) =>
      (box.x < r.x + r.width + m && box.x + box.width > r.x - m && box.y < r.y + r.height + m && box.y + box.height > r.y - m) ||
      crosses(candidate.from, candidate.elbow, r) ||
      crosses(candidate.elbow, candidate.to, r),
  );
}

test('with nothing kept clear, the label goes up and to the right, as before', () => {
  const shown = bestOf(500, 500, 40, sizes, view, []);
  assert.equal(shown.candidate?.corner, 'upper-right');
  assert.equal(shown.short, false);
});

test('a bubble just below the field: the label goes below or sideways, never under the field', () => {
  // The field across the middle, the bubble just under it (its rim 20 px below).
  const field: Rect = { x: 360, y: 470, width: 720, height: 52, radius: 14 };
  for (const x of [380, 600, 720, 900, 1060]) {
    const shown = bestOf(x, 470 + 52 + 20 + 40, 40, sizes, view, [field]);
    assert.ok(shown.candidate, `a label at ${x}`);
    assert.ok(!['upper-right', 'upper-left'].includes(shown.candidate!.corner) || !meets(shown.candidate!, [field]), `${shown.candidate!.corner} at ${x}`);
    assert.equal(meets(shown.candidate!, [field]), false, `the label at ${x} (${shown.candidate!.corner}) is clear of the field`);
  }
});

test('the order leads away from the nearest content: below it, down first; to its left, left first', () => {
  const field: Rect = { x: 360, y: 470, width: 720, height: 52 };
  assert.ok(orderOf(720, 600, [field]).slice(0, 2).every((one) => one.startsWith('lower')));
  assert.ok(orderOf(200, 496, [field])[0]!.endsWith('left') || orderOf(200, 496, [field])[0] === 'left');
});

test('a leader never crosses the content, even where the label would land clear of it', () => {
  // A thin wall between the bubble and the upper right.
  const wall: Rect = { x: 540, y: 380, width: 6, height: 120 };
  const shown = bestOf(520, 480, 20, sizes, view, [wall]);
  assert.ok(shown.candidate && !meets(shown.candidate, [wall]), `${shown.candidate?.corner}`);
});

test('with content all round, it shows the short label, and with no room at all the reticle alone', () => {
  const x = 720;
  const y = 430;
  // A ring of content leaving room only close to the bubble: room for a short label to the right, none above or below.
  const tight: Rect[] = [
    { x: 0, y: 0, width: 1440, height: y - 60 },
    { x: 0, y: y + 60, width: 1440, height: 860 - y - 60 },
    { x: 0, y: 0, width: x - 300, height: 860 },
  ];
  const short = bestOf(x, y, 20, sizes, view, tight);
  assert.ok(short.candidate && short.short, `the short label (${short.candidate?.corner}, short ${short.short})`);
  assert.equal(meets(short.candidate!, tight), false);
  const boxed: Rect[] = [...tight, { x: x + 40, y: 0, width: 1440, height: 860 }, { x: 0, y: 0, width: x - 40, height: 860 }];
  assert.deepEqual(bestOf(x, y, 20, sizes, view, boxed), { candidate: null, short: false });
});

test('every candidate stays inside the window to be taken: none is pushed back in onto the content', () => {
  for (const [x, y] of [[20, 20], [1420, 20], [20, 840], [1420, 840]] as const) {
    const shown = bestOf(x, y, 15, sizes, view, []);
    if (!shown.candidate) continue;
    const { box } = shown.candidate;
    assert.ok(box.x >= LEADS.edge && box.y >= LEADS.edge && box.x + box.width <= view.width - LEADS.edge && box.y + box.height <= view.height - LEADS.edge, `${x}, ${y}`);
    assert.ok(fits(shown.candidate, view, []));
  }
});

test('under small drift the placement holds: no flipping from frame to frame', () => {
  // A bubble drifting to and fro just where up-right and up-left both fit, with content below it.
  const field: Rect = { x: 300, y: 600, width: 840, height: 52 };
  let kept: Kept | null = null;
  const seen: string[] = [];
  for (let frame = 0; frame < 120; frame += 1) {
    const x = 720 + Math.sin(frame / 6) * 30;
    const placed = steadyPlacement(kept, x, 450, 40, sizes, view, [field], frame * 33);
    kept = placed.kept;
    seen.push(placed.shown.candidate!.corner);
  }
  const changes = seen.filter((one, i) => i > 0 && one !== seen[i - 1]).length;
  assert.equal(changes, 0, `it changed side ${changes} times: ${[...new Set(seen)].join(', ')}`);
});

test('it moves at once when its place stops fitting, and to a better side only after that side has fitted a second', () => {
  const sizesNow = sizes;
  // Kept at the lower right; the content then comes up under it.
  let kept: Kept = { corner: 'lower-right', short: false, betterSince: null };
  const below: Rect = { x: 700, y: 560, width: 500, height: 200 };
  const moved = steadyPlacement(kept, 600, 450, 40, sizesNow, view, [below], 0);
  assert.notEqual(moved.shown.candidate?.corner, 'lower-right');
  // Kept at the lower left with nothing in the way: up-right is better, but only after a second.
  kept = { corner: 'lower-left', short: false, betterSince: null };
  let at = steadyPlacement(kept, 600, 450, 40, sizesNow, view, [], 0);
  assert.equal(at.shown.candidate?.corner, 'lower-left');
  at = steadyPlacement(at.kept, 600, 450, 40, sizesNow, view, [], BETTER_AFTER - 1);
  assert.equal(at.shown.candidate?.corner, 'lower-left');
  at = steadyPlacement(at.kept, 600, 450, 40, sizesNow, view, [], BETTER_AFTER + 1);
  assert.equal(at.shown.candidate?.corner, 'upper-right');
});

test('each candidate’s leader leaves the rim and runs level into its label', () => {
  for (const corner of CORNERS) {
    const c = candidateOf(corner, 500, 400, 40, sizes.full);
    assert.ok(Math.abs(Math.hypot(c.from.x - 500, c.from.y - 400) - 40) < 1e-9, corner);
    assert.equal(c.to.y, c.elbow.y);
    assert.ok(Math.abs(c.to.x - c.box.x) < 1e-9 || Math.abs(c.to.x - (c.box.x + c.box.width)) < 1e-9, corner);
  }
});
