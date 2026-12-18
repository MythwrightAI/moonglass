// The Running page's + in grid iron (gap 148), a find box over a grouped list of offers as Mythwright's + of a channel's
// tools panel opens: a popover 340 px wide 6 px in, who it pins for over the box, the box with the keyboard, each group
// under a quiet head at 11.5 px in the faint ink, each offer two rows 45.5 px tall after its mark, where it is at 11.5 px
// faint, the one chosen on the look's third grey; narrowed as words are typed, ↓ and Enter taking one, nothing found
// said, Esc giving the + the keyboard back. The shot `find-offers`.
//
//   node test/findoffers.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('findoffers', said);
const browser = await launch();
const view = '.mg-view:not([hidden]) .demo-running';
const pop = '.mg-popup.mg-find-offers-pop';
const near = (a, b, by = 0.5) => Math.abs(a - b) <= by;

try {
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 }, colorScheme: 'dark' });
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
  await palette('Open view: Running page');
  await viewOpened(page);
  await page.click(`${view} .demo-running-pin`);
  await page.waitForSelector(`${pop} .mg-find-offer`);
  await page.waitForFunction((pop) => document.activeElement?.matches(`${pop} .mg-find-offers-box`), pop, { timeout: 3000 }).catch(() => {});
  // Measured once it has come: as it pops in it is drawn a little smaller.
  await page.waitForSelector(`${pop}[data-presence="shown"]`, { timeout: 3000 }).catch(() => {});

  const read = () =>
    page.evaluate((pop) => {
      const root = document.querySelector(pop);
      const probe = document.createElement('span');
      root.append(probe);
      const ink = (name) => ((probe.style.color = `var(${name})`), getComputedStyle(probe).color);
      const inks = { faint: ink('--mg-faint'), third: ink('--mg-switch-off') };
      probe.remove();
      const box = root.getBoundingClientRect();
      const offers = [...root.querySelectorAll('.mg-find-offer')];
      const head = root.querySelector('.mg-find-offers-head');
      const where = root.querySelector('.mg-find-offer-where');
      const title = root.querySelector('.mg-find-offer-title');
      const mark = root.querySelector('.mg-find-offer-mark');
      const find = root.querySelector('.mg-find-offers-box').getBoundingClientRect();
      const above = root.querySelector('.mg-segmented')?.getBoundingClientRect();
      return {
        inks,
        width: box.width,
        pad: getComputedStyle(root).padding,
        focused: document.activeElement === root.querySelector('.mg-find-offers-box'),
        find: { height: find.height, top: find.top, aboveBottom: above?.bottom },
        heads: [...root.querySelectorAll('.mg-find-offers-head')].map((one) => one.textContent),
        head: head ? [getComputedStyle(head).fontSize, getComputedStyle(head).color, getComputedStyle(head).padding] : null,
        titles: offers.map((one) => one.querySelector('.mg-find-offer-title').textContent),
        heights: offers.map((one) => one.getBoundingClientRect().height),
        title: title ? [getComputedStyle(title).fontSize, getComputedStyle(title).lineHeight] : null,
        where: where ? [getComputedStyle(where).fontSize, getComputedStyle(where).color] : null,
        mark: mark ? mark.getBoundingClientRect().width : null,
        chosen: offers.map((one) => [one.getAttribute('aria-selected'), getComputedStyle(one).backgroundColor]).find((one) => one[0] === 'true'),
        none: root.querySelector('.mg-find-offers-none')?.textContent ?? null,
      };
    }, pop);

  const first = await read();
  said(near(first.width, 340) && first.pad === '6px', `a popover ${first.width} px wide, ${first.pad} in`);
  said(first.focused && near(first.find.top - first.find.aboveBottom, 6), `the box has the keyboard, 6 px under who it pins for (${first.find.height} px tall)`);
  said(first.heads.join(' | ') === 'Hidden from you | Pages' && first.head?.[0] === '11.5px' && first.head?.[1] === first.inks.faint && first.head?.[2] === '8px 8px 3px', `groups under quiet heads (${first.heads.join(', ')}) at ${first.head?.[0]} in the faint ink`);
  said(first.heights.every((one) => near(one, 45.5)) && first.title?.join(' ') === '13px 18.85px', `each offer two rows ${first.heights[0]} px tall, its title at ${first.title?.join(' on ')}`);
  said(first.where?.[0] === '11.5px' && first.where?.[1] === first.inks.faint && near(first.mark, 18), `where it is at ${first.where?.[0]} in the faint ink after its ${first.mark} px mark`);
  said(first.chosen === undefined, 'opened by a press, none is lit');
  await page.mouse.move(10, 890);
  const box = await page.locator(pop).boundingBox();
  await pictures.look(page, 'find-offers', { clip: { x: Math.floor(box.x), y: Math.floor(box.y), width: Math.ceil(box.width), height: Math.ceil(box.height) } });

  await page.keyboard.press('ArrowDown');
  await page.waitForSelector(`${pop} .mg-find-offer[aria-selected="true"]`, { timeout: 3000 }).catch(() => {});
  const lit = await read();
  said(lit.chosen?.[1] === lit.inks.third && (await page.locator(`${pop} .mg-find-offer`).first().getAttribute('aria-selected')) === 'true', `the first ↓ lights the first, on the look's third grey (${lit.chosen?.[1]})`);
  await page.keyboard.type('table');
  await page.waitForFunction((pop) => document.querySelectorAll(`${pop} .mg-find-offer`).length === 2, pop, { timeout: 3000 }).catch(() => {});
  const narrow = await read();
  said(narrow.titles.join(', ') === 'Orders, Stones' && narrow.heads.join() === 'Pages', `narrowed as words are typed (${narrow.titles.join(', ')}), a group with none left headless`);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => [...document.querySelectorAll('.mg-toast')].some((one) => one.textContent.includes('Stones pinned for you')), null, { timeout: 3000 }).catch(() => {});
  said(await page.evaluate(() => [...document.querySelectorAll('.mg-toast')].some((one) => one.textContent.includes('Stones pinned for you'))), '↓ and Enter take Stones');
  await page.waitForSelector(pop, { state: 'detached', timeout: 3000 }).catch(() => {});

  await page.click(`${view} .demo-running-pin`);
  await page.waitForSelector(`${pop} .mg-find-offer`);
  await page.waitForFunction((pop) => document.activeElement?.matches(`${pop} .mg-find-offers-box`), pop, { timeout: 3000 }).catch(() => {});
  await page.keyboard.type('nothing like it');
  await page.waitForSelector(`${pop} .mg-find-offers-none`, { timeout: 3000 }).catch(() => {});
  said((await read()).none === 'Nothing here is called that.', 'nothing found is said');
  await page.keyboard.press('Escape');
  await page.waitForSelector(pop, { state: 'detached', timeout: 3000 }).catch(() => {});
  said(await page.evaluate((view) => document.activeElement === document.querySelector(`${view} .demo-running-pin`), view), 'Esc gives the + the keyboard back');

  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('findoffers'));
