import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import type { Box } from '../src/core/graphboxes.ts';
import { BESIDE_MOST, besideOf, besidePlace, boxAt, boxesChosen, boxSize, cutToFit, lineBetween, nearLine, pictured, pictureSizeOf, stillKey, stillsOver, titleLinesOf } from '../src/core/graphboxes.ts';

/** Six pixels a letter, whichever line. */
const measure = (text: string) => text.length * 6;

/** Sixty things scattered the same way each time, their boxes of several widths and two heights. */
const scattered = (scale: number, pan = 0): Box[] =>
  Array.from({ length: 60 }, (_, i) => ({ id: `b${i}`, x: ((i * 137) % 601) * scale + pan, y: ((i * 251) % 397) * scale + pan, width: 60 + ((i * 53) % 141), height: i % 3 ? 46 : 30 }));

const cover = (a: Box, b: Box) => Math.abs(a.x - b.x) * 2 < a.width + b.width && Math.abs(a.y - b.y) * 2 < a.height + b.height;

test('a box is as wide as its words up to a most, and one line tall where there is no second line', () => {
  const one = boxSize('Pump', undefined, measure);
  const two = boxSize('Pump', 'Keeps the pressure up', measure);
  assert.ok(two.width > one.width && two.height > one.height);
  assert.equal(one.second, undefined);
  const long = boxSize('A very long name that could never fit in two hundred pixels of a box', undefined, measure);
  assert.ok(long.width <= 200 && long.width > 190, `${long.width} wide`);
  assert.match(long.title, /…$/);
  assert.equal(cutToFit('Pump', 100, measure), 'Pump');
  assert.equal(cutToFit('Pumping station', 48, measure), 'Pumping…');
});

test('no box covers another at any of ten scales, and each left out covers one that was taken', () => {
  for (const scale of [0.05, 0.1, 0.2, 0.4, 0.7, 1, 1.5, 2, 4, 8]) {
    const all = scattered(scale);
    const boxes = boxesChosen(all, null);
    const taken = all.filter((one) => boxes.has(one.id));
    for (const a of taken) for (const b of taken) assert.ok(a === b || !cover(a, b), `${a.id} covers ${b.id} at ${scale}`);
    for (const one of all.filter((each) => !boxes.has(each.id))) assert.ok(taken.some((other) => Math.abs(one.x - other.x) * 2 < one.width + other.width + 4 && Math.abs(one.y - other.y) * 2 < one.height + other.height + 4), `${one.id} had room at ${scale}`);
  }
});

test('the boxes are the same after a pan', () => {
  for (const scale of [0.3, 1, 2]) assert.deepEqual([...boxesChosen(scattered(scale, -1234), null)], [...boxesChosen(scattered(scale), null)]);
});

test('boxes are taken in the order given, the chosen thing first and always', () => {
  const all: Box[] = ['a', 'b', 'c'].map((id, i) => ({ id, x: i * 10, y: 0, width: 80, height: 30 }));
  assert.deepEqual([...boxesChosen(all, null)], ['a']);
  assert.deepEqual([...boxesChosen(all, 'c')], ['c']);
  for (const one of scattered(0.05)) assert.ok(boxesChosen(scattered(0.05), one.id).has(one.id));
});

test('a press anywhere in a box finds its thing, to its corners', () => {
  const boxes: Box[] = [{ id: 'a', x: 100, y: 50, width: 80, height: 30 }];
  for (const at of [{ x: 61, y: 36 }, { x: 139, y: 64 }, { x: 100, y: 50 }]) assert.equal(boxAt(at, boxes), 'a');
  for (const at of [{ x: 59, y: 50 }, { x: 100, y: 66 }]) assert.equal(boxAt(at, boxes), null);
});

test('a line ends at the edge of each mark, on every side and corner of a box', () => {
  const box = { width: 80, height: 40 };
  const centre = { x: 0, y: 0 };
  const dot = { radius: 5 };
  for (const [x, y, ex, ey] of [
    [200, 0, 40, 0],
    [-200, 0, -40, 0],
    [0, 200, 0, 20],
    [0, -200, 0, -20],
    [200, 100, 40, 20],
    [-200, -100, -40, -20],
    [200, -100, 40, -20],
    [-200, 100, -40, 20],
  ] as const) {
    const line = lineBetween(centre, box, { x, y }, dot);
    assert.ok(Math.abs(line.from.x - ex) < 1e-9 && Math.abs(line.from.y - ey) < 1e-9, `toward ${x},${y} it leaves at ${line.from.x},${line.from.y}`);
    assert.ok(Math.abs(Math.hypot(line.to.x - x, line.to.y - y) - 5) < 1e-9, 'and stops at the dot’s edge');
    assert.equal(line.touching, false);
  }
  assert.equal(lineBetween(centre, box, { x: 70, y: 0 }, box).touching, true);
  assert.equal(lineBetween(centre, box, centre, box).touching, true);
});

