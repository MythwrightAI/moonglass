// A page's icon and a column's, changed where they stand as Mythwright's client changes them (gaps 123 and 124), on the
// demo's Library in its grid iron look: in the Pages tree a page's icon a button of its own, 14 by 20 px and 7 px before
// its name, opening the picker under it with the line neither opened nor carried, `i` on a line doing the same and Esc
// giving the keyboard back, a page read only drawing its icon as part of its line; a column's menu with the app's
// Choose icon… over the kit's lines, opening the picker under the column's head, the icon chosen drawn at 14 px in the
// head in place of its kind's mark and Remove putting the mark back. Its shot `library-icons`.
//
//   node test/library.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('library', said);
const browser = await launch();
const view = '.mg-view:not([hidden]) .demo-library';
const pick = '.mg-iconpick:not([data-presence="leaving"])';
const settled = '.mg-iconpick[data-presence="shown"]';
const line = (id) => `${view} .mg-outline-line[data-line="${id}"]`;
const head = (id) => `${view} [role="columnheader"][data-menu-context="${id}"]`;

const near = (a, b, by = 0.5) => Math.abs(a - b) <= by;
const measurer = (page) => (selector, ...names) =>
  page.evaluate(([selector, names]) => {
    const one = document.querySelector(selector);
    if (!one) return null;
    const box = one.getBoundingClientRect();
    const said = getComputedStyle(one);
    return { x: box.x, y: box.y, width: box.width, height: box.height, right: box.right, bottom: box.bottom, ...Object.fromEntries(names.map((name) => [name, said.getPropertyValue(name)])) };
  }, [selector, names]);

