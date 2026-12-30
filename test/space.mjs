// Empty space's browser check (moonglass-432, decision 0233), on the demo's backdrop page with `?scene=space`, in a
// headless Chromium. On each rung (WebGPU on SwiftShader, WebGL2 and the 2D canvas forced): the rung, that it draws
// stars over a ground that is its own colour in every corner, that a star behind or beside what is read is veiled, that
// the question and a message keep their contrast with a star right beside them, that it keeps to 30 frames a second,
// that a rush draws and ends, and that it costs no more than the snow measured before and after it. On the top rung:
// what is sent rushes and turns it quiet, a mouse moves the view a very little, a press on empty ground opens nothing,
// flat and a hidden tab ask for no frame and drop a rush, reduced has fewer, reduced motion leaves them standing and
// draws again only as something changes, and over a light ground there are fainter ones or none and no frame.
// Pictures of the first screen, the rush and the conversation at 1280 and 400 wide, at a pixel ratio of 1 and 2 on each
// rung, and of the light ground both ways go to `test/out/space/`; the shot `space-conversation` is held to its baseline.
//
//   node test/space.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)
//   MOONGLASS_NO_WEBGPU=1 leaves the WebGPU rung out.

import { mkdirSync } from 'node:fs';
import { framesAsked, launch, reporter } from '../src/check/browser.mjs';
import { baselines } from '../src/check/baseline.mjs';
import { ownPage } from './ownpage.mjs';

const root = await ownPage();
const { said, end } = reporter();
const pictures = baselines('space', said);
const OUT = 'test/out/space';
mkdirSync(OUT, { recursive: true });

const RUNS = [
  { title: 'WebGPU', query: '', rung: 'webgpu' },
  { title: 'WebGL2 forced', query: 'gpu=webgl2', rung: 'webgl2' },
  { title: 'Canvas 2D forced', query: 'gpu=canvas2d', rung: 'canvas2d' },
].filter((run) => !(run.rung === 'webgpu' && process.env.MOONGLASS_NO_WEBGPU));

const stats = (page) => page.evaluate(() => window.moonglassBubbles.stats());
const probe = (page) => page.evaluate(() => window.moonglassBubbles.probe());
const until = (page, what, arg, timeout = 8000) => page.waitForFunction(what, arg, { timeout }).then(() => true, () => false);
const still = (page) => until(page, () => window.moonglassBubbles.stats().still);
const frames = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(true))));

async function open(browser, query, { width = 1280, height = 800, ratio = 1, scene = 'space' } = {}) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: ratio });
  page.on('pageerror', (error) => said(false, `the page threw: ${error.message}`));
  await page.goto(`${root}/bubbles/?scene=${scene}&seed=4${query ? `&${query}` : ''}`);
  // A sky that stands still (a light ground with none drawn) is drawn once and no more.
  await page.waitForFunction(() => window.moonglassBubbles?.stats()?.drawn > 10 || window.moonglassBubbles?.stats()?.still, null, { timeout: 30000 });
  // The kit's controls are the demo's, not an app's first screen.
  await page.keyboard.press('Alt+Shift+B');
  return page;
}

async function send(page, words) {
  await page.getByLabel('Describe it', { exact: true }).fill(words);
  await page.keyboard.press('Enter');
  await page.waitForSelector('.said p');
}

