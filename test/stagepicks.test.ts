import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carried, fittedIn, handleAt, pulled, roundOf, STAGE, thingAt, type StageThing } from '../src/core/stagepicks.ts';

const thing = (id: string, x: number, y: number, width: number, height: number, more: Partial<StageThing> = {}): StageThing =>
  ({ id, name: id, box: { x, y, width, height }, ...more });
const id = (found: StageThing | null) => found?.id ?? null;
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);

test('A field stands whole and in the middle of its room, and a room of no size gives none', () => {
  const field = { width: 1000, height: 600 };
  assert.deepEqual(fittedIn(field, { width: 500, height: 420 }), { scale: .5, x: 0, y: 60 });
  assert.deepEqual(fittedIn(field, { width: 2400, height: 1200 }), { scale: 2, x: 200, y: 0 });
  assert.equal(fittedIn(field, { width: 0, height: 400 }), null);
  assert.equal(fittedIn(field, { width: 400, height: 0 }), null);
  assert.equal(fittedIn({ width: 0, height: 600 }, { width: 400, height: 400 }), null);
});

test('A turned box is hit inside its turned corners and missed inside its upright ones', () => {
  // 100 by 20 about (50, 10), turned a quarter: it stands from x 40 to 60 and from y -40 to 60.
  const bar = [thing('bar', 0, 0, 100, 20, { angle: Math.PI / 2 })];
  for (const [x, y] of [[41, -39], [59, -39], [41, 59], [59, 59]]) assert.equal(id(thingAt(bar, { x: x!, y: y! })), 'bar');
  for (const [x, y] of [[39, -39], [61, 59], [2, 2], [98, 18]]) assert.equal(thingAt(bar, { x: x!, y: y! }), null);
  // An eighth of a turn of a square: its corners are up, down and to the sides.
  const diamond = [thing('d', 0, 0, 100, 100, { angle: Math.PI / 4 })];
  assert.equal(id(thingAt(diamond, { x: 50, y: -19 })), 'd');
  assert.equal(id(thingAt(diamond, { x: 119, y: 50 })), 'd');
  assert.equal(thingAt(diamond, { x: 2, y: 2 }), null);
});

test('The front one is the last in the list, a locked one too', () => {
  const two = [thing('back', 0, 0, 50, 50), thing('front', 25, 25, 50, 50, { locked: true })];
  assert.equal(id(thingAt(two, { x: 30, y: 30 })), 'front');
  assert.equal(id(thingAt(two, { x: 10, y: 10 })), 'back');
  assert.equal(thingAt(two, { x: 80, y: 10 }), null);
});

test('A reach takes the nearest where none is hit, the front one of two as near, and never beats an exact hit', () => {
  const two = [thing('left', 0, 0, 10, 10), thing('right', 30, 0, 10, 10)];
  assert.equal(thingAt(two, { x: 15, y: 5 }), null);
  assert.equal(id(thingAt(two, { x: 15, y: 5 }, 22)), 'left');
  assert.equal(id(thingAt(two, { x: 20, y: 5 }, 22)), 'right');
  assert.equal(thingAt(two, { x: 80, y: 5 }, 22), null);
  const under = [thing('held', 0, 0, 10, 10), thing('beside', 11, 0, 10, 10)];
  assert.equal(id(thingAt(under, { x: 10, y: 5 }, 22)), 'held');
});

test('Where a thing says for itself what is hit, it is asked only inside its turned box widened by the reach', () => {
  const asked: number[] = [];
  const ring = thing('ring', 0, 0, 100, 100, { hit: (point) => {
    asked.push(point.x);
    return Math.abs(Math.hypot(point.x - 50, point.y - 50) - 50) <= 5;
  } });
  const under = thing('under', 40, 40, 20, 20);
  assert.equal(id(thingAt([under, ring], { x: 50, y: 50 })), 'under');
  assert.equal(id(thingAt([under, ring], { x: 100, y: 50 })), 'ring');
  asked.length = 0;
  assert.equal(thingAt([ring], { x: 104, y: 50 }), null);
  assert.deepEqual(asked, []);
  assert.equal(id(thingAt([ring], { x: 104, y: 50 }, 22)), 'ring');
  assert.deepEqual(asked, [104]);
  // A finger in the hole of a ring is not taken by its box, and one outside the box is.
  assert.equal(thingAt([ring], { x: 50, y: 50 }, 22), null);
  assert.equal(id(thingAt([ring], { x: 120, y: 50 }, 22)), 'ring');
});

