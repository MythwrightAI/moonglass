// The GPU primitives' browser check (decision 0008), on the demo's Effects view, in a headless Chromium (helpers in
// src/check/browser.mjs). On each rung, WebGPU (offered with --enable-unsafe-webgpu, on SwiftShader here), WebGL2
// (the same browser without the flag) and the 2D canvas and WebGL2 forced in the address (?gpu=):
//
// - the rung acquired, the reason it gives, the badge's line (`WebGL2 · reduced`), and the tier the rung allows;
// - every row of the example's one table of pixel expectations (examples/effects/expect.ts), the chain run and read
//   back, so a WGSL, GLSL or 2D form that drifts from the others fails on its rung;
// - the view draws only when asked: with the line paused nothing asks for a frame, and frames for the line running
//   draw nothing of the still Effects view;
// - on WebGL2, the context lost and restored: the loss is told, the device acquired again on the same canvas, the
//   chain built again, and its pixels still held to the table.
//
//   node test/effects.mjs [address]     the address defaults to http://127.0.0.1:7791 (./serve first)
//   MOONGLASS_NO_WEBGPU=1 leaves the WebGPU rung out, for a browser that cannot offer it.

import { framesAsked, launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';
import { EXPECTATIONS } from '../examples/effects/expect.ts';
import { ownPage } from './ownpage.mjs';
import { wholeUnderBar } from './underbar.mjs';

const address = await ownPage();
const { said, end } = reporter();

const RUNS = [
  { title: 'WebGPU', webgpu: true, query: '', rung: 'webgpu', reason: /^WebGPU, the top rung$/ },
  { title: 'WebGL2, WebGPU not offered', webgpu: false, query: '', rung: 'webgl2', reason: /^WebGL2, since WebGPU: (WebGPU offered no adapter|this browser offers no WebGPU)/, lose: true },
  { title: 'WebGL2 forced', webgpu: true, query: '?gpu=webgl2', rung: 'webgl2', reason: /^WebGL2, asked for in the address \(\?gpu=webgl2\)$/ },
  { title: 'Canvas 2D forced', webgpu: true, query: '?gpu=canvas2d', rung: 'canvas2d', reason: /^Canvas 2D, asked for in the address \(\?gpu=canvas2d\)$/ },
].filter((run) => !(run.rung === 'webgpu' && process.env.MOONGLASS_NO_WEBGPU));

const NAMES = { webgpu: 'WebGPU', webgl2: 'WebGL2', canvas2d: 'Canvas 2D' };

async function table(page, title) {
  const source = await page.evaluate(() => window.moonglassDemo.effects.source());
  for (const row of EXPECTATIONS) {
    const out = await page.evaluate(([params, tier]) => window.moonglassDemo.effects.render(params, tier), [row.params, row.tier]);
    const verdict = row.check(source, out);
    said(verdict.ok, `${title}: ${row.name} (${verdict.said})`);
  }
}

const info = (page) => page.evaluate(() => window.moonglassDemo.effects.info());

for (const run of RUNS) {
  const browser = await launch({ webgpu: run.webgpu });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
    page.on('pageerror', (error) => said(false, `${run.title}: the page threw: ${error.message}`));
    await page.goto(address + run.query);
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await waitForBadge(page, '.line-badge');
    await page.click('[role="tab"]:has-text("Effects")');
    const badge = await waitForBadge(page, '.mg-gpu-badge');
    const got = await info(page);
    said(got?.rung === run.rung, `${run.title}: the device is on ${run.rung} (${got?.rung}${got?.lost ? `: ${got.lost}` : ""})`);
    said(run.reason.test(got?.reason ?? ''), `${run.title}: it says why: "${got?.reason}"`);
    said(badge === `${NAMES[run.rung]} · ${got.tier}`, `${run.title}: the badge says the rung and the tier ("${badge}")`);
    // On auto, the rung caps the tier: the 2D canvas draws flat, WebGL2 at most reduced.
    const most = { webgpu: ['full', 'reduced'], webgl2: ['reduced'], canvas2d: ['flat'] }[run.rung];
    said(most.includes(got.tier), `${run.title}: on auto the tier is one the rung allows (${got.tier})`);
    if (run.rung === 'canvas2d') said(got.cannot.length >= 2, `${run.title}: it says what it cannot do (${got.cannot.length} sentences)`);
    else said(got.cannot.length === 0, `${run.title}: a GPU rung has nothing of the shared surface it cannot do`);

    await table(page, run.title);

    // At rest: the line paused, nothing asks for a frame; the line running draws nothing of the still Effects view.
    await page.keyboard.press('p');
    await page.waitForTimeout(500);
    const still = await framesAsked(page, 1200);
    said(still.asked === 0, `${run.title}: with the line paused and nothing changed, no frame is asked for (${still.asked} in 1.2 s)`);
    // Under an app's own solid bar (moonglass-398), the rest of the surface at rest is whole. In the browser launched
    // with no flag alone: the WebGPU flags hide what was left undrawn.
    if (run.rung === 'webgl2' && !run.webgpu) await wholeUnderBar(page, said, run.title, page.locator('.mg-gpu-canvas'));
    const before = (await info(page)).draws;
    await page.keyboard.press('p');
    const running = await framesAsked(page, 1000);
    const after = (await info(page)).draws;
    said(running.asked > 3 && after === before, `${run.title}: frames for the running line (${running.asked}) draw the still Effects view ${after - before} times`);
    await page.keyboard.press('p');

    if (run.lose) {
      const builds = (await info(page)).builds;
      await page.evaluate(() => window.moonglassDemo.effects.lose());
      await page.waitForFunction(() => window.moonglassDemo.effects.info()?.rung === 'lost', null, { timeout: 10000 });
      const lost = await info(page);
      said(/WebGL2 context was lost/.test(lost.lost), `${run.title}: a lost context is told ("${lost.lost}")`);
      await page.evaluate(() => window.moonglassDemo.effects.restore());
      await page.waitForFunction((n) => window.moonglassDemo.effects.info()?.builds > n, builds, { timeout: 20000 });
      const again = await info(page);
      said(again.rung === 'webgl2', `${run.title}: once restored, the device is acquired again on the same canvas and the chain built again (${again.rung}, build ${again.builds})`);
      const identity = EXPECTATIONS[0];
      const source = await page.evaluate(() => window.moonglassDemo.effects.source());
      const out = await page.evaluate(([params, tier]) => window.moonglassDemo.effects.render(params, tier), [identity.params, identity.tier]);
      const verdict = identity.check(source, out);
      said(verdict.ok, `${run.title}: after the loss, ${identity.name} (${verdict.said})`);
    }

    if (run === RUNS[0]) {
      const missing = await unreachable(page);
      said(missing.length === 0, `every command has keys or is palette-only${missing.length ? `: ${missing.join(', ')}` : ''}`);
    }
  } catch (error) {
    said(false, `${run.title}: ${error.message.split('\n')[0]}`);
  } finally {
    await browser.close();
  }
}
process.exit(end('effects'));
