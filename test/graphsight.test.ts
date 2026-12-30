import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Box } from '../src/core/graphboxes.ts';
import { boxesChosen, boxSize, pictureSizeOf } from '../src/core/graphboxes.ts';
import { fitView, onScreen } from '../src/core/graph.ts';
import { between, boxSeen, cornersOf, crosses, handedNothing, handedSoFar, manyOf, manyRadius, mostPictures, PlaceGlide, reaches, SIGHT, viewShowing, viewTeller } from '../src/core/graphsight.ts';

const dot = { left: 5, right: 5, up: 5, down: 5 };

test('a thing is in sight where its mark reaches the stage or the margin round it, and not past that', () => {
  assert.equal(reaches({ x: 100, y: 100 }, dot, 800, 600, 0), true);
  assert.equal(reaches({ x: -4, y: 100 }, dot, 800, 600, 0), true);
  assert.equal(reaches({ x: -6, y: 100 }, dot, 800, 600, 0), false);
  assert.equal(reaches({ x: 806, y: 100 }, dot, 800, 600, 0), false);
  assert.equal(reaches({ x: 100, y: 606 }, dot, 800, 600, 0), false);
  assert.equal(reaches({ x: -SIGHT, y: 100 }, dot, 800, 600), true);
  assert.equal(reaches({ x: -SIGHT - 6, y: 100 }, dot, 800, 600), false);
});

test('a thing whose title alone reaches the stage is in sight', () => {
  assert.equal(reaches({ x: -90, y: 100 }, { ...dot, right: 100 }, 800, 600, 0), true);
  assert.equal(reaches({ x: 100, y: -30 }, { ...dot, down: 40 }, 800, 600, 0), true);
});

test('a line that crosses the stage is in sight, also with both its ends outside; one that passes it by is not', () => {
  const line = (ax: number, ay: number, bx: number, by: number) => crosses({ x: ax, y: ay }, { x: bx, y: by }, 800, 600, 0);
  assert.equal(line(-500, 300, 1300, 300), true, 'right across');
  assert.equal(line(400, -900, 400, 900), true, 'right down');
  assert.equal(line(-100, 300, 400, -100), true, 'over a corner');
  assert.equal(line(10, 10, 20, 20), true, 'inside');
  assert.equal(line(-500, 300, -10, 300), false, 'short of it');
  assert.equal(line(-500, -10, 1300, -10), false, 'over it');
  assert.equal(line(-300, 200, 200, -300), false, 'past a corner');
  assert.equal(line(-20, -20, -20, -20), false, 'no length, outside');
  assert.equal(crosses({ x: -500, y: -10 }, { x: 1300, y: -10 }, 800, 600, 16), true, 'within the margin');
});

test('the fit by the box round everything leaves room for whole boxes at its corners, with their pictures', () => {
  const all = { x: 0, y: 0, width: 300, height: 1000 };
  for (const [pictures, tall] of [[false, 46], [true, 142]] as const) {
    const view = fitView(cornersOf(all, 'boxes', pictures, 60), 1400, 800, { min: 0, max: 3, middles: true })!;
    const top = onScreen({ x: 0, y: 0 }, view, 1400, 800).y - tall / 2;
    const foot = onScreen({ x: 0, y: 1000 }, view, 1400, 800).y + tall / 2;
    assert.ok(top >= 0 && top < 30 && foot <= 800 && foot > 770, `${pictures ? 'with' : 'without'} pictures: ${top} to ${foot} of 800`);
  }
  assert.deepEqual(cornersOf(all, 'others', true, 96), [{ x: 0, y: 0, width: 96, height: 96 }, { x: 300, y: 1000, width: 96, height: 96 }]);
});

test('the corners leave room as wide and as tall as the app’s picture size asks', () => {
  const all = { x: 0, y: 0, width: 300, height: 1000 };
  assert.deepEqual(cornersOf(all, 'boxes', { width: 320, height: 240 }, 60)[0], { x: 0, y: 0, width: 336, height: 46 + 240 + 24 });
  assert.deepEqual(cornersOf(all, 'boxes', { width: 80, height: 48 }, 60)[0], { x: 0, y: 0, width: 216, height: 46 + 48 + 24 });
  assert.deepEqual(cornersOf(all, 'boxes', { width: 160, height: 96 }, 60), cornersOf(all, 'boxes', true, 60));
});

