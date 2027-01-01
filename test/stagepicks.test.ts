import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carried, fittedIn, grown, handleAt, pulled, roundOf, STAGE, thingAt, type StageThing } from '../src/core/stagepicks.ts';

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

/** A line from one corner of its box to the other, two units thick: how far a point is from it. */
const slant = thing('line', 0, 0, 300, 300, { distance: (p) => Math.max(0, Math.abs(p.x - p.y) / Math.SQRT2 - 1) });

test('A slanting line is taken by a finger beside it and not at the empty corner of its box', () => {
  // 4 units from the line: a pointer misses it and a finger takes it.
  const beside = { x: 100 + 5 / Math.SQRT2, y: 100 - 5 / Math.SQRT2 };
  assert.equal(thingAt([slant], beside), null);
  assert.equal(id(thingAt([slant], beside, 22)), 'line');
  assert.equal(id(thingAt([slant], { x: 100, y: 100 })), 'line');
  assert.equal(thingAt([slant], { x: 290, y: 10 }, 22), null);
  assert.equal(thingAt([slant], { x: 310, y: -10 }, 22), null);
});

test('A ring is not taken in its hole, and is taken at its rim from inside and from outside', () => {
  const asked: number[] = [];
  const ring = thing('ring', 0, 0, 100, 100, { distance: (p) => {
    asked.push(p.x);
    return Math.max(0, Math.abs(Math.hypot(p.x - 50, p.y - 50) - 48) - 2);
  } });
  assert.equal(thingAt([ring], { x: 50, y: 50 }, 22), null);
  assert.equal(id(thingAt([ring], { x: 80, y: 50 }, 22)), 'ring');
  assert.equal(id(thingAt([ring], { x: 110, y: 50 }, 22)), 'ring');
  assert.equal(id(thingAt([ring], { x: 99, y: 50 })), 'ring');
  asked.length = 0;
  assert.equal(thingAt([ring], { x: 104, y: 50 }), null);
  assert.equal(thingAt([ring], { x: 130, y: 50 }, 22), null);
  assert.deepEqual(asked, []);
  // One that only knows yes or no gets no reach.
  const yes = thing('yes', 0, 0, 10, 10, { distance: (p) => (p.x < 5 ? 0 : Infinity) });
  assert.equal(id(thingAt([yes], { x: 2, y: 2 }, 22)), 'yes');
  assert.equal(thingAt([yes], { x: 7, y: 2 }, 22), null);
});

test('Of two within reach the nearer by its own distance is taken, though the other box is nearer', () => {
  const near = thing('near', 30, 0, 40, 40, { distance: () => 3 });
  const box = thing('box', 0, 0, 10, 10);
  assert.equal(id(thingAt([near, box], { x: 20, y: 5 }, 22)), 'near');
  assert.equal(id(thingAt([near, box], { x: 11, y: 5 }, 22)), 'box');
});

test('A field of small numbers is carried and pulled by its step', () => {
  const things = [thing('a', .1, .1, .2, .2), thing('b', .7, .6, .2, .2)];
  assert.deepEqual(carried(things, ['a'], .3, 0, 500, .01).boxes.get('a'), { x: .4, y: .1, width: .2, height: .2 });
  assert.deepEqual(pulled(things, 'a', 'e', .1, 0, 500, .01).boxes.get('a'), { x: .1, y: .1, width: .3, height: .2 });
  // Within six pixels of the other's left edge: brought onto it, and the guide in the field's units.
  const met = carried(things, ['a'], .395, 0, 500, .01);
  assert.equal(met.boxes.get('a')!.x, .5);
  assert.deepEqual(met.guides, [{ axis: 'x', at: .7, from: .1, to: .8 }]);
  // No smaller than eight steps.
  assert.equal(pulled(things, 'a', 'e', -1, 0, 500, .01).boxes.get('a')!.width, .08);
});

test('What keeps its proportions grows both ways from a side, about its middle', () => {
  const round = [thing('o', 100, 100, 40, 40, { even: true })];
  assert.deepEqual(pulled(round, 'o', 'e', 20, 7, 1).boxes.get('o'), { x: 100, y: 90, width: 60, height: 60 });
  assert.deepEqual(pulled(round, 'o', 'n', 0, -10, 1).boxes.get('o'), { x: 95, y: 90, width: 50, height: 50 });
  const words = [thing('w', 0, 0, 120, 40, { even: true })];
  assert.deepEqual(pulled(words, 'w', 'w', -60, 0, 1).boxes.get('w'), { x: -60, y: -10, width: 180, height: 60 });
});

test('From a corner the side that grew more says how much, and the corner across stays', () => {
  const words = [thing('w', 100, 100, 120, 40, { even: true })];
  assert.deepEqual(pulled(words, 'w', 'se', 12, 20, 1).boxes.get('w'), { x: 100, y: 100, width: 180, height: 60 });
  assert.deepEqual(pulled(words, 'w', 'nw', -60, 0, 1).boxes.get('w'), { x: 40, y: 80, width: 180, height: 60 });
});

