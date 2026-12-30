// After ./build and ./serve, run node test/transporttouch.mjs [address] for playback under a finger (decision 0226).
// With --shots <folder> it writes pictures of the bar at 360 px and a film of a scroll and a drag over the line.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { crc32 } from 'node:zlib';
import { build } from 'esbuild';
import { launch, reporter } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';

const args = process.argv.slice(2);
const at = args.indexOf('--shots');
const shots = at < 0 ? null : args.splice(at, 2)[1];
const address = await ownPage(args);
const bundle = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    import { h, render } from 'preact';
    import { FramedPlayer } from './src/preact/played.tsx';
    import { TransportBar } from './src/preact/transport.tsx';
    window.standalone = (host, playing) => {
      let now = 0.5, speed = 1;
      const heard = new Set(), tell = () => heard.forEach(one => one());
      window.told = [];
      window.place = () => now;
      if (playing) setInterval(() => { now = Math.min(1, now + 0.002); tell(); }, 50);
      render(h(TransportBar, { model: {
        speeds: [.5,1,2,4], speed: () => speed, setSpeed: v => { speed = v; tell(); },
        playing: () => playing, play() {}, step() {}, back() {}, restart() {},
        listen: one => { heard.add(one); return () => heard.delete(one); },
        timeline: { from: () => 0, to: () => 1, at: () => now, step: 0.001, label: v => Math.round(v * 100) + '%',
          seek(v, done) { window.told.push([v, done]); now = v; tell(); } },
      } }), host);
    };
    window.show = html => {
      window.told = [];
      addEventListener('message', event => { if (event.data?.log === 'seek') window.told.push([event.data.value]); });
      render(h(FramedPlayer, { html, id:'test', label:'Field', word:'field', tallest:240 }), document.getElementById('host'));
    };
  ` },
  bundle: true, write: false, minify: true,
});

/** PNGs of one size as one moving PNG, each shown for `ms`. */
function moving(pictures, ms) {
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const edges = Buffer.alloc(8);
    edges.writeUInt32BE(data.length, 0);
    edges.writeUInt32BE(crc32(body), 4);
    return Buffer.concat([edges.subarray(0, 4), body, edges.subarray(4)]);
  };
  const words = (...numbers) => Buffer.concat(numbers.map(([value, bytes]) => {
    const out = Buffer.alloc(bytes);
    out.writeUIntBE(value, 0, bytes);
    return out;
  }));
  const read = png => {
    const found = [];
    for (let at = 8; at < png.length; at += png.readUInt32BE(at) + 12)
      found.push([png.toString('latin1', at + 4, at + 8), png.subarray(at + 8, at + 8 + png.readUInt32BE(at))]);
    return found;
  };
  const header = read(pictures[0]).find(([type]) => type === 'IHDR')[1];
  const out = [pictures[0].subarray(0, 8), chunk('IHDR', header), chunk('acTL', words([pictures.length, 4], [0, 4]))];
  let number = 0;
  pictures.forEach((png, nth) => {
    out.push(chunk('fcTL', words([number++, 4], [header.readUInt32BE(0), 4], [header.readUInt32BE(4), 4], [0, 4], [0, 4], [ms, 2], [1000, 2], [0, 1], [0, 1])));
    for (const [type, data] of read(png)) if (type === 'IDAT')
      out.push(nth ? chunk('fdAT', Buffer.concat([words([number++, 4]), data])) : chunk('IDAT', data));
  });
  out.push(chunk('IEND', Buffer.alloc(0)));
  return Buffer.concat(out);
}

const { said, end } = reporter();
const browser = await launch();
const errors = [];
const settle = page => page.evaluate(async () => {
  for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
});

// `mouse` opens it as before decision 0226 drew it under a finger too, for the pictures.
async function open(width, height, { playing = true, framed = false, mouse = false } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: !mouse, isMobile: !mouse });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/finger', route => route.fulfill({ contentType: 'text/html', body:
    '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/templates/gallery.css">' +
    '<style>html,body{height:auto;overflow:auto;margin:0}#host{margin:0 0 0 0}p{padding:8px;margin:0}</style>' +
    '<body><p style="height:240px">Above the bar.</p><div id="host"></div><p style="height:1400px">Below the bar.</p>' }));
  await page.goto(address + '/finger');
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  if (framed) {
    // A canvas in the page has the player lay its bar over it.
    await page.evaluate(([playing, over]) => window.show((over ? '<canvas></canvas>' : '') + `<script>
      let at=.5;
      function tell(){parent.postMessage({field:'sim',state:{speed:1,at,playing:${playing},n:10,step:5,speeds:[.5,1,2,4]}},'*')}
      onmessage=({data})=>{if(data.do==='seek'){at=data.value;parent.postMessage({log:'seek',value:at},'*')}tell()};
      if(${playing})setInterval(()=>{at=Math.min(1,at+.002);tell()},50);
      tell()<\/script>`), [playing, framed === 'over']);
    if (framed === 'over') await page.waitForSelector('[data-over]');
  } else await page.evaluate(playing => window.standalone(document.getElementById('host'), playing), playing);
  await page.locator('.mg-transport input').waitFor();
  await settle(page);
  const touch = await context.newCDPSession(page);
  const finger = async (type, x, y, id = 0) => {
    await touch.send('Input.dispatchTouchEvent', { type, touchPoints: x == null ? [] : [{ x, y, id }] });
    await page.waitForTimeout(20);
  };
  return { page, context, finger };
}

const line = page => page.locator('.mg-transport input').boundingBox();
const value = page => page.locator('.mg-transport input').evaluate(input => Number(input.value));
const told = page => page.evaluate(() => window.told);
const scrolled = page => page.evaluate(() => scrollY);
const stroke = async (finger, from, to, steps = 10) => {
  for (let i = 1; i <= steps; i++) await finger('touchMove', from.x + (to.x - from.x) * i / steps, from.y + (to.y - from.y) * i / steps);
};
const start = async (page, share = 0.5) => {
  const box = await line(page);
  return { x: box.x + box.width * share, y: box.y + box.height / 2, width: box.width, left: box.x };
};

// Every control of the bar, and of the speeds' popup, at least a finger tall, inside and hit in its middle.
const measure = (page, inside) => page.evaluate(inside => {
  const root = document.querySelector(inside);
  const bar = document.querySelector('.mg-transport').getBoundingClientRect();
  const out = [];
  for (const control of root.querySelectorAll('button, input')) {
    if (!control.checkVisibility({ visibilityProperty: true })) continue;
    const box = control.getBoundingClientRect();
    const name = control.getAttribute('aria-label') ?? control.textContent;
    const within = inside === '.mg-transport' ? bar : { left: 0, right: innerWidth, top: 0, bottom: innerHeight };
    if (box.height < 43.99) out.push(`${name} is ${box.height} tall`);
    if (box.width < 35.99) out.push(`${name} is ${box.width} wide`);
    if (box.left < within.left - 0.1 || box.right > within.right + 0.1 || box.left < -0.1 || box.right > innerWidth + 0.1) out.push(`${name} is cut`);
    if (!control.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2))) out.push(`${name} is not hit in its middle`);
  }
  return out;
}, inside);

try {
  for (const [width, height] of [[900, 700], [412, 915], [360, 740], [320, 640]]) {
    const { page, context } = await open(width, height, { playing: false });
    const wrong = await measure(page, '.mg-transport');
    said(!wrong.length, `at ${width}: each control of the bar is a finger's size, inside it and hit${wrong.length ? `: ${wrong.join('; ')}` : ''}`);
    const trigger = page.locator('.mg-transport [aria-haspopup]');
    if (await trigger.isVisible()) {
      await trigger.tap();
      await page.locator('.mg-speed-popup').waitFor();
      const popup = await measure(page, '.mg-speed-popup');
      said(!popup.length, `at ${width}: the speeds' popup is a finger's size and inside the window${popup.length ? `: ${popup.join('; ')}` : ''}`);
    }
    await context.close();
  }

  for (const framed of [false, true]) {
    const where = framed ? 'in a framed player' : 'on a bar of its own';
    for (const playing of [true, false]) {
      const state = playing ? 'playing' : 'paused';
      const { page, context, finger } = await open(360, 740, { playing, framed });
      // Bring the line to the middle of the window, so that the page has room to scroll under it.
      await page.evaluate(() => document.querySelector('.mg-transport').scrollIntoView({ block: 'center' }));
      await settle(page);
      const before = await scrolled(page), was = await value(page);
      const from = await start(page, 0.8);
      await finger('touchStart', from.x, from.y);
      const seeking = await page.evaluate(() => 'seeking' in document.querySelector('.mg-transport').dataset);
      await stroke(finger, from, { x: from.x + 3, y: from.y - 220 });
      await finger('touchEnd');
      await page.waitForTimeout(400);
      said(await scrolled(page) - before > 50, `${where}, ${state}: a scroll begun on the line scrolls the page`);
      const seen = await told(page), now = await value(page);
      said(!seen.length, `${where}, ${state}: it tells nothing (${JSON.stringify(seen).slice(0, 80)})`);
      if (playing) said(now > was && now < was + 0.3, `${where}: what plays goes on, and the line shows its place (${was} to ${now})`);
      else said(now === was, `${where}: paused, the place stays (${was} to ${now})`);
      if (!framed && !playing) {
        // As a screen reader changes it: no press and no key.
        await page.waitForTimeout(600);
        await page.locator('.mg-transport input').evaluate(input => {
          input.value = '0.9';
          input.dispatchEvent(new Event('input', { bubbles: true }));
        });
        const set = await told(page);
        said(set.length === 1 && set[0][0] === 0.9, `${where}: once the finger has gone, a value set with neither a press nor a key is told (${JSON.stringify(set)})`);
      }
      said(!seeking, `${where}, ${state}: a finger set down does not count as seeking`);
      await context.close();
    }

    const { page, context, finger } = await open(360, 740, { playing: false, framed });
    const reset = () => page.evaluate(() => { window.told.length = 0; });
    let from = await start(page, 0.8);
    await finger('touchStart', from.x, from.y);
    await page.waitForTimeout(100);
    said(!(await told(page)).length && await value(page) === 0.5, `${where}: a finger set down tells nothing and moves nothing`);
    await finger('touchEnd');
    await page.waitForTimeout(200);
    let seen = await told(page);
    said(seen.length === 1 && seen[0][0] > 0.65 && (framed || seen[0][1] === true), `${where}: a tap tells its place once (${JSON.stringify(seen)})`);

    await reset();
    from = await start(page, 0.2);
    await finger('touchStart', from.x, from.y);
    await stroke(finger, from, { x: from.left + from.width * 0.8, y: from.y + 6 });
    await page.waitForTimeout(100);
    const during = await told(page);
    await finger('touchEnd');
    await page.waitForTimeout(200);
    seen = await told(page);
    said(during.length > 2 && during.every((one, i) => !i || one[0] >= during[i - 1][0]) && seen.at(-1)[0] > 0.65,
      `${where}: a drag follows the finger (${during.length} places, the last ${seen.at(-1)?.[0]})`);
    if (!framed) said(during.every(one => one[1] === false) && seen.length === during.length + 1 && seen.at(-1)[1] === true,
      `${where}: it is told as let go once, as it lifts`);
    said(Math.abs(await value(page) - seen.at(-1)?.[0]) < 0.002, `${where}: the line shows where it was let go`);

    await reset();
    const held = await value(page);
    from = await start(page, 0.5);
    await finger('touchStart', from.x, from.y);
    await finger('touchCancel');
    await page.waitForTimeout(100);
    said(!(await told(page)).length && await value(page) === held, `${where}: broken off before going along, nothing is told`);
    from = await start(page, 0.5);
    await finger('touchStart', from.x, from.y);
    await stroke(finger, from, { x: from.x - from.width * 0.3, y: from.y }, 6);
    await finger('touchCancel');
    await page.waitForTimeout(200);
    seen = await told(page);
    said(seen.length > 1 && Math.abs(seen.at(-1)[0] - held) < 0.002 && (framed || seen.at(-1)[1] === true) && Math.abs(await value(page) - held) < 0.002,
      `${where}: broken off after places were told, the place before is told and shown (${held}, ${JSON.stringify(seen.at(-1))})`);
    said(!(await page.evaluate(() => 'seeking' in document.querySelector('.mg-transport').dataset)), `${where}: nothing is left seeking`);
    await reset();
    await page.locator('.mg-transport input').press('ArrowRight');
    await page.waitForTimeout(100);
    said((await told(page)).length > 0, `${where}: a key after a finger tells its place`);
    await context.close();
  }

  // Each place of the kit's own that draws the bar: nothing of it cut by what it stands in.
  for (const [name, path] of [['the video editor', '/templates/?keep=0&t=video-editor'], ['the simulation', '/templates/?keep=0&t=simulation'],
    ['the demo’s top bar', '/?still'], ['the starter', '/starter/']]) {
    for (const [width, height] of [[900, 700], [412, 915], [360, 740], [320, 640]]) {
      const context = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true });
      const page = await context.newPage();
      page.on('pageerror', error => errors.push(error.message));
      page.on('console', message => message.text().includes(' wide in ') && console.log(`      ${name} at ${width}: ${message.text()}`));
      await page.goto(address + path);
      await page.locator('.mg-transport').first().waitFor({ state: 'attached', timeout: 10000 });
      await page.waitForTimeout(300);
      const found = await page.evaluate(() => {
        const bar = [...document.querySelectorAll('.mg-transport')].find(one => one.checkVisibility({ visibilityProperty: true }) && one.getBoundingClientRect().width);
        if (!bar) return null;
        bar.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        const wrong = [];
        const room = bar.getBoundingClientRect().width;
        const parts = `${room} wide in ${bar.parentElement.className} ${bar.parentElement.getBoundingClientRect().width}`;
        console.log(parts);
        // Four buttons, the speed and the shortest line want about 300 px; under that the buttons give way in width.
        const least = control => control.matches('input') ? 79.99 : room >= 300 ? 35.99 : 19.99;
        for (const control of bar.querySelectorAll('button, input')) {
          if (!control.checkVisibility({ visibilityProperty: true })) continue;
          const box = control.getBoundingClientRect();
          const label = control.getAttribute('aria-label') ?? control.textContent;
          if (box.height < 43.99) wrong.push(`${label} is ${box.height} tall`);
          if (box.width < least(control)) wrong.push(`${label} is ${box.width} wide`);
          if (control.matches('input') && box.right > control.parentElement.getBoundingClientRect().right + 0.1) wrong.push('the line runs over what is beside it');
          if (box.left < -0.1 || box.right > innerWidth + 0.1) wrong.push(`${label} is out of the window`);
          for (const y of [box.top + 1, box.bottom - 1]) {
            if (!control.contains(document.elementFromPoint(box.x + box.width / 2, y))) {
              wrong.push(`${label} is cut at ${Math.round(box.x)},${Math.round(y)}`);
              break;
            }
          }
        }
        return wrong;
      });
      if (found === null) console.log(`      ${name} at ${width}: no bar in sight`);
      else said(!found.length, `${name} at ${width}: the bar is whole${found.length ? `: ${found.join('; ')}` : ''}`);
      await context.close();
    }
  }

  // Over its page and in full screen.
  for (const full of [false, true]) {
    const over = await open(360, 740, { playing: false, framed: 'over' });
    if (full) {
      await over.page.locator('.mg-full-enter').tap();
      await over.page.waitForSelector(':fullscreen');
      await settle(over.page);
    }
    const wrong = await measure(over.page, '.mg-transport');
    said(!wrong.length, `a framed player over its page${full ? ', in full screen' : ''}: the bar is whole${wrong.length ? `: ${wrong.join('; ')}` : ''}`);
    await over.context.close();
  }

  if (shots) {
    await mkdir(shots, { recursive: true });
    for (const [name, mouse] of [['before', true], ['after', false]]) {
      const still = await open(360, 740, { playing: false, mouse });
      await still.page.screenshot({ path: join(shots, `transport-360-${name}.png`), clip: { x: 0, y: 232, width: 360, height: 76 } });
      await still.context.close();
    }
    // The film is a moving PNG of the page's own pictures, with a ring drawn where the finger is.
    const film = await open(360, 500, { playing: true });
    const frames = [];
    await film.page.evaluate(() => {
      document.querySelector('.mg-transport').scrollIntoView({ block: 'center' });
      const ring = document.body.appendChild(document.createElement('div'));
      ring.id = 'ring';
      ring.style.cssText = 'position:fixed;width:34px;height:34px;margin:-19px;border:2px solid #fff;border-radius:50%;pointer-events:none;display:none';
    });
    const ring = point => film.page.evaluate(point => {
      const style = document.getElementById('ring').style;
      style.display = point ? 'block' : 'none';
      if (point) { style.left = point.x + 'px'; style.top = point.y + 'px'; }
    }, point);
    const shoot = async (times = 1) => {
      for (let i = 0; i < times; i++) {
        frames.push(await film.page.screenshot());
        await film.page.waitForTimeout(60);
      }
    };
    const gesture = async (from, to) => {
      await ring(from);
      await film.finger('touchStart', from.x, from.y);
      await shoot(4);
      for (let i = 1; i <= 16; i++) {
        const point = { x: from.x + (to.x - from.x) * i / 16, y: from.y + (to.y - from.y) * i / 16 };
        await film.finger('touchMove', point.x, point.y);
        await ring(point);
        await shoot();
      }
      await film.finger('touchEnd');
      await ring(null);
      await shoot(10);
    };
    await shoot(8);
    let from = await start(film.page, 0.8);
    await gesture(from, { x: from.x, y: from.y - 140 });
    from = await start(film.page, 0.2);
    await gesture(from, { x: from.left + from.width * 0.9, y: from.y });
    await film.context.close();
    await writeFile(join(shots, 'transport-finger.png'), moving(frames, 120));
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
process.exit(end('transporttouch'));
