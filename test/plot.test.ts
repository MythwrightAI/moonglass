import { test } from 'node:test';
import assert from 'node:assert/strict';
import { axisIn, axisOf, barsOf, cutTo, halvesAxis, labelsWritten, nearestMark, panelsOf, pathOf, rangeOf, round, stackTops, tickSaid } from '../src/core/plot.ts';

const area = { left: 40, top: 10, width: 400, height: 200 };

test('a round number at or above a value, or at or below it', () => {
  assert.equal(round(73), 100);
  assert.equal(round(0.032), 0.05);
  assert.equal(round(73, false), 50);
  assert.equal(round(-73), -50);
  assert.equal(round(0), 0);
});

test('a linear axis runs from nought to a round top in round steps; below nought where values go negative', () => {
  const axis = axisOf([3, 47, 12]);
  assert.equal(axis.min, 0);
  assert.equal(axis.max, 50);
  assert.deepEqual(axis.ticks, [0, 10, 20, 30, 40, 50]);
  assert.equal(axis.at(25), 0.5);
  const both = axisOf([-30, 80]);
  assert.equal(both.min, -50);
  assert.ok(both.ticks.includes(0));
});

test('a logarithmic axis runs between powers of ten, a tick at each, nought and below left out', () => {
  const axis = axisOf([3, 450, 0, -2], true);
  assert.deepEqual(axis.ticks, [1, 10, 100, 1000]);
  assert.equal(axis.at(10), 1 / 3);
  assert.equal(axis.at(0), 0);
});

test('bars side by side share their label’s slot; stacked, each starts where the one under it ends', () => {
  const series = [{ name: 'a', values: [10, 20] }, { name: 'b', values: [30, null] }];
  const axis = axisOf(stackTops(series, 2));
  assert.deepEqual(stackTops(series, 2), [40, 20]);
  const side = barsOf(series, 0, 2, axis, area, false);
  assert.equal(side.length, 3, 'a gap where a value is missing');
  assert.ok(Math.abs(side[1]!.x - (side[0]!.x + side[0]!.width + 1)) < 1e-9, 'b beside a');
  const stack = barsOf(series, 0, 2, axis, area, true);
  const [a, b] = [stack.find((one) => one.series === 0 && one.index === 0)!, stack.find((one) => one.series === 1 && one.index === 0)!];
  assert.ok(Math.abs(b.y + b.height - a.y) < 1e-9, 'b sits on a');
});

test('a line’s path breaks where a value is missing, and a log scale leaves out what is not above nought', () => {
  const axis = axisOf([1, 2, 3]);
  assert.equal((pathOf([1, null, 3, 2], 0, 4, axis, area).match(/M/g) ?? []).length, 2);
  assert.equal((pathOf([1, 0, 3], 0, 3, axisOf([1, 3], true), area).match(/M/g) ?? []).length, 2);
});

test('a drag across picks the labels it covers, at least two; a click picks none', () => {
  assert.deepEqual(rangeOf(140, 340, 0, 101, area), { from: 25, to: 76 });
  assert.equal(rangeOf(200, 203, 0, 101, area), null);
  assert.deepEqual(rangeOf(340, 140, 10, 20, area), { from: 12, to: 18 }, 'either way round, within a zoom');
});

test('the mark nearest the pointer, within reach', () => {
  const marks = [{ x: 0, y: 0 }, { x: 30, y: 0 }, { x: 100, y: 100 }];
  assert.equal(nearestMark(marks, 20, 2), 1);
  assert.equal(nearestMark(marks, 60, 60), null);
});

test('series go in panels by their unit, in the order units first come', () => {
  assert.deepEqual(panelsOf([{ name: 'a', values: [], unit: 'min' }, { name: 'b', values: [], unit: 'cars' }, { name: 'c', values: [], unit: 'min' }, { name: 'd', values: [] }]), [
    { unit: 'min', series: [0, 2] },
    { unit: 'cars', series: [1] },
    { unit: '', series: [3] },
  ]);
});

test('a tick is said short', () => {
  assert.deepEqual([tickSaid(1500), tickSaid(2_500_000), tickSaid(0.05), tickSaid(40)], ['1.5k', '2.5M', '0.05', '40']);
});

test('an axis of halves stands at nothing, half and a round top; whole, at an even whole number of at least 2', () => {
  assert.deepEqual(halvesAxis([3, 33]).ticks, [0, 25, 50]);
  assert.deepEqual(halvesAxis([1]).ticks, [0, 0.5, 1]);
  assert.deepEqual(halvesAxis([1], true).ticks, [0, 1, 2]);
  assert.deepEqual(halvesAxis([7, 3], true).ticks, [0, 4, 8]);
  assert.deepEqual(halvesAxis([]).ticks, [0, 0.5, 1]);
  assert.equal(halvesAxis([3, 33]).at(25), 0.5);
});

test('the labels written: three, the ends, or as many as fit, the first and last among them and none crowded', () => {
  assert.deepEqual(labelsWritten(30, 'three'), [0, 14, 29]);
  assert.deepEqual(labelsWritten(30, 'ends'), [0, 29]);
  assert.deepEqual(labelsWritten(1, 'ends'), [0]);
  assert.deepEqual(labelsWritten(5, 'thinned', 600), [0, 1, 2, 3, 4]);
  const thinned = labelsWritten(30, 'thinned', 300);
  assert.equal(thinned[0], 0);
  assert.equal(thinned.at(-1), 29);
  assert.ok(thinned.length <= 6, `${thinned.length} labels in 300 px`);
  assert.ok(thinned.slice(1).every((one, i) => one - thinned[i]! >= 3), `none crowded: ${thinned.join(', ')}`);
});

test('a label too long for its share is cut with a mark, and one that fits is whole', () => {
  assert.equal(cutTo('Gloves', 60), 'Gloves');
  assert.equal(cutTo('Filters for the paint booth', 92), 'Filters for th…');
  assert.equal(cutTo('Bolts', 2), 'B…');
});

test('a low chart has fewer lines up its side, so that its numbers stand clear of one another', () => {
  for (const [values, height, line] of [[[0, 1], 61, 15], [[0, 4], 61, 15], [[0, 100], 86, 15], [[0, 7.3], 40, 15], [[-3, 9], 61, 15]] as const) {
    const axis = axisIn(values, false, height, line);
    assert.ok(axis.ticks.length >= 2 && height / (axis.ticks.length - 1) >= line, `${values} in ${height}: ${axis.ticks}`);
  }
  // With the room for them, as many as ever.
  assert.deepEqual(axisIn([0, 100], false, 176, 15).ticks, axisOf([0, 100]).ticks);
});
