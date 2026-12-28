// The backdrop layer's browser check (decision 0010), on the bubbles demo (`dist/bubbles/`), in a headless Chromium
// (helpers in src/check/browser.mjs). On each rung, WebGPU (offered with WEBGPU_FLAGS, on SwiftShader here), WebGL2
// (WebGPU not offered, and forced) and the 2D canvas (forced):
//
// - the rung acquired and why, the canvas behind everything and passed through by the pointer;
// - it draws something that looks like bubbles: bright highlights and coloured rims over the ground, not a blank;
// - it keeps to its frame rate (30 a second at full);
// - the page's content is kept clear: the bubbles flow round it, and no disc comes into the room kept round it, but
//   for a passer now and then, one at a time, drawn faint while it drifts across behind the content.
//
// Then, on the top rung: the flat tier draws nothing and asks for no frame; the reduced tier draws fewer bubbles at a
// lower rate; reduced motion (the system's) makes it near still; a hidden tab and a window left for a while rest it,
// and it comes back. Last, what it costs: the script's and the device's time a frame on each rung, and the page's
// time a second at rest with the backdrop on and off (flat), with the whole browser's processor time beside it.
//
// Before those, on each way of drawing, what is solid on the page: the backdrop is whole at the place mirrored top to
// bottom from a square GPU picture (moonglass-268) and from a box that scrolls (moonglass-390): code, a file's code,
// a table, an outline and a panel, dark and light. --use-angle=swiftshader, one of WEBGPU_FLAGS, hides the fault on
// WebGL2, so the browser that draws WebGL2 and the 2D canvas for these is launched with no flag; WebGPU cannot be had
// without the flags and is run with them.
//
// And what an app lays solid over it (moonglass-396): with a bar at the foot, the head or a side, or at head and foot,
// every pixel not under the bar is as it was without it, the page's own ground made magenta so that a gap shows. All of
// them on WebGL2, at 390×844, 1280×800 and at a device ratio of 2; the bar at the foot once on each other way of drawing.
//
//   node test/backdrop.mjs [address] [--shots]   the address defaults to http://127.0.0.1:7791 (./serve first);
//                                                --shots writes docs/shots/backdrop-*.png (look at them, commit them)
//   MOONGLASS_NO_WEBGPU=1 leaves the WebGPU rung out, for a browser that cannot offer it.

import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { framesAsked, launch, reporter } from '../src/check/browser.mjs';
import { readPng } from '../src/check/png.mjs';
import { baselines } from '../src/check/baseline.mjs';
import { ownPage } from './ownpage.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const address = (await ownPage()) + '/bubbles/';
const shots = args.includes('--shots');
const { said, end } = reporter();
// Each shot held to its baseline, the canvas (the scene, which moves) and the controls' running figures left out.
const pictures = baselines('backdrop', said);
const SIZE = { width: 1440, height: 860 };

const RUNS = [
  { title: 'WebGPU', webgpu: true, query: '', rung: 'webgpu', reason: /^WebGPU, the top rung$/ },
  { title: 'WebGL2, WebGPU not offered', webgpu: false, query: '', rung: 'webgl2', reason: /^WebGL2, since WebGPU: / },
  { title: 'WebGL2 forced', webgpu: true, query: 'gpu=webgl2', rung: 'webgl2', reason: /^WebGL2, asked for in the address/ },
  { title: 'Canvas 2D forced', webgpu: true, query: 'gpu=canvas2d', rung: 'canvas2d', reason: /^Canvas 2D, asked for in the address/ },
].filter((run) => !(run.rung === 'webgpu' && process.env.MOONGLASS_NO_WEBGPU));

const stats = (page) => page.evaluate(() => window.moonglassBubbles.stats());
const probe = (page) => page.evaluate(() => window.moonglassBubbles.probe());
const open = async (browser, query, viewport = SIZE, ratio = 1) => {
  const page = await browser.newPage({ viewport, deviceScaleFactor: ratio });
  page.on('pageerror', (error) => said(false, `the page threw: ${error.message}`));
  await page.goto(`${address}?seed=5${query ? `&${query}` : ''}`);
  await page.waitForFunction(() => window.moonglassBubbles?.stats()?.drawn > 10, null, { timeout: 30000 });
  return page;
};