test('Only the side that says it is snapped, with its guide, and never smaller than a thin thing may be', () => {
  const things = [thing('o', 0, 0, 40, 40, { even: true }), thing('b', 100, 200, 50, 50)];
  const met = pulled(things, 'o', 'e', 57, 0, 1);
  assert.deepEqual(met.boxes.get('o'), { x: 0, y: -30, width: 100, height: 100 });
  assert.deepEqual(met.guides.map((one) => [one.axis, one.at]), [['x', 100]]);
  assert.deepEqual(pulled(things, 'o', 'se', -500, -500, 1).boxes.get('o'), { x: 0, y: 0, width: 8, height: 8 });
  const thin = [thing('t', 0, 0, 200, 5, { even: true })];
  assert.deepEqual(pulled(thin, 't', 'e', -100, 0, 1).boxes.get('t'), thin[0]!.box);
  assert.deepEqual(pulled(thin, 't', 'e', 0, 0, 1).boxes.get('t'), thin[0]!.box);
});

test('What keeps its proportions and has none, as empty words, is not pulled', () => {
  const empty = [thing('e', 10, 10, 0, 40, { even: true })];
  for (const side of ['e', 'se', 'n'] as const) assert.equal(pulled(empty, 'e', side, 20, 20, 1).boxes.size, 0);
});

test('Under a finger the middle half of a middling box carries it, and its corner takes the handle', () => {
  for (const width of [48, 60, 80]) {
    const box = { x: 0, y: 0, width, height: width };
    for (const x of [width / 4 + .5, width / 2, width * 3 / 4 - .5]) {
      for (const y of [width / 4 + .5, width / 2, width * 3 / 4 - .5]) assert.equal(handleAt(box, { x, y }, 22, 48), null, `${width} at ${x}, ${y}`);
    }
    assert.equal(handleAt(box, { x: 2, y: 2 }, 22, 48), 'nw');
    assert.equal(handleAt(box, { x: width - 2, y: width - 2 }, 22, 48), 'se');
    // Outside the box a finger reaches as far as ever, and a pointer as ever inside.
    assert.equal(handleAt(box, { x: -20, y: -20 }, 22, 48), 'nw');
    assert.equal(handleAt(box, { x: 6, y: 6 }, 6, 48), 'nw');
  }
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

const size = (things: StageThing[], dw: number, dh: number, step = 1, of = things[0]!.id) => grown(things, of, dw, dh, step).get(of);

test('Grown by a key a thing changes one side, the upper left corner stays and nothing snaps', () => {
  const things = [thing('a', 10, 20, 40, 30), thing('b', 52, 20, 20, 20)];
  assert.deepEqual(size(things, 1, 0), { x: 10, y: 20, width: 41, height: 30 });
  assert.deepEqual(size(things, -1, 0), { x: 10, y: 20, width: 39, height: 30 });
  assert.deepEqual(size(things, 0, 10), { x: 10, y: 20, width: 40, height: 40 });
  assert.deepEqual(size(things, 0, -10), { x: 10, y: 20, width: 40, height: 20 });
});

test('Grown by a key nothing gets smaller than eight steps, or than it was where that was less', () => {
  assert.deepEqual(size([thing('a', 0, 0, 12, 12)], -10, 0), { x: 0, y: 0, width: 8, height: 12 });
  const thin = [thing('t', 0, 0, 200, 5)];
  assert.deepEqual(size(thin, 0, -1), thin[0]!.box);
  assert.deepEqual(size(thin, 0, 1), { x: 0, y: 0, width: 200, height: 6 });
  assert.deepEqual(size(thin, -1, 0), { x: 0, y: 0, width: 199, height: 5 });
});

test('What keeps its proportions grows as a whole from the side the key names, its corner staying', () => {
  const words = [thing('w', 100, 100, 120, 40, { even: true })];
  assert.deepEqual(size(words, 12, 0), { x: 100, y: 100, width: 132, height: 44 });
  assert.deepEqual(size(words, -12, 0), { x: 100, y: 100, width: 108, height: 36 });
  assert.deepEqual(size(words, 0, 10), { x: 100, y: 100, width: 150, height: 50 });
  assert.deepEqual(size(words, 0, -10), { x: 100, y: 100, width: 90, height: 30 });
  // Both sides are held to the smallest: the lower one says when it stops.
  assert.deepEqual(size(words, -500, 0), { x: 100, y: 100, width: 24, height: 8 });
  const small = [thing('s', 0, 0, 24, 8, { even: true })];
  assert.deepEqual(size(small, -1, 0), small[0]!.box);
  assert.deepEqual(size(small, 0, -1), small[0]!.box);
});

test('Grown in a field of small numbers it goes by the step and leaves no dust in the decimals', () => {
  const things = [thing('a', .1, .1, .2, .2), thing('o', .34, .6, .24, .24, { even: true })];
  assert.deepEqual(size(things, .01, 0, .01), { x: .1, y: .1, width: .21, height: .2 });
  assert.deepEqual(size(things, 0, 10 * .01, .01), { x: .1, y: .1, width: .2, height: .3 });
  assert.deepEqual(size(things, -10 * .01, 0, .01, 'o'), { x: .34, y: .6, width: .14, height: .14 });
  assert.deepEqual(size(things, -1, 0, .01), { x: .1, y: .1, width: .08, height: .2 });
});

test('A locked thing, a turned one and empty words that keep proportions are not grown', () => {
  for (const one of [thing('l', 0, 0, 20, 20, { locked: true }), thing('t', 0, 0, 20, 20, { angle: 1 }), thing('e', 0, 0, 0, 40, { even: true })]) {
    assert.equal(grown([one], one.id, 1, 0).size, 0, one.id);
  }
  assert.equal(grown([], 'gone', 1, 0).size, 0);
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
