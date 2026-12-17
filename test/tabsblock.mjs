// A page's tabs block (gap 309), on the demo's Tabs block in grid iron, measured as Mythwright's page draws one: a row of
// tabs 32 px tall at 14 px on 23.52, the one open at 600 in the words' ink with a line of it 2 px under it on a rule 1 px
// across the block, the rest dim at 500; the arrows along the row and Enter choosing. Its tabs written where they stand: F2
// and a double press write a name over its tab, Enter keeping it and Esc leaving it; + adds one, named as it comes; Alt and
// an arrow move one, and a tab carried lands where its line shows; a right press opens Rename, Move left, Move right and
// Remove, one holding words asked of first and one holding nothing going at once. By the keys alone: Tab to +, Shift+F10
// opening the tab's menu with each line's key and the app's own line, Delete removing a tab. The shot `tabs-block`.
//
//   node test/tabsblock.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('tabsblock', said);
const browser = await launch();
const view = '.mg-view:not([hidden]) .demo-tabsblock';
const tab = `${view} .mg-tabsblock-tab`;
const near = (a, b, by = 0.5) => Math.abs(a - b) <= by;

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark', reducedMotion: 'reduce' });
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
  await palette('Open view: Tabs block');
  await viewOpened(page, { letGo: true });
  await page.waitForSelector(tab);

  const names = () => page.evaluate((tab) => [...document.querySelectorAll(tab)].map((one) => one.textContent).join(','), tab);
  const openName = () => page.evaluate((tab) => document.querySelector(`${tab}[aria-selected="true"]`)?.textContent, tab);
  const held = () => page.evaluate(() => document.activeElement?.textContent || document.activeElement?.tagName);
  const shown = () => page.evaluate((view) => document.querySelector(`${view} .mg-tabsblock-panel:not([hidden])`)?.textContent, view);
  const ink = (value) =>
    page.evaluate((value) => {
      const probe = document.createElement('span');
      probe.style.color = value;
      document.body.append(probe);
      const said = getComputedStyle(probe).color;
      probe.remove();
      return said;
    }, value);

  // As Mythwright's page draws it.
  const at = await page.evaluate((view) => {
    const box = (one) => {
      const b = one.getBoundingClientRect();
      const s = getComputedStyle(one);
      return { left: b.left, right: b.right, top: b.top, bottom: b.bottom, width: b.width, height: b.height, size: s.fontSize, line: s.lineHeight, weight: s.fontWeight, colour: s.color, ground: s.backgroundColor };
    };
    const top = document.querySelector(`${view} .mg-tabsblock-top`);
    const tabs = [...document.querySelectorAll(`${view} .mg-tabsblock-tab`)];
    return {
      tabs: tabs.map(box),
      mark: box(document.querySelector(`${view} .mg-tabsblock-mark`)),
      top: box(top),
      rule: `${getComputedStyle(top).borderBottomWidth} ${getComputedStyle(top).borderBottomStyle} ${getComputedStyle(top).borderBottomColor}`,
      block: box(document.querySelector(`${view} .mg-tabsblock`)),
    };
  }, view);
  const [notes, news] = at.tabs;
  const text = await ink('var(--mg-text)');
  const dim = await ink('var(--mg-dim)');
  const strong = await ink('var(--mg-line-strong)');
  said(at.tabs.every((one) => near(one.height, 32) && one.size === '14px' && one.line === '23.52px') && notes.weight === '600' && news.weight === '500', `a tab is ${notes.height} px tall at ${notes.size} on ${notes.line}, the one open at ${notes.weight} and the rest at ${news.weight}`);
  said(notes.colour === text && news.colour === dim, `the one open in the words' ink (${notes.colour}), the rest dim (${news.colour})`);
  said(near(at.mark.height, 2) && near(at.mark.bottom, notes.bottom, 0.6) && near(at.mark.left, notes.left, 0.6) && near(at.mark.width, notes.width, 0.6) && at.mark.ground === text, `a line ${at.mark.height} px in the words' ink under the one open (${at.mark.width.toFixed(1)} px)`);
  said(at.rule === `1px solid ${strong}` && near(at.top.width, at.block.width, 0.5) && near(notes.bottom, at.top.bottom - 1, 0.6), `on a rule across the block (${at.rule})`);
  await page.mouse.move(1430, 890);
  await pictures.look(page, 'tabs-block', { clip: await page.locator(view).boundingBox() });

  // The keys along the row: Tab to the one open, → along, Enter choosing.
  await page.focus(`${tab}[aria-selected="true"]`);
  await page.keyboard.press('ArrowRight');
  const along = await held();
  await page.keyboard.press('Enter');
  await page.waitForFunction((tab) => document.querySelector(`${tab}[aria-selected="true"]`)?.textContent === 'News', tab, { timeout: 3000 });
  said(along === 'News' && (await shown()).includes('41 cars'), `→ goes along the row (${along}) and Enter opens it, its words shown`);

  // A name written over its tab: F2, Enter keeping it; Esc leaving another; a double press too.
  const box = `${view} .mg-tabsblock-rename`;
  await page.keyboard.press('F2');
  await page.waitForSelector(`${box}:focus`);
  const over = await page.evaluate(([box, tab]) => {
    const field = document.querySelector(box).getBoundingClientRect();
    const under = [...document.querySelectorAll(tab)].find((one) => one.textContent === 'News').getBoundingClientRect();
    return { field: document.querySelector(box).value, chosen: document.querySelector(box).selectionEnd - document.querySelector(box).selectionStart, at: Math.abs(field.left - under.left) + Math.abs(field.top - under.top) };
  }, [box, tab]);
  await page.keyboard.type('Updates');
  await page.keyboard.press('Enter');
  await page.waitForFunction((tab) => [...document.querySelectorAll(tab)].some((one) => one.textContent === 'Updates'), tab, { timeout: 3000 });
  await page.waitForFunction(() => document.activeElement?.textContent === 'Updates', null, { timeout: 3000 });
  said(over.field === 'News' && over.chosen === 4 && over.at < 1.5 && (await names()) === 'Notes,Updates,Markets' && (await openName()) === 'Updates', `F2 writes the name over its tab, chosen (${over.field}), and Enter keeps it with the keyboard back on it (${await names()})`);
  await page.keyboard.press('F2');
  await page.waitForSelector(`${box}:focus`);
  await page.keyboard.type('Never');
  await page.keyboard.press('Escape');
  await page.waitForSelector(box, { state: 'detached' });
  await page.dblclick(`${tab}:text-is("Notes")`);
  await page.waitForSelector(`${box}:focus`);
  await page.keyboard.type('Updates');
  await page.keyboard.press('Enter');
  await page.waitForSelector(box, { state: 'detached' });
  said((await names()) === 'Updates 2,Updates,Markets', `Esc leaves a name as it was, and a double press writes one, kept apart from another's by a number (${await names()})`);

  // + adds a tab, named as it comes.
  await page.hover(`${view} .mg-tabsblock-top`);
  await page.click(`${view} .mg-tabsblock-add`);
  await page.waitForSelector(`${box}:focus`);
  const fresh = await page.evaluate((box) => document.querySelector(box).value, box);
  await page.keyboard.type('Paint');
  await page.keyboard.press('Enter');
  await page.waitForFunction((tab) => [...document.querySelectorAll(tab)].some((one) => one.textContent === 'Paint'), tab, { timeout: 3000 });
  said(fresh === 'New tab' && (await names()) === 'Updates 2,Updates,Markets,Paint' && (await openName()) === 'Paint', `+ adds a tab at the end, open and named as it comes (${fresh}, then ${await names()})`);

  // Moved by Alt and an arrow, the keyboard with it.
  await page.waitForFunction(() => document.activeElement?.textContent === 'Paint', null, { timeout: 3000 });
  await page.keyboard.press('Alt+ArrowLeft');
  await page.waitForFunction((tab) => [...document.querySelectorAll(tab)].map((one) => one.textContent).join() === 'Updates 2,Updates,Paint,Markets', tab, { timeout: 3000 });
  await page.waitForFunction(() => document.activeElement?.textContent === 'Paint', null, { timeout: 3000 });
  said((await openName()) === 'Paint', `Alt and ← move it left, still open and with the keyboard (${await names()})`);

  // Carried by the pointer: the first let go past the last lands at the end, its line shown on the way.
  const first = await page.locator(`${tab}:text-is("Updates 2")`).boundingBox();
  const last = await page.locator(`${tab}:text-is("Markets")`).boundingBox();
  await page.mouse.move(first.x + first.width / 2, first.y + first.height / 2);
  await page.mouse.down();
  await page.mouse.move(first.x + first.width / 2 + 20, first.y + first.height / 2, { steps: 4 });
  await page.mouse.move(last.x + last.width + 4, last.y + last.height / 2, { steps: 8 });
  const line = await page.evaluate(([view, right]) => {
    const drop = document.querySelector(`${view} .mg-tabsblock-drop`)?.getBoundingClientRect();
    return drop ? Math.abs(drop.left + 1 - right) : null;
  }, [view, last.x + last.width]);
  await page.mouse.up();
  await page.waitForFunction((tab) => [...document.querySelectorAll(tab)].map((one) => one.textContent).join() === 'Updates,Paint,Markets,Updates 2', tab, { timeout: 3000 });
  said(line !== null && line < 2 && (await openName()) === 'Paint', `a tab carried shows where it lands (${line?.toFixed(1)} px off the last's edge) and lands there, the open one kept (${await names()})`);

  // A tab's menu by a right press: what may be done to it where it stands.
  const menuOf = async (name) => {
    await page.click(`${tab}:text-is("${name}")`, { button: 'right' });
    await page.waitForSelector('.mg-menu .mg-menu-item');
    return lines();
  };
  // A menu's lines by their words, and the key each says beside them.
  const lines = () => page.evaluate(() => [...document.querySelectorAll('.mg-menu .mg-menu-item')].map((one) => [one.querySelector('.mg-menu-label')?.textContent, one.querySelector('kbd')?.textContent].filter(Boolean).join(' ')).join(','));
  const items = await menuOf('Updates');
  await page.locator('.mg-menu .mg-menu-item', { hasText: 'Move right' }).click();
  await page.waitForFunction((tab) => [...document.querySelectorAll(tab)].map((one) => one.textContent).join() === 'Paint,Updates,Markets,Updates 2', tab, { timeout: 3000 });
  said(items === 'Rename F2,Move right Alt+→,Edit as text,Remove Delete', `a right press opens Rename, Move right, the app's own line and Remove for the first, each with its key (${items}), and Move right moves it`);

  // Removed: one holding nothing at once; one holding words asked of first, Cancel keeping it.
  await menuOf('Markets');
  await page.locator('.mg-menu .mg-menu-item', { hasText: 'Remove' }).click();
  await page.waitForFunction((tab) => ![...document.querySelectorAll(tab)].some((one) => one.textContent === 'Markets'), tab, { timeout: 3000 });
  const asked = await page.locator('.mg-asked').count();
  await menuOf('Updates');
  await page.locator('.mg-menu .mg-menu-item', { hasText: 'Remove' }).click();
  await page.waitForSelector('.mg-asked [role="dialog"]');
  const question = await page.locator('.mg-asked [role="dialog"]').innerText();
  await page.locator('.mg-asked button', { hasText: 'Cancel' }).click();
  await page.waitForFunction(() => !document.querySelector('.mg-asked'), null, { timeout: 5000 });
  const kept = await names();
  await menuOf('Updates');
  await page.locator('.mg-menu .mg-menu-item', { hasText: 'Remove' }).click();
  await page.waitForSelector('.mg-asked .mg-button.danger');
  await page.locator('.mg-asked .mg-button.danger').click();
  await page.waitForFunction((tab) => [...document.querySelectorAll(tab)].map((one) => one.textContent).join() === 'Paint,Updates 2', tab, { timeout: 5000 });
  said(asked === 0 && question.includes('Remove Updates?') && kept === 'Paint,Updates,Updates 2', `one holding nothing goes at once; one holding words is asked of first ("${question.split('\n')[0]}"), Cancel keeping it`);
  said((await names()) === 'Paint,Updates 2' && ['Paint', 'Updates 2'].includes(await openName()), `Remove takes it away, a tab still open (${await openName()})`);

  // By the keys alone: Tab from the row to +, Enter adding one named as it comes.
  await page.focus(`${tab}[aria-selected="true"]`);
  await page.keyboard.press('Tab');
  const plus = await page.evaluate(() => document.activeElement?.getAttribute('aria-label'));
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${box}:focus`);
  await page.keyboard.type('Scrap');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.activeElement?.textContent === 'Scrap', null, { timeout: 3000 });
  said(plus === 'Add a tab' && (await names()) === 'Paint,Updates 2,Scrap', `Tab reaches + from the row (${plus}) and Enter adds a tab named as it comes, the keyboard on it (${await names()})`);

  // Shift+F10 opens its menu with each line's key; Esc gives the keyboard back to the tab.
  await page.keyboard.press('Shift+F10');
  await page.waitForSelector('.mg-menu .mg-menu-item');
  const keyed = await lines();
  await page.keyboard.press('Escape');
  await page.waitForSelector('.mg-menu', { state: 'detached', timeout: 3000 });
  await page.waitForFunction(() => document.activeElement?.textContent === 'Scrap', null, { timeout: 3000 });
  said(keyed === 'Rename F2,Move left Alt+←,Edit as text,Remove Delete', `Shift+F10 opens the tab's menu, each line with its key (${keyed}), and Esc gives the keyboard back`);

  // Delete removes: one holding nothing at once, the keyboard on the tab before it; one holding words asked of, Esc keeping it.
  await page.keyboard.press('Delete');
  await page.waitForFunction((tab) => [...document.querySelectorAll(tab)].map((one) => one.textContent).join() === 'Paint,Updates 2', tab, { timeout: 3000 });
  await page.waitForFunction(() => document.activeElement?.textContent === 'Updates 2', null, { timeout: 3000 });
  await page.keyboard.press('Delete');
  await page.waitForSelector('.mg-asked [role="dialog"]');
  const asking = await page.locator('.mg-asked [role="dialog"]').innerText();
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('.mg-asked'), null, { timeout: 5000 });
  await page.waitForFunction(() => document.activeElement?.textContent === 'Updates 2', null, { timeout: 3000 });
  said((await names()) === 'Paint,Updates 2' && asking.includes('Remove Updates 2?'), `Delete removes a tab holding nothing at once and asks of one holding words, Esc keeping it with the keyboard (${await names()})`);

  // The app's own line, chosen by the keys: here the block's words whole as text.
  await page.keyboard.press('Shift+F10');
  await page.waitForSelector('.mg-menu .mg-menu-item');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${view} .demo-tabsblock-text`, { timeout: 3000 });
  const whole = await page.locator(`${view} .demo-tabsblock-text`).innerText();
  said(whole.includes('## Paint') && whole.includes('## Updates 2') && whole.includes('paint shop'), `the app's own line is the app's to run: the block's words whole as text (${whole.split('\n').length} lines)`);

  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('tabsblock'));
