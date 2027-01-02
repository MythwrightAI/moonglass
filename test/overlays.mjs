// The overlays as Mythwright's client draws them, worn by its looks (gaps 152, 153, 180 and 181), on the demo in grid
// iron: the palette and Search everything 780 px wide 12vh from the top, the field 43.75 px tall with no line of its own,
// a command 36 px tall and a found thing 38; the keys' sheet 620 px wide, its title at 13 px, its groups at 11 px, a
// key's line 32 px; a short dialog 12vh from the top and a toast 380 px wide, 9 by 12 px in, 40 px from the right and
// 60 from the foot; and the same overlays as the kit's own look draws them elsewhere. Its shot `overlays-palette`.
//
//   node test/overlays.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';
import { tabRound } from './tabround.mjs';

const address = await ownPage();
const { said, end } = reporter();
const pictures = baselines('overlays', said);
const browser = await launch();
const near = (a, b, by = 0.5) => Math.abs(a - b) <= by;
const W = 1600;
const H = 1000;

try {
  const page = await browser.newPage({ viewport: { width: W, height: H }, colorScheme: 'dark' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  const box = (selector) =>
    page.evaluate((selector) => {
      const one = document.querySelector(selector);
      if (!one) return null;
      const b = one.getBoundingClientRect();
      const s = getComputedStyle(one);
      return { rule: s.borderBottomWidth, top: b.top, bottom: b.bottom, left: b.left, right: b.right, width: one.offsetWidth, height: b.height, size: s.fontSize, line: s.lineHeight, weight: s.fontWeight, padding: s.padding };
    }, selector);
  const palette = async (name) => {
    await page.keyboard.press('Control+k');
    await page.waitForSelector('.mg-palette-field');
    await page.keyboard.type(name);
    await page.waitForFunction((name) => document.querySelector('.mg-palette:not([data-presence="leaving"]) .mg-palette-list [aria-selected="true"] span')?.textContent === name, name, { timeout: 5000 });
    await page.keyboard.press('Enter');
    await page.waitForSelector('.mg-palette:not([data-presence="leaving"])', { state: 'detached', timeout: 5000 });
  };
  const steady = (selector) => page.waitForFunction((selector) => document.querySelector(selector)?.closest('[data-presence]')?.dataset.presence !== 'entering', selector, { timeout: 5000 });

  // The kit's own look first: the palette 560 px wide 14vh down, its field with its line.
  await page.keyboard.press('Control+k');
  await page.waitForSelector('.mg-palette .mg-palette-field');
  await steady('.mg-palette');
  const own = { dialog: await box('.mg-palette'), field: await box('.mg-palette-field') };
  said(near(own.dialog.width, 560) && near(own.dialog.top, 0.14 * H, 1) && own.field.rule === '1px', `in the kit's own look the palette is ${own.dialog.width} px wide, ${own.dialog.top.toFixed(0)} px down, its field with its line under it`);
  await page.keyboard.press('Escape');
  await page.waitForSelector('.mg-palette', { state: 'detached', timeout: 5000 });

  await palette('Look: grid-iron');
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'grid-iron');

  await page.keyboard.press('Control+k');
  await page.waitForSelector('.mg-palette .mg-palette-field');
  await steady('.mg-palette');
  await page.keyboard.type('Open view');
  await page.waitForSelector('.mg-palette-list li[role="option"]');
  let at = { dialog: await box('.mg-palette'), field: await box('.mg-palette-field'), line: await box('.mg-palette-list li[role="option"]'), list: await box('.mg-palette-list') };
  said(near(at.dialog.width, 780) && near(at.dialog.top, 0.12 * H, 1), `the palette is ${at.dialog.width} px wide, ${at.dialog.top.toFixed(0)} px down (12vh)`);
  said(near(at.field.height, 43.75, 0.1) && at.field.padding === '14px 16px 8px' && at.field.rule === '0px' && at.list, `its field is ${at.field.height} px tall, ${at.field.padding} in, no line of its own`);
  said(near(at.line.height, 36, 0.1) && at.line.padding === '6px 10px', `a command is ${at.line.height} px tall, ${at.line.padding} in`);
  await page.mouse.move(W - 10, H - 10);
  await pictures.look(page, 'overlays-palette', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });
  await page.keyboard.press('Escape');
  await page.waitForSelector('.mg-palette', { state: 'detached', timeout: 5000 });

  await page.keyboard.press('Control+Shift+f');
  await page.waitForSelector('.mg-search-all .mg-palette-field');
  await steady('.mg-search-all');
  await page.keyboard.type('gear');
  await page.waitForSelector('.mg-search-all li[role="option"]');
  at = { dialog: await box('.mg-search-all'), field: await box('.mg-search-all .mg-palette-field'), line: await box('.mg-search-all li[role="option"]') };
  said(near(at.dialog.width, 780) && near(at.field.height, 43.75, 0.1) && near(at.line.height, 38, 0.1) && at.line.padding === '8px 10px', `Search everything is ${at.dialog.width} px wide, its field ${at.field.height} px, a found thing ${at.line.height} px tall`);
  await page.keyboard.press('Escape');
  await page.waitForSelector('.mg-search-all', { state: 'detached', timeout: 5000 });

  await page.keyboard.press('?');
  await page.waitForSelector('.mg-sheet .mg-sheet-row');
  await steady('.mg-sheet');
  at = { sheet: await box('.mg-sheet'), title: await box('.mg-sheet-head h2'), group: await box('.mg-sheet-group h3'), row: await box('.mg-sheet-row') };
  said(near(at.sheet.width, 620) && at.title.size === '13px' && at.title.line === '18.85px' && at.group.size === '11px' && at.group.line === '15.95px' && near(at.row.height, 32, 0.1), `the keys' sheet is ${at.sheet.width} px wide, its title at ${at.title.size} on ${at.title.line}, a group at ${at.group.size}, a key's line ${at.row.height} px`);
  await page.keyboard.press('Escape');
  await page.waitForSelector('.mg-sheet', { state: 'detached', timeout: 5000 });

  await palette('Open view: Columns');
  await viewOpened(page);
  await page.click('.mg-view:not([hidden]) .demo-columns-arrange');
  await page.waitForSelector('.mg-dialog');
  await steady('.mg-dialog');
  at = { dialog: await box('.mg-dialog') };
  said(near(at.dialog.top, 0.12 * H, 1), `a short dialog stands ${at.dialog.top.toFixed(1)} px from the top (12vh), not centred`);
  await page.keyboard.press('Escape');
  await page.waitForSelector('.mg-dialog', { state: 'detached', timeout: 5000 });

  await page.evaluate(() => window.moonglassDemo.app.toasts.add('The link to the Orders was copied to the clipboard, with the view and its filters as they are now.'));
  await page.waitForSelector('.mg-toast');
  await steady('.mg-toast');
  at = { toast: await box('.mg-toast') };
  said(near(at.toast.width, 380) && at.toast.padding === '9px 12px' && near(at.toast.right, W - 40) && near(at.toast.bottom, H - 60), `a toast is ${at.toast.width} px wide, ${at.toast.padding} in, ${(W - at.toast.right).toFixed(0)} px from the right and ${(H - at.toast.bottom).toFixed(0)} from the foot`);
  for (const light of [false, true]) {
    await palette(light ? 'Theme: light' : 'Theme: dark');
    await page.waitForFunction((light) => document.documentElement.hasAttribute('data-light') === light, light);
    for (const width of [1280, 390]) {
      await page.setViewportSize({ width, height: 840 });
      await page.evaluate(() => {
        document.activeElement?.blur();
        window.removeBoardKeys = window.moonglassDemo.app.keymaps.add({ id: 'test.board', bindings: [
          { keys: 'mod+shift+b', context: 'anywhere', command: 'view.open.board', layer: 'package' },
          { keys: 'alt+k', context: 'table', command: 'view.open.board', layer: 'package' },
        ] });
      });
      await page.keyboard.press('?');
      await page.waitForSelector('.mg-sheet-field:focus');
      await steady('.mg-sheet');
      const sheet = await page.locator('.mg-sheet').evaluate(el => {
        const body = el.querySelector('.mg-sheet-body');
        const row = body.querySelector('.mg-sheet-row');
        return [getComputedStyle(body).padding, getComputedStyle(body).maxHeight, getComputedStyle(body.querySelector('h3')).fontWeight,
          getComputedStyle(row).gap, getComputedStyle(row).borderBottomWidth, body.scrollWidth - body.clientWidth, el.scrollWidth - el.clientWidth];
      });
      said(sheet.join('|') === '4px 18px 14px|537.6px|650|12px|0px|0|0', width + ' px sheet, light=' + light + ' ' + sheet.join('|'));
      await page.keyboard.type('Open view: Board');
      const caps = await box('.mg-sheet .mg-keycap');
      const group = await box('.mg-sheet h3');
      const body = await box('.mg-sheet-body');
      const first = await box('.mg-sheet-row');
      said(caps?.size === '11.5px' && near(caps.height, 20, 1) && near(group.top - body.top, 18) && near(first.top - group.bottom, 4)
        && near((await box('.mg-sheet dd')).right, body.right - 18) && (await box('.mg-sheet .mg-overlay-foot'))?.padding === '8px 14px', 'sheet headings, caps and close hint fit at ' + width);
      const panel = await box('.mg-sheet');
      const head = await box('.mg-sheet-head');
      const ground = await page.locator('.mg-sheet').evaluate(el => getComputedStyle(el).backgroundColor);
      said(ground === (light ? 'rgb(251, 251, 251)' : 'rgb(20, 20, 20)'), 'caps stand on the panel colour ' + ground);
      said(panel.width === (width === 390 ? 370 : 620) && head.padding === '14px 18px' && head.rule === '1px'
        && (await box('.mg-sheet h2')).weight === '700', 'sheet width and title insets at ' + width);
      said((await page.locator('.mg-sheet dd').allTextContents()).join('|') === 'Alt+BorCtrl+Shift+B|Alt+K', 'alternatives stay together under the right heading');
      if (width === 1280) await pictures.look(page, 'overlays-sheet' + (light ? '-light' : ''), { clip: await page.locator('.mg-sheet').boundingBox() });
      await page.fill('.mg-sheet-field', 'Insert line break');
      said(await page.locator('.mg-sheet-row').count() === 1 && (await page.locator('.mg-sheet-row dd').allTextContents()).join() === 'Shift+Enter', 'search finds the composer shortcut');
      await page.keyboard.press('Escape');
      await page.waitForSelector('.mg-sheet', { state: 'detached' });
      await page.evaluate(() => window.removeBoardKeys());
      await page.keyboard.press('Control+k');
      await page.waitForSelector('.mg-palette-field:focus');
      await steady('.mg-palette');
      await page.keyboard.type('Zoom');
      const row = '.mg-palette-list [role=option]';
      const line = await box(row);
      const name = await box(row + ' > span');
      const id = await box('.mg-palette-id');
      const cap = await box('.mg-palette-list .mg-keycap');
      const foot = await box('.mg-overlay-foot');
      const list = await box('.mg-palette-list');
      const details = await page.locator(row).first().evaluate((el) => ({
        surface: getComputedStyle(el.closest('.mg-palette')).backgroundColor,
        ink: getComputedStyle(el.nextElementSibling).color, selected: getComputedStyle(el).backgroundColor,
        gap: getComputedStyle(el).columnGap, radius: getComputedStyle(el).borderRadius,
        max: getComputedStyle(el.parentElement).maxHeight, overflow: el.scrollWidth - el.clientWidth,
      }));
      const where = `${width} px, ${light ? 'light' : 'dark'}`;
      said(details.selected !== details.surface && details.ink === (light ? 'rgb(22, 22, 22)' : 'rgb(233, 233, 233)') && details.selected === (light ? 'rgb(233, 233, 233)' : 'rgb(27, 27, 27)'), `${where} names at rest and the marked row use the look's colours`);
      said(details.max === '436.8px' && list.padding === '6px' && details.gap === '10px' && details.radius === '8px' && !details.overflow, `${where} list and row measures ${JSON.stringify(details)}`);
      said(id && (width > 760 ? near(line.height, 36) && near(id.left - name.right, 10) : line.height >= 44 && near(id.left, name.left) && id.top > name.bottom), `${where} ID beside or below the name, row ${line.height} px`);
      const choices = await box('.mg-palette-list .mg-keychoices');
      const hint = await box('.mg-overlay-foot kbd');
      said(id?.size === '11.5px' && cap?.size === '11.5px' && hint?.size === '11px' && near(choices?.right, line.right - 10), `${where} dense type follows the demo setting and shortcuts reach the right inset`);
      said(cap && near(cap.height, 20, 1) && foot?.padding === '8px 14px' && foot.size === '12px' && near(foot.top, list.bottom), `${where} caps and footer fit`);
      await page.keyboard.press('Escape');
      await page.waitForSelector('.mg-palette', { state: 'detached' });
    }
  }
  const touch = await browser.newPage({ viewport: { width: 1280, height: 840 }, hasTouch: true });
  await touch.goto(`${address}/?still&tier=full`);
  await waitForBadge(touch, '.line-badge');
  await touch.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'least-words': 12 }));
  await touch.keyboard.press('Control+k');
  await touch.waitForSelector('.mg-palette-field:focus');
  const finger = await touch.locator('.mg-palette-list [role=option]').first().evaluate((row) => {
    const id = row.querySelector('.mg-palette-id');
    return row.offsetHeight >= 44 && id?.getBoundingClientRect().top >= row.firstElementChild.getBoundingClientRect().bottom;
  });
  said(finger, 'a finger gets two lines and at least 44 px even on a wide screen');
  const sizes = await touch.locator('.mg-palette-id, .mg-keycap, .mg-keycaps-plus, .mg-overlay-foot kbd').evaluateAll((all) => all.map((one) => parseFloat(getComputedStyle(one).fontSize)));
  said(Math.min(...sizes) === 12, 'IDs, caps, separators and footer keys respect the default 12 px minimum');
  await touch.close();
  // Tab and Shift+Tab stay in the commands and go round the sheet of keys, and Esc then gives the keyboard back.
  await page.setViewportSize({ width: W, height: H });
  const was = () => page.evaluate(() => document.activeElement?.hasAttribute('data-was'));
  await page.evaluate(() => {
    const one = [...document.querySelectorAll('button')].find((el) => el.tabIndex === 0 && el.checkVisibility({ visibilityProperty: true }));
    one.dataset.was = '';
    one.focus();
  });
  await page.keyboard.press('Control+k');
  await page.waitForSelector('.mg-palette-field:focus');
  await steady('.mg-palette');
  await page.keyboard.type('Zoom');
  await page.keyboard.press('ArrowDown');
  const lit = () => page.evaluate(() => `${document.querySelector('.mg-palette-field').value}: ${document.querySelector('.mg-palette-list [aria-selected="true"]')?.id}`);
  const before = await lit();
  const inPalette = await tabRound(page, '.mg-palette', 8);
  said(inPalette.out.length === 0 && inPalette.seen.join() === 'input.mg-palette-field' && (await lit()) === before, `Tab and Shift+Tab stay in the commands' box, words and line lit unchanged (${inPalette.left}; ${await lit()})`);
  await page.keyboard.press('Escape');
  await page.waitForSelector('.mg-palette', { state: 'detached', timeout: 3000 }).catch(() => {});
  said((await page.locator('.mg-palette').count()) === 0 && await was(), 'Esc closes the commands and gives the keyboard back');
  await page.evaluate(() => document.querySelector('[data-was]').focus());
  await page.keyboard.press('?');
  await page.waitForSelector('.mg-sheet-field:focus');
  await steady('.mg-sheet');
  const inSheet = await tabRound(page, '.mg-sheet', 8);
  said(inSheet.out.length === 0 && inSheet.seen.includes('input.mg-sheet-field') && inSheet.seen.includes('div.mg-sheet-body'), `Tab and Shift+Tab go round the sheet of keys, its box and its list (${inSheet.left}; reached ${inSheet.seen.join(', ')})`);
  await page.keyboard.press('Escape');
  await page.waitForSelector('.mg-sheet', { state: 'detached', timeout: 3000 }).catch(() => {});
  said((await page.locator('.mg-sheet').count()) === 0 && await was(), 'Esc closes the sheet and gives the keyboard back');

  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('overlays'));
