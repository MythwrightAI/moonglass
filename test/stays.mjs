// ./serve then node test/stays.mjs [address] [--before --any-page] (compare the original build,
// which is not this folder's page).
import assert from 'node:assert/strict';
import { launch, viewOpened } from '../src/check/browser.mjs';
import { readFileSync } from 'node:fs';
import { ownPage } from './ownpage.mjs';

const address = await ownPage();
const browser = await launch();
const before = process.argv.includes('--before');
const file = new URL('./stays-' + (before ? 'before' : 'after') + '.json', import.meta.url);
const lists = {};
const failed = [];
try {
  for (const id of ['demo', 'image-editor', 'spreadsheet', 'simulation', 'content-editor', 'video-editor', ...(before ? [] : ['messaging']), 'notebook']) {
    const page = await browser.newPage({ reducedMotion: 'reduce' });
    page.setDefaultTimeout(8000);
    const url = id === 'demo' ? '/' : id === 'notebook' ? '/examples/stays/' : '/templates/?keep=0&t=' + id;
    await page.goto(address + url);
    // The messaging template draws no tab.
    await page.waitForSelector(id === 'messaging' ? '[data-messaging]' : '.mg-tab');
    await viewOpened(page, { letGo: true });
    await page.keyboard.press('Control+k');
    const names = async selector => {
      const rows = page.locator(selector);
      await rows.first().waitFor();
      return (await rows.allTextContents()).sort();
    };
    // The first span is the name. IDs and key choices have their own spans.
    lists[id] = await names('.mg-palette-list [role="option"] > span:first-child');
    const demo = id === 'demo' && !before;
    const expected = demo ? await names('.mg-palette-list [role="option"]:has(.mg-keychoices) > span:first-child') : lists[id];
    await page.keyboard.press('Escape');
    await page.keyboard.press('?');
    // Commands can recur in several places. The demo omits unbound commands and adds local composer keys.
    const sheet = await names('.mg-sheet-row dt');
    assert.deepEqual([...new Set(sheet)], [...new Set(demo ? [...expected, 'Post note', 'Insert line break'].sort() : expected)], id + ' shortcuts');
    await page.keyboard.press('Escape');
    console.log(id, expected.length, 'shared commands');
    if (id === 'demo' && !before) {
      await page.evaluate(() => window.moonglassDemo.app.openView('boards'));
      await page.waitForSelector('[data-frame-board]');
      await viewOpened(page, { letGo: true });
      await page.keyboard.press('Control+k');
      await page.waitForSelector('.mg-palette-field:focus');
      assert.equal(await page.locator('.mg-palette [id^="cmd-board."]').count(), 6);
    }
    if (id === 'notebook' && !before) {
      for (const action of ['close button', 'middle', 'right', 'Alt+1', 'Control+w', 'Control+Backslash']) {
        await page.reload();
        const tab = page.locator('#tab-notes');
        await tab.focus();
        if (action === 'close button') {
          if (await tab.locator('.mg-tab-close').count()) failed.push(action);
        } else if (action === 'middle' || action === 'right') await tab.click({ button: action });
        else {
          await page.evaluate(() => window.addEventListener('keydown', event => {
            if (event.key === 'w') window.taken = event.defaultPrevented;
          }));
          await page.keyboard.press(action);
          if (action === 'Control+w' && !await page.evaluate(() => window.taken)) failed.push('Ctrl+W passed through');
        }
        if (!await page.locator('[data-view="notes"]').isVisible() || await page.locator('[role="menu"]').count()) failed.push(action);
      }
      await page.reload();
      await page.evaluate(() => {
        const handle = window.moonglassTemplate;
        const layout = handle.layout();
        layout.dock.root.tabs = [];
        handle.apply(layout);
      });
      assert.ok(await page.locator('#tab-notes').isVisible());
      await page.getByText('Window', { exact: true }).click();
      const menu = page.locator('.tpl-menu-list:visible');
      if (await menu.locator('hr, [aria-checked]').count() || !await menu.getByText('Go to Notes').count()) failed.push('Window');
      await menu.getByText('Go to Notes').click();
      await viewOpened(page);
      assert.ok(await page.locator('[data-view="notes"] :focus').count());
      await page.evaluate(() => {
        const app = window.moonglassTemplate.app;
        const line = { kind: 'separator' };
        app.tabLines.add({ id: 'try', items: () => [line, { id: 'a', label: 'First' }, line, line, { id: 'b', label: 'Second' }, line] });
      });
      await page.locator('#tab-notes').click({ button: 'right' });
      const items = await page.locator('.mg-menu [role]').evaluateAll(rows => rows.map(row => row.role));
      assert.equal(items[0], 'menuitem');
      assert.equal(items.at(-1), 'menuitem');
      assert.ok(!items.join().includes('separator,separator'));
      assert.equal(await page.getByText('Close Notes', { exact: true }).count(), 0);
    }
    await page.close();
  }
  console.log('failed', failed);
  assert.deepEqual(failed, []);
  assert.deepEqual(lists, JSON.parse(readFileSync(file)));
} finally {
  await browser.close();
}
