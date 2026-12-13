// The flowers scene's browser check (decision 0015), on the demo's /flowers/ page, in a headless Chromium (helpers in
// src/check/browser.mjs). On each rung (WebGPU on SwiftShader, WebGL2 and the 2D canvas forced): the rung, that it
// draws petals (not a blank), that they drift round the content and never cross it, and its frame rate. On the top
// rung: flat draws nothing and asks for no frame, reduced has fewer, and reduced motion is near still; the scene can be
// picked from the bubbles page too.
//
//   node test/flowers.mjs [address] [--shots]   --shots writes docs/shots/flowers-*.png (look at them, commit them)
//   MOONGLASS_NO_WEBGPU=1 leaves the WebGPU rung out.

import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { framesAsked, launch, reporter } from '../src/check/browser.mjs';
import { baselines } from '../src/check/baseline.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const root = args.find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const shots = args.includes('--shots');
const { said, end } = reporter();
// Each shot held to its baseline, the canvas (the scene, which moves) and the knobs' running figures left out.
const pictures = baselines('flowers', said);

const RUNS = [
  { title: 'WebGPU', query: '', rung: 'webgpu', shot: 'webgpu' },
  { title: 'WebGL2 forced', query: 'gpu=webgl2', rung: 'webgl2', shot: 'webgl2' },
  { title: 'Canvas 2D forced', query: 'gpu=canvas2d', rung: 'canvas2d', shot: 'canvas2d' },
].filter((run) => !(run.rung === 'webgpu' && process.env.MOONGLASS_NO_WEBGPU));

const stats = (page) => page.evaluate(() => window.moonglassBubbles.stats());
const probe = (page) => page.evaluate(() => window.moonglassBubbles.probe());

async function open(browser, path, query) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  page.on('pageerror', (error) => said(false, `the page threw: ${error.message}`));
  await page.goto(`${root}${path}?seed=4${query ? `&${query}` : ''}`);
  await page.waitForFunction(() => window.moonglassBubbles?.stats()?.drawn > 10, null, { timeout: 30000 });
  return page;
}

/** Pixels far brighter than the ground, with the page's own content hidden. */
async function bright(page, name) {
  await page.evaluate(() => document.querySelectorAll('.front, .knobs').forEach((one) => (one.style.visibility = 'hidden')));
  await page.waitForTimeout(150);
  const png = await page.screenshot();
  await page.evaluate(() => document.querySelectorAll('.front, .knobs').forEach((one) => (one.style.visibility = '')));
  if (name) await pictures.look(page, `flowers-${name}`, { mask: ['.knobs .info'] });
  return page.evaluate(async (base64) => {
    const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${base64}`)).blob());
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(bitmap, 0, 0);
    const data = ctx.getImageData(0, 0, bitmap.width, bitmap.height).data;
    let count = 0;
    for (let i = 0; i < data.length; i += 4) if (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2] > 90) count += 1;
    return count;
  }, png.toString('base64'));
}

for (const run of RUNS) {
  const browser = await launch({ webgpu: true });
  try {
    const page = await open(browser, '/flowers/', run.query);
    const got = await stats(page);
    said(got.scene === 'flowers' && got.rung === run.rung, `${run.title}: the flowers are on ${run.rung} (${got.scene}, ${got.rung})`);
    const lit = await bright(page, run.shot);
    said(lit > 300, `${run.title}: it draws petals, not a blank (${lit} bright pixels)`);
    let worst = Infinity;
    let places = 0;
    for (let i = 0; i < 12; i += 1) {
      const now = await probe(page);
      places = now.clear.length;
      for (const one of now.things) if (one.live) worst = Math.min(worst, one.room);
      await page.waitForTimeout(250);
    }
    said(places === 4 && worst > -1, `${run.title}: the petals drift round the content and never cross it (the nearest ${worst.toFixed(1)} px from the room kept)`);
    const timed = await stats(page);
    said(timed.rate <= 32, `${run.title}: it keeps to 30 frames a second (${timed.rate}; ${timed.cpuMs.toFixed(2)} ms of script a frame)`);

    if (run === RUNS[0]) {
      const fullTarget = (await stats(page)).sceneStats.target;
      await page.evaluate(() => window.moonglassBubbles.tier('flat'));
      await page.waitForTimeout(300);
      const asked = await framesAsked(page, 1200);
      said((await stats(page)).state === 'off' && asked.asked === 0, `flat: it is off and asks for no frame (${asked.asked} frames in 1.2 s)`);
      await page.evaluate(() => window.moonglassBubbles.tier('reduced'));
      await page.waitForFunction((full) => window.moonglassBubbles.stats().sceneStats.target < full, fullTarget, { timeout: 10000 });
      const less = await stats(page);
      said(less.sceneStats.target < fullTarget && less.fps === 24, `reduced: fewer petals (${less.sceneStats.target}, ${fullTarget} at full) at 24 frames a second`);
      await page.evaluate(() => window.moonglassBubbles.tier('full'));
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.waitForTimeout(600);
      const was = await probe(page);
      await page.waitForTimeout(2000);
      const now = await probe(page);
      const moved = Math.max(0, ...now.things.filter((one) => was.things.some((other) => other.id === one.id)).map((one) => { const other = was.things.find((b) => b.id === one.id); return Math.hypot(one.x - other.x, one.y - other.y); }));
      said(moved < 3, `reduced motion: near still (${moved.toFixed(2)} px at most in 2 s)`);
      await page.close();

      // The bubbles page picks the flowers too.
      const picked = await open(browser, '/bubbles/', '');
      await picked.selectOption('#scene', 'flowers');
      await picked.waitForFunction(() => window.moonglassBubbles.stats().scene === 'flowers', null, { timeout: 10000 });
      await picked.selectOption('#palette', 'autumn');
      await picked.waitForTimeout(1500);
      said((await stats(picked)).scene === 'flowers', 'the bubbles page’s scene picker switches to the flowers');
      await bright(picked, 'autumn');
      await picked.close();
    } else await page.close();
  } catch (error) {
    said(false, `${run.title}: ${error.message.split('\n')[0]}`);
  } finally {
    await browser.close();
  }
}
process.exit(end('flowers'));