test('a box with a picture holds it over its words: at least as wide as it, and as much taller', () => {
  const one = boxSize('Pump', undefined, measure, true);
  const two = boxSize('Pump', 'Keeps the pressure up', measure, true);
  assert.deepEqual([one.width, one.height, one.picture], [160, 126, { width: 160, height: 96 }]);
  assert.deepEqual([two.width, two.height], [160, 142]);
  assert.ok(boxSize('A very long name that could never fit in two hundred pixels of a box', undefined, measure, true).width > 190);
  assert.equal(boxSize('Pump', undefined, measure).picture, undefined);
});

test('the app’s picture size is whole pixels within 40 to 320 across and 24 to 240 down, else the usual one', () => {
  assert.deepEqual(pictureSizeOf(undefined), { width: 160, height: 96 });
  assert.deepEqual(pictureSizeOf({ width: 320, height: 240 }), { width: 320, height: 240 });
  assert.deepEqual(pictureSizeOf({ width: 200.4, height: 99.6 }), { width: 200, height: 100 });
  assert.deepEqual(pictureSizeOf({ width: 5000, height: 5000 }), { width: 320, height: 240 });
  assert.deepEqual(pictureSizeOf({ width: 0, height: -3 }), { width: 40, height: 24 });
  assert.deepEqual(pictureSizeOf({ width: NaN, height: Infinity }), { width: 160, height: 96 });
  assert.deepEqual(pictureSizeOf({ width: 300 } as never), { width: 300, height: 96 });
});

test('a box is as large as its picture and words, and its words use the width of a picture wider than 200', () => {
  const long = 'A very long name that could never fit in two hundred pixels of a box';
  const wide = boxSize(long, undefined, measure, { width: 320, height: 240 });
  assert.deepEqual([wide.width, wide.height, wide.picture], [320, 270, { width: 320, height: 240 }]);
  assert.ok(measure(wide.title) > 250 && measure(wide.title) <= 320 - 34, `${measure(wide.title)} px of words`);
  const narrow = boxSize('Pump', 'Keeps the pressure up', measure, { width: 80, height: 48 });
  assert.deepEqual([narrow.width, narrow.height], [boxSize('Pump', 'Keeps the pressure up', measure).width, 48 + 46]);
  assert.equal(boxSize(long, undefined, measure, { width: 80, height: 48 }).title, boxSize(long, undefined, measure).title);
  assert.deepEqual(boxSize(long, 'Under', measure, { width: 160, height: 96 }), boxSize(long, 'Under', measure, true));
});

test('a picture’s own size is held to the graph’s limits, and a side it does not say is the graph’s', () => {
  const graph = { width: 200, height: 120 };
  assert.deepEqual(pictureSizeOf({ width: 80 }, graph), { width: 80, height: 120 });
  assert.deepEqual(pictureSizeOf({ height: NaN }, graph), graph);
  assert.deepEqual(pictureSizeOf({ width: 5000, height: 1 }, graph), { width: 320, height: 24 });
  assert.deepEqual(pictureSizeOf(undefined, graph), graph);
});

const stills = (count: number, size: { width: number; height: number }, frame = 1) => Array.from({ length: count }, (_, i) => [`${size.width} ${i}`, { size, frame }] as const);

test('the same steps in two sizes are two stills', () => {
  assert.notEqual(stillKey('[marks]', { width: 160, height: 96 }), stillKey('[marks]', { width: 80, height: 48 }));
  assert.equal(stillKey('[marks]', { width: 80, height: 48 }), stillKey('[marks]', { width: 80, height: 48 }));
});

