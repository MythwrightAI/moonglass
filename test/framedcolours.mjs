// The Framed colours page (moonglass-102, 115; decision 0161): a page in a frame of no origin says its palette, and the
// bar over it shows a swatch each with its name; a press (or Enter) opens the swatch's picker under
// it while the rest of the bar and the app's tool stay where they were, the swatch marked only by its words lightening;
// the frame takes the colour as it is moved and as hex is typed in the picker, a six-digit colour keeping the variable's
// own transparency; Esc puts it back with the keys on the swatch again, a press outside keeps it; Reset puts the page's
// own back; a page that says none shows no bar; the page's side fetches nothing and hears nothing but its parent. The
// shot `colour-bar`, its picker open.
//
//   node test/framedcolours.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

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
  await viewOpened(page);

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

  const picker = '.mg-colourpicker.mg-swatch-picker:not([data-presence="leaving"])';
  const swatch = (name) => `${bar} .mg-colourbar-swatch[data-name="${name}"]`;
  const tool = `${bar} .demo-colours-tool`;
  // Where each swatch and the app's tool stand, to the half pixel, and whether every one is still drawn.
  const standing = () => page.evaluate(([bar, tool]) => [...document.querySelectorAll(`${bar} .mg-colourbar-swatch, ${tool}`)].map((one) => {
    const box = one.getBoundingClientRect();
    return `${one.dataset.name ?? 'tool'}@${Math.round(box.left * 2) / 2},${Math.round(box.top * 2) / 2}`;
  }).join(' '), [bar, tool]);
  const onSwatch = (name) => page.waitForFunction((name) => document.activeElement?.dataset?.name === name, name, { timeout: 3000 }).then(() => true, () => false);
  const stood = await standing();

  await page.click(swatch('accent'));
  const opened = await page.waitForSelector(`${picker} .mg-colour-square`, { timeout: 3000 }).then(() => true, () => false);
  const under = await page.evaluate(([one, picker]) => {
    const s = document.querySelector(one).getBoundingClientRect();
    const p = document.querySelector(picker).getBoundingClientRect();
    return { gap: Math.round(p.top - s.bottom), left: Math.round(p.left - s.left) };
  }, [swatch('accent'), picker]);
  said(opened && under.gap >= 0 && under.gap < 12 && Math.abs(under.left) < 24, `a single press on a swatch opens its picker under it, by its box (${JSON.stringify(under)})`);
  await page.mouse.move(1390, 890);
  const still = await standing();
  said(still === stood && (await page.locator(`${bar} .mg-colourbar-editing`).count()) === 0, `the bar stays as it is: the other swatches and the app's tool where they were (${still})`);
  const look = (name) => page.locator(swatch(name)).evaluate((one) => {
    const style = getComputedStyle(one);
    const accent = getComputedStyle(document.documentElement).getPropertyValue('--mg-accent').trim();
    return { expanded: one.getAttribute('aria-expanded'), color: style.color, ground: style.backgroundColor, shadow: style.boxShadow, under: `${style.borderBottomWidth} ${style.borderBottomStyle}`, ring: `${style.outlineWidth} ${style.outlineStyle}`, accent };
  });
  const chosen = await look('accent');
  const other = await look('line');
  said(
    chosen.expanded === 'true' && chosen.color !== other.color && chosen.ground === 'rgba(0, 0, 0, 0)' && chosen.shadow === 'none' && /^0px|none$/.test(chosen.under) && /^0px|none$/.test(chosen.ring),
    `the chosen swatch is marked only by its words lightening (${chosen.color} beside ${other.color}): no ground, no line under it, no accent, no ring (${chosen.shadow}; ${chosen.under}; ${chosen.ring})`,
  );

  const square = await page.locator(`${picker} .mg-colour-square`).boundingBox();
  await page.mouse.move(square.x + square.width * 0.9, square.y + square.height * 0.1);
  await page.mouse.down();
  await page.mouse.move(square.x + square.width * 0.7, square.y + square.height * 0.3, { steps: 4 });
  const moving = await until(async () => (await variable('--accent')) !== before);
  const midway = await variable('--accent');
  await page.mouse.up();
  said(moving, `the frame takes the colour as it is moved, the pointer still down (${before} → ${midway})`);
  said((await standing()) === stood, 'and with a colour now set, the swatches and the app’s tool have not moved');
  await page.keyboard.press('Escape');
  const restored = await until(async () => (await variable('--accent')) === before && (await page.locator(picker).count()) === 0);
  said(restored && (await onSwatch('accent')), `Esc puts the colour back and closes the picker, the keys on the swatch again (${await variable('--accent')})`);

  await page.keyboard.press('Enter');
  const byEnter = await page.waitForSelector(`${picker} .mg-colour-square`, { timeout: 3000 }).then(() => true, () => false);
  await page.waitForFunction(() => document.activeElement?.classList.contains('mg-colour-square'), null, { timeout: 3000 }).catch(() => {});
  await page.keyboard.press('Tab');
  const tabbed = await page.evaluate((picker) => Boolean(document.activeElement?.closest(picker)) && !document.activeElement.classList.contains('mg-colour-square'), picker);
  said(byEnter && tabbed, 'Enter on a swatch opens its picker, and Tab moves on through the picker');
  await page.locator(`${picker} .mg-swatch-head .mg-input`).fill('#ff3030');
  said(await until(async () => (await variable('--accent')) === '#ff3030'), `the hex typed in the picker, at once (${await variable('--accent')})`);
  await page.click(`${bar} .mg-colourbar-said`);
  const kept = await until(async () => (await page.locator(picker).count()) === 0 && (await variable('--accent')) === '#ff3030');
  said(kept, 'a press outside keeps the colour and closes the picker');

  await page.dblclick(swatch('panel'));
  const byDouble = await until(async () => (await page.locator(picker).count()) === 0);
  said(byDouble, 'a double press ends as it began, closed');
  await page.click(swatch('panel'));
  await page.waitForSelector(`${picker} .mg-swatch-head .mg-input`, { timeout: 3000 });
  await page.locator(`${picker} .mg-swatch-head .mg-input`).fill('#102030');
  said(await until(async () => (await variable('--panel')) === 'rgba(16, 32, 48, 0.8)'), `a six-digit colour keeps the variable's own transparency (${await variable('--panel')})`);
  await page.keyboard.press('Enter');
  await page.waitForSelector(picker, { state: 'detached', timeout: 3000 }).catch(() => {});
  const set = await look('accent');
  const chip = await page.locator(`${swatch('accent')} .mg-swatch-chip`).evaluate((one) => getComputedStyle(one).backgroundColor);
  said(chip === 'rgb(255, 48, 48)' && set.shadow === 'none' && set.expanded === 'false', `a colour set shows in its square, with no line under it (${chip}, ${set.shadow})`);

  // The shot: the picker open under the accent swatch, the bar as it stands.
  await page.click(swatch('accent'));
  await page.waitForSelector(`.mg-colourpicker[data-presence="shown"] .mg-colour-square`);
  await page.mouse.move(1390, 890);
  const box = await page.evaluate(([bar, picker]) => {
    const a = document.querySelector(bar).getBoundingClientRect();
    const b = document.querySelector(picker).getBoundingClientRect();
    const x = Math.min(a.left, b.left);
    const y = Math.min(a.top, b.top);
    return { x: Math.floor(x), y: Math.floor(y), width: Math.ceil(Math.max(a.right, b.right) - x), height: Math.ceil(Math.max(a.bottom, b.bottom) - y + 8) };
  }, [bar, picker]);
  await pictures.look(page, 'colour-bar', { clip: box });
  await page.keyboard.press('Enter');
  await page.waitForSelector(picker, { state: 'detached', timeout: 3000 }).catch(() => {});

  // Heard from its parent alone: a set the page says to itself is not taken.
  await framed().evaluate(() => new Promise((done) => (window.postMessage({ 'moonglass-demo': 'palette', set: { accent: '#00ff00' } }, '*'), setTimeout(done, 100))));
  said((await variable('--accent')) === '#ff3030', 'a set said by anything but its parent is not taken');

  await page.click(`${bar} .mg-colourbar-reset`);
  said(await until(async () => (await variable('--accent')) === before && (await variable('--panel')) === 'rgba(28, 33, 42, 0.8)'), `Reset puts the page's own colours back (${await variable('--accent')})`);
  said(await page.locator(`${bar} .mg-colourbar-reset`).isDisabled(), 'and with nothing set, Reset is not offered (drawn, so the tools after it never move)');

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
