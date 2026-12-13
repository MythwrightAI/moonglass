import { test } from 'node:test';
import assert from 'node:assert/strict';
import { History } from '../src/core/history.ts';
import { BLENDS, changeLayer, filterOf, histogramOf, isNeutral, moveLayer, NEUTRAL, warmthOf } from '../src/core/imaging.ts';
import type { Layer } from '../src/core/imaging.ts';

test('undo and redo walk the states pushed, each with its name', () => {
  const history = new History({ n: 0 });
  const one = { n: 1 };
  history.push(one, 'One');
  history.push({ n: 2 }, 'Two');
  assert.deepEqual(history.undo(), { n: 1 });
  assert.equal(history.now, one);
  assert.deepEqual(history.undo(), { n: 0 });
  assert.equal(history.undo(), null);
  assert.deepEqual(history.redo(), { n: 1 });
  assert.deepEqual(history.list(), [{ label: 'Open', now: false }, { label: 'One', now: true }, { label: 'Two', now: false }]);
});

test('a change made after undoing drops what could have been redone', () => {
  const history = new History(0);
  history.push(1, 'a');
  history.push(2, 'b');
  history.undo();
  history.push(3, 'c');
  assert.equal(history.canRedo, false);
  assert.deepEqual(history.list().map((one) => one.label), ['Open', 'a', 'c']);
  assert.equal(history.jump(0), 0);
});

test('history keeps at most the steps it is given, dropping the oldest', () => {
  const history = new History(0, 'Open', 3);
  for (let i = 1; i <= 5; i += 1) history.push(i, `s${i}`);
  assert.deepEqual(history.list().map((one) => one.label), ['s3', 's4', 's5']);
});

test('adjustments left alone draw no filter; changed, they come to a CSS filter', () => {
  assert.equal(filterOf(NEUTRAL), 'none');
  assert.ok(isNeutral(NEUTRAL));
  assert.equal(filterOf({ ...NEUTRAL, exposure: 1, contrast: 20, saturation: -100, hue: 30, blur: 2 }, 0.5), 'brightness(2) contrast(1.2) saturate(0) hue-rotate(30deg) blur(1px)');
  assert.equal(warmthOf(NEUTRAL), null);
  assert.deepEqual(warmthOf({ ...NEUTRAL, warmth: -50 }), { colour: '#3c8cff', alpha: 0.225 });
});

test('a layer moves up and down the list, held to its ends, and its settings change alone', () => {
  const layer = (id: string): Layer => ({ id, name: id, visible: true, opacity: 1, blend: BLENDS[0]!, x: 0, y: 0 });
  const layers = [layer('a'), layer('b'), layer('c')];
  assert.deepEqual(moveLayer(layers, 'c', -1).map((one) => one.id), ['a', 'c', 'b']);
  assert.deepEqual(moveLayer(layers, 'a', -1).map((one) => one.id), ['a', 'b', 'c']);
  assert.deepEqual(moveLayer(layers, 'a', 5).map((one) => one.id), ['b', 'c', 'a']);
  const hidden = changeLayer(layers, 'b', { visible: false });
  assert.equal(hidden[1]!.visible, false);
  assert.equal(hidden[0], layers[0]);
});

test("a histogram counts each channel's values, passing over clear pixels", () => {
  const pixels = [255, 0, 0, 255, 0, 0, 255, 255, 10, 10, 10, 0];
  const made = histogramOf(pixels, 4);
  assert.deepEqual(made.r, [1, 0, 0, 1]);
  assert.deepEqual(made.b, [1, 0, 0, 1]);
  assert.equal(made.light.reduce((a, b) => a + b, 0), 2);
});