test('about as many still pictures are kept as 200 usual ones hold pixels, the least lately used going first', () => {
  const usual = { width: 160, height: 96 };
  assert.equal(stillsOver(stills(200, usual), 2).length, 0);
  assert.deepEqual(stillsOver(stills(202, usual), 2), ['160 0', '160 1']);
  assert.equal(stillsOver(stills(41, { width: 320, height: 240 }), 2).length, 1);
  assert.equal(stillsOver(stills(800, { width: 80, height: 48 }), 2).length, 0);
  // Two sizes together, by their pixels: 100 usual ones and 401 quarter ones are one quarter over.
  assert.deepEqual(stillsOver([...stills(401, { width: 80, height: 48 }), ...stills(100, usual)], 2), ['80 0']);
});

test('no still drawn in this frame is dropped, however many there are', () => {
  assert.deepEqual(stillsOver(stills(250, { width: 160, height: 96 }, 2), 2), []);
});

test('how far a box stands from its place is held to 240 px each way, and a side not said or not finite is 0', () => {
  assert.deepEqual(besideOf({ x: 999, y: -999 }), { x: BESIDE_MOST, y: -BESIDE_MOST });
  assert.equal(BESIDE_MOST, 240);
  assert.deepEqual(besideOf({ y: 30 } as never), { x: 0, y: 30 });
  assert.deepEqual(besideOf({ x: NaN, y: 30 }), { x: 0, y: 30 });
  assert.deepEqual(besideOf({ x: -12, y: Infinity }), { x: -12, y: 0 });
  for (const none of [undefined, { x: 0, y: 0 }, { x: NaN, y: Infinity }]) assert.equal(besideOf(none), undefined);
});

test('a box as far off as may be, half of the largest beyond that, is still within what an app is told to hand over', async () => {
  const half = boxSize('one two three four five six seven eight nine ten eleven twelve '.repeat(3), 'B', measure, pictureSizeOf({ width: 999, height: 999 }), 3).height / 2;
  assert.equal(half, 160);
  assert.ok(BESIDE_MOST + half <= 400);
  assert.match(await readFile(new URL('../docs/parts.md', import.meta.url), 'utf8'), /in the box and 400 px round it/);
});

const BOXED = { width: 100, height: 30 };
const standing = (x: number, y: number) => besidePlace({ x: 0, y: 0 }, { x, y }, BOXED, 5);

test('a box stands beside its place, and a stem goes from the dot’s edge to the nearest point of the box', () => {
  assert.deepEqual(standing(0, -100), { x: 0, y: -100, stem: { from: { x: 0, y: -5 }, to: { x: 0, y: -85 } } });
  assert.deepEqual(standing(30, 100), { x: 30, y: 100, stem: { from: { x: 0, y: 5 }, to: { x: 0, y: 85 } } }, 'upright while the place is within the box’s width');
  assert.deepEqual(standing(200, 0).stem, { from: { x: 5, y: 0 }, to: { x: 150, y: 0 } });
  const corner = standing(80, -45).stem!;
  assert.deepEqual(corner.to, { x: 30, y: -30 });
  assert.ok(Math.abs(corner.from.x - 5 / Math.SQRT2) < 1e-9 && Math.abs(corner.from.y + 5 / Math.SQRT2) < 1e-9);
});

test('there is no dot and no stem where the place lies in the box or nearer to it than the dot’s radius and 4 px', () => {
  for (const [x, y] of [[10, 0], [0, -20], [0, -23], [58, 0], [0, 0]]) assert.equal(standing(x!, y!).stem, null, `${x} ${y}`);
  assert.ok(standing(0, -24).stem);
  assert.deepEqual([standing(0, -20).x, standing(0, -20).y], [0, -20], 'the box stands where it was said all the same');
  assert.deepEqual(besidePlace({ x: 7, y: 9 }, undefined, BOXED, 5), { x: 7, y: 9, stem: null });
});

test('with places close together, boxes above and below in turn make more of them boxes', () => {
  const at = (beside: boolean) => Array.from({ length: 20 }, (_, i) => ({ id: `b${i}`, x: i * 60, y: beside ? (i % 2 ? 60 : -60) : 0, width: 100, height: 30 }));
  const [on, off] = [boxesChosen(at(false), null).size, boxesChosen(at(true), null).size];
  assert.ok(off > on * 1.5, `${off} beside, ${on} on their places`);
});

test('a picture is one only where some step holds a shape', () => {
  const mark = { kind: 'circle', key: 'a', x: 0, y: 0, size: 10, words: 'A' } as const;
  assert.equal(pictured(undefined), false);
  assert.equal(pictured({ steps: [] }), false);
  assert.equal(pictured({ steps: [{ marks: [] }, { marks: [] }] }), false);
  assert.equal(pictured({ steps: [{ marks: [mark] }] }), true);
});

