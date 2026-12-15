// The snow and the rain backdrops' browser check (moonglass-118, decision 0167), on the demo's backdrop page with
// `?scene=snow` and `?scene=rain`, in a headless Chromium. On each rung (WebGPU on SwiftShader, WebGL2 and the 2D canvas
// forced), for each scene: the rung, that it draws (light pixels over the dark ground, not a blank), that its things pass
// behind the content veiled, and that it keeps to 30 frames a second. On the top rung: flat draws nothing and asks for no
// frame, reduced has fewer at 24 frames a second, reduced motion takes them all away, a hidden tab rests it; the scene
// picker and Settings choose them; a click on a flake reads it out in the targeting display. Last, what each costs beside
// the flowers measured before and after it: the script a frame held to theirs with a little room, and the page's main
// thread a second at rest said. The shots `weather-snow`
// and `weather-rain` (the scene's canvas left out, as every backdrop shot), and `weather-snow-light` on a light ground.
//
//   node test/weather.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)
//   MOONGLASS_NO_WEBGPU=1 leaves the WebGPU rung out.

import { framesAsked, launch, reporter } from '../src/check/browser.mjs';
import { baselines } from '../src/check/baseline.mjs';

const args = process.argv.slice(2);
const root = args.find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('weather', said);

const RUNS = [
  { title: 'WebGPU', query: '', rung: 'webgpu' },
  { title: 'WebGL2 forced', query: 'gpu=webgl2', rung: 'webgl2' },
  { title: 'Canvas 2D forced', query: 'gpu=canvas2d', rung: 'canvas2d' },
].filter((run) => !(run.rung === 'webgpu' && process.env.MOONGLASS_NO_WEBGPU));

const stats = (page) => page.evaluate(() => window.moonglassBubbles.stats());
const probe = (page) => page.evaluate(() => window.moonglassBubbles.probe());

async function open(browser, scene, query) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  page.on('pageerror', (error) => said(false, `the page threw: ${error.message}`));
  await page.goto(`${root}/bubbles/?scene=${scene}&seed=4${query ? `&${query}` : ''}`);
  await page.waitForFunction(() => window.moonglassBubbles?.stats()?.drawn > 10, null, { timeout: 30000 });
  return page;
}

