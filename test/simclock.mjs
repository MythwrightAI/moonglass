// After ./serve, run node test/simclock.mjs [address]. Count virtual frames between real browser frames.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { launch } from '../src/check/browser.mjs';

const address = process.argv[2] ?? 'http://127.0.0.1:7791';
const bundle = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    import { h, render } from 'preact';
    import { FramedPlayer } from './src/preact/played.tsx';
    window.show = html => render(h(FramedPlayer, { html, id:'test', label:'Field', word:'field', tallest:320 }), document.body);
  ` },
  bundle: true, write: false, minify: true,
});
const loop = `
  window.count = 0;
  window.beats = 0;
  setInterval(() => beats++, 10);
  requestAnimationFrame(function draw() { count++; requestAnimationFrame(draw) });
`;
const named = `<script>
  window.values = simControls([
    {name:'Wind', kind:'number', range:[0,10,1], default:3},
    {name:'Rain', kind:'flag', default:false},
    {name:'Sky', kind:'choice', options:['Day','Night'], default:'Day'}
  ]);
  ${loop}
</script>`;
const browser = await launch();
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/simclock', route => route.fulfill({ contentType:'text/html', body:
    '<!doctype html><link rel="stylesheet" href="/templates/gallery.css"><body></body>' }));
  await page.addInitScript(() => { window.realFrame = requestAnimationFrame.bind(window); });
  await page.goto(address + '/simclock');
  await page.addScriptTag({content:bundle.outputFiles[0].text});
  const show = html => page.evaluate(html => window.show(html), html);
  const frame = async () => (await page.waitForSelector('iframe')).contentFrame();
  const click = name => page.getByRole('button', {name, exact:true}).click();
  const bar = page.locator('.mg-transport');
  for (const html of [named, `<script>${loop}</script>`]) {
    await show(html);
    const child = await frame();
    await child.waitForFunction(() => window.beats > 0);
    if (html === named) {
      const controls = page.locator('.mg-immediate');
      const field = page.locator('iframe');
      assert.ok((await controls.boundingBox()).x >= (await field.boundingBox()).width);
      await page.setViewportSize({ width: 480, height: 800 });
      const box = await field.boundingBox();
      assert.ok((await controls.boundingBox()).y >= box.y + box.height);
      await page.setViewportSize({ width: 1024, height: 768 });
      console.log('Controls beside the page at desktop width and below at 480px');
    }
    for (const full of [false, true]) {
      if (full) {
        await click('Full screen');
        await page.waitForSelector(':fullscreen .mg-transport');
      }
      await click('Pause');
      await bar.locator('[aria-label="Play"]').waitFor();
      const read = () => child.evaluate(() => [count, beats, Date.now(), performance.now()]);
      const before = await read();
      await child.evaluate(() => new Promise(resolve => realFrame(() => realFrame(resolve))));
      const after = await read();
      assert.deepEqual(after, before);
      await click('Step forward');
      // The page's own timers are stopped. Poll with the browser's original frame callback.
      await child.evaluate(n => new Promise((resolve, reject) => {
        let tries = 60;
        function check() {
          if (count > n) resolve();
          else if (--tries) realFrame(check);
          else reject(new Error('The page did not step.'));
        }
        realFrame(check);
      }), before[0]);
      assert.equal((await read())[0], before[0]+1);
      await bar.getByText('4×').click();
      await bar.locator('[aria-checked=true]', {hasText:'4×'}).waitFor();
      await click('Play');
      await bar.locator('[aria-label="Pause"]').waitFor();
      const frames = await child.evaluate(() => new Promise(resolve => realFrame(() => {
        const was = count;
        realFrame(() => realFrame(() => resolve(count-was)));
      })));
      assert.equal(frames, 8);
      console.log(html === named ? 'Controls' : 'Plain', full ? 'full screen' : 'in page', 'pause held, step +1, 4× gave', frames, 'frames in two refreshes');
      if (html === named) {
        await page.locator('.mg-slider input').press('End');
        await page.getByRole('switch').click();
        await page.getByText(full ? 'Day' : 'Night').click();
        const loaded = page.waitForEvent('framenavigated', f => f === child);
        await click('Start again');
        await loaded;
        await child.waitForFunction(() => window.count > 0);
        assert.deepEqual(await child.evaluate(() => values), { Wind:10, Rain:!full, Sky:full ? 'Day' : 'Night' });
        console.log('Start again kept Wind, Rain and Sky');
      }
      if (full) {
        await click('Exit full screen');
        await page.waitForSelector('.mg-framed-player-foot .mg-transport');
      }
    }
  }
  await page.evaluate(() => {
    window.still = new Promise(resolve => {
      function hear({ data, source }) {
        if (source === document.querySelector('iframe').contentWindow && data?.moves === false) {
          removeEventListener('message', hear);
          resolve();
        }
      }
      addEventListener('message', hear);
    });
  });
  await show('<p>Still</p>');
  await (await frame()).waitForSelector('p');
  assert.equal(await bar.count(), 0);
  await page.evaluate(() => window.still);
  await click('Full screen');
  await page.waitForSelector(':fullscreen iframe');
  assert.equal(await bar.count(), 0);
  await click('Exit full screen');
  await page.waitForSelector(':fullscreen', {state:'detached'});
  console.log('Still page has no bar in page or full screen');
  await show(`<script>${loop}
    addEventListener('message', ({data}) => {
      if (data.field === 'sim') parent.postMessage({field:'sim',state:{playing:false,speed:7}}, '*')
    })
  </script>`);
  await bar.getByText('7×').waitFor();
  const own = await frame();
  const was = await own.evaluate(() => count);
  await click('Step forward');
  await own.waitForFunction(n => count > n + 10, was, {polling:10});
  assert.equal(await bar.getByText('7×').count(), 1);
  assert.deepEqual(errors, []);
  console.log('Page with its own bridge keeps its answers and its running clock');
} finally {
  await browser.close();
}
