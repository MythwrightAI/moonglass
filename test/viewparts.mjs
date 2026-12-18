// A view's parts opened from outside its bar, and a settings line's own choices (gaps 102 and 103). On the demo's
// Inspections (Alt+Shift+I), the gear's menu opens Property visibility, Filter, Sort and Group of the view shown, each
// under the gear on the same view: its count said as Mythwright's ("3 of 5 shown"), a property hidden there gone from the
// grid, a rule written there a chip under the view, a sort and a group chosen there marked in the bar. On the Workshops
// (Alt+Shift+O), Rows written by opens its choices under itself as a menu as wide as it, the chosen one checked at the
// right, by a press and by Enter, a down chevron after its value; a choice taken is its value. Its shot `line-choices`
// is held to a baseline.
//
//   node test/viewparts.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('viewparts', said);
const browser = await launch();

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Alt+Shift+I');
  const view = '.mg-view:not([hidden]) .mg-page-compact';
  await page.waitForSelector(`${view} .mg-views-icons .mg-table`);
  const frame = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  const menuOpen = '.mg-menu:not([data-level="1"])';
  const gear = `${view} button[aria-label="More for this page"]`;
  const fromGear = async (label) => {
    await page.click(gear);
    await page.waitForSelector(`${menuOpen} .mg-menu-item:has-text("${label}")`);
    const hint = await page.locator(`${menuOpen} .mg-menu-item:has-text("${label}") .mg-menu-hint`).textContent().catch(() => null);
    await page.click(`${menuOpen} .mg-menu-item:has-text("${label}")`);
    await frame();
    return hint;
  };
  const heads = () => page.$$eval(`${view} .mg-table .mg-head-cell, ${view} .mg-table [role="columnheader"]`, (all) => all.map((one) => one.textContent.trim()).filter(Boolean));

  // Property visibility from the gear: its count as Mythwright says it, a property hidden there gone from the grid.
  const before = await heads();
  const counted = await fromGear('Property visibility');
  await page.waitForSelector('.mg-views-shown');
  const shownPanel = await page.evaluate((gear) => {
    const panel = document.querySelector('.mg-views-shown');
    const g = document.querySelector(gear).getBoundingClientRect();
    const p = panel.getBoundingClientRect();
    return { count: panel.querySelector('.mg-views-shown-count').textContent, lines: [...panel.querySelectorAll('.mg-views-shown-line')].map((one) => one.textContent), under: p.top >= g.bottom - 1 && p.top - g.bottom < 12, first: panel.querySelector('input').disabled };
  }, gear);
  const second = shownPanel.lines[1];
  await page.click(`.mg-views-shown-line:has-text("${second}") input`);
  await frame();
  const after = { count: await page.textContent('.mg-views-shown-count'), heads: await heads() };
  await page.keyboard.press('Escape');
  await page.click(gear);
  await page.waitForSelector(`${menuOpen} .mg-menu-item:has-text("Property visibility")`);
  const hintAfter = await page.locator(`${menuOpen} .mg-menu-item:has-text("Property visibility") .mg-menu-hint`).textContent();
  await page.keyboard.press('Escape');
  const n = shownPanel.lines.length - 1;
  said(counted === `${n} of ${n} shown` && shownPanel.count === counted && shownPanel.under && shownPanel.first && after.count === `${n - 1} of ${n} shown` && !after.heads.includes(second) && before.includes(second) && hintAfter === after.count, `Property visibility opened from the gear under it, counted as Mythwright's (${counted}, then ${after.count}), ${second} hidden from the grid, the first kept`);

  // Filter from the gear: its rule under the gear, a chip under the view.
  await fromGear('Filter');
  const pick = '.mg-view-pick:not([data-presence="leaving"])';
  await page.waitForSelector(`${pick} .mg-find-offer`);
  const ruleUnder = await page.evaluate((gear) => document.querySelector('.mg-view-pick:not([data-presence="leaving"])').getBoundingClientRect().top >= document.querySelector(gear).getBoundingClientRect().bottom - 1, gear);
  await page.click(`${pick} .mg-find-offer >> nth=0`);
  await page.locator(`${pick} .mg-view-picked-value input`).fill('Body');
  await page.locator(`${pick} button:has-text("Add")`).click();
  await frame();
  const chips = await page.$$eval(`${view} .mg-views-chip`, (all) => all.map((one) => one.textContent));
  said(ruleUnder && chips.some((one) => one.includes('Body')), `a filter written from the gear stands under it and is a chip under the view (${chips.join(', ')})`);

  // Sort and Group from the gear: under it, what is chosen there marked on the view.
  await fromGear('Sort');
  await page.waitForSelector(`${pick} .mg-find-offer`);
  const sortItems = await page.$$eval(`${pick} .mg-find-offer`, (all) => all.map((one) => one.textContent));
  await page.click(`${pick} .mg-find-offer >> nth=0`);
  await page.click(`${pick} .mg-view-picked-ways button:has-text("Descending")`);
  await frame();
  await fromGear('Group');
  await page.waitForSelector(`${menuOpen} .mg-menu-item`);
  const groupBy = await page.locator(`${menuOpen} .mg-menu-item >> nth=1`).textContent();
  await page.click(`${menuOpen} .mg-menu-item >> nth=1`);
  await frame();
  const marked = await page.$$eval(`${view} .mg-views-chip`, (all) => all.map((one) => one.textContent));
  said(sortItems.length > 2 && marked.some((one) => one.includes('↓')) && marked.some((one) => one.startsWith(`Grouped by ${groupBy}`)), `Sort and Group open from the gear on the same view (${marked.join(', ')})`);

  // A settings line's own choices: the Workshops' Rows written by.
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Alt+Shift+O');
  const shop = '.mg-view:not([hidden]) .demo-workshops';
  await page.waitForSelector(`${shop} .mg-table .mg-row`);
  await page.locator(`${shop} .mg-table .mg-row:nth-child(2) .mg-cell`).first().click();
  await page.keyboard.press('Enter');
  const line = `${shop} .mg-line[data-line="by"]`;
  await page.waitForSelector(line);
  const drawn = await page.evaluate((line) => {
    const one = document.querySelector(line);
    return { value: one.querySelector('.mg-line-value')?.textContent, down: Boolean(one.querySelector('.mg-line-down .mg-icon')), popup: one.getAttribute('aria-haspopup') };
  }, line);
  await page.click(line);
  await page.waitForSelector(`.mg-menu-layer[data-presence="shown"] ${menuOpen}.is-checked-end`);
  const menu = await page.evaluate(({ line, menuOpen }) => {
    const l = document.querySelector(line).getBoundingClientRect();
    const m = document.querySelector(menuOpen);
    const box = m.getBoundingClientRect();
    const chosen = m.querySelector('[aria-checked="true"]');
    const check = chosen.querySelector('.mg-menu-check').getBoundingClientRect();
    const words = chosen.querySelector('.mg-menu-label').getBoundingClientRect();
    return { wide: Math.round(box.width) === Math.round(l.width), left: Math.round(box.left - l.left), gap: Math.round(box.top - l.bottom), chosen: chosen.textContent.replace('✓', '').trim(), right: check.left > words.right && box.right - check.right < 16, focused: document.activeElement === m };
  }, { line, menuOpen });
  await pictures.look(page, 'line-choices', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await frame();
  const taken = await page.textContent(`${line} .mg-line-value`);
  await page.focus(line);
  await page.keyboard.press('Enter');
  const byKeys = await page.waitForSelector(`${menuOpen}.is-checked-end [data-current]`, { timeout: 3000 }).then(() => true, () => false);
  await page.keyboard.press('Escape');
  const back = await page.evaluate((line) => document.activeElement === document.querySelector(line), line);
  said(drawn.value === 'Everybody' && drawn.down && drawn.popup === 'menu' && menu.wide && menu.left === 0 && menu.gap === 2 && menu.chosen === 'Everybody' && menu.right, `a line's own choices: a down chevron after its value, a menu under it as wide as it, 2 px below, the chosen checked at the right, as Mythwright's (${JSON.stringify(menu)})`);
  said(taken === 'People' && byKeys && back, `a choice taken by the keys is the line's value (${taken}); Enter opens them again, Esc gives the line the keyboard back`);

  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}
process.exit(end('viewparts'));
