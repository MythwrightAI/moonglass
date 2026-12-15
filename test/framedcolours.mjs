// The Framed colours page (moonglass-102): a page in a frame of no origin says its palette, and the bar over it shows a
// swatch each with its name; a press opens the colour field with its picker, the frame taking the colour as it is moved
// and as hex is typed, a six-digit colour keeping the variable's own transparency; Reset puts the page's own back; a
// page that says none shows no bar; the page's side fetches nothing and hears nothing but its parent. The shot
// `colour-bar`.
//
//   node test/framedcolours.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('framedcolours', said);
const browser = await launch();
const view = '.mg-view:not([hidden]) .demo-colours';
const bar = `${view} .mg-colourbar`;

try {
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 }, colorScheme: 'dark' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  // What the framed page asks for once it is there, beside its own address.
  const fetched = [];
  page.on('request', (request) => request.frame() !== page.mainFrame() && !request.url().endsWith('/palettepage.html') && !request.url().includes('/framedsim.html') && fetched.push(request.url()));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Control+k');
  await page.waitForSelector('.mg-palette-field');
  await page.keyboard.type('Framed colours');
  await page.waitForFunction(() => document.querySelector('.mg-palette:not([data-presence="leaving"]) .mg-palette-list [aria-selected="true"] span')?.textContent === 'Open view: Framed colours', null, { timeout: 5000 });
  await page.keyboard.press('Enter');

  const listed = await page.waitForSelector(`${bar} .mg-colourbar-swatch[data-name="accent"]`, { timeout: 5000 }).then(() => true, () => false);
  const names = listed ? await page.locator(`${bar} .mg-colourbar-swatch-name`).allTextContents() : [];
  said(listed && names.join(', ') === 'background, panel, text, line, accent', `the bar shows the page's five colours, a swatch each with its name (${names.join(', ')})`);
  const framed = () => page.frames().find((one) => one.url().endsWith('/palettepage.html'));
  const sandbox = await page.getAttribute(`${view} iframe`, 'sandbox');
  said(sandbox === 'allow-scripts', `in a frame of no origin (sandbox "${sandbox}")`);
  const variable = (name) => framed().evaluate((name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim().toLowerCase(), name);
  const until = async (check, ms = 3000) => {
    for (const ending = Date.now() + ms; Date.now() < ending; await page.waitForTimeout(30)) if (await check()) return true;
    return check();
  };
  const before = await variable('--accent');

  await page.click(`${bar} .mg-colourbar-swatch[data-name="accent"]`);
  const picker = await page.waitForSelector(`${bar} .mg-colourbar-editing .mg-colourpicker .mg-colour-square`, { timeout: 3000 }).then(() => true, () => false);
  said(picker, "a swatch pressed opens the colour field on it, its picker open, the colour's name beside it");
  const square = await page.locator(`${bar} .mg-colour-square`).boundingBox();
  await page.mouse.move(square.x + square.width * 0.9, square.y + square.height * 0.1);
  await page.mouse.down();
  await page.mouse.move(square.x + square.width * 0.7, square.y + square.height * 0.3, { steps: 4 });
  const moving = await until(async () => (await variable('--accent')) !== before);
  const midway = await variable('--accent');
  await page.mouse.up();
  said(moving, `the frame takes the colour as it is moved, the pointer still down (${before} → ${midway})`);
  await page.locator(`${bar} .mg-colourbar-editing .mg-input`).fill('#ff3030');
  said(await until(async () => (await variable('--accent')) === '#ff3030'), `typed as hex, at once (${await variable('--accent')})`);
  await page.click(`${bar} .mg-colourbar-done`);
  await page.click(`${bar} .mg-colourbar-swatch[data-name="panel"]`);
  await page.locator(`${bar} .mg-colourbar-editing .mg-input`).fill('#102030');
  said(await until(async () => (await variable('--panel')) === 'rgba(16, 32, 48, 0.8)'), `a six-digit colour keeps the variable's own transparency (${await variable('--panel')})`);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  const back = await page.waitForSelector(`${bar} .mg-colourbar-swatch[data-name="accent"][data-set]`, { timeout: 3000 }).then(() => true, () => false);
  const marked = back ? await page.locator(`${bar} .mg-colourbar-swatch[data-name="accent"]`).evaluate((one) => ({ chip: getComputedStyle(one.querySelector('.mg-colourbar-chip')).backgroundColor, mark: getComputedStyle(one).boxShadow })) : null;
  said(marked?.chip === 'rgb(255, 48, 48)' && /0px -2px 0px 0px inset$/.test(marked.mark), `Esc goes back to the swatches, one set marked by a straight bar under it, no glow (${JSON.stringify(marked)})`);
  const box = await page.locator(bar).boundingBox();
  await page.mouse.move(10, 890);
  await pictures.look(page, 'colour-bar', { clip: { x: Math.floor(box.x), y: Math.floor(box.y), width: Math.ceil(box.width), height: Math.ceil(box.height) } });

  // Heard from its parent alone: a set the page says to itself is not taken.
  await framed().evaluate(() => new Promise((done) => (window.postMessage({ 'moonglass-demo': 'palette', set: { accent: '#00ff00' } }, '*'), setTimeout(done, 100))));
  said((await variable('--accent')) === '#ff3030', 'a set said by anything but its parent is not taken');

  await page.click(`${bar} .mg-colourbar-reset`);
  said(await until(async () => (await variable('--accent')) === before && (await variable('--panel')) === 'rgba(28, 33, 42, 0.8)'), `Reset puts the page's own colours back (${await variable('--accent')})`);
  said((await page.locator(`${bar} .mg-colourbar-reset`).count()) === 0, 'and with nothing set, Reset is not offered');

  await page.click(`${view} .demo-colours-acts button`);
  await page.waitForFunction((view) => document.querySelector(`${view} iframe`)?.getAttribute('src')?.includes('framedsim'), view, { timeout: 3000 });
  await page.waitForTimeout(300);
  said((await page.locator(bar).count()) === 0, 'a page that says no palette: no bar');
  await page.click(`${view} .demo-colours-acts button`);
  said(await page.waitForSelector(`${bar} .mg-colourbar-swatch`, { timeout: 3000 }).then(() => true, () => false), 'and back to one that does, its bar again');

  said(fetched.length === 0, `the framed page fetches nothing (${fetched.join(', ') || 'nothing'})`);
  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('framedcolours'));