/** What the backdrop shows with the page's own content hidden: pixels far brighter than the ground, and coloured ones. */
async function looked(page, name) {
  await page.evaluate(() => document.querySelectorAll('.front, .mg-backdrop-controls').forEach((one) => (one.style.visibility = 'hidden')));
  await page.waitForTimeout(150);
  const png = await page.screenshot();
  await page.evaluate(() => document.querySelectorAll('.front, .mg-backdrop-controls').forEach((one) => (one.style.visibility = '')));
  if (name) await pictures.look(page, `backdrop-${name}`, { mask: ['.mg-backdrop-figures'] });
  return page.evaluate(async (base64) => {
    const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${base64}`)).blob());
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(bitmap, 0, 0);
    const data = ctx.getImageData(0, 0, bitmap.width, bitmap.height).data;
    let bright = 0;
    let coloured = 0;
    for (let i = 0; i < data.length; i += 4) {
      const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
      if (0.299 * r + 0.587 * g + 0.114 * b > 90) bright += 1;
      if (Math.max(r, g, b) - Math.min(r, g, b) > 28) coloured += 1;
    }
    return { bright, coloured, of: data.length / 4 };
  }, png.toString('base64'));
}

/** How far a whole backdrop may be, a channel, from the mean of its two sides (the light ground is darker towards
 * them: up to 5.5 there), and how far it may step over either side of the mirrored place (nothing but the ground's own
 * slope). A faint patch, as `opacity: 0.999` on the canvas leaves, is within 12 of the mean: these two catch it. */
const MEAN_WITHIN = 8;
const STEP_WITHIN = 1;

/** The largest step, a channel, across the upright sides `from` and `to` of a place, at height `y`: the mean of 8×8
 * pixels just outside a side against that of those just inside it. */
function stepAt({ width, data }, from, to, y) {
  const mean = (x) => {
    const sum = [0, 0, 0];
    for (let row = y - 4; row < y + 4; row += 1) for (let at = x; at < x + 8; at += 1) for (let i = 0; i < 3; i += 1) sum[i] += data[4 * (row * width + at) + i];
    return sum.map((value) => value / 64);
  };
  const step = (outside, inside) => Math.max(...mean(outside).map((value, i) => Math.abs(value - mean(inside)[i])));
  const [a, b] = [Math.round(from), Math.round(to)];
  return Math.max(step(a - 10, a + 2), step(b + 2, b - 10));
}

/** Chromium can omit the surface's vertically mirrored rectangle from the WebGL2 backdrop (moonglass-268).
 * Read the composite, since the backdrop canvas itself still has the right pixels. */
async function skyAboveSurface(page) {
  const drawn = await page.evaluate(() => {
    document.querySelector('.front').style.visibility = 'hidden';
    const panel = document.createElement('div');
    panel.className = 'mg-group';
    panel.style.cssText = 'position:fixed; inset:0; background:transparent; backdrop-filter:none; border:none; border-radius:0';
    const box = document.createElement('div');
    box.className = 'mg-surface';
    box.style.inset = '84px 280px 8px';
    const canvas = document.createElement('canvas');
    canvas.className = 'mg-gpu-canvas';
    box.append(canvas);
    panel.append(box);
    document.body.append(panel);
    const gl = canvas.getContext('webgl2', { alpha: false });
    gl.clearColor(0.2, 0.4, 0.6, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return window.moonglassBubbles.stats().drawn;
  });
  await page.waitForFunction((before) => window.moonglassBubbles.stats().drawn > before + 1, drawn);
  const shot = readPng(await page.screenshot());
  const { width, data } = shot;
  const pixel = (x, y) => {
    const offset = 4 * (y * width + x);
    return Array.from(data.slice(offset, offset + 4));
  };
  const picture = pixel(width / 2, 150);
  const sky = pixel(width / 2, 40);
  const left = pixel(140, 40);
  const right = pixel(width - 140, 40);
  const rung = await page.evaluate(() => window.moonglassBubbles.stats().rung);
  said(picture.join() === '51,102,153,255', `the opaque GPU picture is visible (${picture})`);
  const step = stepAt(shot, 280, width - 280, 40);
  said(sky[3] === 255 && sky.slice(0, 3).every((value, i) => Math.abs(value - (left[i] + right[i]) / 2) <= MEAN_WITHIN) && step <= STEP_WITHIN, `${rung}: sky at the same height left, above and right of the GPU picture (${left} / ${sky} / ${right}; a step of ${step.toFixed(2)} at its sides)`);
}

/** The kit's parts that scroll, each put on the bubbles page by `solid(kind)` near the top, away from the window's
 * middle, so that the box and the place mirrored from it do not meet. The panel they stand in is bare: a code box with
 * rounded corners inside a solid `.mg-group` shows no fault. The panel that scrolls is a `.mg-group` of its own. Narrow,
 * so that the light look's ground, darker towards the sides, is near the same left, middle and right. */
const SOLID = await build({
  bundle: true,
  write: false,
  stdin: {
    resolveDir: join(here, '..'),
    contents: `
      import { h, render } from 'preact';
      import { CodeView } from './src/preact/code.tsx';
      import { Outline, TableView } from './src/preact/index.ts';
      const host = document.body.appendChild(document.createElement('div'));
      host.style.cssText = 'position:fixed;left:520px;top:60px;width:400px;height:220px';
      const sixty = Array.from({ length: 60 }, (_, i) => i + 1);
      const text = sixty.map((i) => 'const station' + i + ' = ' + i + ';').join('\\n');
      const table = { fields: [{ id: 'name', name: 'Part', width: 300 }], count: () => 60, read: (a, b) => sixty.slice(a, b).map((i) => ({ name: 'Part ' + i })) };
      const nodes = sixty.map((i) => ({ id: 'n' + i, name: 'Line ' + i }));
      const things = {
        code: ['.mg-code-box', () => h(CodeView, { label: 'Code', text, find: false, tall: '220px' })],
        page: ['.mg-code-box', () => h(CodeView, { label: 'File', text, look: 'page' })],
        table: ['.mg-table', () => h(TableView, { source: table, label: 'Parts' })],
        outline: ['.mg-outline', () => h(Outline, { source: { nodes: () => nodes }, label: 'Files' })],
        panel: ['.mg-view', () => h('div', { class: 'mg-group', style: 'height:100%' }, h('div', { class: 'mg-view' }, sixty.map((i) => h('p', null, 'Line ' + i))))],
      };
      window.solid = (kind) => {
        render(null, host);
        render(h('div', { style: 'display:flex;flex-direction:column;height:220px' }, things[kind][1]()), host);
        return things[kind][0];
      };
      window.solidAt = (kind, place) => {
        if (!kind) return render(null, host);
        Object.assign(host.style, place);
        window.solid(kind);
        return host;
      };
    `,
  },
});
const SOLID_NAMES = { code: 'a code box', page: "a file's code", table: 'a table', outline: 'an outline', panel: 'a panel' };

/** The backdrop at the place mirrored from each solid thing, as the screen shows it, beside itself at that height. */
async function wholeBesideSolids(browser, query) {
  for (const look of ['dark', 'light']) {
    // No bubbles, so that the three places read differ only by the ground.
    const page = await open(browser, [query, 'density=0'].filter(Boolean).join('&'));
    // The scene reads the page's ground as it is put up: the light look is worn first and the scene put up again.
    if (look === 'light') {
      await page.evaluate(() => {
        document.documentElement.dataset.light = 'true';
        window.moonglassBubbles.scene('none');
      });
      await page.waitForFunction(() => !window.moonglassBubbles.stats());
      await page.evaluate(() => window.moonglassBubbles.scene('bubbles'));
      await page.waitForFunction(() => window.moonglassBubbles.stats()?.drawn > 3);
    }
    await page.addScriptTag({ content: SOLID.outputFiles[0].text });
    await page.evaluate(() => document.querySelectorAll('.front, .mg-backdrop-controls').forEach((one) => (one.style.visibility = 'hidden')));
    for (const [kind, name] of Object.entries(SOLID_NAMES)) {
      const selector = await page.evaluate((kind) => window.solid(kind), kind);
      await page.waitForSelector(selector);
      const drawn = await page.evaluate(() => window.moonglassBubbles.stats().drawn);
      await page.waitForFunction((before) => window.moonglassBubbles.stats().drawn > before + 3, drawn);
      const box = await page.locator(selector).evaluate((one) => ({ x: one.getBoundingClientRect().x, y: one.getBoundingClientRect().y, w: one.getBoundingClientRect().width, h: one.getBoundingClientRect().height, scrolls: one.scrollHeight > one.clientHeight }));
      const shot = readPng(await page.screenshot());
      const { width, height, data } = shot;
      const y = Math.round(height - box.y - box.h / 2);
      const pixel = (x) => Array.from(data.slice(4 * (y * width + x), 4 * (y * width + x) + 4));
      const [left, middle, right] = [box.x - 20, box.x + box.w / 2, box.x + box.w + 20].map((x) => pixel(Math.round(x)));
      const rung = (await stats(page)).rung;
      const step = stepAt(shot, box.x, box.x + box.w, y);
      const whole = middle[3] === 255 && middle.slice(0, 3).every((value, i) => Math.abs(value - (left[i] + right[i]) / 2) <= MEAN_WITHIN) && step <= STEP_WITHIN;
      said(box.scrolls && whole, `${rung}, ${look}: whole at the place mirrored from ${name} that scrolls (${box.scrolls ? '' : 'IT DOES NOT SCROLL; '}${left} / ${middle} / ${right} at y ${y}; a step of ${step.toFixed(2)} at its sides)`);
    }
    await page.close();
  }
}

/** Solid bars an app lays over the backdrop, each fixed, opaque and right across the window (moonglass-396), and
 * with one of them a box that scrolls, so that what mends the one is held to what mended the other. */
const FOOT = 'left:0;right:0;bottom:0;height:56px';
const HEAD = 'left:0;right:0;top:0;height:56px';
const BARS = {
  'a bar at the foot, 56 px': { bars: [FOOT] },
  'a bar at the foot, 120 px': { bars: ['left:0;right:0;bottom:0;height:120px'] },
  'a bar at the head': { bars: [HEAD] },
  'a bar at the left, 200 px': { bars: ['left:0;top:0;bottom:0;width:200px'] },
  'a bar at the right, 200 px': { bars: ['right:0;top:0;bottom:0;width:200px'] },
  'bars at the head and the foot': { bars: [HEAD, FOOT] },
  'a bar at the foot and a code box that scrolls': { bars: [FOOT], code: true },
};
const BAR_WINDOWS = [
  { width: 390, height: 844, ratio: 1 },
  { width: 1280, height: 800, ratio: 1 },
  { width: 390, height: 844, ratio: 2 },
];

/** Where two screenshots differ by more than 1 in a channel, leaving out `under` (boxes in the page's pixels). */
function differs(one, other, under, ratio) {
  const found = { count: 0, worst: 0, x0: Infinity, y0: Infinity, x1: -1, y1: -1 };
  const boxes = under.map((box) => [Math.floor(box.x * ratio), Math.floor(box.y * ratio), Math.ceil((box.x + box.width) * ratio), Math.ceil((box.y + box.height) * ratio)]);
  for (let y = 0; y < one.height; y += 1) {
    for (let x = 0; x < one.width; x += 1) {
      if (boxes.some(([a, b, c, d]) => x >= a && x < c && y >= b && y < d)) continue;
      const at = 4 * (y * one.width + x);
      let by = 0;
      for (let i = 0; i < 4; i += 1) by = Math.max(by, Math.abs(one.data[at + i] - other.data[at + i]));
      if (by <= 1) continue;
      found.count += 1;
      found.worst = Math.max(found.worst, by);
      [found.x0, found.y0, found.x1, found.y1] = [Math.min(found.x0, x), Math.min(found.y0, y), Math.max(found.x1, x), Math.max(found.y1, y)];
    }
  }
  return found;
}

const where = (found) => (found.count ? `${found.count} pixels differ, by up to ${found.worst}, in x ${found.x0}–${found.x1}, y ${found.y0}–${found.y1}` : 'no pixel differs');

/** The page is as it was without the bar, everywhere but under it. The ground of the page is made magenta once the
 * scene has read it, so that what is missing of the backdrop cannot pass for a dark picture. */
async function wholeUnderBars(browser, query, windows = BAR_WINDOWS, names = Object.keys(BARS)) {
  for (const { width, height, ratio } of windows) {
    const page = await open(browser, [query, 'density=0'].filter(Boolean).join('&'), { width, height }, ratio);
    await page.addScriptTag({ content: SOLID.outputFiles[0].text });
    await page.evaluate(() => {
      document.querySelectorAll('.front, .mg-backdrop-controls').forEach((one) => (one.style.visibility = 'hidden'));
      document.documentElement.style.background = '#ff00ff';
      document.body.style.background = 'transparent';
    });
    const rung = (await stats(page)).rung;
    const shoot = async () => {
      await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
      await page.waitForTimeout(200);
      return readPng(await page.screenshot());
    };
    const bare = await shoot();
    const again = differs(bare, await shoot(), [], ratio);
    said(!again.count, `${rung}, ${width}×${height} at ${ratio}×: two shots with no bar agree (${where(again)})`);
    for (const name of names) {
      const { bars, code } = BARS[name];
      const under = await page.evaluate(
        ([bars, code]) => {
          const made = bars.map((place) => {
            const bar = document.body.appendChild(document.createElement('div'));
            bar.className = 'check-bar';
            bar.style.cssText = `position:fixed;z-index:10;background:#282c34;${place}`;
            return bar;
          });
          if (code) made.push(window.solidAt('code', { left: '45px', top: '60px', width: '300px' }));
          return made.map((one) => one.getBoundingClientRect().toJSON());
        },
        [bars, Boolean(code)],
      );
      const found = differs(bare, await shoot(), under, ratio);
      said(!found.count, `${rung}, ${width}×${height} at ${ratio}×: whole with ${name} (${where(found)})`);
      await page.evaluate(() => {
        document.querySelectorAll('.check-bar').forEach((one) => one.remove());
        window.solidAt(null);
      });
    }
    await page.close();
  }
}

