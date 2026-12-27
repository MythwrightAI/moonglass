// After ./serve, run node test/simclock.mjs [address]. Count virtual frames between real browser frames.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { launch } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';

const address = await ownPage();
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
  const picture = '<canvas width="400" height="200" style="background:linear-gradient(#163655,#287775)"></canvas>';
  const help = 'Click on the field to land a probe. Use Boost to send it further towards the target.';
  await show(`<!doctype html><style>body{background:#102030;color:white;font:18px sans-serif}main{max-width:400px;margin:auto}</style>
    <main><strong>Score 42</strong>${picture}<button onclick="this.disabled=true">Launch</button><p>${help}</p></main>
    <script>${loop}
    simControls([{name:'Boost',kind:'press'}], name => window.action=name);
    document.querySelector('canvas').onpointerdown = e => {
      const r=e.target.getBoundingClientRect();
      window.hit=[(e.clientX-r.left)*400/r.width,(e.clientY-r.top)*200/r.height];
    };
    </script>`);
  const game = await frame();
  await page.waitForSelector(".mg-framed-player[data-over]");
  const canvas = game.locator('canvas');
  const field = page.locator('iframe');
  for (const full of [false, true]) {
    if (full) {
      await click('Full screen');
      await page.waitForSelector(':fullscreen [aria-label="Pause"]');
    }
    const room = await field.boundingBox();
    const box = await canvas.boundingBox();
    assert.equal(room.height, full ? page.viewportSize().height : 320);
    assert.equal(box.width, Math.min(room.width, room.height*2));
    assert.equal(box.height, box.width/2);
    const foot = page.locator('.mg-framed-player-foot');
    const opacity = () => foot.evaluate(el => getComputedStyle(el).opacity);
    for (const quiet of [false,true]) {
      for (const x of [1,box.width/2,box.width-1]) for (const y of [1,box.height/2,box.height-1]) {
        if (x===box.width/2 && y===box.height/2) continue;
        await page.mouse.move(box.x+x,box.y+y);
        await page.waitForFunction(q => document.querySelector('.mg-framed-player').hasAttribute('data-quiet')===q,quiet);
        assert.equal(await opacity(),quiet?'0':'1');
        await game.evaluate(() => window.hit=null);
        await page.mouse.down();
        await page.mouse.up();
        const hit = await game.evaluate(() => window.hit);
        assert.ok(hit && Math.abs(hit[0]-400*x/box.width)<1 && Math.abs(hit[1]-200*y/box.height)<1, JSON.stringify({hit,x,y,quiet,full}));
      }
    }
    console.log('All four corners and edge midpoints, controls shown and hidden, full screen:',full);
    if (full) {
      await game.evaluate(() => {
        window.hits=0;
        window.onkeydown=e => { if (e.key==='h') window.hits++; };
      });
      await page.keyboard.press('h');
      assert.equal(await game.evaluate(() => window.hits),1);
      assert.equal(await game.evaluate(() => document.documentElement.hasAttribute('data-mg-hud')),true,'Game owns H');
      await page.keyboard.press('F8');
      await game.getByText(help).waitFor();
      await page.waitForSelector('[data-page]',{state:'attached'});
      await page.keyboard.press('F8');
      await page.waitForSelector('[data-over]',{state:'attached'});
      await page.waitForFunction(() => getComputedStyle(document.querySelector('.mg-framed-player-foot')).opacity==='0');
      assert.equal(await opacity(),'0');
      await page.keyboard.press('Tab');
      await page.waitForSelector('[aria-label="Start again"]:focus-visible');
      assert.equal(await opacity(),'1');
      await page.keyboard.press('Tab');
      await page.keyboard.press('Enter');
      await page.waitForSelector('[aria-label="Play"]');
      await page.keyboard.press('Space');
      await page.waitForSelector('[aria-label="Pause"]');
      console.log('Game owns H, F8 restores and refits, Tab reveals controls, Enter pauses and Space resumes');
    }
    if (full) await page.screenshot({path:'dist/simulation-hud.png'});
  }
  await click('Launch');
  await page.waitForSelector('button:disabled:text("Launch")');
  await click('Boost');
  await game.waitForFunction(() => window.action==='Boost');
  await click('How to play');
  await page.getByText(help).waitFor();
  await click('How to play');
  await page.keyboard.press('h');
  await game.getByText(help).waitFor();
  assert.equal((await canvas.boundingBox()).width,400);
  await page.keyboard.press('h');
  await page.waitForSelector('[data-over]',{state:'attached'});
  assert.equal((await canvas.boundingBox()).width,page.viewportSize().width);
  assert.equal(await game.evaluate(() => window.hits),1);
  console.log('H on the player restores the page and fits it again');
  await click('Exit full screen');
  await page.waitForSelector(':fullscreen',{state:'detached'});
  await show(`<!doctype html><style>body{margin:0}canvas{display:block;width:100vw;height:100vh}</style>${picture}<script>${loop}</script>`);
  await page.waitForSelector('.mg-framed-player[data-over]');
  const native = await frame();
  assert.deepEqual(await native.locator('canvas').boundingBox(),await field.boundingBox());
  await page.waitForSelector('[data-quiet]',{state:'attached'});
  await field.hover();
  await click('Pause');
  await page.waitForSelector('[data-quiet]',{state:'detached'});
  for (const body of [picture+picture,picture+'words '.repeat(200)]) {
    await show(`<!doctype html>${body}<script>${loop}</script>`);
    await page.waitForSelector('.mg-framed-player[data-page]');
    assert.equal((await (await frame()).locator('canvas').first().boundingBox()).width,400);
  }
  assert.deepEqual(errors, []);
  console.log('Fitted and native games, edge hits, buttons, help, original layout and ordinary pages');
} finally {
  await browser.close();
}
