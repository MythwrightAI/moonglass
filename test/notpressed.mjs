// What removes but may not be pressed looks so (moonglass-232), in grid iron dark and light: a settings line, a menu's line and a
// button, each once as it may be pressed and once as it may not. The ones that may not are in the ink of any other that may not,
// the settings line's sign with it, and stay so as they are pointed at; pressed, nothing happens; the line says why in its tip and
// the keys pass it by. In the light look a menu's red words are in the look's own red and can be read, at rest and lit
// (moonglass-233). Its shots `not-pressed` and `menu-red-light`.
//
//   node test/notpressed.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('notpressed', said);
const browser = await launch();

try {
  const page = await browser.newPage({ viewport: { width: 900, height: 600 }, colorScheme: 'dark' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => {
    document.documentElement.dataset.theme = 'grid-iron';
    const { preact, jsx, kit } = window.moonglassParts;
    const { app } = window.moonglassDemo;
    window.pressed = [];
    const press = (what) => () => void window.pressed.push(what);
    const cover = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'notpressed' }));
    cover.style.cssText = 'position:fixed;inset:0;z-index:60;padding:24px;background:var(--mg-panel-solid);color:var(--mg-text)';
    const lines = [
      { id: 'export', label: 'Export as CSV', icon: 'copy', disabled: 'There is no run to export yet.', press: press('export') },
      { id: 'may', label: 'Remove the workshop', icon: 'bin', tone: 'error', press: press('may') },
      { id: 'not', label: 'Remove the line', icon: 'bin', tone: 'error', disabled: 'A car is on it: wait until it is through.', press: press('not') },
      { id: 'last', label: 'History', icon: 'clock', press: press('last') },
    ];
    app.menus.add({ id: 'check.notpressed', title: 'Remove', items: () => [{ id: 'other', label: 'Rename', disabled: true, run: press('other') }, { id: 'menu-may', label: 'Remove one', danger: true, run: press('menu-may') }, { id: 'menu-not', label: 'Remove all', danger: true, disabled: true, run: press('menu-not') }] });
    const button = (id, more) => jsx.jsx('button', { type: 'button', id, class: 'mg-control mg-button danger', onClick: press(id), ...more, children: 'Remove' });
    preact.render(
      jsx.jsx('div', { style: { display: 'grid', gap: '20px', width: '300px' }, children: [jsx.jsx(kit.SettingsLines, { label: 'Lines', groups: [{ id: 'g', lines }] }), jsx.jsx('div', { style: { display: 'flex', gap: '12px' }, children: [button('button-may', {}), button('button-not', { disabled: true })] })] }),
      cover,
    );
  });
  await page.waitForSelector('#notpressed .mg-line');
  const inkOf = (selector) => page.evaluate((selector) => getComputedStyle(document.querySelector(selector)).color, selector);
  const named = (name) =>
    page.evaluate((name) => {
      const probe = document.body.appendChild(document.createElement('span'));
      probe.style.color = `var(${name})`;
      const ink = getComputedStyle(probe).color;
      probe.remove();
      return ink;
    }, name);
  const settled = () => page.evaluate(() => Promise.all(document.getAnimations().filter((one) => one.effect?.getTiming().iterations !== Infinity).map((one) => one.finished.catch(() => {}))));
  const line = (id) => `#notpressed [data-line="${id}"]`;

  for (const look of ['dark', 'light']) {
    await page.evaluate((light) => document.documentElement.toggleAttribute('data-light', light), look === 'light');
    await page.mouse.move(890, 590);
    await settled();
    const error = await named('--mg-error');
    const at = { may: await inkOf(line('may')), not: await inkOf(line('not')), other: await inkOf(line('export')), sign: await inkOf(`${line('not')} .mg-line-mark`), otherSign: await inkOf(`${line('export')} .mg-line-mark`) };
    said(at.may === error && at.not === at.other && at.not !== error && at.sign === at.otherSign, `${look}: a settings line that removes but may not be pressed is as faint as any other (${at.not}), one that may in the error ink (${at.may})`);
    await page.hover('#button-not', { force: true });
    await settled();
    said((await inkOf('#button-not')) !== error, `${look}: a button that may not be pressed does not turn red as it is pointed at`);
    await page.hover('#button-may');
    await settled();
    said((await inkOf('#button-may')) === error, `${look}: one that may does`);
  }
  await page.evaluate(() => document.documentElement.removeAttribute('data-light'));
  await page.mouse.move(890, 590);
  await settled();
  await pictures.look(page, 'not-pressed', { clip: { x: 0, y: 0, width: 348, height: 220 } });

  // Pressed, said and passed by.
  await page.locator(line('not')).click({ force: true });
  // A press puts a tip away, and it is back as the line is pointed at again (moonglass-241).
  await page.mouse.move(890, 590);
  await page.hover(line('not'), { force: true });
  await page.waitForSelector('.mg-tip:not([data-presence="leaving"])', { timeout: 3000 }).catch(() => {});
  const tip = await page.locator('.mg-tip').textContent().catch(() => '');
  said((await page.evaluate(() => window.pressed.length)) === 0 && tip === 'A car is on it: wait until it is through.', `pressed, nothing happens, and it says why (${tip})`);
  await page.locator(line('may')).focus();
  await page.keyboard.press('ArrowDown');
  said((await page.evaluate(() => document.activeElement?.dataset.line)) === 'last', 'the keys pass it by');

  // A menu's lines.
  await page.mouse.move(890, 590);
  await page.evaluate(() => window.moonglassDemo.app.menus.show('check.notpressed', { left: 420, top: 60, width: 0, height: 0 }, undefined, false));
  const items = '.mg-menu:not([data-presence="leaving"]) .mg-menu-item';
  await page.waitForSelector(items);
  await settled();
  const inks = await page.evaluate((items) => Object.fromEntries([...document.querySelectorAll(items)].map((one) => [one.textContent.trim(), getComputedStyle(one).color])), items);
  said(inks['Remove all'] === inks.Rename && inks['Remove one'] !== inks.Rename, `a menu's line that removes but may not be pressed is as faint as any other (${inks['Remove all']})`);
  // The red of one that may, in the light look (moonglass-233): the look's own, read on what it lies on, at rest and lit.
  await page.evaluate(() => document.documentElement.setAttribute('data-light', ''));
  await settled();
  const red = () =>
    page.evaluate((items) => {
      const rgb = (text) => { const canvas = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }); const pen = canvas.getContext('2d'); pen.fillStyle = text; pen.fillRect(0, 0, 1, 1); return [...pen.getImageData(0, 0, 1, 1).data]; };
      const line = [...document.querySelectorAll(items)].find((one) => one.textContent.trim() === 'Remove one');
      const menu = rgb(getComputedStyle(line.closest('.mg-menu')).backgroundColor);
      const lit = rgb(getComputedStyle(line).backgroundColor);
      const ground = menu.slice(0, 3).map((one, at) => one + (lit[at] - one) * (lit[3] / 255));
      const light = (of) => of.map((one) => one / 255).map((one) => (one <= 0.04045 ? one / 12.92 : ((one + 0.055) / 1.055) ** 2.4)).reduce((sum, one, at) => sum + one * [0.2126, 0.7152, 0.0722][at], 0);
      const [a, b] = [light(rgb(getComputedStyle(line).color).slice(0, 3)), light(ground)].sort((x, y) => y - x);
      return { ink: getComputedStyle(line).color, ratio: (a + 0.05) / (b + 0.05), lit: line.hasAttribute('data-current') };
    }, items);
  const atRest = await red();
  const menuBox = await page.locator('.mg-menu:not([data-presence="leaving"])').boundingBox();
  await pictures.look(page, 'menu-red-light', { clip: { x: Math.floor(menuBox.x), y: Math.floor(menuBox.y), width: Math.ceil(menuBox.width), height: Math.ceil(menuBox.height) } });
  await page.keyboard.press('ArrowDown');
  await page.waitForSelector(`${items}[data-current]`, { timeout: 3000 }).catch(() => {});
  await settled();
  const lit = await red();
  said(atRest.ink === (await named('--mg-error')) && atRest.ratio >= 4.5 && lit.lit && lit.ratio >= 4.5, `light: a menu's red words are in the look's red and can be read, at rest (${atRest.ratio.toFixed(1)} to 1) and lit (${lit.ratio.toFixed(1)} to 1)`);
  await page.evaluate(() => document.documentElement.removeAttribute('data-light'));
  await page.keyboard.press('Escape');
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('notpressed'));
