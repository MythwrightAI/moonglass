// A very large graph draws and asks for only what is in sight (decision 0224), on pages of their own: 100,000 things
// made on the page, of which an app hands over a few hundred. The app is told the view as it is moved by the keys, the
// wheel and a drag; everything in sight is there once it rests, and the picture is the one of handing over all of them;
// blocks stand for many and are opened; the chosen thing goes and comes back; a late answer leaves the stage drawn;
// nothing is asked for at rest. Its shot is held to a baseline.
//
//   node test/graphsight.mjs [--accept] [--shots]     it needs ./build's node_modules and no server
//   node test/graphsight.mjs --measure [--before] [--beside]     the time of a frame; --before with everything drawn, as
//   it was; --beside with every thing’s box beside its place (decision 0230)
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { baselines } from '../src/check/baseline.mjs';
import { framesAsked, launch, reporter } from '../src/check/browser.mjs';
import { boxesChosen } from '../src/core/graphboxes.ts';
import { graphBundle, graphOpener } from './graphpage.mjs';
import { pictureCases } from './graphpictures.mjs';

const before = process.argv.includes('--before');
const beside = process.argv.includes('--beside') ? 60 : 0;
// The painter as it was before decision 0224: nothing left out for being out of sight, and every title counted.
const asItWas = {
  name: 'as-it-was',
  setup(build) {
    build.onLoad({ filter: /preact\/graphpaint\.ts$/ }, async ({ path }) => {
      let text = await readFile(path, 'utf8');
      for (const [now, then] of [
        ['if (!crosses(start, stop, width, height, paint.stoodOff?.size ? margin + BESIDE_MOST : margin)) continue;', ''],
        ['if (size.beside && !reaches(p, {', 'if (false && !reaches(p, {'],
        ['let sight = reaches(middle, {', 'let sight = true || reaches(middle, {'],
        ['if (!reaches(p, {', 'if (false && !reaches(p, {'],
        ['=> (one: { at: Point }) => one.at.x >= 0', '=> (one: { at: Point }) => true || one.at.x >= 0'],
      ]) {
        assert.ok(text.includes(now), `graphpaint.ts no longer says “${now}”: change what --before undoes`);
        text = text.replace(now, then);
      }
      return { contents: text, loader: 'ts' };
    });
  },
};
const file = await graphBundle(before ? [asItWas] : []);
const { said, end } = reporter();
const pictures = baselines('graphsight', said);
const browser = await launch();
const errors = [];
const opening = graphOpener(browser, file, errors);

// Once the view has stood and whatever it moved has been drawn.
const rested = async (own, ms = 500) => {
  await own.page.waitForTimeout(ms);
  await own.frames();
};
const show = async (own, box) => {
  await own.page.evaluate((box) => window.seen.show(box), box);
  await rested(own);
};
// The things of the world whose middle the stage shows that have not been handed over.
const missing = (own) =>
  own.page.evaluate(() => {
    const { box } = window.seen;
    const handed = new Set(window.things().map((one) => one.id));
    const inBox = window.world.every.filter((one) => one.at.x >= box.x && one.at.x <= box.x + box.width && one.at.y >= box.y && one.at.y <= box.y + box.height);
    return { in: inBox.length, missing: inBox.filter((one) => !handed.has(one.id)).length, handed: handed.size };
  });
const pixels = (own) => own.page.evaluate(() => document.querySelector('.mg-graph-canvas').toDataURL());
const asks = (own) => own.page.evaluate(() => window.asks.map((one) => one.resting));
const forget = (own) => own.page.evaluate(() => (window.asks.length = 0));
const wheel = (own, turns, more) =>
  own.page.evaluate(
    async ([turns, more]) => {
      const surface = document.querySelector('.mg-graph-surface');
      for (let i = 0; i < turns; i += 1) {
        surface.dispatchEvent(new WheelEvent('wheel', { ...more, bubbles: true, cancelable: true }));
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      }
    },
    [turns, more],
  );