test('how far a point is from a line is measured to the line between its ends, not past them', () => {
  assert.equal(nearLine({ x: 5, y: 3 }, { x: 0, y: 0 }, { x: 10, y: 0 }), 3);
  assert.equal(nearLine({ x: 14, y: 3 }, { x: 0, y: 0 }, { x: 10, y: 0 }), 5);
  assert.equal(nearLine({ x: 3, y: 4 }, { x: 0, y: 0 }, { x: 0, y: 0 }), 5);
});

/** A box whose title may take this many lines, at six pixels a letter: without a picture its room is 166 px, 27 letters. */
const broken = (title: string, lines: number, second?: string) => boxSize(title, second, measure, false, lines);

test('one title line gives the numbers there were before there was a choice', () => {
  for (const title of ['', '   ', 'Pump', 'Two  spaces', 'A break\nin it', 'A very long name that could never fit in two hundred pixels of a box']) {
    for (const second of [undefined, 'Keeps the pressure up']) {
      for (const picture of [false, true]) assert.deepEqual(boxSize(title, second, measure, picture, 1), boxSize(title, second, measure, picture), title);
    }
  }
});

test('a title is broken at spaces into as many lines as it may have, each line more making the box 17 px taller', () => {
  const title = 'The mill pond is filled twice a day by the tide';
  const two = broken(title, 2);
  assert.deepEqual(two.lines, ['The mill pond is filled', 'twice a day by the tide']);
  assert.deepEqual([two.width, two.height, two.title], [10 + 8 + 6 + 23 * 6 + 10, 47, title]);
  const three = broken(`${title} and drained by the wheel`, 3);
  assert.equal(three.lines?.length, 3);
  assert.equal(three.height, 64);
  assert.equal(broken(title, 3, 'Under').height, 46 + 17);
  assert.equal(boxSize(title, 'Under', measure, { width: 80, height: 48 }, 2).height, 48 + 46 + 17);
});

test('a title that fits one line stays as it was, with no lines of its own', () => {
  assert.deepEqual(broken('Pump', 3), boxSize('Pump', undefined, measure));
  assert.equal('lines' in broken('Pump', 3, 'Under'), false);
});

test('what does not fit the last line is cut at its end with three dots', () => {
  const long = 'one two three four five six seven eight nine ten eleven twelve thirteen fourteen';
  const two = broken(long, 2);
  assert.equal(two.lines?.length, 2);
  assert.match(two.lines![1]!, /…$/);
  assert.ok(two.lines!.every((line) => measure(line) <= 166), two.lines!.join(' | '));
  assert.ok(long.startsWith(two.title.slice(0, -1)));
});

test('a word wider than the room is cut, and is a line of its own only where it has to be', () => {
  const word = 'x'.repeat(40);
  assert.equal(broken(word, 3).title, boxSize(word, undefined, measure).title);
  assert.equal(broken(word, 3).lines, undefined);
  assert.deepEqual(broken(`Ab ${word} cd`, 3).lines, ['Ab', cutToFit(word, 166, measure), 'cd']);
  assert.deepEqual(broken(`Ab ${word} cd`, 2).lines, ['Ab', cutToFit(`${word} cd`, 166, measure)]);
});

test('only spaces are no words, and a line break in a title counts as a space', () => {
  assert.equal(broken('     ', 3).title, '');
  assert.equal(broken('     ', 3).lines, undefined);
  assert.deepEqual(broken('Pump\nhouse', 3), broken('Pump house', 3));
  assert.deepEqual(broken('  The mill pond is filled\r\ntwice a day by the tide  ', 2).lines, ['The mill pond is filled', 'twice a day by the tide']);
});

test('a wider picture gives the title’s lines its room, and a narrower one leaves them theirs', () => {
  const title = 'The mill pond is filled twice a day by the tide';
  assert.equal(boxSize(title, undefined, measure, { width: 320, height: 240 }, 3).lines, undefined);
  assert.deepEqual(boxSize(title, undefined, measure, { width: 80, height: 48 }, 3).lines, broken(title, 3).lines);
});

test('the app’s number of title lines is 1, 2 or 3, and 1 where not said', () => {
  assert.deepEqual([undefined, 0, 1, 2, 3, 9, NaN].map((one) => titleLinesOf(one)), [1, 1, 1, 2, 3, 3, 1]);
});
