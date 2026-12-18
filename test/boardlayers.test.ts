// A board's GPU layers drawn by one device (decisions 0111 and 0193), with stand-ins for the browser: a clock turned by
// hand, canvases that are plain objects and a device that keeps what was asked of it.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FrameScheduler } from '../src/core/frames.ts';
import { LAYERS } from '../src/core/framelayers.ts';
import { boardLayers } from '../src/gpu/boardlayers.ts';
import type { SharedDevice } from '../src/gpu/index.ts';

type Loose = any;
const canvasOf = (): Loose => ({ width: 300, height: 150, dataset: {} });
/** Lets every promise already settled be heard. */
const heard = async () => {
  for (let i = 0; i < 12; i += 1) await Promise.resolve();
};

/** `gpu` gives the device a queue that has done its work only as `finish` says so, as WebGPU's does, frames later. */
function bench({ gpu = false } = {}) {
  let due: ((now: number) => void) | null = null;
  let time = 0;
  const timers: { at: number; work: () => void; off: boolean }[] = [];
  const frames = new FrameScheduler({ frame: (work) => ((due = work), 1), cancel: () => (due = null) });
  const working: (() => void)[] = [];
  const queue = { onSubmittedWorkDone: () => new Promise<void>((done) => working.push(done)) };
  const opened: { lose: () => void; live: Set<Loose>; disposed: boolean }[] = [];
  const open = async (): Promise<SharedDevice> => {
    const live = new Set<Loose>();
    let lose = () => {};
    const lost = new Promise<Loose>((done) => (lose = () => done({ why: 'The device was lost.', again: Promise.resolve() })));
    const one = { lose, live, disposed: false };
    opened.push(one);
    return {
      rung: 'webgpu',
      name: 'WebGPU',
      reason: 'WebGPU',
      lost,
      raw: gpu ? { device: { queue } } : null,
      configure: (canvas: Loose) => {
        live.add(canvas);
        return {
          canvas,
          rung: 'webgpu',
          size: (w: number, h: number) => Object.assign(canvas, { width: w, height: h }),
          unconfigure: () => live.delete(canvas),
          dispose: () => live.delete(canvas),
        };
      },
      configured: () => live.size,
      dispose: () => (one.disposed = true),
    } as Loose;
  };
  const said: (string | null)[] = [];
  const engine = boardLayers(frames, {
    open,
    report: (words) => said.push(words),
    now: () => time,
    after: (ms, work) => {
      const timer = { at: time + ms, work, off: false };
      timers.push(timer);
      return () => (timer.off = true);
    },
  });
  return {
    engine,
    opened,
    said,
    asks: () => due !== null,
    /** The GPU has done all it was given. */
    async finish() {
      for (const done of working.splice(0)) done();
      await heard();
    },
    /** Draws the frame asked for, if one is, and lets what it began be heard. */
    async frame() {
      const work = due;
      due = null;
      work?.(time);
      await heard();
    },
    /** Frames until none is asked for. */
    async still() {
      let count = 0;
      for (; due; count += 1) {
        assert.ok(count < 200, 'it comes to rest');
        await this.frame();
      }
      return count;
    },
    pass(ms: number) {
      time += ms;
      for (const one of timers) if (!one.off && one.at <= time) [one.off] = [true, one.work()];
    },
  };
}

const look = (x: number, scale = 1, ratio = 1, frames = [{ id: 'f', box: { x: 0, y: 0, width: 400, height: 300 } }]) => ({ frames, view: { x, y: 0, scale }, width: 1000, height: 800, ratio });
const layer = (canvas: Loose, drawn: string[], id = 'a', more: Loose = {}) => ({ id, frame: 'f', canvas, box: { x: 20, y: 20, width: 200, height: 100 }, draw: (_: Loose, size: Loose) => drawn.push(`${id} ${size.width}x${size.height}`), ...more });

