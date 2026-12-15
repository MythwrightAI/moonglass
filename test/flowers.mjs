// The flowers scene's browser check (decisions 0015, 0166), on the demo's /flowers/ page, in a headless Chromium (helpers
// in src/check/browser.mjs). On each rung (WebGPU on SwiftShader, WebGL2 and the 2D canvas forced): the rung, that it
// draws petals (not a blank), that the near ones drift round the content and never cross it while the rest pass behind
// it veiled, and its frame rate. On the top rung: over 30 s at 1440 by 900 no band round the question or the composer
// holds more than twice the average density of petals, and some pass behind the content veiled; flat draws nothing and
// asks for no frame, reduced has fewer, and reduced motion takes them away; the scene can be picked from the bubbles
// page too.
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
// Each shot held to its baseline, the canvas (the scene, which moves) and the controls' running figures left out.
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
  await page.evaluate(() => document.querySelectorAll('.front, .mg-backdrop-controls').forEach((one) => (one.style.visibility = 'hidden')));
  await page.waitForTimeout(150);
  const png = await page.screenshot();
  await page.evaluate(() => document.querySelectorAll('.front, .mg-backdrop-controls').forEach((one) => (one.style.visibility = '')));
  if (name) await pictures.look(page, `flowers-${name}`, { mask: ['.mg-backdrop-figures'] });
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
    let veiled = 0;
    let unveiled = 0;
    for (let i = 0; i < 12; i += 1) {
      const now = await probe(page);
      places = now.clear.length;
      for (const one of now.things) {
        if (!one.live) continue;
        if (one.near) worst = Math.min(worst, one.room);
        // Well inside a place (the room is the edge's distance less the margin, 18, and its size).
        else if (one.room + 18 + one.size < -one.size * 2) one.veil > 0.9 ? (veiled += 1) : (unveiled += 1);
      }
      await page.waitForTimeout(250);
    }
    said(places === 4 && worst > -1 && unveiled === 0, `${run.title}: the near petals drift round the ${places} places of content and never cross them (the nearest ${worst.toFixed(1)} px from the room kept), the rest pass behind it veiled (${veiled} seen inside it, ${unveiled} unveiled)`);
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
      const gone = await page.waitForFunction(() => window.moonglassBubbles.probe().things.length === 0, null, { timeout: 5000 }).then(() => true, () => false);
      const left = (await probe(page)).things.length;
      said(gone && left === 0, `reduced motion: no petal is drawn (${left} left)`);
      await page.waitForFunction(() => window.moonglassBubbles.stats().still, null, { timeout: 5000 }).catch(() => {});
      const before = (await stats(page)).drawn;
      const resting = await framesAsked(page, 1200);
      const after = (await stats(page)).drawn;
      said(after === before && resting.asked === 0, `reduced motion: its ground drawn, it draws and asks for no more frames (${after - before} drawn, ${resting.asked} asked for in 1.2 s)`);
      await page.setViewportSize({ width: 1300, height: 800 });
      const again = await page.waitForFunction((was) => window.moonglassBubbles.stats().drawn > was, after, { timeout: 5000 }).then(() => true, () => false);
      said(again, 'reduced motion: the window made another size, its ground is drawn again');
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      const back = await page.waitForFunction(() => window.moonglassBubbles.probe().things.length > 3, null, { timeout: 15000 }).then(() => true, () => false);
      said(back, 'motion wanted again, the petals fall again');
      await page.close();

      // Over 30 s at 1440 by 900: no band round the question or the composer holds more than twice the average density.
      const wide = await browser.newPage({ viewport: { width: 1440, height: 900 } });
      wide.on('pageerror', (error) => said(false, `the page threw: ${error.message}`));
      await wide.goto(`${root}/flowers/?seed=4${run.query ? `&${run.query}` : ''}`);
      await wide.waitForFunction(() => window.moonglassBubbles?.stats()?.drawn > 10, null, { timeout: 30000 });
      const boxes = await wide.evaluate(() => ['.front h1', '.front .mg-composer'].map((one) => {
        const r = document.querySelector(one).getBoundingClientRect();
        return { x: r.left, y: r.top, width: r.width, height: r.height };
      }));
      const band = 90;
      const inRing = (box, x, y) => x >= box.x - band && x < box.x + box.width + band && y >= box.y - band && y < box.y + box.height + band && !(x >= box.x && x < box.x + box.width && y >= box.y && y < box.y + box.height);
      const ringArea = (box) => (box.width + 2 * band) * (box.height + 2 * band) - box.width * box.height;
      const counts = [0, 0];
      let all = 0;
      let behind = 0;
      const began = Date.now();
      while (Date.now() - began < 30000) {
        const now = await probe(wide);
        for (const one of now.things) {
          if (!one.live || one.x < 0 || one.x > 1440 || one.y < 0 || one.y > 900) continue;
          all += 1;
          boxes.forEach((box, i) => inRing(box, one.x, one.y) && (counts[i] += 1));
          if (!one.near && one.veil > 0.9) behind += 1;
        }
        await wide.waitForTimeout(500);
      }
      const average = all / (1440 * 900);
      const ratios = boxes.map((box, i) => counts[i] / ringArea(box) / average);
      said(ratios.every((one) => one <= 2), `over 30 s, the band round the question holds ${ratios[0].toFixed(2)} and round the composer ${ratios[1].toFixed(2)} times the average density of petals`);
      said(behind > 0, `over 30 s, petals pass behind the content veiled (${behind} seen)`);
      await wide.close();

      // The bubbles page picks the flowers too.
      const picked = await open(browser, '/bubbles/', '');
      await picked.click('#mg-backdrop-scene');
      await picked.click('[role="option"]:has-text("Flowers")');
      await picked.waitForFunction(() => window.moonglassBubbles.stats().scene === 'flowers', null, { timeout: 10000 });
      await picked.click('#mg-backdrop-palette');
      await picked.click('[role="option"]:has-text("Autumn")');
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
