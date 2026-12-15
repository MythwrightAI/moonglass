import { test } from 'node:test';
import assert from 'node:assert/strict';
import { History } from '../src/core/history.ts';
import type { SketchShape } from '../src/core/sketch.ts';
import { added, boxOf, changed, cutTo, drawnBetween, drawnMoving, hexOfComputed, inOrder, intoBox, keptOn, newId, readShapes, removed, reordered, shapeAt, shapeSaid, sized, snapSketch, stepped } from '../src/core/sketch.ts';
import { onSketch, SKETCH_BINDINGS, SKETCH_COMMANDS } from '../src/core/sketchkeys.ts';
import type { PaintContext } from '../src/core/sketchpaint.ts';
import { paintSketch, wrapped } from '../src/core/sketchpaint.ts';
import { commandsWithoutKeys, keysKept } from '../src/core/commands.ts';

const shape = (id: string, kind: SketchShape['kind'], x: number, y: number, w: number, h: number, order = 0): SketchShape => ({ id, kind, x, y, w, h, fill: '#112233', stroke: '#ffffff', order, ...(kind === 'text' ? { text: 'Hi' } : {}) });
const SLATE = { width: 640, height: 400 };

test('a box is drawn between two corners whichever way the drag went, and a line keeps its ends', () => {
  assert.deepEqual(drawnBetween('box', { x: 200, y: 140 }, { x: 40, y: 40 }), { x: 40, y: 40, w: 160, h: 100 });
  assert.deepEqual(drawnBetween('line', { x: 200, y: 140 }, { x: 40, y: 40 }), { x: 200, y: 140, w: -160, h: -100 });
  assert.deepEqual(boxOf({ x: 200, y: 140, w: -160, h: -100 }), { x: 40, y: 40, width: 160, height: 100 });
  assert.deepEqual(drawnMoving({ x: 200, y: 140 }, { x: 40, y: 160 }), { x: 'start', y: 'end' });
});

test('a press puts a shape of its kind’s size, and a drag keeps the size drawn', () => {
  assert.deepEqual(sized('box', { x: 10, y: 20, w: 1, h: 2 }), { x: 10, y: 20, w: 120, h: 80 });
  assert.deepEqual(sized('text', { x: 10, y: 20, w: 0, h: 0 }), { x: 10, y: 20, w: 160, h: 32 });
  assert.deepEqual(sized('line', { x: 10, y: 20, w: 1, h: 1 }), { x: 10, y: 20, w: 120, h: 0 });
  assert.deepEqual(sized('line', { x: 10, y: 20, w: 80, h: 0 }), { x: 10, y: 20, w: 80, h: 0 });
  assert.deepEqual(sized('box', { x: 10, y: 20, w: 30, h: 40 }), { x: 10, y: 20, w: 30, h: 40 });
});

test('a line moved or resized into a box keeps the way it was drawn', () => {
  const line = shape('line-1', 'line', 200, 140, -160, -100);
  assert.deepEqual(intoBox(line, { x: 50, y: 50, width: 100, height: 60 }), { ...line, x: 150, y: 110, w: -100, h: -60 });
  const box = shape('box-1', 'box', 0, 0, 10, 10);
  assert.deepEqual(intoBox(box, { x: 5, y: 6, width: 7, height: 8 }), { ...box, x: 5, y: 6, w: 7, h: 8 });
});

test('what moves is brought onto another’s edge within six pixels, with the guide where it met', () => {
  const other = { x: 40, y: 40, width: 160, height: 100 };
  const met = snapSketch({ x: 204, y: 60, width: 120, height: 100 }, { x: 'both', y: 'both' }, [other], SLATE, 6);
  assert.equal(met.box.x, 200);
  assert.equal(met.box.y, 60);
  assert.deepEqual(met.guides.map((one) => [one.axis, one.at]), [['x', 200]]);
  const far = snapSketch({ x: 212, y: 60, width: 120, height: 100 }, { x: 'both', y: 'both' }, [other], SLATE, 6);
  assert.equal(far.box.x, 212);
  assert.equal(far.guides.length, 0);
});

test('the slate’s edges and middle are met as another’s are', () => {
  const met = snapSketch({ x: 263, y: 3, width: 110, height: 50 }, { x: 'both', y: 'both' }, [], SLATE, 6);
  assert.deepEqual([met.box.x, met.box.y], [265, 0]);
});

