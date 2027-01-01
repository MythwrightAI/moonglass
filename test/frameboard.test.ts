import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { BoardFrame } from '../src/core/frameboard.ts';
import { boundsOf, changesOf, chosenBy, frameAt, inSight, movedBy, nearestFrame, NOT_KEPT, nudged, refusalOf, resizedBy, rulerTicks, standing, stillWaiting, BOARD } from '../src/core/frameboard.ts';

const frame = (id: string, x: number, y: number, width = 200, height = 100): BoardFrame => ({ id, name: id, box: { x, y, width, height } });
const BOARD3 = [frame('a', 0, 0), frame('b', 300, 0), frame('c', 0, 5000)];

test('only the frames in the window, and a margin round it, are in sight, in their order', () => {
  const view = { x: 0, y: 0, scale: 1 };
  assert.deepEqual(inSight(BOARD3, view, 1000, 800).map((one) => one.id), ['a', 'b']);
  assert.deepEqual(inSight(BOARD3, { x: 0, y: 4500, scale: 1 }, 1000, 800).map((one) => one.id), ['c']);
  // At a tenth, the whole board is in a window of 1000 by 800.
  assert.deepEqual(inSight(BOARD3, { x: 0, y: 0, scale: 0.1 }, 1000, 800).map((one) => one.id), ['a', 'b', 'c']);
  assert.deepEqual(inSight(BOARD3, { x: 0, y: 900, scale: 1 }, 1000, 800, 0).map((one) => one.id), [], 'none past the margin');
  assert.deepEqual(inSight(BOARD3, { x: 0, y: 900, scale: 1 }, 1000, 800).map((one) => one.id), [], `none ${BOARD.margin} px off`);
  assert.deepEqual(inSight(BOARD3, { x: 0, y: -1100, scale: 1 }, 1000, 800, 200).map((one) => one.id), [], 'a margin is the screen’s pixels');
  assert.deepEqual(inSight(BOARD3, { x: 0, y: -900, scale: 1 }, 1000, 800, 200).map((one) => one.id), ['a', 'b'], 'and within it, kept');
  assert.deepEqual(inSight(BOARD3, { x: 0, y: 4300, scale: 1 }, 1000, 600, 150).map((one) => one.id), ['c'], 'one just beyond the window, within the margin');
});

test('the frame under a point is the last drawn there, and none on the ground', () => {
  const over = [frame('under', 0, 0, 400, 400), frame('over', 100, 100)];
  assert.equal(frameAt(over, 150, 150)?.id, 'over');
  assert.equal(frameAt(over, 50, 50)?.id, 'under');
  assert.equal(frameAt(over, 500, 500), null);
});

test('a press chooses the frame alone, Shift adds or takes it away, and a press on one chosen keeps the rest to move together', () => {
  assert.deepEqual(chosenBy([], 'a', false), ['a']);
  assert.deepEqual(chosenBy(['a'], 'b', false), ['b']);
  assert.deepEqual(chosenBy(['a'], 'b', true), ['a', 'b']);
  assert.deepEqual(chosenBy(['a', 'b'], 'a', true), ['b']);
  assert.deepEqual(chosenBy(['a', 'b'], 'b', false), ['a', 'b']);
  assert.deepEqual(chosenBy(['a'], null, false), [], 'the ground lets them go');
  assert.deepEqual(chosenBy(['a'], null, true), ['a'], 'with Shift it keeps them');
});

test('frames carried are moved together, brought onto another’s edges within six pixels of the screen, with the guides', () => {
  const frames = [frame('a', 0, 0), frame('b', 300, 0), frame('c', 300, 300)];
  // A carried 96 right: its right edge (296) comes within 6 of b's left (300) and lands on it.
  const near = movedBy(frames, ['a'], 96, 0, 1);
  assert.deepEqual(near.boxes.get('a'), { x: 100, y: 0, width: 200, height: 100 });
  assert.ok(near.guides.some((one) => one.axis === 'x' && one.at === 300));
  // At a zoom of 2 six screen pixels are three of the board's: 96 is four short, and it stays where it was put.
  assert.deepEqual(movedBy(frames, ['a'], 96, 0, 2).boxes.get('a'), { x: 96, y: 0, width: 200, height: 100 });
  // Two together keep their places to each other, their bounds snapped as one.
  const both = movedBy(frames, ['a', 'b'], 3, 198, 1);
  assert.deepEqual(both.boxes.get('a'), { x: 0, y: 200, width: 200, height: 100 });
  assert.deepEqual(both.boxes.get('b'), { x: 300, y: 200, width: 200, height: 100 });
  assert.equal(both.boxes.size, 2);
  // A part of a pixel the pointer went is not kept: the board is in whole pixels.
  assert.deepEqual(movedBy(frames, ['c'], 0.4, 40.6, 1).boxes.get('c'), { x: 300, y: 341, width: 200, height: 100 });
});

