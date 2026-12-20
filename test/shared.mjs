// The first app in two windows and one panel apart. Playwright serves its one page in memory.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { launch } from '../src/check/browser.mjs';
import { paged } from '../scripts/bench/app.mjs';

const browser = await launch();
const folder = mkdtempSync('.shared-');
try {
  execFileSync(process.execPath, ['scripts/panel.mjs', 'new', 'stock', '--app', '--to', folder]);
  const file = folder + '/stock.html';
  assert.equal(await paged(folder, file), null);
  const context = await browser.newContext();
  context.setDefaultTimeout(5000);
  await context.route('**/*', route => route.fulfill({ path: file }));
  const errors = [];
  context.on('weberror', event => errors.push(event.error().message));
  const main = await context.newPage();
  const other = await context.newPage();
  const url = 'http://127.0.0.1/?project=shop#work';
  await main.goto(url);
  await other.goto(url);
  const field = '.stock-one input';
  await other.waitForSelector(field);
  await main.locator('.mg-tab:has-text("One item")').click({ button: 'right' });
  const popup = main.waitForEvent('popup');
  await main.getByText('Open in new window', { exact: true }).click();
  const panel = await popup;
  await panel.waitForSelector(field);
  assert.match(panel.url(), /project=shop&mg-panel=one#work/);
  const alone = async () => {
    assert.equal(await panel.locator('.mg-group').count(), 1);
    assert.equal(await panel.locator('.mg-tab, .mg-topbar').count(), 0);
  };
  await alone();
  console.log('One item opened alone from its tab and kept the project address.');
  const rename = async (page, name) => {
    const input = page.locator(field).first();
    await input.fill(name);
    await input.blur();
  };
  const sees = (page, name) => page.waitForFunction(([field, name]) => document.querySelector(field)?.value === name, [field, name]);
  await main.getByText('Gloves, large', { exact: true }).click();
  await sees(panel, 'Gloves, large');
  console.log('The panel followed the item chosen in the main window.');
  await rename(main, 'Screws');
  await sees(panel, 'Screws');
  await main.keyboard.press('Control+z');
  await sees(panel, 'Gloves, large');
  console.log('The writing window kept its own Undo history and the panel followed Undo.');
  await rename(panel, 'Nails');
  await sees(main, 'Nails');
  await sees(other, 'Nails');
  console.log('Edits went from the main window to the panel and back to both full windows.');
  await main.keyboard.press('Alt+3');
  await other.waitForFunction(() => document.querySelectorAll('.mg-tab').length === 2);
  await panel.keyboard.press('Alt+2');
  await alone();
  await main.keyboard.press('Alt+Shift+l');
  await panel.waitForFunction(() => window.app.settingValues.get('look.appearance') !== 'system');
  await main.reload();
  await sees(main, 'Nails');
  assert.equal(await main.locator('.mg-tab').count(), 2);
  assert.deepEqual(errors, []);
  console.log('Full windows shared their layout. The panel followed appearance and left that layout intact after reload.');
} finally {
  await browser.close();
  rmSync(folder, { recursive: true });
}
