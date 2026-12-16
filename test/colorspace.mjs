// A GPU surface's colour space (moonglass-174), on the demo's Effects view, whose surface asks for the screen's: on a
// screen made display-p3 (`--force-color-profile=display-p3-d65`) the canvas is display-p3 on WebGPU, WebGL2 and the 2D
// canvas, each as its own context says it (WebGPU's configuration, WebGL2's `drawingBufferColorSpace`, the 2D context's
// attributes); on a plain screen it is sRGB on each, as every canvas was before.
//
//   node test/colorspace.mjs [address]     the address defaults to http://127.0.0.1:7791 (./serve first)
//   MOONGLASS_NO_WEBGPU=1 leaves the WebGPU rung out, for a browser that cannot offer it.

import { launch, reporter, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const RUNGS = [
  { rung: 'webgpu', query: '' },
  { rung: 'webgl2', query: '?gpu=webgl2' },
  { rung: 'canvas2d', query: '?gpu=canvas2d' },
].filter((one) => !(one.rung === 'webgpu' && process.env.MOONGLASS_NO_WEBGPU));

for (const wide of [true, false]) {
  const browser = await launch({ webgpu: true, args: wide ? ['--force-color-profile=display-p3-d65'] : [] });
  const screen = wide ? 'a display-p3 screen' : 'a plain screen';
  try {
    for (const { rung, query } of RUNGS) {
      const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await page.goto(address + query);
      await waitForBadge(page, '.line-badge');
      await page.click('[role="tab"]:has-text("Effects")');
      await waitForBadge(page, '.mg-gpu-badge');
      const got = await page.evaluate(() => window.moonglassDemo.effects.info());
      // What the canvas's own context says, read apart from what the device says.
      const own = await page.evaluate((rung) => {
        const canvas = document.querySelector('canvas.mg-gpu-canvas');
        if (rung === 'webgpu') return canvas.getContext('webgpu')?.getConfiguration?.()?.colorSpace ?? 'unsaid';
        if (rung === 'webgl2') return canvas.getContext('webgl2')?.drawingBufferColorSpace ?? 'unsaid';
        return canvas.getContext('2d')?.getContextAttributes?.().colorSpace ?? 'unsaid';
      }, rung);
      const gamut = await page.evaluate(() => matchMedia('(color-gamut: p3)').matches);
      const want = wide ? 'display-p3' : 'srgb';
      said(got?.rung === rung && gamut === wide, `${screen}: the surface is on ${got?.rung}, the screen saying p3 ${gamut}`);
      said(got?.colorSpace === want && (own === want || own === 'unsaid'), `${screen}, ${rung}: the canvas is ${got?.colorSpace} as the device says, ${own} as its context says`);
      said(errors.length === 0, `${screen}, ${rung}: no page errors (${errors.join('; ') || 'none'})`);
      await page.close();
    }
  } catch (error) {
    said(false, `${screen}: ${error.message.split('\n')[0]}`);
  } finally {
    await browser.close();
  }
}
process.exit(end('colorspace'));
