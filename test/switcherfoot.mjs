// The workspace switcher as Mythwright's side panel's foot draws it (gap 179), and a menu of a width of its own, on the
// demo's Side inbox in its grid iron look: the button as wide as the foot's room and 36 px tall, 3 by 8 px in, the name
// at 14 px and 600 on 18.2, the tile 22 px on the raised grey with its letter dim at 12 px; pressed, its menu 256 px
// wide; another workspace chosen by the keys; Esc giving the keyboard back. Its shot `switcher-foot`.
//
//   node test/switcherfoot.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('switcherfoot', said);
const browser = await launch();
const foot = '.mg-view:not([hidden]) .demo-sideinbox-foot';
const near = (a, b, by = 0.5) => Math.abs(a - b) <= by;

try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, colorScheme: 'dark' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  const palette = async (name) => {
    await page.keyboard.press('Control+k');
    await page.waitForSelector('.mg-palette-field');
    await page.keyboard.type(name);
    await page.waitForFunction((name) => document.querySelector('.mg-palette:not([data-presence="leaving"]) .mg-palette-list [aria-selected="true"] span')?.textContent === name, name, { timeout: 5000 });
    await page.keyboard.press('Enter');
    await page.waitForSelector('.mg-palette:not([data-presence="leaving"])', { state: 'detached', timeout: 5000 });
  };
  await palette('Look: grid-iron');
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'grid-iron');
  await palette('Open view: Side inbox');
  await viewOpened(page);
  await page.waitForSelector(`${foot} .mg-switcher`);

  const read = () =>
    page.evaluate((foot) => {
      const box = (one) => {
        if (!one) return null;
        const b = one.getBoundingClientRect();
        const s = getComputedStyle(one);
        return { top: b.top, bottom: b.bottom, left: b.left, right: b.right, width: b.width, height: b.height, size: s.fontSize, line: s.lineHeight, weight: s.fontWeight, colour: s.color, background: s.backgroundColor, padding: s.padding, text: one.textContent };
      };
      const ink = (value) => {
        const probe = document.createElement('span');
        probe.style.color = value;
        document.body.append(probe);
        const said = getComputedStyle(probe).color;
        probe.remove();
        return said;
      };
      const el = document.querySelector(foot);
      return {
        dim: ink('var(--mg-dim)'),
        foot: box(el),
        button: box(el.querySelector('.mg-switcher')),
        name: box(el.querySelector('.mg-switcher-name')),
        tile: box(el.querySelector('.mg-switcher-tile')),
        menu: document.querySelector('.mg-menu') ? { width: document.querySelector('.mg-menu').offsetWidth } : null,
      };
    }, foot);

  let at = await read();
  said(near(at.button.height, 36) && at.button.padding === '3px 8px 3px 6px' && near(at.button.width, at.foot.width - 12, 0.5), `the switcher is ${at.button.width} px wide, the foot's room, and ${at.button.height} px tall, ${at.button.padding} in`);
  said(at.name.size === '14px' && at.name.weight === '600' && at.name.line === '18.2px' && at.name.text === 'Mythwright', `its name at ${at.name.size} and ${at.name.weight} on ${at.name.line}`);
  said(near(at.tile.width, 22) && near(at.tile.height, 22) && at.tile.size === '12px' && at.tile.colour === at.dim && at.tile.text === 'M', `its tile ${at.tile.width} px with its letter (${at.tile.text}) dim at ${at.tile.size}`);

  await page.click(`${foot} .mg-switcher`);
  await page.waitForSelector('.mg-menu-layer[data-presence="shown"] .mg-menu .mg-menu-item');
  at = await read();
  said(near(at.menu.width, 256), `pressed, its menu is ${at.menu.width} px wide, a width of its own`);
  await page.mouse.move(1590, 990);
  await pictures.look(page, 'switcher-foot', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });
  await page.keyboard.press('Escape');
  await page.waitForSelector('.mg-menu', { state: 'detached', timeout: 5000 });
  await page.waitForFunction((foot) => document.activeElement?.matches(`${foot} .mg-switcher`), foot, { timeout: 5000 });
  said(true, 'Esc closes it and gives the switcher the keyboard back');
  await page.keyboard.press('Shift+F10');
  await page.waitForSelector('.mg-menu .mg-menu-item[data-current]');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.waitForFunction((foot) => document.querySelector(`${foot} .mg-switcher-name`)?.textContent === 'Shop', foot, { timeout: 5000 });
  at = await read();
  said(at.tile.text === 'S', 'another workspace is chosen by the keys, its name and tile drawn');
  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('switcherfoot'));