test('the room to the nearest frames is said as one is carried', () => {
  const frames = [frame('a', 0, 0), frame('b', 300, 0)];
  const moved = movedBy(frames, ['a'], 40, 0, 1);
  assert.deepEqual(moved.gaps, [{ axis: 'x', from: 240, to: 300, at: 50 }]);
});

test('a frame resized from a handle snaps the edge it moves, and is never smaller than the least', () => {
  const frames = [frame('a', 0, 0), frame('b', 300, 0)];
  const wider = resizedBy(frames, 'a', 'e', 97, 0, 1);
  assert.deepEqual(wider.boxes.get('a'), { x: 0, y: 0, width: 300, height: 100 });
  assert.ok(wider.guides.some((one) => one.at === 300));
  const crushed = resizedBy(frames, 'a', 'nw', 500, 500, 1);
  assert.ok(crushed.boxes.get('a')!.width >= BOARD.smallest && crushed.boxes.get('a')!.height >= BOARD.smallest);
  assert.equal(crushed.boxes.get('a')!.x + crushed.boxes.get('a')!.width, 200, 'its other edge stays put');
  assert.deepEqual(resizedBy(frames, 'nobody', 'e', 10, 0, 1).boxes.size, 0);
});

test('a locked frame is neither moved nor resized', () => {
  const frames = [{ ...frame('a', 0, 0), locked: true }, frame('b', 300, 0)];
  assert.equal(movedBy(frames, ['a', 'b'], 50, 0, 1).boxes.has('a'), false);
  assert.equal(resizedBy(frames, 'a', 'e', 50, 0, 1).boxes.size, 0);
  assert.equal(nudged(frames, ['a'], 1, 0).size, 0);
});

test('the keys move what is chosen a pixel at a time with no snapping', () => {
  const moved = nudged([frame('a', 0, 0), frame('b', 300, 0)], ['a', 'b'], 1, -10);
  assert.deepEqual([...moved.values()].map((one) => [one.x, one.y]), [[1, -10], [301, -10]]);
});

test('what is told the app is only what changed', () => {
  const frames = [frame('a', 0, 0), frame('b', 300, 0)];
  const boxes = new Map([['a', { x: 0, y: 0, width: 200, height: 100 }], ['b', { x: 310, y: 0, width: 200, height: 100 }]]);
  assert.deepEqual(changesOf(frames, boxes), [{ id: 'b', box: { x: 310, y: 0, width: 200, height: 100 } }]);
  assert.deepEqual(changesOf(frames, new Map()), []);
});

test('the bounds of several boxes, and none of nothing', () => {
  assert.deepEqual(boundsOf([{ x: 0, y: 10, width: 10, height: 10 }, { x: 50, y: 0, width: 10, height: 5 }]), { x: 0, y: 0, width: 60, height: 20 });
  assert.equal(boundsOf([]), null);
});

test('a ruler’s marks fall on round numbers of the board at least 64 screen pixels apart, where the view stands', () => {
  const ticks = rulerTicks(0, 1, 500);
  assert.deepEqual(ticks.filter((one) => one.major).map((one) => one.value), [0, 100, 200, 300, 400, 500]);
  assert.ok(ticks.every((one) => one.at >= 0 && one.at <= 500));
  const far = rulerTicks(-1000, 0.1, 400).filter((one) => one.major);
  assert.deepEqual(far.map((one) => one.value), [-1000, 0, 1000, 2000, 3000]);
  assert.ok(far.every((one, i) => i === 0 || one.at - far[i - 1]!.at >= 64));
  const near = rulerTicks(12.3, 8, 400).filter((one) => one.major);
  assert.ok(near.length >= 3 && near.every((one, i) => i === 0 || one.at - near[i - 1]!.at >= 64 - 1e-9), 'zoomed in, steps of a few pixels');
  assert.ok(near.every((one) => Math.abs((one.value - 12.3) * 8 - one.at) < 1e-9), 'each where its value is on the screen');
});

