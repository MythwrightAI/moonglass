// The size of the pictures in a graph's boxes, and the rest kept lit while one thing is chosen (decision 0227), on pages
// of their own, measured from the pixels. Run by graphsight.mjs.
import { mkdir } from 'node:fs/promises';

/** A field nearly all one colour: what is drawn of it is measured. `key` tells one picture from another. */
export const field = (key) => ({ label: 'A field', steps: [{ marks: [{ kind: 'box', key, x: 500, y: 300, size: 900, height: 500, tone: 'yellow', words: 'Field' }] }] });
const pictured = (cols, rows, gapX, gapY) =>
  Array.from({ length: cols * rows }, (_, i) => ({ id: `p${i}`, label: `Part ${i}`, at: { x: (i % cols) * gapX, y: Math.floor(i / cols) * gapY }, picture: field(`f${i}`) }));

/** Where the field stands in its box, in CSS pixels: from the box's left top corner, and how large. */
const SIZES = {
  usual: { width: 160, height: 96, field: { left: 8, top: 8, width: 144, height: 80 } },
  large: { width: 320, height: 240, field: { left: 16, top: 40, width: 288, height: 160 } },
  small: { width: 80, height: 48, field: { left: 4, top: 4, width: 72, height: 40 } },
};
const size = ({ width, height }) => ({ width, height });

/**
 * The fields on the canvas, in its own pixels: each run of the yellow's pixels that hang together, and whether the row
 * and the column through its middle hold nothing between the yellow and the box's ground (a picture scaled would).
 */
export const fields = (own) =>
  own.page.evaluate(() => {
    const canvas = document.querySelector('.mg-graph-canvas');
    const { width, height } = canvas;
    const data = new Uint32Array(canvas.getContext('2d').getImageData(0, 0, width, height).data.buffer);
    // The yellow is the colour of the most pixels that is neither the ground of a box nor nothing at all.
    const counts = new Map();
    for (const one of data) if (one >>> 24 === 255) counts.set(one, (counts.get(one) ?? 0) + 1);
    const vivid = (one) => Math.max(one & 255, (one >> 8) & 255, (one >> 16) & 255) - Math.min(one & 255, (one >> 8) & 255, (one >> 16) & 255) > 60;
    const yellow = [...counts].filter(([one]) => vivid(one)).sort((a, b) => b[1] - a[1])[0]?.[0];
    const seen = new Uint8Array(data.length);
    const out = [];
    for (let start = 0; start < data.length; start += 1) {
      if (data[start] !== yellow || seen[start]) continue;
      let [left, top, right, bottom, count] = [width, height, 0, 0, 0];
      const stack = [start];
      seen[start] = 1;
      while (stack.length) {
        const at = stack.pop();
        const x = at % width;
        const y = (at - x) / width;
        [left, top, right, bottom, count] = [Math.min(left, x), Math.min(top, y), Math.max(right, x), Math.max(bottom, y), count + 1];
        for (const next of [x > 0 ? at - 1 : -1, x < width - 1 ? at + 1 : -1, at - width, at + width]) {
          if (next >= 0 && next < data.length && !seen[next] && data[next] === yellow) [seen[next]] = [1, stack.push(next)];
        }
      }
      if (count < 400) continue;
      const mid = { x: (left + right) >> 1, y: (top + bottom) >> 1 };
      const colours = new Set();
      for (let x = left - 2; x <= right + 2; x += 1) colours.add(data[mid.y * width + x]);
      for (let y = top - 2; y <= bottom + 2; y += 1) colours.add(data[y * width + mid.x]);
      out.push({ left, top, width: right - left + 1, height: bottom - top + 1, whole: count === (right - left + 1) * (bottom - top + 1), sharp: colours.size === 2 });
    }
    return { out, boxes: Number(document.querySelector('.mg-graph-surface').dataset.boxes ?? 0) };
  });

/** Whether every box on the stage shows a field of this size, whole and sharp: none covers another or the stage's edge. */
async function allWhole(own, one, ratio = 1) {
  const seen = await fields(own);
  const right = seen.out.filter((each) => each.whole && each.sharp && each.width === one.field.width * ratio && each.height === one.field.height * ratio);
  return { ok: seen.boxes > 0 && right.length === seen.boxes && right.length === seen.out.length, said: `${right.length} of ${seen.boxes} boxes, ${[...new Set(seen.out.map((each) => `${each.width}×${each.height}`))].join(' ')}` };
}