test('The box round a turned box holds its corners about the same middle', () => {
  const box = { x: 10, y: 20, width: 100, height: 20 };
  assert.deepEqual(roundOf(box, 0), box);
  const quarter = roundOf(box, Math.PI / 2);
  for (const [was, is] of [[quarter.x, 50], [quarter.y, -20], [quarter.width, 20], [quarter.height, 100]]) near(was!, is!);
  const eighth = roundOf({ x: 0, y: 0, width: 100, height: 100 }, -Math.PI / 4);
  near(eighth.width, 100 * Math.SQRT2);
  near(eighth.x, 50 - 50 * Math.SQRT2);
});

test('Things are carried together and snap to the others, a locked one stays', () => {
  const things = [thing('a', 0, 0, 20, 20), thing('b', 40, 0, 20, 20), thing('c', 100, 100, 20, 20), thing('l', 200, 0, 20, 20, { locked: true })];
  const moved = carried(things, ['a', 'b', 'l'], 97.4, 30, 1);
  assert.deepEqual([...moved.boxes], [['a', { x: 100, y: 30, width: 20, height: 20 }], ['b', { x: 140, y: 30, width: 20, height: 20 }]]);
  assert.ok(moved.guides.length);
  assert.equal(carried(things, ['l'], 5, 5, 1).boxes.size, 0);
});

test('A turned thing snaps by the box round it and keeps its own size', () => {
  // Turned a quarter, the bar stands from x 40 to 60; carried 157 it is brought to the square's left edge at 200.
  const things = [thing('bar', 0, 0, 100, 20, { angle: Math.PI / 2 }), thing('square', 200, 300, 50, 50)];
  const box = carried(things, ['bar'], 157, 0, 1).boxes.get('bar')!;
  near(box.x, 160);
  near(box.y, 0);
  assert.deepEqual([box.width, box.height], [100, 20]);
});

test('A handle pulls an upright thing and snaps its edge, and a turned or locked one is not pulled', () => {
  const things = [thing('a', 0, 0, 20, 20), thing('b', 100, 0, 20, 20), thing('turned', 0, 100, 20, 20, { angle: 1 }), thing('l', 0, 200, 20, 20, { locked: true })];
  assert.deepEqual(pulled(things, 'a', 'e', 77, 0, 1).boxes.get('a'), { x: 0, y: 0, width: 100, height: 20 });
  assert.equal(pulled(things, 'turned', 'e', 30, 0, 1).boxes.size, 0);
  assert.equal(pulled(things, 'l', 'e', 30, 0, 1).boxes.size, 0);
});

test('A press takes the handle within its reach, 6 px of a pointer and 22 of a finger', () => {
  const box = { x: 100, y: 100, width: 200, height: 100 };
  assert.deepEqual([STAGE.pointer, STAGE.finger, STAGE.small], [6, 22, 48]);
  assert.equal(handleAt(box, { x: 104, y: 97 }, 6, 48), 'nw');
  assert.equal(handleAt(box, { x: 300, y: 150 }, 6, 48), 'e');
  assert.equal(handleAt(box, { x: 200, y: 204 }, 6, 48), 's');
  assert.equal(handleAt(box, { x: 110, y: 110 }, 6, 48), null);
  assert.equal(handleAt(box, { x: 118, y: 118 }, 22, 48), 'nw');
  assert.equal(handleAt(box, { x: 200, y: 150 }, 22, 48), null);
});

test('On a small box a handle is taken only from outside it, so that it can still be carried', () => {
  const small = { x: 0, y: 0, width: 30, height: 30 };
  assert.equal(handleAt(small, { x: 3, y: 3 }, 22, 48), null);
  assert.equal(handleAt(small, { x: 15, y: 15 }, 22, 48), null);
  assert.equal(handleAt(small, { x: -3, y: -3 }, 22, 48), 'nw');
  assert.equal(handleAt(small, { x: 35, y: 15 }, 6, 48), 'e');
  // Low alone is small too.
  const low = { x: 0, y: 0, width: 200, height: 10 };
  assert.equal(handleAt(low, { x: 100, y: 5 }, 22, 48), null);
  assert.equal(handleAt(low, { x: 100, y: -4 }, 6, 48), 'n');
});