/** How long the frames of a pan and of a zoom by the wheel take, with all that is drawn in them and after them. */
const timed = (own) =>
  own.page.evaluate(async () => {
    const real = window.requestAnimationFrame;
    let took = [];
    window.requestAnimationFrame = (work) =>
      real((t) => {
        const began = performance.now();
        work(t);
        // After what the work put off (the page drawn again), and once the canvas is drawn.
        queueMicrotask(() => {
          document.querySelector('.mg-graph-canvas').getContext('2d').getImageData(0, 0, 1, 1);
          took.push(performance.now() - began);
        });
      });
    const surface = document.querySelector('.mg-graph-surface');
    const turns = () => new Promise((done) => real(() => real(() => real(done))));
    const run = async (event) => {
      await turns();
      took = [];
      for (let i = 0; i < 40; i += 1) {
        surface.dispatchEvent(new WheelEvent('wheel', { ...event(i), bubbles: true, cancelable: true }));
        await turns();
      }
      const drawn = took.filter((one) => one > 0.3).sort((a, b) => a - b);
      return { frames: drawn.length, middle: drawn[Math.floor(drawn.length / 2)], high: drawn[Math.floor(drawn.length * 0.95)] };
    };
    const pan = await run((i) => ({ deltaX: i < 20 ? 40 : -40 }));
    const zoom = await run((i) => ({ deltaY: i < 20 ? 20 : -20, ctrlKey: true }));
    window.requestAnimationFrame = real;
    return { pan, zoom };
  });

async function measure() {
  const ms = (one) => `${one.middle?.toFixed(1)} / ${one.high?.toFixed(1)}`;
  console.log(`Frame times in ms, the middle one / the 95th, ${before ? 'everything drawn, as it was' : 'as it is'}`);
  console.log('| things | handed over | view | pan | zoom |');
  console.log('|---|---|---|---|---|');
  for (const [count, cols] of [[1000, 40], [10000, 125], [100000, 400]]) {
    for (const all of before ? [true] : [true, false]) {
      for (const [name, initial] of [['whole', {}], ['at a scale of 1', { limits: { min: 1, max: 1 } }]]) {
        // An app that hands over a few hundred at most, and blocks past that.
        const own = await opening({ world: { count, cols, all, initial, most: 600, beside } });
        await rested(own, 1500);
        const handed = await own.page.evaluate(() => window.things().length);
        // A scale held at 1 cannot be zoomed.
        const took = await timed(own);
        const most = await own.page.evaluate(() => window.most);
        console.log(`| ${count} | ${all ? 'all' : `${handed} at first, ${most} at most`} | ${name} | ${ms(took.pan)} | ${initial.limits ? '-' : ms(took.zoom)} |`);
        await own.page.close();
      }
    }
  }
  if (before) return;
  // With a picture in every box, new ones coming in at the edges as one pans.
  const own = await opening({ world: { count: 100000, cols: 400, gapY: 180, pictures: true, initial: { limits: { min: 1, max: 1 } }, beside } });
  await rested(own, 1500);
  const took = await timed(own);
  console.log(`| 100000, with pictures | ${await own.page.evaluate(() => window.most)} at most | at a scale of 1 | ${ms(took.pan)} | - |`);
  await own.page.close();
}

// Which boxes change in the middle of the stage as one pans a dense graph, with what was a box held and without.
function flicker() {
  const every = Array.from({ length: 4000 }, (_, i) => ({ id: `b${i}`, x: (i % 80) * 120 + ((i * 7919) % 61), y: Math.floor(i / 80) * 34 + ((i * 104729) % 23), width: 100 + ((i * 53) % 90), height: 46 }));
  const run = (holding) => {
    let held;
    let was;
    let changed = 0;
    let middle = 0;
    for (let step = 0; step < 60; step += 1) {
      const left = 1000 + step * 40;
      const boxes = boxesChosen(every.filter((one) => one.x > left - 420 && one.x < left + 1440 + 420), null, 2, holding ? held : undefined);
      const inner = every.filter((one) => one.x > 1000 + 2400 / 2 && one.x < 1000 + 2400 / 2 + 700);
      const now = new Set(inner.filter((one) => one.x > left + 360 && one.x < left + 1080 && boxes.has(one.id)).map((one) => one.id));
      if (was) for (const one of inner) if (one.x > left + 360 && one.x < left + 1040 && was.has(one.id) !== now.has(one.id)) changed += 1;
      middle += now.size;
      held = boxes;
      was = now;
    }
    return { changed, middle: Math.round(middle / 60) };
  };
  return { fresh: run(false), held: run(true) };
}

