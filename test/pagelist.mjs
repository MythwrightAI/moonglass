// Parts of Mythwright's page list (gaps 202 and 213), on the demo's Page list in its grid iron look. New page under the
// pages a quiet button, 13 px, 28 tall and as wide as its words, a page added by a press; a project's menu in the row
// look as wide as its lines from 168 px, a mark before each, opened by a press and the keys. Its shot `page-list`.
//
//   node test/pagelist.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('pagelist', said);
const browser = await launch();
const view = '.mg-view:not([hidden]) .demo-pagelist';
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
  await palette('Open view: Page list');
  await viewOpened(page);
  await page.waitForSelector(`${view} .mg-prose-new-page-button`);
  await page.mouse.move(10, 990);

  const button = await page.evaluate((view) => {
    const one = document.querySelector(`${view} .mg-prose-new-page-button`);
    const s = getComputedStyle(one);
    const box = one.getBoundingClientRect();
    const prose = one.closest('.mg-prose').getBoundingClientRect();
    const words = [...one.closest('.mg-prose').querySelectorAll('p')].at(-1)?.getBoundingClientRect();
    return { size: s.fontSize, line: s.lineHeight, pad: s.padding, height: box.height, width: box.width, ground: s.backgroundColor, words: one.textContent, narrower: box.width < prose.width / 2, after: words ? box.top >= words.bottom : false };
  }, view);
  said(button.words === '+ New page' && button.line === '18.85px' && button.pad === '0px 8px', `its words "${button.words}" on ${button.line}, ${button.pad} in (gap 236)`);
  said(button.after, 'after everything the page says (gap 236)');
  said(button.size === '13px' && near(button.height, 28) && button.ground === 'rgba(0, 0, 0, 0)' && button.narrower, `New page a quiet button at ${button.size}, ${button.height} px tall and ${button.width.toFixed(1)} wide`);
  await page.click(`${view} .mg-prose-new-page-button`);
  await page.waitForFunction((view) => [...document.querySelectorAll(`${view} .mg-prose a, ${view} .mg-prose [data-page-block]`)].some((one) => one.textContent.includes('Untitled')), view, { timeout: 3000 }).catch(() => {});
  said(await page.evaluate((view) => document.querySelector(`${view} .mg-prose`).textContent.includes('Untitled'), view), 'a press adds a page');

  const box = await page.locator(view).boundingBox();
  await pictures.look(page, 'page-list', { clip: { x: Math.floor(box.x), y: Math.floor(box.y), width: Math.ceil(box.width), height: Math.ceil(box.height) } });

  await page.click(`${view} .demo-pagelist-head .mg-icon-button`);
  await page.waitForSelector('.mg-menu[data-look="row"] .mg-menu-item', { timeout: 3000 });
  await page.waitForFunction(() => document.querySelector('.mg-menu[data-look="row"]')?.getAttribute('data-presence') !== 'entering', null, { timeout: 3000 }).catch(() => {});
  const menu = await page.evaluate(() => {
    const one = document.querySelector('.mg-menu[data-look="row"]');
    const items = [...one.querySelectorAll('.mg-menu-item')];
    const widest = Math.max(...items.map((item) => item.scrollWidth));
    return { width: one.offsetWidth, widest, marks: items.filter((item) => item.querySelector('.mg-menu-mark, .mg-icon')).length, focused: Boolean(document.activeElement?.closest('.mg-menu')) };
  });
  said(menu.width >= 168 && menu.width < 180 && menu.marks === 3, `the project's menu ${menu.width.toFixed(1)} px wide, as wide as its lines from 168, a mark before each`);
  said(menu.focused, 'the keyboard is in the menu');
  // Opened by a press no line is lit: the first ↓ is Open, the next Rename (moonglass-208).
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => [...document.querySelectorAll('.mg-toast')].some((one) => one.textContent.includes('Plant: renamed')), null, { timeout: 3000 }).catch(() => {});
  said(await page.evaluate(() => [...document.querySelectorAll('.mg-toast')].some((one) => one.textContent.includes('Plant: renamed'))), '↓ and Enter run a line');
  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('pagelist'));
