// Standalone. Only this page turns on the bars hidden by headless Chromium.
import assert from 'node:assert/strict';
import { globSync } from 'node:fs';
import { build } from 'esbuild';
import { launch } from '../src/check/browser.mjs';
import { readPng } from '../src/check/png.mjs';
import { THEMES } from '../src/core/tiers.ts';

// Check the delivered sheets too. A single local "thin" or scrollbar-color wins over the shared thumb.
const css = await build({ entryPoints: ['demo/demo.css', 'starter/app.css', 'src/templates/templates.css',
  ...globSync('src/templates/*/*.css')], bundle: true, outdir: 'test/out', write: false });
for (const { path, text } of css.outputFiles) {
  const common = /\/(demo|app|templates)\.css$/.test(path);
  if (common) assert.match(text, /::-webkit-scrollbar-thumb:hover/, path);
  const own = text.replace(/\/\* src\/styles\/(?:scrollbars|quietscroll)\.css \*\/[\s\S]*?(?=\/\*|$)/g, '');
  assert.doesNotMatch(own, /scrollbar-color:|scrollbar-width:\s*(?:auto|thin)|::-webkit-scrollbar-thumb/, path);
}
console.log('Checked shared styles and local overrides in', css.outputFiles.length, 'sheets');
const template = css.outputFiles.find(file => file.path.endsWith('/templates.css'));
const browser = await launch({ scrollbars: true });
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 480 } });
  const rows = draw => Array.from({ length: 24 }, (_, i) => draw(i + 1)).join('');
  await page.setContent(`<!doctype html><style>${template.text}
    body { margin:0; padding:16px; background:var(--mg-bg); color:var(--mg-text) }
    main { display:grid; grid-template-columns:220px 460px 216px; gap:16px }
    section { height:216px; overflow:auto; background:var(--mg-panel-solid); padding:10px }
    #list { grid-row:span 2; height:448px }
    #menu { box-shadow:none; position:static; height:216px; max-height:none; background:var(--mg-raised-solid); width:auto; min-width:0; border:none }
    #list div, td { line-height:32px; white-space:nowrap; border-bottom:1px solid var(--mg-line) }
    td { min-width:175px }
    #code { margin:0; background:var(--mg-bg-2); font:14px/24px monospace }
  </style><main>
    <section id="list">${rows(i => `<div>Lesson ${i}</div>`)}</section>
    <section id="article"><article class="mg-prose">${rows(i => `<p>Step ${i}. Read the next instruction and compare the contents of the registers before and after the step.</p>`)}</article></section>
    <section id="menu" class="mg-menu">${rows(i => `<div class="mg-menu-item">Open example ${i}</div>`)}</section>
    <section id="grid"><table>${rows(i => `<tr><td>Register ${i}</td><td>Address</td><td>${i * 64}</td><td>Ready</td></tr>`)}</table></section>
    <section id="code"><pre>${rows(i => `add r${i}, r0, 1\n`)}</pre></section>
  </main>`);
  const lane = () => page.locator('#list').evaluate(el => el.offsetWidth - el.clientWidth);
  assert.equal(await lane(), 12);
  const luminance = rgb => rgb.map(v => v / 255)
    .map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
    .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  const pixel = ({ width, data }, x, y) => {
    const start = 4 * (width * y + x);
    return [...data.slice(start, start + 3)];
  };
  const boxes = await page.locator('section').evaluateAll(nodes => nodes.map(el => {
    const { right, top, bottom } = el.getBoundingClientRect();
    return { name: el.id, x: right - 6, y: top + 18, bottom,
      vertical: el.scrollHeight > el.clientHeight && el.offsetWidth - el.clientWidth,
      horizontal: el.scrollWidth > el.clientWidth && el.offsetHeight - el.clientHeight };
  }));
  console.log("Hover contrast by look", ...boxes.map(b => b.name));
  for (const box of boxes) assert.equal(box.vertical, 12, box.name);
  assert.equal(boxes.find(b => b.name === 'grid').horizontal, 12);
  const shot = async path => readPng(await page.screenshot({ path }));
  for (const theme of THEMES) for (const light of [false, true]) {
    const name = theme + (light ? '-light' : '-dark');
    const worn = await page.evaluate(({ theme, light }) => {
      const root = document.documentElement;
      root.dataset.theme = theme;
      root.toggleAttribute('data-light', light);
      return getComputedStyle(root).getPropertyValue('--mg-worn').trim();
    }, { theme, light });
    assert.equal(worn, theme);
    await page.mouse.move(1, 1);
    const rest = await shot();
    const ratios = [];
    for (const { x, y, name: part } of boxes) {
      await page.mouse.move(x, y);
      const hovered = await shot(part === 'list' ? `test/out/scrollbars/${name}.png` : undefined);
      const ground = pixel(rest, x - 6, y);
      const line = image => Array.from({ length: 12 }, (_, i) => pixel(image, x - 6 + i, y))
        .filter(rgb => String(rgb) !== String(ground)).length;
      assert.equal(line(rest), 4, name + ' ' + part);
      assert.equal(line(hovered), 6, name + ' ' + part);
      const a = luminance(ground), b = luminance(pixel(hovered, x, y));
      const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      assert.ok(ratio >= 3, `${name} ${part} ${ratio}`);
      ratios.push(ratio.toFixed(2));
    }
    console.log(name, ...ratios);
  }
  const set = (key, value) => page.evaluate(([key, value]) =>
    document.documentElement.style.setProperty('--mg-scroll-' + key, value), [key, value]);
  const { x, y, bottom } = boxes[0];
  await page.mouse.move(1, 1);
  await set('lane', '5px');
  assert.equal(await lane(), 12);
  await set('show', '1');
  const hidden = await shot();
  assert.deepEqual(pixel(hidden, x, y), pixel(hidden, x - 6, y), 'hidden at rest');
  await page.mouse.move(x - 80, y);
  assert.notDeepEqual(pixel(await shot(), x, y), pixel(hidden, x, y), 'box hovered');
  await page.mouse.move(x, y);
  assert.notDeepEqual(pixel(await shot(), x, y), pixel(hidden, x, y), 'thumb hovered');
  await set('show', '0');
  assert.equal(await lane(), 0);
  await set('show', '2');
  await set('lane', '18px');
  assert.equal(await lane(), 18);
  await set('lane', '12px');
  await set('thumb', '#123456');
  await set('track', '#abcdef');
  await set('line', '8px');
  await page.mouse.move(1, 1);
  const custom = await shot();
  assert.deepEqual(pixel(custom, x - 4, y), [18, 52, 86]);
  assert.deepEqual(pixel(custom, x - 5, y), [171, 205, 239]);
  for (const key of ['thumb', 'track', 'line']) await set(key, '');
  console.log('Visibility, lane, line and colour overrides passed');

  const moved = async () => {
    await page.waitForFunction(() => document.querySelector('#list').scrollTop > 0, undefined, { timeout: 2000 });
    await page.locator('#list').evaluate(el => { el.scrollTop = 0; });
  };
  for (const edge of [x - 5, x + 5]) {
    await page.mouse.move(edge, y);
    await page.mouse.down();
    await page.mouse.move(edge, y + 70, { steps: 5 });
    await page.mouse.up();
    await moved();
  }
  await page.mouse.click(x, bottom - 24);
  await moved();
  await page.mouse.move(x - 80, y);
  await page.mouse.wheel(0, 120);
  await moved();
  const grid = boxes.find(box => box.name === 'grid');
  await page.mouse.move(grid.x - 400, grid.bottom - 6);
  await page.mouse.down();
  await page.mouse.move(grid.x - 320, grid.bottom - 6, { steps: 5 });
  await page.mouse.up();
  await page.waitForFunction(() => document.querySelector('#grid').scrollLeft > 0, undefined, { timeout: 2000 });
  console.log('12 px lanes, 4 px resting lines, 6 px hover lines, drag at both edges and horizontally, track press and wheel passed');

  for (const strip of ['mg-tabs', 'mg-viewtabs', 'mg-colourbar-swatches', 'tpl-options']) {
    const hidden = await page.evaluate(strip => {
      const box = document.createElement('div');
      box.className = strip;
      box.style.width = '120px';
      const item = document.createElement('div');
      item.style.minWidth = '600px';
      item.style.height = '20px';
      box.append(item);
      document.body.append(box);
      const result = [box.scrollWidth > box.clientWidth, getComputedStyle(box).scrollbarWidth];
      box.remove();
      return result;
    }, strip);
    assert.deepEqual(hidden, [true, 'none'], strip);
  }
  console.log('All four hidden strips passed');
  await set('show', '0');
  await page.emulateMedia({ forcedColors: 'active' });
  assert.ok(await lane() > 0);
  assert.equal(await page.locator('#list').evaluate(el => getComputedStyle(el, '::-webkit-scrollbar').width), 'auto');
  await shot('test/out/scrollbars/forced.png');
  console.log('Forced colours restore system bars');
} finally {
  await browser.close();
}