/** The pixels of the backdrop alone (the page's content not seen, its places kept): inside `box`, or all of it. */
async function behind(page, box) {
  const hide = await page.addStyleTag({ content: '.front, .mg-backdrop-controls { opacity: 0 !important; }' });
  await page.waitForFunction(frames);
  const png = await page.screenshot(box ? { clip: box } : undefined);
  await hide.evaluate((one) => one.remove());
  return page.evaluate(async (base64) => {
    const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${base64}`)).blob());
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(bitmap, 0, 0);
    const data = ctx.getImageData(0, 0, bitmap.width, bitmap.height).data;
    const at = (x, y) => [...data.slice((y * bitmap.width + x) * 4, (y * bitmap.width + x) * 4 + 3)];
    let lit = 0;
    let most = [0, 0, 0];
    const sum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    for (let i = 0; i < data.length; i += 4) {
      const one = [data[i], data[i + 1], data[i + 2]];
      if (sum(one) > 60) lit += 1;
      if (sum(one) > sum(most)) most = one;
    }
    const [w, h] = [bitmap.width - 1, bitmap.height - 1];
    return { lit, most, corners: [at(0, 0), at(w, 0), at(0, h), at(w, h)] };
  }, png.toString('base64'));
}

/** The contrast of two colours, as the guidelines for readable words work it out. */
function contrast(a, b) {
  const light = (rgb) => {
    const [r, g, bl] = rgb.map((c) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [high, low] = [light(a), light(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

/** The words of `selector` against the lightest the backdrop draws in them and round them, a bright star just beside. */
async function readable(page, selector) {
  const element = page.locator(selector).first();
  const box = await element.boundingBox();
  // The drift held first: a star so near would else be out from beside the words before it is read.
  await page.evaluate(() => window.moonglassBubbles.tokens.apply({ 'backdrop-speed': 0 }));
  await page.waitForTimeout(300);
  await page.evaluate(([x, y]) => window.moonglassBubbles.probe().place(x, y, 0.12), [box.x + box.width + 3, box.y + box.height / 2]);
  await page.waitForTimeout(400);
  const got = await behind(page, { x: box.x - 4, y: box.y - 4, width: box.width + 8, height: box.height + 8 });
  const ink = await element.evaluate((one) => getComputedStyle(one).color.match(/\d+/g).slice(0, 3).map(Number));
  // The star must be in what was read, or the figure says nothing.
  const star = got.most.some((c, i) => c > got.corners[0][i] + 3);
  return { star, beside: contrast(ink, got.most), ground: contrast(ink, got.corners[0]) };
}

/** The page's main-thread work a second over `ms` at rest. */
async function restingCost(page, ms = 4000) {
  const session = await page.context().newCDPSession(page);
  await session.send('Performance.enable');
  const metric = async () => Object.fromEntries((await session.send('Performance.getMetrics')).metrics.map((one) => [one.name, one.value]));
  const before = await metric();
  const began = Date.now();
  await page.waitForTimeout(ms);
  const after = await metric();
  return ((after.TaskDuration - before.TaskDuration) * 1000) / ((Date.now() - began) / 1000);
}

async function pictureSet(browser, run, width, ratio) {
  const name = (what) => `${OUT}/${run.rung}-${width}-x${ratio}-${what}.png`;
  const page = await open(browser, run.query, { width, height: 800, ratio });
  await page.waitForTimeout(3500);
  await page.screenshot({ path: name('first') });
  await send(page, 'A tool that keeps our orders');
  await page.waitForTimeout(800);
  await page.screenshot({ path: name('rush') });
  await send(page, 'With the dealers beside them');
  await page.waitForTimeout(3500);
  await page.screenshot({ path: name('conversation') });
  if (run === RUNS[0] && width === 1280 && ratio === 1) await pictures.look(page, 'space-conversation');
  await page.close();
}

async function manners(browser, run) {
  const page = await open(browser, run.query);
  await page.waitForTimeout(500);
  const bright = await stats(page);
  await send(page, 'A tool that keeps our orders');
  const rushed = await until(page, () => window.moonglassBubbles.stats().sceneStats.rushing === 1, null, 1000);
  const ended = await until(page, () => window.moonglassBubbles.stats().sceneStats.rushing === 0, null, 5000);
  const quiet = await until(page, () => window.moonglassBubbles.stats().sceneStats.quiet > 0.9);
  said(bright.sceneStats.quiet === 0 && rushed && ended && quiet, `what is first sent rushes the view, which comes to rest and turns quiet (${rushed}, ${ended}, ${quiet})`);

  await page.mouse.click(60, 400);
  said(!(await page.evaluate(() => window.moonglassBubbles.inspected()?.readout)), 'a press on empty ground opens no targeting display');

  await page.evaluate(() => window.moonglassBubbles.tier('flat'));
  await page.waitForFunction(() => window.moonglassBubbles.stats().state === 'off', null, { timeout: 5000 });
  await page.evaluate(() => window.moonglassBubbles.rush());
  const off = await framesAsked(page, 1200);
  await page.evaluate(() => window.moonglassBubbles.tier('full'));
  await page.waitForTimeout(150);
  said(off.asked === 0 && (await stats(page)).sceneStats.rushing === 0, `flat: no frame is asked for (${off.asked}), and a rush asked then is never played`);

  const full = (await stats(page)).sceneStats.target;
  await page.evaluate(() => window.moonglassBubbles.tier('reduced'));
  await until(page, (n) => window.moonglassBubbles.stats().sceneStats.things < n, full);
  const less = await stats(page);
  said(less.fps === 24 && less.sceneStats.things < full, `reduced: fewer (${less.sceneStats.things}, ${full} at full) at 24 frames a second`);
  await page.evaluate(() => window.moonglassBubbles.tier('full'));

  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.waitForFunction(() => window.moonglassBubbles.stats().state === 'hidden', null, { timeout: 5000 });
  const was = (await stats(page)).drawn;
  await page.evaluate(() => window.moonglassBubbles.rush());
  const hidden = await framesAsked(page, 1200);
  const drawnHidden = (await stats(page)).drawn - was;
  await page.evaluate(() => {
    delete document.visibilityState;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.waitForTimeout(200);
  said(hidden.asked === 0 && drawnHidden === 0 && (await stats(page)).sceneStats.rushing === 0, `hidden: it draws nothing (${hidden.asked} frames asked, ${drawnHidden} drawn), and a rush asked then is never played`);
  await page.close();

  const calm = await open(browser, run.query);
  await calm.emulateMedia({ reducedMotion: 'reduce' });
  const settled = await still(calm);
  const stars = (await probe(calm)).things;
  await calm.evaluate(() => window.moonglassBubbles.rush());
  await calm.mouse.move(1200, 100);
  const resting = await framesAsked(calm, 1200);
  const after = (await probe(calm)).things;
  said(settled && stars.length > 80 && resting.asked === 0 && JSON.stringify(after) === JSON.stringify(stars), `reduced motion: ${after.length} stars stand still and no frame is asked for (${resting.asked}), a rush and a mouse moving nothing`);
  let drawn = (await stats(calm)).drawn;
  const redrawn = async (what, act) => {
    await act();
    const again = await until(calm, (n) => window.moonglassBubbles.stats().drawn > n, drawn, 4000);
    await still(calm);
    drawn = (await stats(calm)).drawn;
    said(again, `reduced motion: ${what} draws it again`);
  };
  await redrawn('a denser sky', () => calm.evaluate(() => window.moonglassBubbles.tokens.apply({ 'backdrop-density': 2 })));
  const star = await calm.evaluate(() => window.moonglassBubbles.probe().place(300, 700, 0.3));
  await redrawn('content that moves over a star', () =>
    calm.evaluate(() => window.moonglassBubbles.slidePanel({ x: 200, y: 640, width: 260, height: 120 }, 0, 100)),
  );
  const veil = (await probe(calm)).things.find((one) => one.id === star)?.veil;
  said(veil > 0.9, `reduced motion: that star is veiled under it (${veil?.toFixed(2)})`);
  await redrawn('what is sent (and so how quiet it is)', () => send(calm, 'A tool that keeps our orders'));
  said((await stats(calm)).sceneStats.quiet === 1, 'reduced motion: quiet is taken at once');
  await calm.close();

  const mouse = await open(browser, `${run.query}&speed=0`);
  await mouse.mouse.move(640, 400);
  await mouse.waitForTimeout(3000);
  const held = (await probe(mouse)).things;
  await mouse.mouse.move(1270, 400);
  await mouse.waitForTimeout(3500);
  const moved = (await probe(mouse)).things;
  const by = Math.max(...moved.map((one, i) => Math.abs(one.x - held[i].x)));
  said(by > 2 && by < 20, `a mouse moves the view a very little (the nearest star by ${by.toFixed(1)} px)`);
  await mouse.close();

  for (const onlight of ['faint', 'none']) {
    const light = await open(browser, `${run.query}&ground=${encodeURIComponent('#eceef2')}&onlight=${onlight}`);
    await light.addStyleTag({ content: '.front h1, .said, .front .choice { color: #1c1f26 !important; text-shadow: none !important; } .front .choice { border-color: #b8bdc7 !important; background: #fff !important; }' });
    await light.waitForTimeout(3500);
    await light.screenshot({ path: `${OUT}/space-light-${onlight}.png` });
    const shown = (await stats(light)).sceneStats.shown;
    if (onlight === 'faint') said(shown > 20, `a light ground, faint: fainter and fewer are drawn (${shown})`);
    else {
      const asked = await framesAsked(light, 1200);
      const before = (await stats(light)).drawn;
      await light.evaluate(() => window.dispatchEvent(new Event('scroll')));
      await light.waitForTimeout(300);
      const again = (await stats(light)).drawn - before;
      said(shown === 0 && asked.asked === 0 && again === 0, `a light ground, none: none drawn (${shown}), no frame asked for (${asked.asked}), and none as the page scrolls (${again})`);
    }
    await light.close();
  }
}

for (const run of RUNS) {
  const browser = await launch({ webgpu: true });
  try {
    const page = await open(browser, run.query);
    const got = await stats(page);
    said(got.scene === 'space' && got.rung === run.rung, `${run.title}: space is on ${run.rung} (${got.scene}, ${got.rung})`);
    await page.waitForTimeout(1000);
    const drawn = await behind(page);
    said(drawn.lit > 60, `${run.title}: stars are drawn, not a blank (${drawn.lit} light pixels)`);
    said(new Set(drawn.corners.map(String)).size === 1, `${run.title}: the ground is one colour, no glow and no darker edge (${drawn.corners.join(' | ')})`);
    const now = await probe(page);
    const inside = now.things.filter((one) => now.clear.some((r) => one.x > r.x && one.x < r.x + r.width && one.y > r.y && one.y < r.y + r.height));
    said(inside.length > 0 && inside.every((one) => one.veil > 0.5), `${run.title}: what passes behind the content is veiled (${inside.length} behind it)`);
    const timed = await stats(page);
    said(timed.rate <= 32 && timed.rate >= 20, `${run.title}: it keeps to 30 frames a second (${timed.rate}; ${timed.cpuMs.toFixed(2)} ms of script a frame)`);
    await page.evaluate(() => window.moonglassBubbles.rush());
    // Read before the picture: on a busy machine a picture takes longer than what is left of the rush.
    const began = await until(page, () => window.moonglassBubbles.stats().sceneStats.rushing === 1, null, 1500);
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${OUT}/${run.rung}-rush-alone.png` });
    said(began && (await until(page, () => window.moonglassBubbles.stats().sceneStats.rushing === 0, null, 5000)), `${run.title}: a rush goes and ends`);
    const question = await readable(page, '.front h1');
    await send(page, 'A tool that keeps our orders');
    const message = await readable(page, '.said p');
    for (const [what, at] of [['question', question], ['message', message]]) {
      said(at.star && at.beside >= 7, `${run.title}: the ${what} reads as well with a star beside it (${at.beside.toFixed(1)} to 1, ${at.ground.toFixed(1)} on the ground)`);
    }
    await page.close();

    if (run === RUNS[0]) await manners(browser, run);
    for (const [width, ratio] of [[1280, 1], [1280, 2], [400, 1], [400, 2]]) await pictureSet(browser, run, width, ratio);

    // The snow before and after it, so a machine busy with something else for a while weighs on both.
    const costs = {};
    for (const scene of ['snow', 'space', 'snow2']) {
      const one = await open(browser, run.query, { width: 1440, height: 860, scene: scene === 'snow2' ? 'snow' : scene });
      await one.waitForTimeout(1000);
      costs[scene] = { task: await restingCost(one), cpu: (await stats(one)).cpuMs };
      await one.close();
    }
    const most = Math.max(costs.snow.cpu, costs.snow2.cpu);
    said(costs.space.cpu <= most * 1.1 + 0.05, `${run.title}: space costs ${costs.space.cpu.toFixed(2)} ms of script a frame (${costs.space.task.toFixed(1)} ms of the main thread a second), the snow ${[costs.snow, costs.snow2].map((c) => `${c.cpu.toFixed(2)} (${c.task.toFixed(1)})`).join(' and ')}`);
  } catch (error) {
    said(false, `${run.title}: ${error.message.split('\n')[0]}`);
  } finally {
    await browser.close();
  }
}
process.exit(end('space'));
