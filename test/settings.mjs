// A settings page (decision 0060), on the demo: Help and settings' sections as a whole page (Alt+Shift+S) beside the
// dialog (F1), the same sections in the same order; ↓, ↑, Home and End along the list, the chosen one's mark gliding
// to it and its body drawn beside it; each section at its own address (`/settings/keys`), Back and Forward along them;
// an address opened by itself shows its section; a section added while the page is open is listed at once; sections
// under headings with their glyphs, and a section's main action at its title's right (gap 57). Its shot is
// held to a baseline.
//
//   node test/settings.mjs [address] [--shots] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('settings', said);
const browser = await launch();

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  const hash = () => page.evaluate(() => decodeURIComponent(location.hash));
  const shown = () =>
    page.evaluate(() => {
      const one = document.querySelector('.mg-view:not([hidden]) .mg-settings-page');
      return one
        ? {
            listed: [...one.querySelectorAll('.mg-dialog-section')].map((each) => each.textContent),
            chosen: one.querySelector('.mg-dialog-section[aria-selected="true"]')?.textContent,
            title: one.querySelector('.mg-settings-title')?.textContent,
            focused: document.activeElement?.closest('.mg-settings-page') ? document.activeElement.textContent : null,
          }
        : null;
    });
  const chosen = (title) => page.waitForFunction((title) => document.querySelector('.mg-view:not([hidden]) .mg-settings-page .mg-settings-title')?.textContent === title, title, { timeout: 5000 }).catch(() => {});

  // The dialog's sections, for the page to match.
  await page.keyboard.press('F1');
  await page.waitForSelector('.mg-dialog .mg-dialog-section');
  const inDialog = await page.evaluate(() => [...document.querySelectorAll('.mg-dialog .mg-dialog-section')].map((one) => one.textContent));
  await page.keyboard.press('Escape');
  await page.waitForSelector('.mg-dialog', { state: 'detached', timeout: 3000 });

  // Alt+Shift+S: the same sections as a page, the first shown, at the page's address.
  await page.keyboard.press('Alt+Shift+S');
  await page.waitForSelector('.mg-view:not([hidden]) .mg-settings-page');
  const first = await shown();
  said(first && first.listed.join('|') === inDialog.join('|') && first.chosen === 'Settings' && first.title === 'Settings' && (await hash()) === '#/settings', `Alt+Shift+S opens the dialog's sections as a page (${first?.listed.join(', ')}), the first shown at ${await hash()}`);

  // ↓, End, ↑ and Home along the list, each section at its own address, the keyboard on it and the mark under it.
  await page.locator('.mg-view:not([hidden]) .mg-settings-page .mg-dialog-section[aria-selected="true"]').focus();
  await page.keyboard.press('ArrowDown');
  await chosen('Keyboard shortcuts');
  await page.waitForFunction(() => document.activeElement?.textContent === 'Keyboard shortcuts', null, { timeout: 3000 }).catch(() => {});
  const keys = await shown();
  const keysAt = await hash();
  await page.keyboard.press('End');
  await chosen('About');
  const last = await shown();
  await page.keyboard.press('Home');
  await chosen('Settings');
  const home = await shown();
  said(keys?.title === 'Keyboard shortcuts' && keys.focused === 'Keyboard shortcuts' && keysAt === '#/settings/keys' && last?.title === 'About' && home?.title === 'Settings' && (await hash()) === '#/settings', `↓, End and Home go along the sections, each at its address (${keysAt}), the keyboard on it`);
  await page.keyboard.press('ArrowDown');
  await chosen('Keyboard shortcuts');
  await page.waitForFunction(() => {
    const list = document.querySelector('.mg-view:not([hidden]) .mg-settings-list');
    const mark = list?.querySelector('.mg-section-mark');
    const on = list?.querySelector('[aria-selected="true"]');
    return mark && on && !mark.getAnimations().length && Math.abs(mark.getBoundingClientRect().top - on.getBoundingClientRect().top) < 1;
  }, null, { timeout: 3000 }).then(() => true, () => false);
  const marked = await page.evaluate(() => {
    const list = document.querySelector('.mg-view:not([hidden]) .mg-settings-list');
    return Math.abs(list.querySelector('.mg-section-mark').getBoundingClientRect().top - list.querySelector('[aria-selected="true"]').getBoundingClientRect().top);
  });
  said(marked < 1, `the chosen section's mark rests under it (${marked.toFixed(1)} px off)`);
  await page.mouse.move(700, 840);
  await pictures.look(page, 'settings-page', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });

  // A click on a section; Back and Forward (Alt and the arrows) go along the sections chosen.
  await page.click('.mg-view:not([hidden]) .mg-settings-page .mg-dialog-section:has-text("Tour")');
  await chosen('Tour');
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Alt+ArrowLeft');
  await chosen('Keyboard shortcuts');
  const backed = await hash();
  await page.keyboard.press('Alt+ArrowRight');
  await chosen('Tour');
  said(backed === '#/settings/keys' && (await hash()) === '#/settings/tour', `a click chooses a section, and Back and Forward go along them (${backed}, then ${await hash()})`);

  // Gap 57: the sections under headings with their glyphs, and a section's main action at the right of its title.
  const grouped = await page.evaluate(() => {
    const box = document.querySelector('.mg-view:not([hidden]) .mg-settings-page');
    const head = box.querySelector('.mg-settings-head').getBoundingClientRect();
    const action = box.querySelector('.mg-settings-action');
    const title = box.querySelector('.mg-settings-title').getBoundingClientRect();
    return {
      groups: [...box.querySelectorAll('.mg-settings-heading')].map((one) => `${one.textContent}: ${[...box.querySelectorAll(`.mg-dialog-section[data-group="${one.textContent}"]`)].map((each) => each.textContent).join(', ')}`),
      glyphs: box.querySelectorAll('.mg-dialog-section .mg-settings-glyph svg').length,
      action: action?.textContent,
      atRight: action && Math.abs(head.right - action.getBoundingClientRect().right) < 1 && action.getBoundingClientRect().left > title.left && Math.abs(action.getBoundingClientRect().top + action.getBoundingClientRect().height / 2 - (title.top + title.height / 2)) < 3,
    };
  });
  await page.locator('.mg-view:not([hidden]) .mg-settings-action').focus();
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => [...document.querySelectorAll('.mg-toast')].some((one) => one.textContent.includes('The tour begins')), null, { timeout: 3000 }).catch(() => {});
  const began = await page.evaluate(() => [...document.querySelectorAll('.mg-toast')].some((one) => one.textContent.includes('The tour begins')));
  said(grouped.groups.join(' | ') === 'You: Settings, Keyboard shortcuts | This demo: Tour, About' && grouped.glyphs === 4 && grouped.action === 'Start the tour' && grouped.atRight && began, `sections under their headings (${grouped.groups.join(' | ')}) with their glyphs (${grouped.glyphs}); the section's action at its title's right (${grouped.action}), run by the keys`);

  // An address opened by itself shows its section; a section added while it is open is listed at once.
  await page.goto(`${address}/?still&tier=full#/settings/about`);
  await waitForBadge(page, '.line-badge');
  await page.waitForSelector('.mg-view:not([hidden]) .mg-settings-page');
  await chosen('About');
  const opened = await shown();
  await page.evaluate(() => window.moonglassDemo.app.dialogs.addSection('help', { id: 'late', title: 'Added late', body: () => 'Said late.' }));
  await page.waitForFunction(() => [...document.querySelectorAll('.mg-view:not([hidden]) .mg-settings-page .mg-dialog-section')].some((one) => one.textContent === 'Added late'), null, { timeout: 3000 }).catch(() => {});
  const added = await shown();
  said(opened?.title === 'About' && added?.listed.at(-1) === 'Added late', `an address opened by itself shows its section (${opened?.title}), and a section added later is listed at once`);

  const left = await unreachable(page);
  said(left.length === 0, `every command has keys (${left.join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}
process.exit(end('settings'));
