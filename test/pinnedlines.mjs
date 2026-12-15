// The Pinned lines in grid iron: Pinned listing what is no line of the tree after what is (gap 184), each pinned line
// with its ⋯ shown as it is pointed at and the line's menu by a press on it (gap 214), a ⋯ only on the lines that have a
// menu (gap 211), the tree's lines 30 px as a picker's (gap 214), a pinned thing that is no line opened by the app. The
// shot `pinned-lines`, the panel alone.
//
//   node test/pinnedlines.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('pinnedlines', said);
const browser = await launch();
const panel = '.mg-view:not([hidden]) [data-side="pinned"]';

try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 800 }, colorScheme: 'dark' });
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
  await palette('Open view: Pinned lines');
  await viewOpened(page);
  await page.waitForSelector(`${panel} .mg-outline-quick-line`);
  await page.evaluate(() => document.activeElement?.blur());

  const at = await page.evaluate((panel) => {
    const quick = [...document.querySelectorAll(`${panel} .mg-outline-quick-line`)];
    const lines = [...document.querySelectorAll(`${panel} .mg-outline-line`)];
    return {
      pinned: quick.map((one) => one.textContent.trim()).join(' | '),
      quickMore: quick.map((one) => one.querySelectorAll('.mg-more').length).join(','),
      lines: lines.map((one) => `${one.dataset.line}:${one.querySelectorAll(':scope > .mg-outline-more .mg-more').length}`).join(' '),
      heights: [...new Set(lines.filter((one) => one.dataset.kind === undefined).map((one) => Math.round(one.getBoundingClientRect().height * 10) / 10))].join(','),
    };
  }, panel);
  said(at.pinned === 'Notes | jig.svg | Body line, live', `Pinned lists the tree's own then what is no line of it (${at.pinned})`);
  said(at.quickMore === '1,1,1', `each pinned line has its ⋯ (${at.quickMore})`);
  said(at.lines === 'body:1 body-board:1 body-notes:1 archive:0', `a ⋯ only where a line has a menu (${at.lines})`);
  said(at.heights === '30', `the tree's lines ${at.heights} px tall, as a picker's`);

  const jig = `${panel} .mg-outline-quick-line[data-quick="file:body/jig.svg"]`;
  const opacity = () => page.evaluate((jig) => getComputedStyle(document.querySelector(`${jig} .mg-more`)).opacity, jig);
  const rest = await opacity();
  await page.hover(jig);
  await page.waitForFunction((jig) => getComputedStyle(document.querySelector(`${jig} .mg-more`)).opacity === '1', jig, { timeout: 3000 }).catch(() => {});
  said(rest === '0' && (await opacity()) === '1', `its ⋯ seen only as the line is pointed at (${rest}, then ${await opacity()})`);
  await page.click(`${jig} .mg-more`);
  await page.waitForSelector('.mg-menu .mg-menu-item', { timeout: 3000 });
  const toasts = await page.evaluate(() => document.querySelectorAll('.mg-toast').length);
  await page.click('.mg-menu .mg-menu-item:has-text("Copy link")');
  await page.waitForFunction((was) => [...document.querySelectorAll('.mg-toast')].some((one) => one.textContent.includes('file:body/jig.svg: link copied')) || document.querySelectorAll('.mg-toast').length > was, toasts, { timeout: 3000 }).catch(() => {});
  const told = await page.evaluate(() => [...document.querySelectorAll('.mg-toast')].map((one) => one.textContent).join(' | '));
  said(/file:body\/jig\.svg: link copied/.test(told), `the pinned line's menu is the line's, for it (${told})`);
  await page.click(`${jig} .mg-outline-quick`);
  await page.waitForFunction(() => [...document.querySelectorAll('.mg-toast')].some((one) => one.textContent.includes('jig.svg: opened')), null, { timeout: 3000 }).catch(() => {});
  said(await page.evaluate(() => [...document.querySelectorAll('.mg-toast')].some((one) => one.textContent.includes('jig.svg: opened'))), 'a pinned thing that is no line of the tree opened by the app');

  await page.mouse.move(1190, 790);
  await page.evaluate(() => document.activeElement?.blur());
  await page.waitForFunction((jig) => getComputedStyle(document.querySelector(`${jig} .mg-more`)).opacity === '0', jig, { timeout: 3000 }).catch(() => {});
  await pictures.look(page, 'pinned-lines', { clip: await page.locator(panel).boundingBox() });
  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('pinnedlines'));