test('with the grid shown an edge that met no other lands on the grid, and one that met another stays there', () => {
  const free = snapSketch({ x: 13, y: 29, width: 50, height: 50 }, { x: 'both', y: 'both' }, [], SLATE, 6, 8);
  assert.deepEqual([free.box.x, free.box.y], [16, 32]);
  const resized = snapSketch({ x: 16, y: 16, width: 45, height: 30 }, { x: 'end', y: 'end' }, [], SLATE, 6, 8);
  assert.deepEqual([resized.box.width, resized.box.height], [48, 32]);
  const met = snapSketch({ x: 103, y: 13, width: 50, height: 50 }, { x: 'both', y: 'both' }, [{ x: 0, y: 0, width: 101, height: 300 }], SLATE, 6, 8);
  assert.equal(met.box.x, 101);
  assert.equal(met.box.y, 16);
});

test('a box moved past the slate’s edge is put back on it, and one resized past it stops at it', () => {
  assert.deepEqual(keptOn({ x: -20, y: 390, width: 100, height: 50 }, SLATE), { x: 0, y: 350, width: 100, height: 50 });
  assert.deepEqual(cutTo({ x: 600, y: -10, width: 100, height: 50 }, SLATE), { x: 600, y: 0, width: 40, height: 40 });
});

test('shapes are kept from the back to the front, ids made anew, and moved forward and back within the ends', () => {
  let list: readonly SketchShape[] = [];
  list = added(list, shape(newId(list, 'box'), 'box', 0, 0, 10, 10));
  list = added(list, shape(newId(list, 'box'), 'box', 20, 0, 10, 10));
  list = added(list, shape(newId(list, 'text'), 'text', 40, 0, 10, 10));
  assert.deepEqual(list.map((one) => [one.id, one.order]), [['box-1', 0], ['box-2', 1], ['text-1', 2]]);
  assert.deepEqual(inOrder(reordered(list, 'box-1', 1)).map((one) => one.id), ['box-2', 'box-1', 'text-1']);
  assert.equal(reordered(list, 'text-1', 1), list);
  assert.deepEqual(removed(list, 'box-2').map((one) => [one.id, one.order]), [['box-1', 0], ['text-1', 1]]);
  assert.equal(changed(list, 'nothing', (one) => one), list);
  assert.equal(newId(removed(list, 'box-1'), 'box'), 'box-1');
});

test('Tab goes from the back to the front, and past an end says there is no more', () => {
  const list = [shape('a', 'box', 0, 0, 1, 1, 1), shape('b', 'box', 0, 0, 1, 1, 0)];
  assert.equal(stepped(list, null, 1), 'b');
  assert.equal(stepped(list, 'b', 1), 'a');
  assert.equal(stepped(list, 'a', 1), null);
  assert.equal(stepped(list, null, -1), 'a');
  assert.equal(stepped([], null, 1), null);
});

test('a press finds the front-most shape under it, and a line within a few pixels of it', () => {
  const list = [shape('back', 'box', 0, 0, 100, 100, 0), shape('front', 'box', 50, 50, 100, 100, 1), shape('line', 'line', 200, 200, 100, 0, 2)];
  assert.equal(shapeAt(list, { x: 60, y: 60 })?.id, 'front');
  assert.equal(shapeAt(list, { x: 10, y: 10 })?.id, 'back');
  assert.equal(shapeAt(list, { x: 250, y: 204 })?.id, 'line');
  assert.equal(shapeAt(list, { x: 250, y: 210 }), null);
});

test('a list handed in is read whole, and a wrong one refused in a sentence naming the shape', () => {
  const read = readShapes([{ kind: 'box', x: 1, y: 2, w: 3, h: 4, fill: '#000', stroke: 'rgb(1, 2, 3)', order: 5 }, { id: 'x', kind: 'text', x: 0, y: 0, w: 9, h: 9, text: 'Hi', fill: '#00000000', stroke: '#fff', order: 1 }]);
  assert.ok('shapes' in read);
  assert.deepEqual(read.shapes.map((one) => [one.id, one.order]), [['x', 0], ['box-1', 1]]);
  assert.deepEqual(readShapes('no'), { refused: 'Shapes are given as a list.' });
  assert.deepEqual(readShapes([{ kind: 'circle', x: 0, y: 0, w: 1, h: 1 }]), { refused: 'Shape 1 has no kind a sketch draws: say box, text, line or picture.' });
  assert.deepEqual(readShapes([{ kind: 'box', x: 0, y: 0, w: 0, h: 1, fill: '#000', stroke: '#000' }]), { refused: 'Shape 1 is a box of no size: its w and h are a pixel at least.' });
  assert.deepEqual(readShapes([{ kind: 'line', x: 0, y: 0, w: 0, h: 'a', fill: '#000', stroke: '#000' }]), { refused: 'Shape 1 needs a number for h.' });
  assert.deepEqual(readShapes([{ kind: 'line', x: 0, y: 0, w: 5, h: 0, fill: 'red', stroke: '#000' }]), { refused: "Shape 1's fill is not a colour: write it as hex or rgb()." });
  const twice = readShapes([shape('a', 'box', 0, 0, 1, 1), shape('a', 'box', 0, 0, 1, 1, 1)]);
  assert.ok('shapes' in twice);
  assert.deepEqual(twice.shapes.map((one) => one.id), ['a', 'box-1']);
});

