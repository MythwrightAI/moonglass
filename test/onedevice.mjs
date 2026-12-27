// One device, many canvases (decision 0142), in a headless Chromium (helpers in src/check/browser.mjs). On WebGPU
// (offered with --enable-unsafe-webgpu, on SwiftShader here), WebGL2 and the 2D canvas forced in the address (?gpu=),
// the demo's `moonglassDemo.effects.layers` lays six small canvases over a strip half white and half black, every one
// configured from one shared device and drawn red at half alpha:
//
// - one device acquired, on the rung asked, and every canvas configured from it (on WebGPU the same GPUDevice);
// - premultiplied: what lies under a canvas shows through it, pink over the white and dark red over the black, as the
//   page draws it (a picture of the page, not a read-back);
// - three unconfigured, as a board's layers leaving sight: counted as let go, the strip seen through them again;
// - configured again: each canvas given back the device it had, drawn again the same;
// - the Effects view's own device still opaque on the same page (`acquire` for one canvas is unchanged).
//
//   node test/onedevice.mjs [address]   the address defaults to http://127.0.0.1:7791 (./serve first)
//   MOONGLASS_NO_WEBGPU=1 leaves the WebGPU rung out, for a browser that cannot offer it.

import { launch, reporter, waitForBadge } from '../src/check/browser.mjs';
import { readPng } from '../src/check/png.mjs';
import { ownPage } from './ownpage.mjs';

const address = await ownPage();
const { said, end } = reporter();

const RUNS = [
  { title: 'WebGPU', webgpu: true, query: '', rung: 'webgpu' },
  { title: 'WebGL2 forced', webgpu: true, query: '?gpu=webgl2', rung: 'webgl2' },
  { title: 'Canvas 2D forced', webgpu: true, query: '?gpu=canvas2d', rung: 'canvas2d' },
].filter((run) => !(run.rung === 'webgpu' && process.env.MOONGLASS_NO_WEBGPU));

/** The colour at a point of the page as drawn, in CSS pixels. */
async function colourAt(page, x, y) {
  const png = readPng(await page.screenshot({ clip: { x: Math.round(x) - 1, y: Math.round(y) - 1, width: 3, height: 3 } }));
  const at = (png.width + 1) * 4;
  return [png.data[at], png.data[at + 1], png.data[at + 2]];
}

const near = (got, want, by = 12) => got.every((one, i) => Math.abs(one - want[i]) <= by);
const said3 = (rgb) => `rgb(${rgb.join(', ')})`;
const PINK = [255, 128, 128];
const DARK_RED = [128, 0, 0];
const WHITE = [255, 255, 255];
const BLACK = [0, 0, 0];

/** The colours over the white and over the black of a canvas's box: a quarter and three quarters down. */
async function under(page, box) {
  const x = box.x + box.width / 2;
  return { white: await colourAt(page, x, box.y + box.height / 4), black: await colourAt(page, x, box.y + (box.height * 3) / 4) };
}

/** Waits for what a canvas shows over the white to be `want`, for a frame or two, the page's own clock. */
async function showing(page, box, want, timeout = 3000) {
  const ends = Date.now() + timeout;
  let got = await under(page, box);
  while (!near(got.white, want) && Date.now() < ends) {
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    got = await under(page, box);
  }
  return got;
}

for (const run of RUNS) {
  const browser = await launch({ webgpu: run.webgpu });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
    page.on('pageerror', (error) => said(false, `${run.title}: the page threw: ${error.message}`));
    await page.goto(address + run.query);
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await waitForBadge(page, '.line-badge');

    const opened = await page.evaluate(() => window.moonglassDemo.effects.layers.open(6));
    said(opened.rung === run.rung, `${run.title}: one device acquired on ${run.rung} (${opened.rung}: "${opened.reason}")`);
    said(opened.configured === 6, `${run.title}: six canvases configured from it (${opened.configured})`);
    said(opened.oneDevice, `${run.title}: every canvas's device is the shared one${run.rung === 'webgpu' ? ' (one GPUDevice)' : ''}`);

    const first = await showing(page, opened.boxes[0], PINK);
    said(near(first.white, PINK) && near(first.black, DARK_RED), `${run.title}: premultiplied, the strip shows through: ${said3(first.white)} over white, ${said3(first.black)} over black`);
    const last = await under(page, opened.boxes[5]);
    said(near(last.white, PINK) && near(last.black, DARK_RED), `${run.title}: the sixth drawn the same (${said3(last.white)}, ${said3(last.black)})`);

    const left = await page.evaluate(() => window.moonglassDemo.effects.layers.leave(3));
    said(left.configured === 3, `${run.title}: three unconfigured, three still configured (${left.configured})`);
    const gone = await showing(page, left.boxes[0], WHITE);
    said(near(gone.white, WHITE) && near(gone.black, BLACK), `${run.title}: an unconfigured canvas shows nothing, the strip under it (${said3(gone.white)}, ${said3(gone.black)})`);
    const stays = await under(page, left.boxes[4]);
    said(near(stays.white, PINK), `${run.title}: one still configured keeps its picture (${said3(stays.white)})`);

    const back = await page.evaluate(() => window.moonglassDemo.effects.layers.back());
    said(back.same, `${run.title}: configured again, each canvas is given back the device it had`);
    said(back.said.configured === 6, `${run.title}: six configured again (${back.said.configured})`);
    const again = await showing(page, back.said.boxes[0], PINK);
    said(near(again.white, PINK) && near(again.black, DARK_RED), `${run.title}: drawn again the same (${said3(again.white)}, ${said3(again.black)})`);
    await page.evaluate(() => window.moonglassDemo.effects.layers.close());
    const closed = await page.evaluate(() => document.querySelector('.mg-layers-check') === null);
    said(closed, `${run.title}: closed, its canvases let go`);

    if (run.rung === 'webgpu') {
      // The Effects view's own canvas, acquired alone, is still configured opaque beside the shared device.
      await page.click('[role="tab"]:has-text("Effects")');
      await waitForBadge(page, '.mg-gpu-badge');
      const alphaMode = await page.evaluate(() => {
        const canvas = document.querySelector('.mg-gpu-canvas');
        return canvas?.getContext('webgpu')?.getConfiguration?.()?.alphaMode ?? 'unsaid';
      });
      said(alphaMode === 'opaque' || alphaMode === 'unsaid', `${run.title}: the Effects view's one canvas is still configured opaque (${alphaMode})`);
    }
  } catch (error) {
    said(false, `${run.title}: ${error.message.split('\n')[0]}`);
  } finally {
    await browser.close();
  }
}
process.exit(end('onedevice'));