/** Pixels far lighter than the dark ground, with the page's own content hidden. */
async function light(page) {
  await page.evaluate(() => document.querySelectorAll('.front, .mg-backdrop-controls').forEach((one) => (one.style.visibility = 'hidden')));
  await page.waitForFunction(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(true)))));
  const png = await page.screenshot();
  await page.evaluate(() => document.querySelectorAll('.front, .mg-backdrop-controls').forEach((one) => (one.style.visibility = '')));
  return page.evaluate(async (base64) => {
    const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${base64}`)).blob());
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(bitmap, 0, 0);
    const data = ctx.getImageData(0, 0, bitmap.width, bitmap.height).data;
    let count = 0;
    for (let i = 0; i < data.length; i += 4) if (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2] > 70) count += 1;
    return count;
  }, png.toString('base64'));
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

const costs = {};
for (const run of RUNS) {
  const browser = await launch({ webgpu: true });
  try {
    for (const scene of ['snow', 'rain']) {
      const page = await open(browser, scene, run.query);
      const got = await stats(page);
      said(got.scene === scene && got.rung === run.rung, `${run.title}: the ${scene} is on ${run.rung} (${got.scene}, ${got.rung})`);
      const lit = await light(page);
      said(lit > 150, `${run.title}: the ${scene} draws, not a blank (${lit} light pixels)`);
      if (run === RUNS[0]) await pictures.look(page, `weather-${scene}`, { mask: ['.mg-backdrop-figures'] });
      let behind = 0;
      let bare = 0;
      for (let i = 0; i < 8; i += 1) {
        const now = await probe(page);
        for (const one of now.things) {
          const inside = now.clear.some((r) => one.x > r.x + 4 && one.x < r.x + r.width - 4 && one.y > r.y + 4 && one.y < r.y + r.height - 4);
          if (inside) one.veil > 0.5 ? (behind += 1) : (bare += 1);
        }
        await page.waitForTimeout(250);
      }
      said(behind > 0 && bare === 0, `${run.title}: the ${scene} passes behind the content veiled (${behind} seen behind it, ${bare} unveiled)`);
      const timed = await stats(page);
      said(timed.rate <= 32 && timed.rate >= 20, `${run.title}: the ${scene} keeps to 30 frames a second (${timed.rate}; ${timed.cpuMs.toFixed(2)} ms of script a frame)`);

      if (run === RUNS[0]) {
        const fullTarget = timed.sceneStats.target;
        await page.evaluate(() => window.moonglassBubbles.tier('flat'));
        await page.waitForFunction(() => window.moonglassBubbles.stats().state === 'off', null, { timeout: 5000 });
        const asked = await framesAsked(page, 1200);
        said(asked.asked === 0, `${scene}, flat: it is off and asks for no frame (${asked.asked} frames in 1.2 s)`);
        await page.evaluate(() => window.moonglassBubbles.tier('reduced'));
        await page.waitForFunction((full) => window.moonglassBubbles.stats().sceneStats.target < full, fullTarget, { timeout: 10000 });
        const less = await stats(page);
        said(less.fps === 24, `${scene}, reduced: fewer (${less.sceneStats.target}, ${fullTarget} at full) at 24 frames a second`);
        await page.evaluate(() => window.moonglassBubbles.tier('full'));
        await page.emulateMedia({ reducedMotion: 'reduce' });
        const gone = await page.waitForFunction(() => window.moonglassBubbles.probe().things.length === 0, null, { timeout: 5000 }).then(() => true, () => false);
        said(gone, `${scene}, reduced motion: none drawn`);
        await page.waitForFunction(() => window.moonglassBubbles.stats().still, null, { timeout: 5000 }).catch(() => {});
        const resting = await framesAsked(page, 1200);
        said(resting.asked === 0, `${scene}, reduced motion: no more frames asked for (${resting.asked} in 1.2 s)`);
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        await page.waitForFunction(() => window.moonglassBubbles.probe().things.length > 5, null, { timeout: 10000 });
        await page.evaluate(() => {
          Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
          document.dispatchEvent(new Event('visibilitychange'));
        });
        await page.waitForFunction(() => window.moonglassBubbles.stats().state === 'hidden', null, { timeout: 5000 });
        const was = (await stats(page)).drawn;
        const quiet = await framesAsked(page, 1000);
        said((await stats(page)).drawn === was && quiet.asked === 0, `${scene}, hidden: it rests and draws nothing (${quiet.asked} frames asked in 1 s)`);
      }
      await page.close();
    }

    if (run === RUNS[0]) {
      // The scene picker and Settings choose them.
      const page = await open(browser, 'bubbles', run.query);
      await page.click('#mg-backdrop-scene');
      await page.click('[role="option"]:has-text("Snow")');
      await page.waitForFunction(() => window.moonglassBubbles.stats().scene === 'snow', null, { timeout: 10000 });
      await page.keyboard.press('Control+,');
      await page.selectOption('#background', 'rain');
      const picked = await page.waitForFunction(() => window.moonglassBubbles.stats().scene === 'rain', null, { timeout: 10000 }).then(() => true, () => false);
      said(picked, 'the scene picker chooses the snow, and Settings’ Background the rain');
      await page.keyboard.press('Escape');
      await page.close();

      // A click on a flake reads it out in the targeting display.
      const snowy = await open(browser, 'snow', run.query);
      const id = await snowy.evaluate(() => window.moonglassBubbles.probe().place(200, 300, 5));
      await snowy.mouse.click(200, 300);
      const read = await snowy.waitForFunction(() => window.moonglassBubbles.inspected(), null, { timeout: 5000 }).then((handle) => handle.jsonValue(), () => null);
      said(read && read.readout?.kind === 'FLAKE', `a click on a flake reads it out (${read ? `${read.readout?.kind} · ${read.readout?.id}` : 'nothing'}, placed ${id})`);
      await snowy.close();

      // On a light ground the ink is darker.
      const lightPage = await browser.newPage({ viewport: { width: 1440, height: 860 } });
      await lightPage.goto(`${root}/bubbles/?scene=snow&seed=4&ground=${encodeURIComponent('#eceef2')}`);
      await lightPage.waitForFunction(() => window.moonglassBubbles?.stats()?.drawn > 10, null, { timeout: 30000 });
      await pictures.look(lightPage, 'weather-snow-light', { mask: ['.mg-backdrop-figures'] });
      await lightPage.close();
    }

    // What each costs on this rung, beside the flowers measured before and after it (so a machine busy with something
    // else for a while weighs on both): the script a frame, the frame budget's own figure, held to the flowers' with a
    // little room, and the page's main thread a second at rest said beside it.
    for (const scene of ['flowers', 'snow', 'rain', 'flowers2']) {
      const page = await open(browser, scene === 'flowers2' ? 'flowers' : scene, run.query);
      await page.waitForTimeout(1000);
      costs[`${run.rung} ${scene}`] = { task: await restingCost(page), cpu: (await stats(page)).cpuMs };
      await page.close();
    }
    for (const scene of ['snow', 'rain']) {
      const mine = costs[`${run.rung} ${scene}`];
      const theirs = [costs[`${run.rung} flowers`], costs[`${run.rung} flowers2`]];
      const most = Math.max(...theirs.map((one) => one.cpu));
      said(mine.cpu <= most * 1.3 + 0.1, `${run.title}: the ${scene} costs ${mine.cpu.toFixed(2)} ms of script a frame (${mine.task.toFixed(1)} ms of the main thread a second at rest), the flowers ${theirs.map((one) => `${one.cpu.toFixed(2)} (${one.task.toFixed(1)})`).join(' and ')}`);
    }
  } catch (error) {
    said(false, `${run.title}: ${error.message.split('\n')[0]}`);
  } finally {
    await browser.close();
  }
}
process.exit(end('weather'));