/** Whether the field of each of these things stands where its box has room for it. */
async function inBoxes(own, things, ids, one, ratio = 1) {
  const view = await own.view();
  const stage = await own.page.evaluate(() => ({ width: document.querySelector('.mg-graph-canvas').clientWidth, height: document.querySelector('.mg-graph-canvas').clientHeight }));
  const { out } = await fields(own);
  return ids.every((id) => {
    const { at } = things.find((each) => each.id === id);
    const left = Math.round(stage.width / 2 + (at.x - view.x) * view.scale - one.width / 2) + one.field.left;
    const top = Math.round(stage.height / 2 + (at.y - view.y) * view.down - (one.height + 30) / 2) + one.field.top;
    return out.some((each) => each.whole && Math.abs(each.left - left * ratio) <= ratio && Math.abs(each.top - top * ratio) <= ratio);
  });
}

async function sizes({ opening, said, rested }) {
  const things = pictured(3, 3, 900, 700);
  const corners = ['p0', 'p2', 'p6', 'p8'];
  for (const ratio of [1, 2]) {
    for (const name of ['large', 'small']) {
      const one = SIZES[name];
      const own = await opening({ ratio, things: [things, []], initial: { tools: false, pictureSize: size(one) } });
      await rested(own);
      const all = await allWhole(own, one, ratio);
      const there = await inBoxes(own, things, corners, one, ratio);
      said(all.ok && there, `pictures of ${one.width} by ${one.height} at a ratio of ${ratio}: each sharp, whole and in its box, the four corners' too (${all.said}${there ? '' : ', not in place'})`);
      await own.page.close();
    }
  }

  const own = await opening({ things: [things, []], initial: { tools: false } });
  await rested(own);
  await own.page.evaluate((extent) => window.withExtent(extent), { x: 0, y: 0, width: 1800, height: 1400 });
  for (const name of ['large', 'small']) {
    const one = SIZES[name];
    await own.page.evaluate((pictureSize) => window.draw({ pictureSize }), size(one));
    await own.page.evaluate(() => window.withExtent({ x: 0, y: 0, width: 1800, height: 1400 }));
    await rested(own);
    const all = await allWhole(own, one);
    said(all.ok && (await inBoxes(own, things, corners, one)), `with extent(), pictures of ${one.width} by ${one.height}: the whole is fitted with the corners' boxes whole (${all.said})`);
  }
  await own.page.close();

  // Changed while it stands, in a graph handed over in part, where boxes there were are held: none may stay that would cover.
  const crowd = pictured(6, 4, 200, 140);
  const changed = await opening({ things: [crowd, []], initial: { tools: false, pictureSize: size(SIZES.small), limits: { min: 1, max: 1 } } });
  await rested(changed);
  await changed.page.evaluate(() => window.withExtent({ x: 0, y: 0, width: 1000, height: 420 }));
  await rested(changed);
  const stood = await changed.raw();
  const before = await allWhole(changed, SIZES.small);
  for (const name of ['large', 'usual']) {
    const one = SIZES[name];
    await changed.page.evaluate((pictureSize) => window.draw({ pictureSize }), size(one));
    await rested(changed);
    const after = await allWhole(changed, one);
    said(before.ok && after.ok && (await changed.raw()) === stood, `changed while it stands to ${one.width} by ${one.height}: measured and painted anew, no box over another, the view where it was (${before.said}; then ${after.said})`);
  }

  await changed.page.evaluate(() => {
    const real = CanvasRenderingContext2D.prototype.fillRect;
    window.painted = 0;
    CanvasRenderingContext2D.prototype.fillRect = function (...args) {
      if (!this.canvas.isConnected) window.painted += 1;
      return real.apply(this, args);
    };
  });
  const painted = () => changed.page.evaluate(() => window.painted);
  // A size not shown yet: stills of one shown before are still kept (decision 0230).
  await changed.page.evaluate(() => window.draw({ pictureSize: { width: 240, height: 180 } }));
  await rested(changed);
  const anew = await painted();
  for (let i = 0; i < 3; i += 1) {
    await changed.page.evaluate(() => window.draw({ pictureSize: { width: 240, height: 180 } }));
    await rested(changed, 200);
  }
  said(anew > 0 && (await painted()) === anew, `a new object with the same numbers paints no picture anew (${anew} painted for the new size, ${(await painted()) - anew} after)`);
  await changed.page.close();
}