test('no device is opened for a board with no layer, and one for any number of them', async () => {
  const b = bench();
  b.engine.look(look(0));
  await b.still();
  assert.equal(b.opened.length, 0);
  const drawn: string[] = [];
  for (const id of ['a', 'b', 'c']) b.engine.put(layer(canvasOf(), drawn, id));
  await heard();
  await b.still();
  assert.equal(b.opened.length, 1);
  assert.deepEqual(drawn, ['a 200x100', 'b 200x100', 'c 200x100']);
  assert.equal(b.asks(), false, 'drawn, it asks for no more frames');
});

test('a pan draws nothing in sight already, and a layer out of sight gives back its surface and its pixels', async () => {
  const b = bench();
  const canvas = canvasOf();
  const drawn: string[] = [];
  b.engine.put(layer(canvas, drawn));
  b.engine.look(look(0));
  await heard();
  await b.still();
  b.engine.look(look(50));
  await b.still();
  assert.equal(drawn.length, 1);
  assert.equal(b.opened[0]!.live.size, 1);
  b.engine.look(look(5000));
  await b.still();
  assert.deepEqual([b.opened[0]!.live.size, canvas.width, canvas.height], [0, 1, 1]);
  b.engine.look(look(0));
  await b.still();
  assert.deepEqual(drawn, ['a 200x100', 'a 200x100'], 'and is drawn again as it comes back');
});

test('a zoom draws nothing while it moves, and once it has rested the layer at its new size', async () => {
  const b = bench();
  const drawn: string[] = [];
  b.engine.put(layer(canvasOf(), drawn));
  b.engine.look(look(0, 1, 2));
  await heard();
  await b.still();
  for (const scale of [1.1, 1.3, 1.5]) {
    b.engine.look(look(0, scale, 2));
    await b.still();
    b.pass(LAYERS.rest - 10);
  }
  assert.deepEqual(drawn, ['a 400x200'], 'still the old picture');
  b.pass(20);
  await b.still();
  assert.deepEqual(drawn, ['a 400x200', 'a 600x300']);
  assert.equal(b.asks(), false);
});

test('a layer whose drawing changed is drawn again, and one only handed in anew is not', async () => {
  const b = bench();
  const canvas = canvasOf();
  const drawn: string[] = [];
  b.engine.put(layer(canvas, drawn));
  b.engine.look(look(0));
  await heard();
  await b.still();
  b.engine.put(layer(canvas, drawn));
  await b.still();
  assert.equal(drawn.length, 1);
  b.engine.changed('a');
  await b.still();
  assert.equal(drawn.length, 2);
});

test('a layer taken away lets its surface go, and its place may be taken by another canvas', async () => {
  const b = bench();
  const drawn: string[] = [];
  const [first, second] = [canvasOf(), canvasOf()];
  const away = b.engine.put(layer(first, drawn));
  b.engine.look(look(0));
  await heard();
  await b.still();
  const away2 = b.engine.put(layer(second, drawn));
  away();
  await b.still();
  assert.deepEqual([...b.opened[0]!.live], [second], 'the old one leaving does not take the new one with it');
  assert.equal(drawn.length, 2);
  away2();
  await b.still();
  assert.equal(b.opened[0]!.live.size, 0);
});

test('a device lost is opened again and every layer in sight drawn anew', async () => {
  const b = bench();
  const drawn: string[] = [];
  b.engine.put(layer(canvasOf(), drawn));
  b.engine.look(look(0));
  await heard();
  await b.still();
  b.opened[0]!.lose();
  await heard();
  await b.still();
  assert.deepEqual([b.opened.length, b.opened[0]!.disposed, drawn.length], [2, true, 2]);
});

test('a layer whose drawing throws is said once, left, and the others drawn', async () => {
  const b = bench();
  const drawn: string[] = [];
  const broken = canvasOf();
  b.engine.put(layer(broken, drawn, 'bad', { draw: () => { throw new Error('The shader was refused.'); } }));
  b.engine.put(layer(canvasOf(), drawn, 'good'));
  b.engine.look(look(0));
  await heard();
  await b.still();
  assert.deepEqual(drawn, ['good 200x100']);
  assert.deepEqual(b.said.filter(Boolean), ['The layer bad could not be drawn: The shader was refused.']);
  assert.equal(broken.dataset.failed, '');
  assert.equal(b.asks(), false, 'it is not tried again every frame');
});

