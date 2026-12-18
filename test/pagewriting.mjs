// A page being written, as Mythwright's (moonglass-91 and 94, gaps 250 and 253), in grid iron. The Spec with a bar: words
// chosen in a page with comments offer no Comment of its own beside them, and the bar's Comment begins a thread on them
// through the handle the page gave the app, its card standing with the words lit; with nothing chosen it begins none and
// the app says so. The Narrow margin: a page whose margin has room for the grip alone, the handle the grip alone 18 px
// against the block pointed at, its room before the words kept, pressed for the block's menu, with no +. The Tight margin,
// 18 px: the grip there all the same, against the words and not over them, inside the margin, pressed for the menu
// (decision 0194). The shots `grip-alone` and `grip-tight`.
//
//   node test/pagewriting.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('pagewriting', said);
const browser = await launch();
const bar = '.mg-view:not([hidden]) .demo-spec-bar';
const narrow = '.mg-view:not([hidden]) .demo-writer';

const wordsAt = (page, quote) =>
  page.evaluate(
    ({ bar, quote }) => {
      const root = document.querySelector(`${bar} .mg-commented-page`);
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const at = node.data.indexOf(quote);
        if (at < 0) continue;
        const range = document.createRange();
        range.setStart(node, at);
        range.setEnd(node, at + quote.length);
        const box = range.getBoundingClientRect();
        return { left: box.left, top: box.top, right: box.right, bottom: box.bottom };
      }
      return null;
    },
    { bar, quote },
  );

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
  const frame = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  await palette('Look: grid-iron');
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'grid-iron');

  // The Spec with a bar: the bar's Comment begins a thread on the words chosen.
  await palette('Open view: Spec with a bar');
  await viewOpened(page);
  await page.waitForSelector(`${bar} .mg-commented-threads [data-thread]`);
  await page.click(`${bar} .demo-specpage-bar .mg-icon-worded`);
  said(await page.waitForFunction(() => [...document.querySelectorAll('.mg-toast')].some((one) => one.textContent.includes('Choose words of the page')), null, { timeout: 3000 }).then(() => true, () => false), "with nothing chosen the bar's Comment begins none, and the app says so");
  const five = await wordsAt(page, 'five stations');
  await page.mouse.move(five.left + 1, (five.top + five.bottom) / 2);
  await page.mouse.down();
  await page.mouse.move(five.right - 1, (five.top + five.bottom) / 2, { steps: 4 });
  await page.mouse.up();
  await frame();
  await frame();
  said((await page.$(`${bar} .mg-commented-ask`)) === null, 'words chosen offer no Comment of the page\'s own beside them');
  await page.click(`${bar} .demo-specpage-bar .mg-icon-worded`);
  await page.waitForSelector(`${bar} [data-thread="new"] textarea`, { timeout: 3000 }).catch(() => {});
  const draft = await page.evaluate((bar) => {
    const card = document.querySelector(`${bar} [data-thread="new"]`);
    return { card: !!card, quote: card?.querySelector('q, .mg-thread-quote')?.textContent ?? null, lit: [...(CSS.highlights.get('mg-commented-open') ?? [])].map((range) => range.toString()) };
  }, bar);
  said(draft.card && draft.lit.includes('five stations'), `the bar's Comment begins a thread on the words chosen through the page's handle, its card standing with them lit (${draft.lit.join(', ') || 'none lit'})`);

  /** A page in a margin of its own opened and its second block pointed at: how its grip stands, its shot, and its press. */
  const gripIn = async (view, shot) => {
    await palette(`Open view: ${view}`);
    await viewOpened(page);
    await page.waitForSelector(`${narrow} .demo-writer-page p`);
    const second = await page.evaluate((narrow) => {
      const one = document.querySelector(`${narrow} .demo-writer-page`).children[1];
      const box = one.getBoundingClientRect();
      return { id: one.dataset.id, x: box.left + 40, y: box.top + box.height / 2 };
    }, narrow);
    await page.mouse.move(second.x, second.y);
    await page.waitForSelector(`${narrow} .mg-block-handle[data-shown="true"][data-block="${second.id}"]`, { timeout: 3000 }).catch(() => {});
    const handle = await page.evaluate(([narrow, id]) => {
      const holder = document.querySelector(narrow);
      const held = holder.querySelector('.mg-block-handle');
      const block = holder.querySelector('.demo-writer-page').querySelector(`[data-id="${id}"]`);
      const grip = held.querySelector('.mg-block-grip').getBoundingClientRect();
      return {
        room: held.dataset.room,
        shown: held.dataset.shown,
        add: getComputedStyle(held.querySelector('.mg-block-add')).display,
        grip: `${Math.round(grip.width)}x${Math.round(grip.height)}`,
        clear: Math.round(block.getBoundingClientRect().left - grip.right),
        inside: Math.round(grip.left - holder.getBoundingClientRect().left),
      };
    }, [narrow, second.id]);
    const box = await page.locator(`${narrow} .mg-block-handle`).boundingBox();
    await pictures.look(page, shot, { clip: { x: Math.floor(box.x) - 4, y: Math.floor(box.y) - 4, width: 120, height: Math.ceil(box.height) + 8 } });
    await page.click(`${narrow} .mg-block-handle .mg-block-grip`);
    const menu = await page.waitForSelector('.mg-menu', { timeout: 3000 }).then(() => true, () => false);
    await page.keyboard.press('Escape');
    await page.waitForSelector('.mg-menu', { state: 'detached', timeout: 5000 });
    return { ...handle, menu };
  };

  // The Narrow margin: the grip alone, its room before the words kept.
  const alone = await gripIn('Narrow margin', 'grip-alone');
  said(alone.room === 'grip' && alone.add === 'none' && alone.grip === '18x24' && alone.clear === 6, `in a margin of 30 px the handle is the grip alone (${alone.room}), ${alone.grip}, ${alone.clear} px clear of the words, no + (as Mythwright's narrow margin)`);
  said(alone.menu, "the grip pressed opens the block's menu");

  // The Tight margin, no wider than the grip: it is there all the same.
  const tight = await gripIn('Tight margin', 'grip-tight');
  said(tight.room === 'grip' && tight.shown === 'true' && tight.add === 'none' && tight.grip === '18x24' && tight.clear === 0 && tight.inside === 0, `in a margin of 18 px the grip is as large (${tight.grip}), against the words and not over them (${tight.clear} px clear), inside the margin (${tight.inside} px from its edge)`);
  said(tight.menu, 'pressed there it opens the menu as well');

  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('pagewriting'));