async function rest({ opening, said, rested }) {
  const things = [
    { id: 'a', label: 'Alder', at: { x: 0, y: 0 } },
    { id: 'b', label: 'Birch', at: { x: 300, y: 0 } },
    { id: 'c', label: 'Cedar', at: { x: 0, y: 300 } },
    { id: 'd', label: 'Damson', at: { x: 300, y: 300 } },
  ];
  const links = [{ from: 'a', to: 'b' }, { from: 'c', to: 'd' }];
  for (const marks of ['squares', 'dots', 'boxes']) {
    for (const how of ['lit', 'quiet']) {
      const own = await opening({ things: [marks === 'boxes' ? things.map((one) => ({ ...one, picture: field(one.id) })) : things, links], initial: { tools: false, marks, rest: how, chosen: null, limits: { min: 1, max: 1 } } });
      await rested(own);
      const patch = async (from, to, width, height) => {
        const [a, b] = [await own.at(from), await own.at(to)];
        const stage = await own.surface.boundingBox();
        return own.page.evaluate(
          ([x, y, width, height]) => document.querySelector('.mg-graph-canvas').getContext('2d').getImageData(Math.round(x - width / 2), Math.round(y - height / 2), width, height).data.join(),
          [(a.x + b.x) / 2 - stage.x, (a.y + b.y) / 2 - stage.y, width, height],
        );
      };
      // An unconnected thing with its title, its line, the chosen one with its edge, and its line.
      const read = async () => {
        await own.frames();
        return { thing: await patch('c', 'c', 100, 40), line: await patch('c', 'd', 30, 16), chosen: await patch('a', 'a', 190, 170), own: await patch('a', 'b', 30, 16) };
      };
      await own.page.mouse.move(2, 2);
      const none = await read();
      await own.page.evaluate(() => window.draw({ chosen: 'a' }));
      await rested(own);
      const chosen = await read();
      await own.page.evaluate(() => window.draw({ chosen: null }));
      const point = await own.at('a');
      await own.page.mouse.move(point.x, point.y);
      await rested(own);
      const pointed = await read();
      const same = [chosen, pointed].map((one) => one.thing === none.thing && one.line === none.line);
      const marked = chosen.chosen !== none.chosen && chosen.own !== none.own && pointed.own !== none.own;
      said(
        marked && (how === 'lit' ? same[0] && same[1] : !same[0] && !same[1]),
        `${marks}, rest ${how}: chosen and pointed at, an unconnected thing and its line are ${how === 'lit' ? 'as with nothing chosen' : 'quiet'} (${same.join()}), and the chosen one's edge and lines differ (${marked})`,
      );
      await own.page.close();
    }
  }

  // Changed while it stands and one is chosen: seen at the next frame, with nothing chosen anew and no picture played again.
  const moves = (key) => {
    const { label, steps: [last] } = field(key);
    return { label, steps: [{ marks: [{ ...last.marks[0], x: 460 }], rest: 100 }, { ...last, ms: 300 }] };
  };
  const live = await opening({ things: [things.map((one) => ({ ...one, picture: moves(one.id) })), links], initial: { tools: false, chosen: null, limits: { min: 1, max: 1 } } });
  await rested(live);
  await live.page.evaluate(() => {
    const real = CanvasRenderingContext2D.prototype.fillRect;
    window.painted = 0;
    CanvasRenderingContext2D.prototype.fillRect = function (...args) {
      if (!this.canvas.isConnected) window.painted += 1;
      return real.apply(this, args);
    };
    window.motion('on');
    window.draw({ chosen: 'a' });
  });
  await rested(live, 2000);
  const counts = () => live.page.evaluate(() => ({ painted: window.painted, choices: window.choices.length }));
  const unlinked = async () => {
    const [at, stage] = [await live.at('c'), await live.surface.boundingBox()];
    return live.page.evaluate(([x, y]) => document.querySelector('.mg-graph-canvas').getContext('2d').getImageData(Math.round(x) - 50, Math.round(y) - 20, 100, 40).data.join(), [at.x - stage.x, at.y - stage.y]);
  };
  const [played, faint, stood] = [await counts(), await unlinked(), await live.raw()];
  const seen = [];
  for (const rest of ['lit', 'quiet']) {
    await live.page.evaluate((rest) => window.draw({ rest }), rest);
    await live.frames();
    seen.push(await unlinked());
  }
  await rested(live, 1000);
  const after = await counts();
  said(
    played.painted > 3 && seen[0] !== faint && seen[1] === faint && after.painted === played.painted && after.choices === played.choices && (await live.raw()) === stood,
    `the rest lit and quiet again while one is chosen: seen at once, nothing chosen anew, the view where it was and no picture played again (${played.painted} painted before, ${after.painted - played.painted} after)`,
  );
  await live.page.close();

  const own = await opening({});
  const paint = (rest, chosen) => own.page.evaluate((one) => window.paintedRest(one), { rest, chosen });
  const [none, lit, quiet] = [await paint('lit', null), await paint('lit', 'p90'), await paint('quiet', 'p90')];
  said(lit.dot === none.dot && quiet.dot !== none.dot, 'the dot that moves along an unconnected line is as strong with the rest lit, and weaker with it quiet');
  said(
    none.titles.length === 60 && lit.titles.length === 60 && lit.titles.includes('Part 90') && lit.titles.includes('Part 91') && quiet.titles.join() === 'Part 90,Part 91',
    `zoomed out with the rest lit, sixty titles as with nothing chosen, the chosen one's and its neighbour's among them (${lit.titles.length}); quiet, only theirs (${quiet.titles.join()})`,
  );
  await own.page.close();

  // Three dimensions: the colour in the middle of an unconnected sphere.
  const deep = await opening({ things: [things, links], initial: { tools: false, chosen: null } });
  await deep.page.evaluate(() => window.draw({ dims: 3, deep: window.deepPainter }));
  await deep.page.waitForFunction(() => window.deepHandle?.seen('c'));
  await deep.page.mouse.move(2, 2);
  await rested(deep, 1500);
  const middle = async (more) => {
    await deep.page.evaluate((more) => window.draw(more), more);
    await rested(deep, 800);
    const [at, stage] = [await deep.page.evaluate(() => window.deepHandle.seen('c')), await deep.page.locator('.mg-graph-deep').boundingBox()];
    return (await deep.page.screenshot({ clip: { x: stage.x + at.x - 2, y: stage.y + at.y - 2, width: 4, height: 4 } })).toString('base64');
  };
  const unchosen = await middle({ chosen: null, rest: 'lit' });
  const litDeep = await middle({ chosen: 'a' });
  const quietDeep = await middle({ rest: 'quiet' });
  said(litDeep === unchosen && quietDeep !== unchosen, `in three dimensions an unconnected thing keeps its colour with the rest lit (${litDeep === unchosen}) and loses it quiet (${quietDeep !== unchosen})`);
  await deep.page.close();
}