/** The processor time, in milliseconds, of every process this one started (the browser and its helpers). */
function childrenTime() {
  const parent = new Map();
  const time = new Map();
  for (const pid of readdirSync('/proc').filter((one) => /^\d+$/.test(one))) {
    try {
      const fields = readFileSync(`/proc/${pid}/stat`, 'utf8').replace(/^.*\) /, '').split(' ');
      parent.set(pid, fields[1]);
      time.set(pid, Number(fields[11]) + Number(fields[12]));
    } catch {
      // gone while read
    }
  }
  const ours = (pid) => {
    for (let at = parent.get(pid); at && at !== '0' && at !== '1'; at = parent.get(at)) if (at === String(process.pid)) return true;
    return false;
  };
  let ticks = 0;
  for (const [pid, spent] of time) if (ours(pid)) ticks += spent;
  return (ticks * 1000) / 100;
}

/** The page's main-thread work and the whole browser's processor time, a second, over `ms` at rest. */
async function restingCost(page, ms = 5000) {
  const session = await page.context().newCDPSession(page);
  await session.send('Performance.enable');
  const metric = async () => Object.fromEntries((await session.send('Performance.getMetrics')).metrics.map((one) => [one.name, one.value]));
  const before = await metric();
  const cpuBefore = childrenTime();
  const began = Date.now();
  await page.waitForTimeout(ms);
  const after = await metric();
  const seconds = (Date.now() - began) / 1000;
  return {
    task: ((after.TaskDuration - before.TaskDuration) * 1000) / seconds,
    script: ((after.ScriptDuration - before.ScriptDuration) * 1000) / seconds,
    browser: (childrenTime() - cpuBefore) / seconds,
  };
}

