// Nothing is lit before somebody gets there (moonglass-208), in grid iron: menus opened by a press (Sort, the workspace
// switcher, a lane's) have no line lit until an arrow or the pointer, and the first ↓ lights the first; by Shift+F10 the
// first is. A table as its page opens has no row marked, and by a press on its button none either; reached by Tab its first
// row is, and ↓ goes to the second. A card pressed on the board keeps no mark, and one the arrows go to has it.
//
//   node test/unlit.mjs [address]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';

const address = await ownPage();
const { said, end } = reporter();
const browser = await launch();
const menu = '.mg-menu-layer[data-presence="shown"] .mg-menu';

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

  // Menus, each opened by a press on its button.
  const lit = () => page.evaluate((menu) => [...document.querySelectorAll(`${menu} .mg-menu-item`)].map((one, at) => (one.hasAttribute('data-current') ? at : -1)).filter((at) => at >= 0).join(), menu);
  const tried = async (name, button) => {
    await page.click(button);
    await page.waitForSelector(`${menu} .mg-menu-item`);
    // Clear of the menu: a line the pointer happens to rest on would be lit by it.
    const atOnce = await lit();
    await page.keyboard.press('ArrowDown');
    await page.waitForSelector(`${menu} .mg-menu-item[data-current]`, { timeout: 3000 }).catch(() => {});
    const down = await lit();
    const first = await page.evaluate((menu) => [...document.querySelectorAll(`${menu} .mg-menu-item`)].findIndex((one) => one.getAttribute('aria-disabled') !== 'true'), menu);
    await page.keyboard.press('Escape');
    await page.waitForSelector('.mg-menu', { state: 'detached', timeout: 5000 });
    said(atOnce === '' && down === String(first), `${name} opens with nothing lit by a press (${atOnce || 'none'}), and the first ↓ lights its first line (${down})`);
  };
  await palette('Open view: Menus');
  await viewOpened(page);
  await tried("a lane's menu", '.mg-view:not([hidden]) [data-menu="demo.menus.lane"]');
  await palette('Open view: Side inbox');
  await viewOpened(page);
  await tried('the workspace menu', '.mg-view:not([hidden]) .mg-switcher');
  await page.focus('.mg-view:not([hidden]) .mg-switcher');
  await page.keyboard.press('Shift+F10');
  await page.waitForSelector(`${menu} .mg-menu-item`);
  said((await lit()) === '0', 'by Shift+F10 its first line is lit');
  await page.keyboard.press('Escape');
  await page.waitForSelector('.mg-menu', { state: 'detached', timeout: 5000 });

  // A table: none of its rows as it opens, its Sort's menu the same; by Tab the first.
  await page.keyboard.press('Alt+Shift+I');
  const grid = '.mg-view:not([hidden]) .mg-table[data-look="grid"]';
  await page.waitForSelector(`${grid} .mg-row`);
  await viewOpened(page);
  // A table's Sort lists its columns under a box to type in: the same rule.
  await page.click('.mg-view:not([hidden]) .mg-viewtools button[aria-label^="Sort"]');
  const offer = '.mg-view-pick:not([data-presence="leaving"]) .mg-find-offer';
  const box = '.mg-view-pick:not([data-presence="leaving"]) .mg-find-offers-box';
  await page.waitForSelector(offer);
  // The line lit (-1 for none), and whether the keyboard is in the list's box.
  const offered = () => page.evaluate(([offer, box]) => ({
    lit: [...document.querySelectorAll(offer)].findIndex((one) => one.getAttribute('aria-selected') === 'true'),
    keyboard: Boolean(document.activeElement?.matches(box)),
  }), [offer, box]);
  const saw = ({ lit, keyboard }) => `${lit < 0 ? 'no line' : `line ${lit}`} lit, the keyboard ${keyboard ? 'in' : 'not in'} the list`;
  const drawnFirst = await offered();
  // Clear of the list: a line the pointer happens to rest on would be lit by it.
  await page.mouse.move(2, 2);
  // The box is given the keyboard a frame after the list is drawn: a ↓ pressed before that lights nothing (moonglass-420).
  await page.waitForFunction((box) => document.activeElement?.matches(box), box, { timeout: 5000 }).catch(() => {});
  const ready = await offered();
  said(drawnFirst.lit === -1 && ready.lit === -1 && ready.keyboard, `a table's Sort opens with nothing lit by a press (as first drawn: ${saw(drawnFirst)}; then: ${saw(ready)})`);
  await page.keyboard.press('ArrowDown');
  await page.waitForSelector(`${offer}[aria-selected="true"]`, { timeout: 3000 }).catch(() => {});
  const down = await offered();
  said(down.lit === 0, `and the first ↓ lights its first column (${saw(down)})`);
  await page.keyboard.press('Escape');
  await page.waitForSelector('.mg-view-pick', { state: 'detached', timeout: 5000 });
  const rows = () => page.evaluate((grid) => [...document.querySelectorAll(`${grid} .mg-table-rows .mg-row`)].map((one, at) => (one.querySelector('.mg-at') ? at : -1)).filter((at) => at >= 0).join(), grid);
  // Every other row is a little lighter, so a row is held to the one two below it, which stands on the same ground.
  const marked = () => page.evaluate((grid) => {
    const drawn = [...document.querySelectorAll(`${grid} .mg-table-rows .mg-row:not(.mg-row-new)`)].slice(0, 4).map((one) => getComputedStyle(one).backgroundColor + getComputedStyle(one).boxShadow);
    return drawn.length < 4 || drawn.some((one, at) => one !== drawn[at % 2]);
  }, grid);
  await page.mouse.move(2, 2);
  said((await rows()) === '' && !(await marked()), `no row of a table is marked as it opens (${(await rows()) || 'none'})`);
  // In by the keys: from the last stop before it.
  await page.evaluate((grid) => {
    const all = [...document.querySelectorAll('button, input, [tabindex="0"]')].filter((one) => one.tabIndex >= 0 && one.checkVisibility());
    all[all.indexOf(document.querySelector(grid)) - 1].focus();
  }, grid);
  await page.keyboard.press('Tab');
  await page.waitForFunction((grid) => document.activeElement === document.querySelector(grid), grid, { timeout: 3000 }).catch(() => {});
  const tabbed = await rows();
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction((grid) => document.querySelectorAll(`${grid} .mg-table-rows .mg-row`)[1]?.querySelector('.mg-at'), grid, { timeout: 3000 }).catch(() => {});
  said(tabbed === '0' && (await rows()) === '1', `reached by Tab its first row is (${tabbed}), and ↓ goes to the second (${await rows()})`);

  // The board: a card pressed keeps no mark, one the keyboard goes to has it.
  await page.keyboard.press('Alt+b');
  const cards = '.mg-view:not([hidden]) [data-column-id="ordered"] .mg-board-card';
  await page.waitForSelector(cards);
  await viewOpened(page);
  const drawn = (at) => page.evaluate(([cards, at]) => { const s = getComputedStyle(document.querySelectorAll(cards)[at]); return `${s.backgroundColor} ${s.boxShadow}`; }, [cards, at]);
  await page.locator(cards).nth(1).click();
  await page.mouse.move(2, 2);
  await viewOpened(page);
  const pressed = await drawn(1);
  said(pressed === (await drawn(2)), `a card pressed and opened is drawn as the others (${pressed})`);
  await page.keyboard.press('ArrowDown');
  await viewOpened(page);
  said((await drawn(2)) !== (await drawn(1)), 'the card the arrows go to is marked, and the one before it no more');

  said((await unreachable(page)).length === 0, 'every command of the demo has a key or the palette');
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('unlit'));
