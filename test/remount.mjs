// The backdrop taken down and put up again (decision 0045), on the bubbles demo (`dist/bubbles/`), on every rung:
// WebGPU (offered with WEBGPU_FLAGS, on SwiftShader here), WebGL2 and the 2D canvas (forced). Each time it must be
// drawing again, held to its own frames (decision 0051): its device had within a second, then a frame drawn in every
// frame of the page one was due unless the GPU still had two of its frames, four drawn, and the bubbles moving.
//
// - put up again three times (Background none, then bubbles);
// - calm motion on and off, and the flat tier and back;
// - put up again from inside the Settings dialog (Ctrl+,), the keyboard in it, the GPU given no frame while two of
//   the layer's are still on it (decision 0051);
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
    // What the layer says of itself in each frame of the page, kept for ten seconds; and when it was last put up (a
    // background chosen, the tier or calm motion changed).
    await page.addInitScript(() => {
      const kept = (window.layerFrames = []);
      const look = (t) => {
        const now = window.moonglassBubbles?.stats?.();
        if (now) kept.push({ t, state: now.state, rung: now.rung, drawn: now.drawn, waited: now.waited, fps: now.fps });
        while (kept.length && t - kept[0].t > 10000) kept.shift();
        requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
      document.addEventListener('change', () => (window.putUpAt = performance.now()), true);
    });
    await page.goto(`${address}?seed=5&restafter=60000${run.query}`);
    await page.waitForFunction(() => window.moonglassBubbles?.stats()?.drawn > 10, null, { timeout: 30000 });

    /**
     * Whether it draws again, held to its own frames (decision 0051): its device had within a second of being put up;
     * from then on, in every frame of the page that a frame of its own was due, it drew one or was held because the
     * GPU had not finished the two before; four drawn (within five seconds at most, or it is said to hang), and its
     * bubbles moving. How long the GPU takes over its frames is the machine's, not the layer's: three browsers on one
     * software GPU took over a second to finish a new context's first two frames, the layer asking for each in time.
     */
    const drawing = async (rung = run.rung) => {
      const from = await page.evaluate(() => window.putUpAt);
      const up = await page
        .waitForFunction(
          (rung) => {
            const now = window.moonglassBubbles.stats();
            return now && now.state === 'running' && now.rung === rung && now.drawn >= 4 && (now.sceneStats?.things ?? 0) > 0;
          },
          rung,
          { timeout: 5000, polling: 16 },
        )
        .then(
          () => true,
          () => false,
        );
      const at = () => page.evaluate(() => Object.fromEntries((window.moonglassBubbles.probe()?.bubbles ?? []).map((one) => [one.id, [one.x, one.y]])));
      const before = await at();
      const drawn = (await page.evaluate(() => window.moonglassBubbles.stats()))?.drawn ?? 0;
      // Moving, seen over frames it drew (decision 0050): at least a quarter of a second and three frames of its own on,
      // however far apart a loaded machine puts them; a fixed 250 ms could hold no frame of it at all.
      const since = await page.evaluate(() => performance.now());
      await page.waitForFunction(([drawn, since]) => (window.moonglassBubbles.stats()?.drawn ?? 0) >= drawn + 3 && performance.now() - since >= 250, [drawn, since], { timeout: 5000, polling: 16 }).catch(() => {});
      const after = await at();
      const moved = Object.keys(before).some((id) => after[id] && Math.hypot(after[id][0] - before[id][0], after[id][1] - before[id][1]) > 0.05);
      const now = await page.evaluate(() => window.moonglassBubbles.stats());
      // The page's frames since it was put up, as the layer said of itself in each.
      const frames = await page.evaluate((from) => window.layerFrames.filter((one) => one.t >= from), from);
      const had = frames.findIndex((one) => one.state === 'running' && one.rung === rung);
      let idle = 0;
      let held = 0;
      let lastDrawn = frames[had]?.t ?? 0;
      let fourth = null;
      for (let i = had + 1; had >= 0 && i < frames.length; i += 1) {
        const [was, one] = [frames[i - 1], frames[i]];
        if (one.drawn > was.drawn) lastDrawn = one.t;
        else if (one.waited > was.waited) held += 1;
        else if (was.t - lastDrawn >= 1000 / was.fps + 34) idle += 1;
        if (one.drawn >= 4) {
          fourth = one.t;
          break;
        }
      }
      const hadIn = had >= 0 ? Math.round(frames[had].t - from) : null;
      const ok = up && moved && now.drawn > drawn && hadIn !== null && hadIn <= 1000 && idle === 0;
      return {
        ok,
        rung: now?.rung,
        state: now?.state,
        drawn: now?.drawn,
        why: `its device had in ${hadIn ?? 'never'} ms, four frames drawn ${fourth === null ? 'never' : `in ${Math.round(fourth - from)} ms`}, ${held} frames held for the GPU, ${idle} due and not drawn; ${moved ? 'moving' : 'still'}, ${Object.keys(before).length} bubbles`,
      };
    };
    // Background none: waited for until the layer has gone (decision 0050), a second at most, rather than a fixed while
    // a loaded machine may outlast.
    const background = async (select, value) => {
      if (select) await page.selectOption(select, value);
      else await page.evaluate((name) => ((window.putUpAt = performance.now()), window.moonglassBubbles.scene(name)), value);
      if (value === 'none') await page.waitForFunction(() => document.querySelectorAll('canvas.mg-backdrop-layer').length === 0, null, { timeout: 1000, polling: 16 }).catch(() => {});
    };

    for (let time = 1; time <= 3; time += 1) {
      await background(null, 'none');
      const gone = await page.evaluate(() => document.querySelectorAll('canvas.mg-backdrop-layer').length);
      await background(null, 'bubbles');
      const now = await drawing();
      said(gone === 0 && now.ok, `${run.title}: put up again (${time} of 3), drawing again (${now.state} on ${now.rung}: ${now.why})`);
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
    await page.evaluate(() => (window.moonglassBubbles.tier('full'), (window.putUpAt = performance.now())));
    const flat = await drawing();
    said(calm.ok && off === 'off' && flat.ok, `${run.title}: calm motion on and off, and the flat tier (${off}) and back, drawing again each time (calm: ${calm.why}; flat: ${flat.why})`);

    // What the layer gives the GPU is watched every frame from here: never more than two frames it has not finished.
    await page.evaluate(() => {
      window.mostInFlight = 0;
      const look = () => {
        window.mostInFlight = Math.max(window.mostInFlight, window.moonglassBubbles.stats()?.inFlight ?? 0);
        window.watching = requestAnimationFrame(look);
      };
      look();
    });
    await page.focus('#background');
    await background('#background', 'none');
    await background('#background', 'bubbles');
    const inDialog = await drawing();
    const focused = await page.evaluate(() => document.activeElement?.id);
    const most = await page.evaluate(() => (cancelAnimationFrame(window.watching), window.mostInFlight));
    said(most <= 2, `${run.title}: the GPU is given no frame while two of the layer's are still on it (${most} at most)`);
    said(inDialog.ok && focused === 'background', `${run.title}: put up again from inside the Settings dialog, the keyboard in it (${inDialog.state} on ${inDialog.rung}: ${inDialog.why}; the keyboard in #${focused})`);
    await page.keyboard.press('Escape');
    said(errors.length === 0, `${run.title}: no page errors (${errors.join('; ') || 'none'})`);
    await page.close();
  }

  if (RUNGS.some((run) => run.rung === 'webgpu')) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await page.goto(`${address}?seed=5&restafter=60000`);
    await page.waitForFunction(() => window.moonglassBubbles?.stats()?.rung === 'webgpu' && window.moonglassBubbles.stats().drawn > 10, null, { timeout: 30000 });
    const remount = async () => {
      await page.evaluate(() => window.moonglassBubbles.scene('none'));
      await page.waitForTimeout(120);
      await page.evaluate(() => window.moonglassBubbles.scene('bubbles'));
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
  await page.evaluate(() => window.moonglassBubbles.scene('none'));
  await page.waitForTimeout(120);
  await page.evaluate(() => window.moonglassBubbles.scene('bubbles'));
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