test('no device to be had is said, and once put away nothing more is drawn', async () => {
  const b = bench();
  const none = boardLayers(new FrameScheduler({ frame: () => 1, cancel: () => {} }), { open: async () => { throw new Error('No graphics here.'); }, report: (words) => b.said.push(words) });
  none.put(layer(canvasOf(), []));
  await heard();
  assert.deepEqual(b.said, ['The layers cannot be drawn: No graphics here.']);
  const drawn: string[] = [];
  b.engine.put(layer(canvasOf(), drawn));
  b.engine.look(look(0));
  b.engine.dispose();
  await heard();
  await b.still();
  assert.deepEqual([drawn.length, b.opened[0]!.disposed], [0, true], 'a device that came too late is let go of');
});

test('a layer on the page and never yet in sight holds no pixels, though a canvas begins with 300 by 150', async () => {
  const b = bench();
  const drawn: string[] = [];
  const canvas = canvasOf();
  b.engine.put(layer(canvas, drawn));
  b.engine.look(look(5000));
  await heard();
  await b.still();
  assert.deepEqual([canvas.width, canvas.height, drawn.length], [1, 1, 0]);
});

test('drawn again after a zoom, the board asks for no frame more once the GPU has done it', async () => {
  const b = bench({ gpu: true });
  const drawn: string[] = [];
  b.engine.put(layer(canvasOf(), drawn));
  b.engine.look(look(0));
  await heard();
  await b.still();
  b.engine.look(look(0, 2));
  await b.still();
  b.pass(LAYERS.rest);
  await b.still();
  assert.deepEqual(drawn, ['a 200x100', 'a 400x200']);
  await b.finish();
  assert.equal(b.asks(), false);
});

test('what does not fit a slice is drawn once the GPU has done the one before, and then no frame is asked for', async () => {
  const b = bench({ gpu: true });
  const drawn: string[] = [];
  const box = { x: 0, y: 0, width: 1000, height: 1000 };
  for (const id of ['a', 'b']) b.engine.put(layer(canvasOf(), drawn, id, { box }));
  b.engine.look(look(0));
  await heard();
  await b.still();
  b.engine.look(look(0, 2));
  await b.still();
  b.pass(LAYERS.rest);
  await b.still();
  assert.deepEqual(drawn.slice(2), ['a 2000x2000'], 'one alone fills the slice');
  await b.finish();
  await b.still();
  assert.deepEqual(drawn.slice(2), ['a 2000x2000', 'b 2000x2000']);
  await b.finish();
  assert.equal(b.asks(), false);
});

test('a zoom that rests while a slice is with the GPU is drawn after it', async () => {
  const b = bench({ gpu: true });
  const drawn: string[] = [];
  b.engine.put(layer(canvasOf(), drawn));
  b.engine.look(look(0));
  await heard();
  await b.still();
  for (const scale of [2, 3]) {
    b.engine.look(look(0, scale));
    await b.still();
    b.pass(LAYERS.rest);
    await b.still();
  }
  assert.deepEqual(drawn, ['a 200x100', 'a 400x200']);
  await b.finish();
  await b.still();
  assert.deepEqual(drawn, ['a 200x100', 'a 400x200', 'a 600x300']);
});

test('the same board seen again, as each drawing of the page says it, asks for no frame', async () => {
  const b = bench();
  b.engine.put(layer(canvasOf(), []));
  b.engine.look(look(0));
  await heard();
  await b.still();
  b.engine.look(look(0));
  assert.equal(b.asks(), false);
  b.engine.look(look(0, 1, 1, [{ id: 'f', box: { x: 10, y: 0, width: 400, height: 300 } }]));
  assert.equal(b.asks(), true, 'a frame moved is another board');
});

test('a layer that leaves sight while a lost device is opened again gives back its pixels too', async () => {
  const b = bench();
  const canvas = canvasOf();
  b.engine.put(layer(canvas, []));
  b.engine.look(look(0));
  await heard();
  await b.still();
  b.opened[0]!.lose();
  b.engine.look(look(5000));
  await heard();
  await b.still();
  assert.deepEqual([canvas.width, canvas.height], [1, 1]);
});