const ms = (value) => (value === null || value === undefined ? 'n/a' : `${value.toFixed(2)} ms`);
const costs = [];

for (const run of RUNS) {
  const browser = await launch({ webgpu: run.webgpu });
  try {
    // Once on each way of drawing: WebGPU, then WebGL2 and the 2D canvas in the browser with no flags.
    if (!run.query) {
      // No bubbles, so that none lies across a side of the place.
      const square = await open(browser, 'density=0');
      await skyAboveSurface(square);
      await square.close();
      await wholeBesideSolids(browser, run.query);
      if (!run.webgpu) await wholeBesideSolids(browser, 'gpu=canvas2d');
      // Every bar on WebGL2; one bar at the foot on each of the other two ways of drawing.
      const once = [BAR_WINDOWS[0]];
      const foot = [Object.keys(BARS)[0]];
      if (run.webgpu) await wholeUnderBars(browser, run.query, once, foot);
      else {
        await wholeUnderBars(browser, run.query);
        await wholeUnderBars(browser, 'gpu=canvas2d', once, foot);
      }
    }
    const page = await open(browser, run.query);
    const got = await stats(page);
    said(got.rung === run.rung, `${run.title}: the backdrop is on ${run.rung} (${got.rung})`);
    said(run.reason.test(got.reason), `${run.title}: it says why: "${got.reason}"`);
    const layer = await page.evaluate(() => {
      const canvas = document.querySelector('canvas.mg-backdrop-layer');
      const style = getComputedStyle(canvas);
      const box = canvas.getBoundingClientRect();
      // Rounded: the lean that keeps WebGL2 whole (moonglass-396) makes its box a hundredth of a pixel or less taller.
      return { first: document.body.firstElementChild === canvas, events: style.pointerEvents, z: style.zIndex, position: style.position, w: Math.round(box.width), h: Math.round(box.height), hit: document.elementFromPoint(40, 40) === canvas };
    });
    said(layer.first && layer.position === 'fixed' && Number(layer.z) < 0 && layer.w === SIZE.width && layer.h === SIZE.height, `${run.title}: the canvas covers the viewport, behind the page (${layer.position}, z ${layer.z}, ${layer.w}×${layer.h})`);
    said(layer.events === 'none' && !layer.hit, `${run.title}: the pointer passes through it`);
    const seen = await looked(page, run.query ? run.rung : run.webgpu ? 'webgpu' : null);
    said(seen.bright > 150 && seen.coloured > 300, `${run.title}: it draws bubbles, not a blank (${seen.bright} bright and ${seen.coloured} coloured pixels of ${seen.of})`);
    // The content is kept clear: no live bubble's disc comes into the room kept round it, sampled for three seconds.
    let worst = Infinity;
    let places = 0;
    for (let i = 0; i < 12; i += 1) {
      const now = await probe(page);
      places = now.clear.length;
      for (const one of now.bubbles) if (one.state === 'live' && !one.passer) worst = Math.min(worst, one.room);
      await page.waitForTimeout(250);
    }
    said(places === 4 && worst > -1, `${run.title}: the bubbles flow round the content and never cross it (${places} places; the nearest disc ${worst.toFixed(1)} px from the room kept)`);
    const rate = (await stats(page)).rate;
    said(rate <= 32, `${run.title}: it keeps to 30 frames a second (${rate} in the last second)`);

    if (run === RUNS[0]) {
      // Flat: off, hidden, no frame asked for, nothing of it in the page.
      await page.evaluate(() => window.moonglassBubbles.tier('flat'));
      await page.waitForTimeout(300);
      const flat = await stats(page);
      const asked = await framesAsked(page, 1200);
      said(flat.state === 'off' && asked.asked === 0, `flat: it is off and asks for no frame (${flat.state}, ${asked.asked} frames in 1.2 s)`);
      const bare = await looked(page, 'flat');
      said(bare.bright === 0 && bare.coloured === 0, `flat: nothing of it is drawn (${bare.bright} bright, ${bare.coloured} coloured pixels)`);

      // Reduced: fewer bubbles, a lower rate, nothing popping.
      const fullTarget = got.sceneStats.target;
      await page.evaluate(() => window.moonglassBubbles.tier('reduced'));
      // Those over the number fade at the reduced speed (about three seconds here): wait for it, up to ten.
      await page
        // The scene says the reduced number only once it has stepped at the reduced pace: wait for that too.
        .waitForFunction((full) => { const now = window.moonglassBubbles.stats().sceneStats; return now.target < full && now.bubbles <= now.target + 1; }, fullTarget, { timeout: 10000, polling: 250 })
        .catch(() => {});
      await page.waitForTimeout(1200);
      const less = await stats(page);
      said(less.tier === 'reduced' && less.fps === 24 && less.rate <= 26, `reduced: it draws at most 24 frames a second (${less.rate} in the last second)`);
      said(less.sceneStats.target < fullTarget && less.sceneStats.bubbles <= less.sceneStats.target + 1, `reduced: fewer bubbles, those over the number faded (${less.sceneStats.bubbles} for ${less.sceneStats.target}; ${fullTarget} at full)`);
      said(less.sceneStats.popping === 0, 'reduced: nothing pops');
      await looked(page, 'reduced');
      await page.evaluate(() => window.moonglassBubbles.tier('full'));

      // Reduced motion asked of the system: near still, a few frames a second.
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.waitForTimeout(600);
      const was = await probe(page);
      await page.waitForTimeout(2000);
      const now = await probe(page);
      const calm = await stats(page);
      const kept = now.bubbles.filter((one) => was.bubbles.some((other) => other.id === one.id));
      const moved = Math.max(0, ...kept.map((one) => { const other = was.bubbles.find((b) => b.id === one.id); return Math.hypot(one.x - other.x, one.y - other.y); }));
      said(calm.calm && calm.rate <= 5, `reduced motion: calm, at most 4 frames a second (${calm.rate})`);
      said(moved < 3, `reduced motion: near still, no bubble moving 3 pixels in 2 seconds (${moved.toFixed(2)} at most)`);
      await page.emulateMedia({ reducedMotion: 'no-preference' });

      // A hidden tab rests it, and showing it again brings it back.
      await page.evaluate(() => {
        Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
        document.dispatchEvent(new Event('visibilitychange'));
      });
      await page.waitForTimeout(200);
      const hidden = await stats(page);
      const drawnHidden = hidden.drawn;
      await page.waitForTimeout(1000);
      const stillHidden = await stats(page);
      said(hidden.state === 'hidden' && stillHidden.drawn === drawnHidden, `hidden: it rests and draws nothing (${hidden.state}, ${stillHidden.drawn - drawnHidden} frames in 1 s)`);
      await page.evaluate(() => {
        delete document.visibilityState;
        document.dispatchEvent(new Event('visibilitychange'));
      });
      await page.waitForTimeout(500);
      const back = await stats(page);
      said(back.state === 'running' && back.drawn > drawnHidden, `shown again: it draws again (${back.state})`);
      await page.close();

      // A passer, now and then, drifts across behind the content, one at a time, drawn fainter while over it. Waited
      // for by what is seen, not a time: until a passer's middle has been inside the content, up to forty seconds.
      const passing = await open(browser, 'passevery=2&speed=3');
      const passers = new Set();
      let most = 0;
      let over = null;
      let sinceOver = 0;
      for (let i = 0; i < 200 && sinceOver < 8; i += 1) {
        const now = await probe(passing);
        const on = now.bubbles.filter((one) => one.passer);
        most = Math.max(most, on.length);
        for (const one of on) {
          passers.add(one.id);
          // room is the distance less the margin (18) and the outline's reach (1.08 of the radius): its middle inside.
          if (one.room < -(18 + 1.08 * one.radius)) over = Math.min(over ?? 1, one.clear);
        }
        if (over !== null) sinceOver += 1;
        await passing.waitForTimeout(250);
      }
      said(passers.size >= 1 && most === 1, `a passer comes now and then, one at a time (${passers.size} seen, at most ${most} at once)`);
      // With its middle over the content a passer is drawn at passAlpha (0.5), its fade caught up within a frame.
      said(over !== null && over <= 0.55, `over the content a passer is drawn at its faintness (${over === null ? 'none was seen over it' : over.toFixed(2)}, 0.5 asked)`);
      await passing.close();

      // A panel sliding in beside a bubble, its box told every frame of the slide (as a crossfade's many reports are):
      // the bubble moves aside without jittering, no turn back of more than 2 px over the second after.
      const sliding = await open(browser, 'passevery=0');
      const beside = (await probe(sliding)).bubbles.filter((one) => one.state === 'live' && one.room > 30 && one.x - one.radius > 380 && one.x < 1000 && one.y > 120 && one.y < 740).sort((a, b) => b.radius - a.radius)[0];
      if (beside) {
        // The panel comes from the left to stop 10 px short of the bubble's rim, inside the room it keeps.
        const box = { x: beside.x - beside.radius - 10 - 300, y: beside.y - 60, width: 300, height: 120 };
        await sliding.evaluate(([box]) => window.moonglassBubbles.slidePanel(box, -260, 560), [box]);
        const path = await sliding.evaluate((id) => new Promise((done) => {
          const out = [];
          const began = performance.now();
          const look = () => {
            const one = window.moonglassBubbles.probe().bubbles.find((b) => b.id === id);
            if (one) out.push([one.x, one.y]);
            if (performance.now() - began < 1000) requestAnimationFrame(look);
            else done(out);
          };
          look();
        }), beside.id);
        // A turn back: along either axis, a run one way then back the other by more than 2 px. The panel pushing a
        // bubble against its drift turns it once; jitter is turning to and fro.
        const turns = [0, 1].map((axis) => {
          let count = 0;
          let direction = 0;
          let extreme = path[0]?.[axis] ?? 0;
          for (const point of path) {
            const v = point[axis];
            if (direction >= 0 && v > extreme) [extreme, direction] = [v, 1];
            else if (direction <= 0 && v < extreme) [extreme, direction] = [v, -1];
            else if (Math.abs(v - extreme) > 2) [count, direction, extreme] = [count + 1, -direction || Math.sign(v - extreme), v];
          }
          return count;
        });
        const room = (await probe(sliding)).bubbles.find((b) => b.id === beside.id)?.room;
        said(path.length > 10 && Math.max(...turns) <= 1, `a panel sliding in beside a bubble moves it aside without jitter (turns back over 2 px: ${turns.join(' and ')} in ${path.length} samples; it ends ${room?.toFixed(1)} px out)`);
      } else said(false, 'no bubble was free to slide a panel beside');
      await sliding.close();

      // A window left for a while rests it (here after 300 ms), and coming back brings it back.
      const left = await open(browser, 'restafter=300');
      await left.evaluate(() => window.dispatchEvent(new Event('blur')));
      await left.waitForTimeout(600);
      const away = await stats(left);
      await left.waitForTimeout(800);
      const stillAway = await stats(left);
      said(away.state === 'away' && stillAway.drawn === away.drawn, `left for a while: it rests (${away.state}, ${stillAway.drawn - away.drawn} frames in 0.8 s)`);
      // Content that comes over a bubble while it rests is still kept clear: it draws until the bubble is out, then
      // rests again (0.19.1).
      const under = await left.evaluate(() => window.moonglassBubbles.probe().bubbles.filter((one) => one.state === 'live' && !one.passer && one.radius > 18 && one.room > 50 && one.x > 200 && one.x < 1240 && one.y > 200 && one.y < 660).sort((a, b) => b.radius - a.radius)[0] ?? null);
      if (under) {
        await left.evaluate((id) => window.moonglassBubbles.answerPanel({ id, room: -27, side: 'right', hold: 0, at: 0, stall: 0 }), under.id);
        await left.waitForTimeout(1500);
        const cleared = await left.evaluate((id) => window.moonglassBubbles.probe().bubbles.find((one) => one.id === id) ?? null, under.id);
        await left.waitForTimeout(1500);
        const restedAgain = await stats(left);
        await left.waitForTimeout(600);
        const stillRested = await stats(left);
        said(cleared && (cleared.state !== 'live' || cleared.room > -1) && restedAgain.state === 'away' && stillRested.drawn === restedAgain.drawn, `content come over a bubble while it rests: it is kept clear (${cleared ? `${cleared.state}, ${cleared.room.toFixed(1)} px from the room` : 'gone'}), then it rests again (${restedAgain.state}, ${stillRested.drawn - restedAgain.drawn} frames in 0.6 s)`);
      } else said(false, 'no bubble was free to put content over while it rests');
      await left.evaluate(() => window.dispatchEvent(new Event('focus')));
      await left.waitForTimeout(400);
      said((await stats(left)).state === 'running', 'the window back: it draws again');
      await left.close();
    } else await page.close();

    // What it costs on this rung: a frame's script and device time, and the page and browser at rest.
    const measured = await open(browser, [run.query, 'measure=1'].filter(Boolean).join('&'));
    await measured.waitForTimeout(3000);
    const timed = await stats(measured);
    await measured.close();
    const resting = await open(browser, run.query);
    await resting.waitForTimeout(1000);
    const on = await restingCost(resting);
    const cpu = (await stats(resting)).cpuMs;
    await resting.evaluate(() => window.moonglassBubbles.tier('flat'));
    await resting.waitForTimeout(2000);
    const off = await restingCost(resting);
    await resting.close();
    costs.push({ run: run.title, cpu, gpu: timed.gpuMs, on, off });
  } catch (error) {
    said(false, `${run.title}: ${error.message.split('\n')[0]}`);
  } finally {
    await browser.close();
  }
}

console.log('\nWhat it costs (1440×860, device ratio 1, SwiftShader: the GPU is the processor here, so a real one costs far less):');
for (const one of costs) {
  console.log(
    `  ${one.run}: a frame ${ms(one.cpu)} of script, ${ms(one.gpu)} to the device's done; at rest, the page's main thread ` +
      `${one.on.task.toFixed(1)} ms a second on (${one.on.script.toFixed(1)} of it script), ${one.off.task.toFixed(1)} off; the whole ` +
      `browser ${one.on.browser.toFixed(0)} ms of processor a second on, ${one.off.browser.toFixed(0)} off`,
  );
}
process.exit(end('backdrop'));