try {
  if (process.argv.includes('--measure')) await measure();
  else {
    const own = await opening({ world: {} });
    await rested(own);
    const first = await own.page.evaluate(() => ({ asks: window.asks.map((one) => one.resting), handed: window.things().length, stands: window.things().reduce((sum, one) => sum + (one.many ?? 1), 0), made: window.world.every.length }));
    const whole = await own.view();
    said(first.made === 100000 && first.asks.join() === 'true' && first.handed < 600 && first.stands === 100000, `${first.made} things: the whole is fitted by its extent and the app told once, at rest (${first.asks}); it hands over ${first.handed} blocks that stand for all ${first.stands}`);
    said(whole.scale < 0.02 && Math.abs(whole.x - (399 * 230) / 2) < 250 && Math.abs(whole.y - (249 * 90) / 2) * whole.scale < 20, `the first view is of the whole (${whole.x} ${whole.y} at ${whole.scale})`);
    said((await framesAsked(own.page, 1000)).asked === 0, 'then no frame is asked for');
    await own.page.mouse.move(2, 2);
    await own.frames();
    await pictures.look(own.page, 'graph-many', { canvases: false });

    // A block opened: the app goes nearer with show(box).
    const block = await own.page.evaluate(() => {
      const { box } = window.seen;
      const middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      return window.things().sort((a, b) => Math.hypot(a.at.x - middle.x, a.at.y - middle.y) - Math.hypot(b.at.x - middle.x, b.at.y - middle.y))[0];
    });
    const point = await own.on(block.at);
    await own.page.mouse.dblclick(point.x, point.y);
    await rested(own, 700);
    const opened = await own.page.evaluate(() => window.opened);
    const nearer = await own.view();
    said(opened.join() === block.id && nearer.scale > whole.scale * 3, `a thing that stands for ${block.many} is opened as any other (${opened}), and show(box) goes nearer (${whole.scale} to ${nearer.scale})`);
    await own.page.evaluate(() => window.seen.whole());
    await rested(own, 700);
    said((await own.view()).scale === whole.scale, `whole() shows all of it again (${(await own.view()).scale})`);

    // Near: a scale of about 1.
    await show(own, { x: 40000, y: 9000, width: 1400, height: 800 });
    const near = await missing(own);
    said(near.in > 20 && near.missing === 0 && near.handed < 600, `near, ${near.handed} are handed over and every one of the ${near.in} in sight is there`);

    const moves = [
      ['the keys, panning', () => own.key('Alt+ArrowRight', 12), 12],
      ['the wheel, panning', () => wheel(own, 30, { deltaX: 60, deltaY: 25 }), 30],
      ['a drag', async () => {
        const stage = await own.surface.boundingBox();
        await own.page.mouse.move(stage.x + 900, stage.y + 400);
        await own.page.mouse.down();
        for (let i = 1; i <= 20; i += 1) {
          await own.page.mouse.move(stage.x + 900 - i * 35, stage.y + 400 - i * 10);
          await own.frames();
        }
        await own.page.mouse.up();
      }, 20],
      ['the keys, zooming', () => own.key('-', 3), 3],
      ['the wheel, zooming', () => wheel(own, 10, { deltaY: -12, ctrlKey: true }), 10],
    ];
    for (const [how, work, changes] of moves) {
      await forget(own);
      const before = await own.raw();
      await work();
      await rested(own);
      const there = await missing(own);
      const told = await asks(own);
      said((await own.raw()) !== before && there.missing === 0 && there.in > 10, `by ${how}: once it rests every one of the ${there.in} in sight is there (${there.handed} handed over)`);
      said(told.length >= 1 && told.length <= changes + 1 + told.filter((one) => one).length && told.at(-1) === true, `by ${how}: the app was told ${told.length} times for ${changes} changes, the last at rest`);
    }
    await forget(own);
    const still = await framesAsked(own.page, 1000);
    said(still.asked === 0 && (await asks(own)).length === 0, `at rest no frame is asked for (${still.asked}) and the app is told nothing`);

    // The same picture as handing over all of them: across the middle, where the long diagonal line has both ends far off.
    const middle = { x: (399 * 230) / 2 - 700, y: (249 * 90) / 2 - 400, width: 1400, height: 800 };
    await show(own, middle);
    await own.page.mouse.move(2, 2);
    await own.frames();
    const few = await pixels(own);
    const everything = await opening({ world: { all: true } });
    await rested(everything, 2500);
    await show(everything, middle);
    await rested(everything, 1500);
    said((await everything.raw()) === (await own.raw()) && (await pixels(everything)) === few, `the picture is, to the pixel, the one of handing over all 100,000 (${await own.raw()})`);
    await everything.page.close();

    // And drawing only what is in sight is drawing all of it, with lines, titles, boxes and marks of many.
    const differ = [];
    let inked = 0;
    for (const marks of ['squares', 'dots', 'boxes']) {
      for (const [scale, x, y] of [[1, 2600, 1100], [1, 0, 0], [2.5, 4000, 700], [0.6, 2600, 1100]]) {
        const both = await own.page.evaluate((one) => window.paintedBoth(one), { marks, titles: marks === 'dots' ? 'under' : 'beside', scale, x, y });
        inked += both.ink;
        if (both.differ) differ.push(`${marks} at ${scale}: ${both.differ} px`);
      }
    }
    said(!differ.length && inked > 10000, `drawing only what is in sight gives the pixels that drawing all of it does, in every kind of marks (${differ.join('; ') || `${inked} px of ink, none differ`})`);

    // The chosen thing goes and comes back.
    const some = await own.page.evaluate(() => {
      const { box } = window.seen;
      return window.things().find((one) => one.at.x > box.x + 500 && one.at.y > box.y + 250);
    });
    await own.press(await own.on(some.at));
    await own.page.mouse.move(2, 2);
    await own.frames();
    const name = await own.chosen();
    const lit = await pixels(own);
    const choices = await own.page.evaluate(() => window.choices.join());
    await show(own, { x: 70000, y: 3000, width: 1400, height: 800 });
    const gone = !(await own.page.evaluate((id) => window.things().some((one) => one.id === id), some.id));
    const away = await pixels(own);
    const stood = await own.raw();
    await own.key('Enter');
    await own.key('f');
    await rested(own);
    const nothing = (await own.raw()) === stood && (await own.page.evaluate(() => window.opened.length)) === 1 && (await pixels(own)) === away;
    await show(own, middle);
    await own.page.mouse.move(2, 2);
    await own.frames();
    said(gone && name?.startsWith(some.label) && (await own.chosen()) === name && (await pixels(own)) === lit && (await own.page.evaluate(() => window.choices.join())) === choices, `the chosen one, no longer handed over, is chosen and lit again as it comes back, and nothing is told meanwhile (${name})`);
    said(nothing, 'while it is away Enter and F do nothing');
    // While it is away nothing is quiet because of it.
    await show(own, { x: 70000, y: 3000, width: 1400, height: 800 });
    const quiet = await pixels(own);
    await own.key('Escape');
    await own.page.mouse.move(2, 2);
    await own.frames();
    said((await pixels(own)) === quiet, 'and nothing is quiet because of it');
    await own.page.close();

    // An app that answers after half a second.
    const late = await opening({ world: { delay: 500 } });
    await rested(late, 900);
    await show(late, { x: 40000, y: 9000, width: 1400, height: 800 });
    await rested(late, 900);
    const things = () => late.page.evaluate(() => window.things().map((one) => one.id).join());
    const had = await things();
    await late.key('Alt+ArrowRight', 3);
    const meanwhile = { things: (await things()) === had, ink: await late.page.evaluate(() => {
      const canvas = document.querySelector('.mg-graph-canvas');
      return canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data.filter((one, i) => i % 4 === 3 && one > 0).length;
    }) };
    await rested(late, 900);
    const then = await missing(late);
    said(meanwhile.things && meanwhile.ink > 5000 && then.missing === 0, `an app that answers after half a second: what there is stays drawn meanwhile (${meanwhile.ink} px), and then all ${then.in} in sight are there`);
    await late.page.close();

    // A dense graph panned: nothing in the middle changes between a box and a dot.
    const dense = await opening({ world: { count: 20000, cols: 200, gapX: 120, gapY: 34, jitter: 61, initial: { limits: { min: 1, max: 1 } } } });
    await rested(dense);
    const patch = (shift) =>
      dense.page.evaluate((shift) => {
        const canvas = document.querySelector('.mg-graph-canvas');
        return Array.from(new Uint32Array(canvas.getContext('2d').getImageData(520 - shift, 280, 400, 300).data.buffer));
      }, shift);
    let moved = 0;
    let before = await patch(0);
    for (let step = 0; step < 15; step += 1) {
      await wheel(dense, 1, { deltaX: 40 });
      // What stood 40 px to the right stands here now.
      const shifted = await patch(40);
      moved += shifted.filter((one, i) => one !== before[i]).length;
      before = await patch(0);
    }
    const found = flicker();
    said(moved === 0, `a dense graph panned 600 px: the middle moves with the hand and nothing in it changes (${moved} px)`);
    said(found.held.changed === 0 && found.fresh.changed > 0, `of about ${found.held.middle} boxes in the middle, over 60 steps of a pan ${found.held.changed} changed with what was a box held, and ${found.fresh.changed} without`);
    await dense.page.close();

    // One that stands for many in every kind of marks, with no picture.
    for (const marks of ['squares', 'dots', 'boxes']) {
      const many = await opening({ initial: { tools: false, marks }, things: [[{ id: 'a', label: 'Alder', at: { x: 0, y: 0 } }, { id: 'b', label: 'Birches', many: 4000, at: { x: 300, y: 0 }, picture: { steps: [{ marks: [{ kind: 'circle', key: 'c', x: 500, y: 300, size: 300, words: 'c' }] }] } }], [{ from: 'a', to: 'b', arrow: true }]] });
      const at = await many.at('b');
      await many.press({ x: at.x + 18, y: at.y });
      const label = await many.surface.getAttribute('aria-label');
      const boxes = await many.surface.getAttribute('data-boxes');
      said(label.includes('Birches, stands for 4000') && boxes === (marks === 'boxes' ? '1' : null), `${marks}: one that stands for 4000 is a round mark, pressed to its edge and said (${label}), with no picture`);
      await many.page.close();
    }

    // A stage too low for its boxes, and no extent said: what the app hands over for a view does not fit it again.
    const low = await opening({ height: 60, world: { count: 1000, cols: 40, bounded: false } });
    await rested(low, 900);
    const fits = await low.page.evaluate(() => window.asks.map((one) => one.scale));
    said(fits.length > 0 && new Set(fits).size === 1, `in a stage too low for its boxes, with no extent, the view does not walk out as the app answers (scales told: ${fits.map((one) => one.toFixed(4)).join(', ')})`);
    await low.page.close();

    // Pictures: the chosen thing away and back.
    const played = await opening({ world: { count: 5000, cols: 50, gapX: 230, gapY: 180, pictures: true, initial: { limits: { min: 0.001, max: 1 } } } });
    await played.page.evaluate(() => window.motion('on'));
    await rested(played);
    const around = (i) => ({ x: (i % 50) * 230 - 700, y: Math.floor(i / 50) * 180 - 400, width: 1400, height: 800 });
    // The pixels of a thing's picture, inside the ring of a chosen box.
    const picture = (id) =>
      played.page.evaluate((id) => {
        const one = window.world.every[+id.slice(1)];
        const [x, y, scale] = document.querySelector('.mg-graph-surface').dataset.view.split(' ').map(Number);
        const canvas = document.querySelector('.mg-graph-canvas');
        const left = Math.round(canvas.clientWidth / 2 + (one.at.x - x) * scale - 78);
        const top = Math.round(canvas.clientHeight / 2 + (one.at.y - y) * scale - 69);
        return canvas.getContext('2d').getImageData(left, top, 156, 92).data.join();
      }, id);
    const sampled = async (id, ms) => {
      const seen = [];
      const until = Date.now() + ms;
      while (Date.now() < until) {
        if (await played.page.evaluate((id) => window.things().some((one) => one.id === id), id)) seen.push(await picture(id));
        await played.page.waitForTimeout(60);
      }
      return seen;
    };
    await show(played, around(1025));
    const stood_ = await picture('t1025');
    await played.press(await played.on({ x: 25 * 230, y: 20 * 180 }));
    // The pointer points at nothing from here on: a thing pointed at would quiet the rest.
    await played.surface.dispatchEvent('pointerleave');
    await played.page.waitForTimeout(700);
    await show(played, around(4025));
    const idle = (await framesAsked(played.page, 1500)).asked;
    await played.page.evaluate((box) => window.seen.show(box), around(1025));
    await rested(played, 800);
    const back = await sampled('t1025', 1500);
    said(idle === 0 && back.length > 5 && back.every((one) => one === back[0]) && (await picture('t1025')) === stood_, `a picture's thing gone half way asks for no frame while away (${idle}), and as it comes back it stands still and does not begin again (${back.length} samples, ${new Set(back).size} unlike, ${back[0] === stood_ ? 'as before' : 'not as before'})`);

    // Chosen by the app before it is handed over: it plays once, as it comes.
    await played.page.evaluate(() => window.draw({ chosen: 't2525' }));
    await rested(played);
    await played.page.evaluate((box) => window.seen.show(box), around(2525));
    const came = await sampled('t2525', 3200);
    const rest = (await framesAsked(played.page, 1000)).asked;
    said(came.some((one) => one !== came.at(-1)) && rest === 0, `one the app chose that had not come yet plays as it comes (${new Set(came).size} pictures seen), then rests (${rest})`);
    // Not once the person has moved the view.
    await played.page.evaluate(() => window.draw({ chosen: 't525' }));
    await rested(played);
    await played.key('Alt+ArrowRight');
    await played.page.evaluate((box) => window.seen.show(box), around(525));
    const unwaited = await sampled('t525', 2000);
    said(unwaited.length > 5 && unwaited.slice(-10).every((one) => one === unwaited.at(-1)) && (await framesAsked(played.page, 800)).asked === 0, `and once the person has moved the view it is waited for no more (${new Set(unwaited).size} pictures seen)`);

    // Things coming in bring new pictures, six a frame at most: how many frames until all in sight are there.
    await played.page.evaluate(() => window.draw({ chosen: null }));
    await rested(played);
    const counted = await played.page.evaluate(async (box) => {
      const real = window.requestAnimationFrame;
      let frames = 0;
      window.requestAnimationFrame = (work) => real((t) => ((frames += 1), work(t)));
      window.motion('off');
      window.seen.show(box);
      await new Promise((done) => setTimeout(done, 2500));
      window.requestAnimationFrame = real;
      const { box: seen } = window.seen;
      const inSight = window.world.every.filter((one) => one.at.x > seen.x - 80 && one.at.x < seen.x + seen.width + 80 && one.at.y > seen.y - 71 && one.at.y < seen.y + seen.height + 71).length;
      return { frames, inSight };
    }, around(3525));
    const after = await pixels(played);
    await played.page.evaluate(() => window.draw({}));
    await rested(played);
    said(counted.inSight > 20 && counted.frames >= 3 && counted.frames <= Math.ceil(counted.inSight / 6) + 3 &&(await pixels(played)) === after, `${counted.inSight} new pictures in sight are all there ${counted.frames} frames after the view rests`);
    await played.page.close();

    // The pictures' size and the rest kept lit (decision 0227).
    await pictureCases({ opening, said, rested, timed }, pictures.shooting);

    assert.deepEqual(errors, []);
    said(true, 'no page errors');
  }
} finally {
  await browser.close();
}
process.exit(end('graphsight'));
