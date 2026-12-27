// The Hotkeys page and F6 (decision 0040), on the demo: Help and settings (F1), Keyboard shortcuts: a command given
// other keys by pressing them, answering to them and no longer to its old ones; keys that clash said before they are
// taken, and left alone on Cancel; Put back; the person's keys exported as JSON, a bad import refused with a sentence
// for each binding, a good one taken; kept across a reload; and F6 and Shift+F6 round the panes, back to where the
// keyboard was in each. Its shot is held to a baseline.
//
//   node test/hotkeys.mjs [address] [--shots] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('hotkeys', said);
const browser = await launch();

try {
  const plain = await browser.newPage();
  await plain.addInitScript(() => localStorage.setItem('moonglass-demo-keys', JSON.stringify({ keys: 1, bindings: [
    { keys: 'ctrl+,', command: 'dialog.yard', context: 'anywhere' },
    { keys: 'f2', command: 'dialog.help', context: 'not-typing' },
    { keys: 'space', command: 'dialog.help', context: 'not-typing' },
  ] })));
  await plain.goto(address + '/?still&tier=full');
  await waitForBadge(plain, '.line-badge');
  await plain.evaluate(() => {
    document.body.appendChild(document.createElement('button')).onclick = () => document.body.dataset.clicked = 'yes';
    document.body.appendChild(document.createElement('input')).focus();
  });
  await plain.keyboard.press('F2');
  await viewOpened(plain);
  said(await plain.locator('body > input:focus').count() === 1, 'F2 leaves the box alone');
  await plain.focus('body > button');
  await plain.keyboard.press('Space');
  said(await plain.getAttribute('body', 'data-clicked') === 'yes', 'Space presses the button');
  await plain.evaluate(() => document.activeElement.blur());
  const title = () => plain.locator('.mg-dialog-title').allTextContents();
  await plain.keyboard.press('F2');
  await viewOpened(plain);
  said((await title()).includes('Help and settings'), 'F2 in not-typing opens Help on the page');
  await plain.waitForSelector('.mg-dialog-section:focus');
  await plain.keyboard.press('Control+,');
  await viewOpened(plain);
  said((await title()).includes('Yard settings'), 'Ctrl+, switches from Help to Yard settings');
  await plain.focus('.mg-dialog-section');
  await plain.keyboard.press('F1');
  await viewOpened(plain);
  said((await title()).includes('Help and settings'), 'F1 switches from a Settings button to Help');
  await plain.close();

  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  const open = async () => {
    await page.evaluate(() => document.activeElement?.blur());
    await page.keyboard.press('F1');
    await page.waitForSelector('.mg-dialog');
    await page.click('.mg-dialog-section:has-text("Keyboard shortcuts")');
    await page.waitForSelector('.mg-hotkeys-row');
  };
  const close = async () => {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
  };
  const row = (id) => page.locator(`.mg-hotkeys-row[data-command="${id}"]`);
  const palette = () => page.locator('.mg-palette:not([data-presence="leaving"])').count();

  const searchKey = async (when, expected) => {
    const keys = await page.locator('.mg-search kbd').allTextContents();
    said(keys.length === (expected ? 1 : 0) && keys.join() === expected, `Search ${when} shows ${keys.join() || 'no key'} (expected ${expected || 'no key'})`);
  };
  await searchKey('at first', 'Ctrl K');

  // A command given other keys by pressing them.
  await open();
  await page.fill('.mg-hotkeys-search', 'all commands');
  const found = await page.locator('.mg-hotkeys-row').count();
  await row('palette.open').locator('button:has-text("Change")').click();
  await page.waitForSelector('.mg-hotkeys-record:focus');
  await page.keyboard.press('Control+e');
  await page.waitForTimeout(150);
  await searchKey('after Change', 'Ctrl E');
  const keys = await row('palette.open').locator('kbd').allTextContents();
  const mine = await row('palette.open').locator('.mg-hotkeys-mine').count();
  await pictures.look(page, 'hotkeys-page', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });
  await close();
  await page.keyboard.press('Control+k');
  await page.waitForTimeout(300);
  const oldKeys = await palette();
  await page.keyboard.press('Control+e');
  await page.waitForTimeout(300);
  const newKeys = await palette();
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  said(found >= 1 && keys.join(',') === 'Ctrl+E' && mine === 1 && oldKeys === 0 && newKeys === 1, `a command given other keys by pressing them answers to them, and not to its old ones (${keys.join(', ')})`);

  // Keys that clash are said before they are taken; Cancel leaves them.
  await open();
  await page.fill('.mg-hotkeys-search', 'all commands');
  await row('palette.open').locator('button:has-text("Change")').click();
  await page.waitForSelector('.mg-hotkeys-record:focus');
  await page.keyboard.press('Alt+b');
  await page.waitForSelector('.mg-hotkeys-clash');
  const clash = await page.locator('.mg-hotkeys-clash p').first().textContent();
  await page.click('.mg-hotkeys-clash button:has-text("Cancel")');
  const kept = await row('palette.open').locator('kbd').allTextContents();
  said(/^Alt\+B is Open view: Board here: it would no longer be\.$/.test(clash ?? '') && kept.join(',') === 'Ctrl+E', `keys that clash are said first (${clash}); Cancel leaves the keys as they were`);

  // Export, and a bad import refused binding by binding; a good one taken.
  await page.click('.mg-hotkeys-tools button:has-text("Export")');
  const exported = await page.locator('.mg-hotkeys-json').inputValue();
  await page.click('.mg-hotkeys-tools button:has-text("Import")');
  await page.fill('.mg-hotkeys-json', JSON.stringify({ bindings: [{ keys: 'hyper+q', command: 'palette.open' }, { keys: 'mod+q', command: 'no.such' }] }));
  await page.click('.mg-hotkeys-share button:has-text("Import them")');
  const refused = await page.locator('.mg-hotkeys-problems li').allTextContents();
  const unbound = JSON.parse(exported).bindings.filter(one => one.command === null);
  await page.fill('.mg-hotkeys-json', JSON.stringify({ keys: 1, bindings: unbound }));
  await page.click('.mg-hotkeys-share button:has-text("Import them")');
  await searchKey('unbound', '');
  await page.click('.mg-hotkeys-tools button:has-text("Import")');
  await page.fill('.mg-hotkeys-json', exported);
  await page.click('.mg-hotkeys-share button:has-text("Import them")');
  await page.waitForTimeout(150);
  await searchKey('after Import', 'Ctrl E');
  said(/"mod\+e"/.test(exported) && refused.length === 2 && /are not keys/.test(refused[0]) && /no command "no.such"/.test(refused[1]) && (await page.locator('.mg-hotkeys-problems').count()) === 0, `the keys go out as JSON; an import is refused binding by binding (${refused.length} sentences), a good one taken`);
  await close();

  // Kept across a reload; Put back gives the command its own keys.
  await page.reload();
  await waitForBadge(page, '.line-badge');
  await page.waitForTimeout(300);
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Control+e');
  await page.waitForTimeout(300);
  await searchKey('after reload', 'Ctrl E');
  const afterReload = await palette();
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  await open();
  await page.fill('.mg-hotkeys-search', 'all commands');
  await row('palette.open').locator('button:has-text("Put back")').click();
  await searchKey('after Put back', 'Ctrl K');
  const back = await row('palette.open').locator('kbd').allTextContents();
  await close();
  await page.keyboard.press('Control+k');
  await page.waitForTimeout(300);
  said(afterReload === 1 && back.join(',') === 'Ctrl+K,Ctrl+Shift+P' && (await palette()) === 1, `the keys are kept across a reload; Put back gives it its own (${back.join(', ')})`);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);

  // F6 round the panes, Shift+F6 back, the keyboard back where it was in each.
  const paneNow = () => page.evaluate(() => { const at = document.activeElement?.closest('[data-pane], [data-group]'); return at ? at.dataset.pane ?? at.dataset.group : null; });
  await page.locator('.mg-commented-text, [data-group="main"] .mg-tab').first().focus();
  const visited = [];
  for (let i = 0; i < 7; i += 1) {
    await page.keyboard.press('F6');
    visited.push(await paneNow());
  }
  await page.keyboard.press('Shift+F6');
  const backOne = await paneNow();
  const distinct = new Set(visited.filter(Boolean));
  said(distinct.size >= 4 && visited.every(Boolean) && backOne === visited.at(-2), `F6 goes round the panes (${[...distinct].join(', ')}), Shift+F6 back (${backOne})`);

  for (const [key, target] of [
    ['F1', '.mg-dialog-section'],
    ['Control+k', '.mg-palette-field'],
    ['Control+Shift+f', '.mg-search-all .mg-palette-field'],
  ]) {
    await page.keyboard.press(key);
    const at = page.locator(target + ':focus');
    await at.waitFor();
    const held = await at.evaluate((one) => [false, true].map((shiftKey) => {
      const free = one.dispatchEvent(new KeyboardEvent('keydown', { key: 'F6', shiftKey, bubbles: true, cancelable: true }));
      const kept = document.activeElement === one;
      one.focus();
      return { free, kept };
    }));
    said(held.every(({ free, kept }) => free && kept), 'F6 both ways stays unclaimed inside ' + target + ' ' + JSON.stringify(held));
    if (key !== 'F1') {
      await page.keyboard.press('F1');
      await viewOpened(page);
      said(await at.count() === 1 && await page.locator('[aria-modal="true"]').count() === 1, 'F1 leaves ' + target + ' alone');
    }
    await page.keyboard.press('Escape');
    await page.waitForSelector('[aria-modal="true"]', { state: 'detached' });
  }

  await page.keyboard.press('Alt+n');
  const field = page.locator('.notes .mg-composer-field');
  await field.waitFor();
  await viewOpened(page);
  await field.focus();
  const home = await paneNow();
  for (const key of ['F6', 'Shift+F6']) {
    const path = [];
    do {
      await page.keyboard.press(key);
      path.push(await paneNow());
    } while (path.at(-1) !== home && path.length < 20);
    said(new Set(path).size >= 4 && path.every(Boolean) && await field.evaluate(one => one === document.activeElement),
      key + ' leaves the composer and comes back through ' + path.join(', '));
  }

  // Give Board a second context only while reading the sheet, leaving the settings shot alone.
  const readSheet = async (expected) => {
    await page.evaluate(() => {
      document.activeElement?.blur();
      window.removeTableKey = window.moonglassDemo.app.keymaps.add({ id: 'test.table', bindings: [
        { keys: 'alt+k', command: 'view.open.board', context: 'table', layer: 'package' },
      ] });
    });
    await page.keyboard.press('?');
    await page.waitForSelector('.mg-sheet-field:focus');
    await page.keyboard.type('Open view: Board');
    const lines = await page.locator('.mg-sheet-row').filter({ has: page.getByText('Open view: Board', { exact: true }) }).evaluateAll(rows =>
      rows.map(row => [row.closest('section').querySelector('h3').textContent, row.querySelector('dd').textContent]));
    said(JSON.stringify(lines) === JSON.stringify([['Anywhere', expected], ['In a table', 'Alt+K']]), 'each place lists its own keys ' + JSON.stringify(lines));
    await page.keyboard.press('Escape');
    await page.waitForSelector('.mg-sheet', { state: 'detached' });
    await page.evaluate(() => window.removeTableKey());
  };
  await readSheet('Alt+B');

  await open();
  await page.fill('.mg-hotkeys-search', 'Open view: Board');
  await row('view.open.board').locator('button:has-text("Change")').click();
  await page.waitForSelector('.mg-hotkeys-record:focus');
  await page.keyboard.press('Control+e');
  await page.waitForSelector('.mg-hotkeys-record', { state: 'detached' });
  await close();
  await readSheet('Ctrl+E');

  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} finally {
  await browser.close();
}
process.exit(end('hotkeys'));