test('the corners leave room for the furthest offset each way that has been handed over', () => {
  const all = { x: 0, y: 0, width: 300, height: 1000 };
  const plain = cornersOf(all, 'boxes', false, 60);
  assert.deepEqual(cornersOf(all, 'boxes', false, 60, 1, { left: 0, right: 0, up: 0, down: 0 }), plain);
  const size = { width: 216, height: 70 };
  assert.deepEqual(cornersOf(all, 'boxes', false, 60, 1, { left: 30, right: 0, up: 200, down: 10 }), [
    ...plain,
    { x: 0, y: 0, ...size, dx: -30, dy: -200 },
    { x: 300, y: 1000, ...size, dx: 0, dy: 10 },
  ]);
});

test('what has been handed over is remembered: the furthest each way, and the largest pictures', () => {
  const steps = [{ marks: [{ kind: 'circle' as const, key: 'a', x: 0, y: 0, size: 10, words: 'A' }] }];
  const handed = handedNothing();
  const graph = { width: 160, height: 96 };
  assert.equal(mostPictures(handed, graph), false);
  handedSoFar(handed, [{ id: 'a', label: 'A', beside: { x: -50, y: 999 }, picture: { steps, size: { width: 80, height: 48 } } }]);
  assert.deepEqual(mostPictures(handed, graph), { width: 80, height: 48 });
  handedSoFar(handed, [{ id: 'b', label: 'B', beside: { x: 20, y: -5 }, picture: { steps, size: { width: 300 } as never } }]);
  assert.deepEqual([handed.left, handed.right, handed.up, handed.down], [50, 20, 5, 240]);
  assert.deepEqual(mostPictures(handed, graph), { width: 300, height: 96 }, 'a side not said is the graph’s');
  // What goes is remembered; what stands for many has neither box nor picture.
  handedSoFar(handed, [{ id: 'm', label: 'M', many: 9, beside: { x: 240, y: 0 }, picture: { steps, size: { width: 320, height: 240 } } }]);
  assert.deepEqual([handed.right, mostPictures(handed, graph)], [20, { width: 300, height: 96 }]);
});

test('the corners leave room for the tallest box the title lines can make, half of which is within the margin still drawn', () => {
  const all = { x: 0, y: 0, width: 300, height: 1000 };
  assert.equal(cornersOf(all, 'boxes', false, 60, 3)[0]!.height, 46 + 34 + 24);
  assert.equal(cornersOf(all, 'boxes', { width: 320, height: 240 }, 60, 3)[0]!.height, 320 + 24);
  assert.deepEqual(cornersOf(all, 'boxes', true, 60, 1), cornersOf(all, 'boxes', true, 60));
  const largest = boxSize('one two three four five six seven eight nine ten eleven twelve '.repeat(3), 'Under', (text) => text.length * 9, pictureSizeOf({ width: 999, height: 999 }), 3);
  assert.equal(largest.height, 320);
  assert.ok(largest.height / 2 <= SIGHT);
});

test('the box in sight is in the app’s own units, also with a zoom across alone', () => {
  assert.deepEqual(boxSeen({ x: 100, y: 50, scale: 2 }, 800, 600), { x: -100, y: -100, width: 400, height: 300 });
  assert.deepEqual(boxSeen({ x: 0, y: 0, scale: 0.5, down: 1 }, 800, 600), { x: -800, y: -300, width: 1600, height: 600 });
});

test('a view that shows a box holds all of it in the room, within the limits', () => {
  const room = { width: 800, height: 600, dx: 0, dy: -20 };
  const view = viewShowing({ x: 1000, y: 0, width: 400, height: 100 }, room, { min: 0, max: 8 }, false, 1)!;
  assert.equal(view.scale, 2);
  assert.equal(view.x, 1200);
  assert.equal(view.y, 60);
  assert.equal(viewShowing({ x: 0, y: 0, width: 1, height: 1 }, room, { min: 0, max: 3 }, false, 1)!.scale, 3);
  assert.equal(viewShowing({ x: 7, y: 9, width: 0, height: 0 }, room, { min: 0, max: 8 }, false, 1.5)!.scale, 1.5, 'a point leaves the zoom as it is');
  const across = viewShowing({ x: 0, y: 0, width: 1600, height: 1200 }, room, { min: 0, max: 8 }, true, 1)!;
  assert.deepEqual([across.scale, across.down], [0.5, 0.5]);
  assert.equal(viewShowing({ x: Number.NaN, y: 0, width: 1, height: 1 }, room, { min: 0, max: 8 }, false, 1), null);
});