test('a colour the browser computes is written as hex, eight digits where it is see-through', () => {
  assert.equal(hexOfComputed('rgb(26, 35, 64)'), '#1a2340');
  assert.equal(hexOfComputed('rgba(13, 19, 36, 0.5)'), '#0d132480');
  assert.equal(hexOfComputed('color(srgb 1 0.5 0)'), '#ff8000');
  assert.equal(hexOfComputed('color(srgb 0 0 0 / 0.25)'), '#00000040');
  assert.equal(hexOfComputed('red'), null);
});

test('a shape is said in words for the reader', () => {
  assert.equal(shapeSaid(shape('a', 'box', 40, 40, 160, 100)), 'Box 160 by 100 at 40, 40');
  assert.equal(shapeSaid(shape('t', 'text', 1, 2, 3, 4)), 'Text “Hi” 3 by 4 at 1, 2');
  assert.equal(shapeSaid(shape('l', 'line', 10, 20, 30, -5)), 'Line from 10, 20 to 40, 15');
});

test('every command of a sketch has keys kept as the keymap keeps them, in its own context', () => {
  for (const one of SKETCH_BINDINGS) assert.equal(keysKept(one.keys), one.keys, one.keys);
  assert.equal(new Set(SKETCH_BINDINGS.map((one) => one.keys)).size, SKETCH_BINDINGS.length);
  const commands = SKETCH_COMMANDS.map((one) => ({ id: one.id, name: one.name, context: 'sketch', run: () => true }));
  assert.deepEqual(commandsWithoutKeys(commands, [...SKETCH_BINDINGS]), []);
  assert.equal(onSketch(null), false);
});

test('a change going on is kept as one step: replace takes the place of the step that is now', () => {
  const history = new History(0);
  history.push(1, 'Fill');
  history.replace(2, 'Fill');
  history.replace(3, 'Fill');
  assert.deepEqual(history.list().map((one) => one.label), ['Open', 'Fill']);
  assert.equal(history.undo(), 0);
  assert.equal(history.redo(), 3);
  const fresh = new History('a');
  fresh.replace('b', 'Fill');
  assert.deepEqual(fresh.list().map((one) => one.label), ['Open', 'Fill']);
});

test('words are wrapped to a width at their spaces and their own breaks', () => {
  const measure = (words: string) => words.length * 10;
  assert.deepEqual(wrapped('one two three', 75, measure), ['one two', 'three']);
  assert.deepEqual(wrapped('a\nb c', 100, measure), ['a', 'b c']);
  assert.deepEqual(wrapped('enormously', 30, measure), ['enormously']);
});

test('a sketch is painted over its ground from the back to the front, a picture crossed and a text’s words in its ink', () => {
  const calls: string[] = [];
  const ctx = new Proxy({ lineWidth: 0, font: '', fillStyle: '', strokeStyle: '', textBaseline: '' } as unknown as PaintContext, {
    get(target, key) {
      if (key in target) return (target as unknown as Record<string, unknown>)[key as string];
      if (key === 'measureText') return (words: string) => ({ width: words.length * 7 });
      if (key === 'roundRect') return undefined;
      return (...args: unknown[]) => calls.push(`${String(key)}(${args.join(',')})`);
    },
    set(target, key, value) {
      (target as unknown as Record<string, unknown>)[key as string] = value;
      if (key === 'fillStyle' || key === 'strokeStyle') calls.push(`${String(key)}=${value}`);
      return true;
    },
  });
  paintSketch(ctx, [shape('t', 'text', 10, 10, 100, 40, 2), shape('p', 'picture', 0, 0, 50, 50, 1), shape('l', 'line', 0, 0, 20, 0, 0)], { width: 200, height: 100, ground: '#000000' });
  assert.deepEqual(calls.slice(0, 2), ['fillStyle=#000000', 'fillRect(0,0,200,100)']);
  const line = calls.indexOf('moveTo(0,0)');
  const cross = calls.indexOf('moveTo(50,0)');
  const words = calls.findIndex((one) => one.startsWith('fillText(Hi'));
  assert.ok(line > 0 && cross > line && words > cross, calls.join(' '));
  assert.equal(calls[words], 'fillText(Hi,16,25.5)');
});