/** The pan of a few hundred pictured boxes, at the usual size and the largest. */
async function smooth({ opening, rested, timed }) {
  for (const one of [SIZES.usual, SIZES.large]) {
    const own = await opening({ world: { count: 400, cols: 20, gapX: 360, gapY: 300, all: true, pictures: true, initial: { pictureSize: size(one), limits: { min: 1, max: 1 } } } });
    await rested(own, 1500);
    const { pan } = await timed(own);
    console.log(`      a pan of 400 pictured boxes at ${one.width} by ${one.height}: ${pan.middle?.toFixed(1)} ms the middle frame, ${pan.high?.toFixed(1)} ms the 95th (${pan.frames} frames)`);
    await own.page.close();
  }
}

/** The pair for the card: one graph with one thing chosen, as it was and with larger pictures and the rest lit. */
async function pair({ opening, rested }) {
  const scene = (marks) => ({ label: 'A scene', steps: [{ marks }] });
  const dot = (key, x, y, size, tone) => ({ kind: 'circle', key, x, y, size, tone, words: key });
  const names = ['Oak felled', 'Boards sawn', 'Wheel raised', 'Race dug', 'Pond filled', 'First meal'];
  const things = names.map((label, i) => ({
    id: `e${i}`,
    label,
    kind: 'event',
    second: `Spring, year ${i + 1}`,
    at: { x: (i % 3) * 370, y: Math.floor(i / 3) * 330 },
    picture: scene([{ kind: 'box', key: 'ground', x: 500, y: 520, size: 900, height: 80, tone: 'faint', words: 'Ground' }, ...Array.from({ length: i + 2 }, (_, k) => dot(`d${k}`, 120 + k * 120, 420 - ((k * 97 + i * 53) % 260), 100, k % 2 ? 'yellow' : 'accent'))]),
  }));
  const links = [{ from: 'e0', to: 'e1', arrow: true }, { from: 'e1', to: 'e2', arrow: true }, { from: 'e3', to: 'e4', arrow: true }, { from: 'e4', to: 'e5', arrow: true }];
  await mkdir('test/out', { recursive: true });
  for (const [name, more] of [['before', {}], ['after', { pictureSize: { width: 320, height: 240 }, rest: 'lit' }]]) {
    const own = await opening({ things: [things, links], initial: { tools: false, chosen: 'e1', limits: { min: 1, max: 1 }, ...more } });
    await rested(own);
    await own.page.screenshot({ path: `test/out/graph-pictures-${name}.png` });
    await own.page.close();
  }
}

export async function pictureCases(tools, shots) {
  await sizes(tools);
  await rest(tools);
  await smooth(tools);
  if (shots) await pair(tools);
}
