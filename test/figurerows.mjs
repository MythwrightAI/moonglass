// A table's rows as tall as what they hold (gaps 163 and 178), on the demo's Small parts in its grid iron look. Grants as
// Mythwright's plain table: a row 7 by 10 px in, its words at the top, 43 px with its 28 px Withdraw, a long line of
// words wrapping whole rather than cut. Flags in a panel 12 by 14 px in under a head with no rule, its title at 15 px: a
// flag's row 6 by 10 px in, its name at 13 px, 41 px with its on and off, the heads on the page's ground; on in the
// page's ground on the words' ink, turned by a press and by Space. Its shot `rows-fit`, the two parts alone.
//
//   node test/figurerows.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('figurerows', said);
const browser = await launch();
const grants = '.mg-view:not([hidden]) [data-part="grants"]';
const flags = '.mg-view:not([hidden]) [data-part="flags"]';
const near = (a, b, by = 0.5) => Math.abs(a - b) <= by;

try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1400 }, colorScheme: 'dark' });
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
  await palette('Open view: Small parts');
  await viewOpened(page);
  await page.waitForSelector(`${flags} .mg-figures`);
  // The view gives the keyboard to what it holds a frame or so after it opens: let that come, then let it go.
  await page.waitForFunction(() => document.querySelector('.mg-view:not([hidden])')?.contains(document.activeElement), null, { timeout: 1000 }).catch(() => {});
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  await page.evaluate(() => document.activeElement?.blur());
  await page.locator(flags).scrollIntoViewIfNeeded();

  const at = await page.evaluate(
    ({ grants, flags }) => {
      const probe = document.createElement('span');
      document.body.append(probe);
      const ink = (name) => ((probe.style.color = `var(${name})`), getComputedStyle(probe).color);
      const inks = { text: ink('--mg-text'), bg: ink('--mg-bg') };
      probe.remove();
      const rows = [...document.querySelectorAll(`${grants} tbody tr`)].map((one) => one.getBoundingClientRect().height);
      const cell = getComputedStyle(document.querySelector(`${grants} tbody td`));
      const long = document.querySelector(`${grants} tbody tr:nth-child(2) td:nth-child(2)`);
      const panel = document.querySelector(`${flags} .mg-boxed`);
      const p = getComputedStyle(panel);
      const head = getComputedStyle(panel.querySelector('.mg-boxed-head'));
      const title = getComputedStyle(panel.querySelector('.mg-boxed-title'));
      const row = panel.querySelector('tbody tr');
      const name = getComputedStyle(row.querySelector('td'));
      const th = getComputedStyle(panel.querySelector('th'));
      const on = getComputedStyle(panel.querySelector('button[aria-pressed="true"]'));
      return {
        inks,
        rows,
        pad: cell.padding,
        top: cell.verticalAlign,
        long: { height: long.getBoundingClientRect().height, wraps: getComputedStyle(long).whiteSpace },
        panel: p.padding,
        rule: head.borderBottomWidth,
        title: title.fontSize,
        flag: { height: row.getBoundingClientRect().height, pad: name.padding, middle: name.verticalAlign, size: name.fontSize, line: name.lineHeight },
        ground: th.backgroundColor,
        on: { bg: on.backgroundColor, ink: on.color },
      };
    },
    { grants, flags },
  );
  said(near(at.rows[0], 43) && at.pad === '7px 10px' && at.top === 'top', `a grant's row ${at.rows[0]} px with its Withdraw, ${at.pad} in, its words at the ${at.top}`);
  said(at.long.wraps === 'normal' && at.rows[1] > 43, `a long line of words wraps whole, its row ${at.rows[1]} px`);
  said(at.panel === '12px 14px' && at.rule === '0px' && at.title === '15px', `the flags' panel ${at.panel} in, no rule under its head, its title at ${at.title}`);
  said(near(at.flag.height, 41) && at.flag.pad === '6px 10px' && at.flag.middle === 'middle' && at.flag.size === '13px' && at.flag.line === '18.85px', `a flag's row ${at.flag.height} px, ${at.flag.pad} in, its words in the ${at.flag.middle}, its name at ${at.flag.size} on ${at.flag.line}`);
  said(at.ground === at.inks.bg, `the heads on the page's ground (${at.ground})`);
  said(at.on.bg === at.inks.text && at.on.ink === at.inks.bg, `on in the page's ground on the words' ink`);

  const parts = await page.evaluate(({ grants, flags }) => {
    const a = document.querySelector(grants).getBoundingClientRect();
    const b = document.querySelector(flags).getBoundingClientRect();
    return { x: Math.min(a.left, b.left), y: Math.min(a.top, b.top), right: Math.max(a.right, b.right), bottom: Math.max(a.bottom, b.bottom) };
  }, { grants, flags });
  await page.mouse.move(1590, 1390);
  await pictures.look(page, 'rows-fit', { clip: { x: Math.floor(parts.x) - 4, y: Math.floor(parts.y) - 4, width: Math.ceil(parts.right - parts.x) + 8, height: Math.ceil(parts.bottom - parts.y) + 8 } });

  const button = `${flags} button[aria-label="night-shift in dev"]`;
  await page.click(button);
  await page.waitForFunction((button) => document.querySelector(button)?.getAttribute('aria-pressed') === 'true', button, { timeout: 3000 }).catch(() => {});
  const pressed = await page.evaluate((button) => document.querySelector(button).textContent, button);
  await page.focus(button);
  await page.keyboard.press('Space');
  await page.waitForFunction((button) => document.querySelector(button)?.getAttribute('aria-pressed') === 'false', button, { timeout: 3000 }).catch(() => {});
  const spaced = await page.evaluate((button) => [document.querySelector(button).getAttribute('aria-pressed'), document.querySelector(button).textContent], button);
  said(pressed === 'on' && spaced[0] === 'false' && spaced[1] === 'off', `a flag turned on by a press ("${pressed}") and off by Space ("${spaced[1]}")`);
  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('figurerows'));