try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, colorScheme: 'dark' });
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
  await palette('Open view: Library');
  await viewOpened(page);
  await page.waitForSelector(`${line('handbook')} > .mg-outline-icon.is-button`);
  const measure = measurer(page);
  const toasts = () => page.evaluate(() => [...document.querySelectorAll('.mg-toast-text')].map((one) => one.textContent));
  const toast = (words) => page.waitForSelector(`.mg-toast-text:text-is("${words}")`, { timeout: 5000 });
  const focused = (selector) => page.waitForFunction((selector) => document.activeElement === document.querySelector(selector), selector, { timeout: 5000 });

  // A page's icon, a button of its own beside its name.
  const button = await measure(`${line('handbook')} > .mg-outline-icon`, 'background-color');
  const name = await measure(`${line('handbook')} > .mg-outline-name`);
  const svg = await measure(`${line('handbook')} > .mg-outline-icon .mg-icon-face`);
  const labelled = await page.evaluate((selector) => document.querySelector(selector)?.getAttribute('aria-label'), `${line('handbook')} > .mg-outline-icon`);
  const archive = await page.evaluate((selector) => {
    const one = document.querySelector(selector);
    return one ? [one.tagName, one.getAttribute('aria-hidden')] : null;
  }, `${line('archive')} > .mg-outline-icon`);
  said(near(button.width, 14) && near(button.height, 20) && near(name.x - button.right, 7) && near(svg.width, 14) && labelled === 'Change the icon of Handbook' && button['background-color'] === 'rgba(0, 0, 0, 0)', `a page's icon is a button ${button.width} by ${button.height} px, ${name.x - button.right} px before its name, its icon ${svg.width} px, said as "${labelled}"`);
  said(archive?.[0] === 'SPAN' && archive[1] === 'true', `a page read only draws its icon as part of its line (${archive?.join(', ')})`);

  // Pressed: the picker under it, the line neither opened nor chosen.
  await page.hover(`${line('handbook')} > .mg-outline-icon`);
  const lit = await measure(`${line('handbook')} > .mg-outline-icon`, 'background-color', 'box-shadow');
  await page.click(`${line('handbook')} > .mg-outline-icon`);
  await page.waitForSelector(`${settled}.is-shelved.is-tinting`);
  await page.waitForFunction(() => document.activeElement?.classList.contains('mg-iconpick-find'));
  const panel = await measure(pick);
  const expanded = await page.evaluate((selector) => document.querySelector(selector)?.getAttribute('aria-expanded'), `${line('handbook')} > .mg-outline-icon`);
  const noneOpened = !(await toasts()).some((one) => one.startsWith('Opened'));
  said(lit['background-color'] !== 'rgba(0, 0, 0, 0)' && lit['box-shadow'].includes('3px') && near(panel.y, button.bottom, 8) && near(panel.width, 320) && expanded === 'true' && noneOpened, `pointed at, its ground reaches 3 px past it; pressed, the picker opens ${(panel.y - button.bottom).toFixed(1)} px under it on Icons, said open, and the page is not opened`);
  await page.keyboard.type('board');
  await page.waitForFunction((pick) => document.querySelector(`${pick} .mg-iconpick-one[aria-selected="true"]`)?.dataset.icon === 'board', pick);
  await page.keyboard.press('Enter');
  await toast('Handbook: board:blue');
  await page.waitForSelector(pick, { state: 'detached' });
  await focused(`${line('handbook')} > .mg-outline-icon`);
  const drawn = await page.evaluate((selector) => document.querySelector(selector)?.dataset.tone, `${line('handbook')} > .mg-outline-icon .mg-icon-face`);
  said(drawn === '4', `an icon found and chosen by Enter is drawn in the line in its tint, the keyboard back on the icon`);

  // The name still opens the page.
  await page.click(`${line('rota')} > .mg-outline-name`);
  await toast('Opened Shift rota');
  said(true, "a press on a page's name still opens it");

  // By the keys: i on a line opens its icon, Esc gives the keyboard back; nothing on a page read only.
  await page.keyboard.press('ArrowDown');
  await page.waitForSelector(`${line('torque')}[aria-selected="true"]`);
  await page.keyboard.press('i');
  await page.waitForSelector(settled);
  const under = await measure(pick);
  const torque = await measure(`${line('torque')} > .mg-outline-icon`);
  await page.waitForFunction(() => document.activeElement?.classList.contains('mg-iconpick-find'));
  await page.keyboard.press('Escape');
  await page.waitForSelector(pick, { state: 'detached' });
  await focused(`${line('torque')} > .mg-outline-icon`);
  await page.keyboard.press('ArrowDown');
  await page.waitForSelector(`${line('archive')}[aria-selected="true"]`);
  await page.keyboard.press('i');
  const stayed = await page.evaluate((pick) => document.querySelector(pick) === null, pick);
  said(near(under.y, torque.bottom, 8) && stayed, `i on a line opens the picker under its icon and Esc gives the keyboard back to it; on a page read only it opens nothing`);

  // A column's menu: the app's Choose icon… over the kit's lines.
  const owner = await measure(head('owner'));
  const kindMark = await page.evaluate((selector) => Boolean(document.querySelector(`${selector} .mg-head-icon .mg-icon`)) && !document.querySelector(`${selector} .mg-icon-face`), head('owner'));
  await page.click(head('owner'), { button: 'right' });
  await page.waitForSelector('.mg-menu-item:has-text("Choose icon…")');
  const lines = await page.evaluate(() => [...document.querySelectorAll('.mg-menu[role="menu"]:not([data-presence="leaving"]) > :is(.mg-menu-item, .mg-menu-line)')].slice(0, 3).map((one) => (one.getAttribute('role') === 'separator' ? '—' : one.textContent.trim())));
  await page.click('.mg-menu-item:has-text("Choose icon…")');
  await page.waitForSelector(`${settled}:not(.is-shelved)`);
  await page.waitForFunction(() => document.activeElement?.classList.contains('mg-iconpick-find'));
  const columnPanel = await measure(pick);
  said(kindMark && lines[0] === 'Choose icon…' && lines[1] === '—' && /^Sort ascending/.test(lines[2] ?? '') && near(columnPanel.y, owner.bottom, 8) && near(columnPanel.height, 366), `a column's menu has the app's ${lines.join(' / ')}; Choose icon… opens the picker of icons alone, ${columnPanel.height} px tall, ${(columnPanel.y - owner.bottom).toFixed(1)} px under the head`);
  await page.click(`${pick} .mg-iconpick-one[data-icon="pin"]`);
  await toast('Owner: pin');
  await page.waitForSelector(pick, { state: 'detached' });
  await page.waitForSelector(`${head('owner')} .mg-head-icon .mg-icon-face`);
  const face = await measure(`${head('owner')} .mg-head-icon .mg-icon-face`);
  await focused(head('owner'));
  said(near(face.width, 14) && near(face.height, 14), `the icon chosen is drawn ${face.width} px in the head in place of its kind's mark, the keyboard back on the head`);

  // By the keys: Shift+F10 on the head, Choose icon… by Enter, Remove.
  await page.keyboard.press('Shift+F10');
  await page.waitForSelector('.mg-menu-item:has-text("Choose icon…")');
  await page.waitForFunction(() => document.activeElement?.textContent?.includes('Choose icon…'));
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${settled}:not(.is-shelved)`);
  const chosen = await page.evaluate((pick) => document.querySelector(`${pick} .mg-iconpick-one.is-chosen`)?.dataset.icon, pick);
  await page.click(`${pick} .mg-iconpick-remove`);
  await toast('Owner: removed');
  await page.waitForFunction((selector) => !document.querySelector(`${selector} .mg-icon-face`) && document.querySelector(`${selector} .mg-head-icon .mg-icon`), head('owner'));
  said(chosen === 'pin', `the menu opened by Shift+F10 on the head, Choose icon… by Enter with the icon chosen marked (${chosen}); Remove puts the kind's mark back`);

  await page.click(`${line('handbook')} > .mg-outline-icon`);
  await page.waitForSelector(settled);
  await page.mouse.move(1900, 1060);
  await pictures.look(page, 'library-icons', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });
  await page.keyboard.press('Escape');
  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('library'));