test('on the way from one zoom to another one point of the stage stays put', () => {
  const from = { x: 0, y: 0, scale: 1 };
  const to = { x: 300, y: 0, scale: 4 };
  // The place that does not move on the screen.
  const still = (to.x * to.scale - from.x * from.scale) / (to.scale - from.scale);
  const at = (still - from.x) * from.scale;
  for (const t of [0.25, 0.5, 0.75]) {
    const view = between(from, to, t);
    assert.ok(Math.abs((still - view.x) * view.scale - at) < 1e-6, `at ${t}`);
  }
  assert.deepEqual(between(from, to, 1), to);
  assert.equal(between({ x: 0, y: 0, scale: 2 }, { x: 10, y: 0, scale: 2 }, 0.5).x, 5);
});

test('the view is told as it is first seen, once a change, and once more as it rests; nothing at rest', () => {
  const told: [number, boolean][] = [];
  let waiting: (() => void) | null = null;
  const teller = viewTeller((view, _width, _height, resting) => told.push([view.x, resting]), { later: (work) => ((waiting = work), 1), cancel: () => (waiting = null) });
  const see = (x: number) => teller.saw({ x, y: 0, scale: 1 }, 800, 600);
  see(0);
  assert.deepEqual(told, [[0, true]]);
  assert.equal(waiting, null, 'nothing to wait for after the first');
  see(0);
  see(1);
  see(2);
  see(2);
  assert.deepEqual(told.slice(1), [[1, false], [2, false]]);
  waiting!();
  assert.deepEqual(told.at(-1), [2, true]);
  waiting = null;
  see(2);
  assert.equal(told.length, 4);
  assert.equal(waiting, null);
  teller.saw({ x: 2, y: 0, scale: 1 }, 700, 600);
  assert.equal(told.length, 5, 'a stage of another size is told');
  teller.stop();
  assert.equal(waiting, null);
});

test('only a thing whose own place changed glides: one that came or went does not', () => {
  const glide = new PlaceGlide();
  const first = new Map([['a', { x: 0, y: 0 }], ['b', { x: 10, y: 0 }]]);
  assert.equal(glide.frame(first, 0.016), null);
  const next = new Map([['a', { x: 0, y: 0 }], ['b', { x: 110, y: 0 }], ['c', { x: 50, y: 50 }]]);
  const seen = glide.frame(next, 0.16)!;
  assert.deepEqual(seen.places.get('a'), { x: 0, y: 0 });
  assert.deepEqual(seen.places.get('c'), { x: 50, y: 50 });
  assert.equal(seen.places.get('b')!.x, 85);
  assert.equal(seen.active, true);
  // Another answer while it glides leaves it on its way.
  const again = glide.frame(new Map([...next].slice(1)), 0.08)!;
  assert.ok(again.places.get('b')!.x > 85 && again.places.get('b')!.x < 110);
  assert.equal(again.places.has('a'), false);
  assert.equal(glide.frame(new Map([['b', { x: 110, y: 0 }]]), 1)!.active, false);
});

test('a thing stands for many where it says a whole number of one or more, and its mark holds the number', () => {
  assert.equal(manyOf({ id: 'a', label: 'a' }), undefined);
  assert.equal(manyOf({ id: 'a', label: 'a', many: 0 }), undefined);
  assert.equal(manyOf({ id: 'a', label: 'a', many: Number.NaN }), undefined);
  assert.equal(manyOf({ id: 'a', label: 'a', many: 40.4 }), 40);
  assert.ok(manyRadius(10) < manyRadius(1000));
  // Digits of 7 px at 12 px letters, with room to the edge.
  for (const many of [1, 99, 12345, 100000]) assert.ok(manyRadius(many) * 2 >= String(many).length * 7 + 6, `${many}`);
});

const box = (id: string, x: number, y = 0): Box => ({ id, x, y, width: 100, height: 40 });

test('with what was a box held, things coming at the edge change nothing further in', () => {
  // A row in which each covers the next: which are boxes goes by where the row is begun.
  const row = Array.from({ length: 12 }, (_, i) => box(`n${i}`, i * 60));
  const before = boxesChosen(row.slice(2), null);
  const fresh = boxesChosen(row.slice(1), null);
  assert.ok([...before].some((id) => !fresh.has(id)), 'begun one thing sooner, the choice changes all along');
  const held = boxesChosen(row.slice(1), null, 2, before);
  for (const id of before) assert.ok(held.has(id), id);
});

test('a held box that would cover one taken is let go, the chosen one stays first, and no box covers a round mark', () => {
  const two = [box('a', 0), box('b', 50)];
  assert.deepEqual([...boxesChosen(two, 'b', 2, new Set(['a']))], ['b']);
  assert.deepEqual([...boxesChosen(two, null, 2, new Set(['b']))], ['b']);
  assert.deepEqual([...boxesChosen(two, null, 2, undefined, [{ id: 'm', x: -40, y: 0, width: 30, height: 30 }])], ['b']);
});