test('an answer of words refuses, nothing keeps, and a failure refuses whatever it carries', () => {
  assert.equal(refusalOf(null, false), '');
  assert.equal(refusalOf(undefined, false), '');
  assert.equal(refusalOf('', false), '', 'no words, nothing refused');
  assert.equal(refusalOf('Frames stay on the board.', false), 'Frames stay on the board.');
  assert.equal(refusalOf({ ok: true }, false), '', 'what is not words keeps it');
  assert.equal(refusalOf('The server is away.', true), 'The server is away.');
  assert.equal(refusalOf(new Error('Saving failed: try again.'), true), 'Saving failed: try again.');
  for (const why of [undefined, null, 0, { code: 500 }, new Error(''), '']) assert.equal(refusalOf(why, true), NOT_KEPT, `a failure with ${JSON.stringify(why)} is not kept`);
  assert.match(NOT_KEPT, /not kept/);
});

test('what is moved again before the app has answered goes on from where it is seen, and moved back is told', () => {
  const frames = [frame('a', 0, 0), frame('b', 3000, 3000)];
  const waiting = new Map([['a', { box: { x: 50, y: 20, width: 200, height: 100 } }]]);
  const seen = standing(frames, waiting);
  assert.deepEqual(seen.map((one) => [one.id, one.box.x, one.box.y]), [['a', 50, 20], ['b', 3000, 3000]]);
  assert.deepEqual(movedBy(seen, ['a'], 10, 0, 1).boxes.get('a'), { x: 60, y: 20, width: 200, height: 100 });
  const back = movedBy(seen, ['a'], -50, -20, 1).boxes;
  assert.deepEqual(changesOf(seen, back), [{ id: 'a', box: frames[0]!.box }], 'the app has yet to hear it is back where it began');
  assert.deepEqual(standing(frames, new Map()), frames);
});

test('a place told is shown until the app stands there, or has answered and drawn its frames anew', () => {
  const frames = [frame('a', 0, 0)];
  const told = { box: { x: 53, y: 0, width: 200, height: 100 }, answered: false, frames };
  assert.equal(stillWaiting('a', told, frames), true, 'not answered');
  assert.equal(stillWaiting('a', told, [frame('a', 50, 0)]), true, 'the app may still refuse');
  assert.equal(stillWaiting('a', { ...told, answered: true }, frames), true, 'kept, its frames yet to come');
  assert.equal(stillWaiting('a', { ...told, answered: true }, [frame('a', 50, 0)]), false, 'the app put it on its grid: its place is the truth');
  assert.equal(stillWaiting('a', { ...told, answered: true }, [frame('a', 0, 0)]), false, 'or left it where it was');
  assert.equal(stillWaiting('a', told, [frame('a', 53, 0)]), false, 'it stands there');
  assert.equal(stillWaiting('a', told, []), false, 'it is gone');
});

test('Enter chooses by centre, keeping the first tie and looking beyond what is drawn', () => {
  assert.equal(nearestFrame([], { x: 0, y: 0 }), null);
  assert.equal(nearestFrame(BOARD3, { x: 250, y: 50 })?.id, 'a');
  assert.equal(nearestFrame(BOARD3, { x: 251, y: 50 })?.id, 'b');
  assert.equal(nearestFrame(BOARD3, { x: 0, y: 9000 })?.id, 'c');
});

test('A thin frame pulled holds only the side that moves to the smallest, and never to more than it had', () => {
  const bar = { x: 10, y: 10, width: 200, height: 5 };
  const dot = { x: 400, y: 10, width: 4, height: 4 };
  const thin = [{ id: 'bar', name: 'Bar', box: bar }, { id: 'dot', name: 'Dot', box: dot }];
  assert.deepEqual(resizedBy(thin, 'bar', 'e', 0, 0, 1).boxes.get('bar'), bar);
  assert.deepEqual(resizedBy(thin, 'dot', 'nw', 0, 0, 1).boxes.get('dot'), dot);
  assert.deepEqual(resizedBy(thin, 'bar', 's', 0, -3, 1).boxes.get('bar'), bar);
  assert.deepEqual(resizedBy(thin, 'bar', 'w', 500, 0, 1).boxes.get('bar'), { x: 202, y: 10, width: BOARD.smallest, height: 5 });
  assert.deepEqual(resizedBy(thin, 'dot', 'se', -100, 20, 1).boxes.get('dot'), { x: 400, y: 10, width: 4, height: 24 });
});
