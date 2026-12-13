// The backdrop taken down and put up again (decision 0045), on the bubbles demo (`dist/bubbles/`), on every rung:
// WebGPU (offered with WEBGPU_FLAGS, on SwiftShader here), WebGL2 and the 2D canvas (forced). Each time it must be
// drawing again within a second: frames drawn going up, and the bubbles moving.
//
// - put up again three times (Background none, then bubbles);
// - calm motion on and off, and the flat tier and back;
// - put up again from inside the Settings dialog (Ctrl+,), the keyboard in it;
// - on WebGPU, as a real GPU may: every device had after the first lost at once, and a device that cannot build
//   the scene: the layer takes the rung below rather than asking for the same again and again, or drawing nothing;
// - put up while the page says it has no focus and no `focus` ever comes (an embedded view): it rests a moment later
//   (`?restafter=300`), and a key pressed on the page wakes it.
//
//   node test/remount.mjs [address]   the address defaults to http://127.0.0.1:7791 (./serve first)
//   MOONGLASS_NO_WEBGPU=1 leaves the WebGPU rung out, for a browser that cannot offer it.

import { launch, reporter } from '../src/check/browser.mjs';

const address = (process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791') + '/bubbles/';
const { said, end } = reporter();
const RUNGS = [
  { title: 'WebGPU', query: '', rung: 'webgpu' },
  { title: 'WebGL2', query: '&gpu=webgl2', rung: 'webgl2' },
  { title: 'Canvas 2D', query: '&gpu=canvas2d', rung: 'canvas2d' },
].filter((run) => !(run.rung === 'webgpu' && process.env.MOONGLASS_NO_WEBGPU));

const browser = await launch({ webgpu: true });
try {
  for (const run of RUNGS) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(`${address}?seed=5&restafter=60000${run.query}`);
    await page.waitForFunction(() => window.moonglassBubbles?.stats()?.drawn > 10, null, { timeout: 30000 });

    /** Whether, within a second, it draws again and its bubbles move; with what it says of itself. */
    const drawing = async (rung = run.rung) => {
      const began = Date.now();
      const up = await page
        .waitForFunction(
          (rung) => {
            const now = window.moonglassBubbles.stats();
            return now && now.state === 'running' && now.rung === rung && now.drawn >= 4 && (now.sceneStats?.things ?? 0) > 0;
          },
          rung,
          { timeout: 1000, polling: 16 },
        )
        .then(
          () => true,
          () => false,
        );
      const at = () => page.evaluate(() => Object.fromEntries((window.moonglassBubbles.probe()?.bubbles ?? []).map((one) => [one.id, [one.x, one.y]])));
      const before = await at();
      const drawn = (await page.evaluate(() => window.moonglassBubbles.stats()))?.drawn ?? 0;
      await page.waitForTimeout(250);
      const after = await at();
      const moved = Object.keys(before).some((id) => after[id] && Math.hypot(after[id][0] - before[id][0], after[id][1] - before[id][1]) > 0.05);
      const now = await page.evaluate(() => window.moonglassBubbles.stats());
      return { ok: up && moved && now.drawn > drawn, ms: Date.now() - began, rung: now?.rung, state: now?.state, drawn: now?.drawn, why: `${up ? 'up' : 'not up'}, ${moved ? 'moving' : 'still'}, ${now.drawn - drawn} more drawn, ${Object.keys(before).length} bubbles` };
    };
    const background = async (select, value) => {
      await page.selectOption(select, value);
      await page.waitForTimeout(value === 'none' ? 120 : 0);
    };

    for (let time = 1; time <= 3; time += 1) {
      await background('#scene', 'none');
      const gone = await page.evaluate(() => document.querySelectorAll('canvas.mg-backdrop-layer').length);
      await background('#scene', 'bubbles');
      const now = await drawing();
      said(gone === 0 && now.ok, `${run.title}: put up again (${time} of 3), drawing within a second (${now.state} on ${now.rung}, ${now.drawn} frames)`);
    }

    await page.keyboard.press('Control+,');
    await page.waitForSelector('#background');
    await page.click('#calm');
    await page.waitForTimeout(150);
    await page.click('#calm');
    const calm = await drawing();
    await page.evaluate(() => window.moonglassBubbles.tier('flat'));
    await page.waitForTimeout(150);
    const off = await page.evaluate(() => window.moonglassBubbles.stats().state);
    await page.evaluate(() => window.moonglassBubbles.tier('full'));
    const flat = await drawing();
    said(calm.ok && off === 'off' && flat.ok, `${run.title}: calm motion on and off, and the flat tier (${off}) and back, drawing again each time`);

    await page.focus('#background');
    await background('#background', 'none');
    await background('#background', 'bubbles');
    const inDialog = await drawing();
    const focused = await page.evaluate(() => document.activeElement?.id);
    said(inDialog.ok && focused === 'background', `${run.title}: put up again from inside the Settings dialog, the keyboard in it (${inDialog.state} on ${inDialog.rung} in ${inDialog.ms} ms, ${inDialog.drawn} frames; the keyboard in #${focused}; ${inDialog.why})`);
    await page.keyboard.press('Escape');
    said(errors.length === 0, `${run.title}: no page errors (${errors.join('; ') || 'none'})`);
    await page.close();
  }

  if (RUNGS.some((run) => run.rung === 'webgpu')) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await page.goto(`${address}?seed=5&restafter=60000`);
    await page.waitForFunction(() => window.moonglassBubbles?.stats()?.rung === 'webgpu' && window.moonglassBubbles.stats().drawn > 10, null, { timeout: 30000 });
    const remount = async () => {
      await page.selectOption('#scene', 'none');
      await page.waitForTimeout(120);
      await page.selectOption('#scene', 'bubbles');
    };
    const up = (rung) =>
      page
        .waitForFunction((rung) => window.moonglassBubbles.stats()?.state === 'running' && window.moonglassBubbles.stats().rung === rung && window.moonglassBubbles.stats().drawn >= 4, rung, { timeout: 1000, polling: 16 })
        .then(
          () => true,
          () => false,
        );

    // Every device had from now on is lost at once, as a real GPU may lose one had just after another was let go.
    await page.evaluate(() => {
      const request = GPUAdapter.prototype.requestDevice;
      window.restoreDevices = () => (GPUAdapter.prototype.requestDevice = request);
      GPUAdapter.prototype.requestDevice = async function (...asked) {
        const device = await request.apply(this, asked);
        setTimeout(() => device.destroy(), 30);
        return device;
      };
    });
    await remount();
    const lost = await up('webgl2');
    const lostSaid = await page.evaluate(() => window.moonglassBubbles.stats());
    said(lost, `WebGPU lost at once as it is put up again: the rung below is taken and drawn within a second (${lostSaid.state} on ${lostSaid.rung})`);
    await page.evaluate(() => window.restoreDevices());

    // A device that cannot build the scene.
    await page.evaluate(() => {
      const make = GPUDevice.prototype.createRenderPipeline;
      window.restorePipelines = () => (GPUDevice.prototype.createRenderPipeline = make);
      GPUDevice.prototype.createRenderPipeline = () => {
        throw new Error('A pipeline could not be made (made to fail by the check).');
      };
    });
    await remount();
    const built = await up('webgl2');
    const builtSaid = await page.evaluate(() => window.moonglassBubbles.stats());
    said(built, `a WebGPU device that cannot build the scene: the rung below is taken and drawn within a second (${builtSaid.state} on ${builtSaid.rung})`);
    await page.evaluate(() => window.restorePipelines());
    await page.close();
  }

  // Put up while the page says it has no focus, and no `focus` ever comes: it rests, and a key pressed wakes it.
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto(`${address}?seed=5&restafter=300&gpu=webgl2`);
  await page.waitForFunction(() => window.moonglassBubbles?.stats()?.drawn > 10, null, { timeout: 30000 });
  await page.evaluate(() => (document.hasFocus = () => false));
  await page.selectOption('#scene', 'none');
  await page.waitForTimeout(120);
  await page.selectOption('#scene', 'bubbles');
  const rested = await page
    .waitForFunction(() => window.moonglassBubbles.stats()?.state === 'away', null, { timeout: 3000, polling: 50 })
    .then(
      () => true,
      () => false,
    );
  await page.keyboard.press('Shift');
  const woke = await page
    .waitForFunction(() => window.moonglassBubbles.stats()?.state === 'running', null, { timeout: 1000, polling: 16 })
    .then(
      () => true,
      () => false,
    );
  said(rested && woke, `put up with no focus said and none coming, it rests (${rested ? 'away' : 'never'}), and a key pressed on the page wakes it within a second (${woke ? 'running' : 'still resting'})`);
  await page.close();
} finally {
  await browser.close();
}
process.exit(end('remount'));
