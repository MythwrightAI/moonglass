import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { BoardLayer, Picture } from '../src/core/framelayers.ts';
import { LAYERS, pictureOf, planLayers } from '../src/core/framelayers.ts';
import { sliceOf } from '../src/core/settling.ts';

const layer = (id: string, x: number, y: number, width = 400, height = 300): BoardLayer => ({ id, box: { x, y, width, height } });
const ROOM = { width: 1000, height: 800 };
const at = (x: number, y: number, scale = 1) => ({ x, y, scale });
const none: ReadonlyMap<string, Picture> = new Map();
const ids = (list: readonly { id: string }[]) => list.map((one) => one.id);

/** What is held after `drawn` was drawn and `gone` let go of. */
function after(held: ReadonlyMap<string, Picture>, gone: readonly string[], drawn: readonly { id: string; w: number; h: number }[]): Map<string, Picture> {
  const next = new Map(held);
  for (const id of gone) next.delete(id);
  for (const { id, w, h } of drawn) next.set(id, { w, h });
  return next;
}

test('a picture at rest has a pixel for each of the screen’s, whatever the zoom and the screen’s ratio', () => {
  assert.deepEqual(pictureOf({ x: 0, y: 0, width: 400, height: 300 }, 1), { w: 400, h: 300 });
  assert.deepEqual(pictureOf({ x: 0, y: 0, width: 400, height: 300 }, 1.5), { w: 600, h: 450 }, 'a screen at 150% is as sharp as any');
  assert.deepEqual(pictureOf({ x: 0, y: 0, width: 401, height: 301 }, 0.5), { w: 201, h: 151 });
  assert.deepEqual(pictureOf({ x: 0, y: 0, width: 400, height: 300 }, 0.001), { w: 1, h: 1 }, 'never of no size');
});

test('a picture is no larger a side than may be, its shape kept', () => {
  assert.deepEqual(pictureOf({ x: 0, y: 0, width: 2000, height: 1000 }, 4), { w: LAYERS.most, h: LAYERS.most / 2 });
  assert.deepEqual(pictureOf({ x: 0, y: 0, width: 300, height: 600 }, 4, 512), { w: 256, h: 512 });
});

test('a layer is set up and drawn as it comes into sight, and let go of as it leaves', () => {
  const layers = [layer('a', 0, 0), layer('b', 500, 0), layer('far', 5000, 0)];
  const first = planLayers({ layers, view: at(0, 0), ...ROOM, ratio: 1, held: none, moving: false });
  assert.deepEqual([ids(first.now), ids(first.later), first.gone], [['a', 'b'], [], []]);
  const held = after(none, first.gone, first.now);
  const panned = planLayers({ layers, view: at(4600, 0), ...ROOM, ratio: 1, held, moving: false });
  assert.deepEqual([ids(panned.now), ids(panned.later), panned.gone], [['far'], [], ['a', 'b']]);
  const still = planLayers({ layers, view: at(10, 0), ...ROOM, ratio: 1, held, moving: false });
  assert.deepEqual([still.now, still.later, still.gone], [[], [], []], 'a pan draws nothing that is in sight already');
});

test('a layer taken off the board is let go of', () => {
  const held = new Map([['a', { w: 400, h: 300 }], ['b', { w: 400, h: 300 }]]);
  assert.deepEqual(planLayers({ layers: [layer('a', 0, 0)], view: at(0, 0), ...ROOM, ratio: 1, held, moving: false }).gone, ['b']);
});

test('while a zoom moves the pictures held are kept, and one coming into sight is drawn small', () => {
  const layers = [layer('a', 0, 0), layer('wide', 0, 900, 1600, 800)];
  const held = new Map([['a', { w: 800, h: 600 }]]);
  const plan = planLayers({ layers, view: at(0, 0, 0.5), ...ROOM, ratio: 2, held, moving: true });
  assert.deepEqual(plan.now, [{ id: 'wide', w: LAYERS.preview, h: LAYERS.preview / 2 }]);
  assert.deepEqual([plan.later, plan.gone], [[], []]);
});

test('once it rests, what is of another size is drawn again later and nothing that shows goes blank meanwhile', () => {
  const layers = [layer('a', 0, 0), layer('b', 450, 0), layer('new', 0, 350)];
  const held = new Map([['a', { w: 400, h: 300 }], ['b', { w: 800, h: 600 }]]);
  const plan = planLayers({ layers, view: at(0, 0, 1), ...ROOM, ratio: 2, held, moving: false });
  assert.deepEqual(ids(plan.now), ['new'], 'with no picture of its own it comes first');
  assert.deepEqual(plan.later, [{ id: 'a', w: 800, h: 600 }], 'its old picture, scaled, stands until then');
  assert.deepEqual(plan.gone, []);
});

test('a layer whose drawing changed is drawn at once, at the size it has while a zoom moves', () => {
  const layers = [layer('a', 0, 0), layer('far', 5000, 0)];
  const held = new Map([['a', { w: 400, h: 300 }]]);
  const changed = new Set(['a', 'far']);
  assert.deepEqual(planLayers({ layers, view: at(0, 0, 2), ...ROOM, ratio: 1, held, moving: true, changed }).now, [{ id: 'a', w: 400, h: 300 }], 'and one out of sight is not drawn');
  const rest = planLayers({ layers, view: at(0, 0, 2), ...ROOM, ratio: 1, held, moving: false, changed });
  assert.deepEqual([rest.now, rest.later], [[{ id: 'a', w: 800, h: 600 }], []], 'once, and not again later');
});

test('what is held is bounded by the window and not by the board, and every settle ends', () => {
  const layers = Array.from({ length: 2000 }, (_, i) => layer(`l${i}`, (i % 50) * 420, Math.floor(i / 50) * 320));
  let held: Map<string, Picture> = new Map();
  let most = 0;
  for (const view of [at(0, 0), at(3000, 2000), at(9000, 6000), at(9000, 6000, 2), at(8000, 5000, 0.5), at(0, 0)]) {
    const plan = planLayers({ layers, view, ...ROOM, ratio: 2, held, moving: false });
    held = after(held, plan.gone, plan.now);
    let { later } = plan;
    for (let frames = 0; later.length; frames += 1) {
      assert.ok(frames < 100, 'the settle ends');
      const { now } = sliceOf(later);
      held = after(held, [], now);
      ({ later } = planLayers({ layers, view, ...ROOM, ratio: 2, held, moving: false }));
    }
    most = Math.max(most, held.size);
    const done = planLayers({ layers, view, ...ROOM, ratio: 2, held, moving: false });
    assert.deepEqual([done.now, done.later, done.gone], [[], [], []], 'settled, a still board draws nothing');
  }
  assert.ok(most <= 40, `at most ${most} of 2,000 held`);
});
