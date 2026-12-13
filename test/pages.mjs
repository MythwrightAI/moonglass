// A page as Mythwright draws one (decision 0079, gaps 32, 33 and 34), on the demo's Guide (Alt+Shift+G): its top row
// 44 px tall that stays in sight as the page scrolls, where it is then its icon and its title at 13 px and 600, what
// it offers at the right; the pages under it written into its words drawn as blocks (an icon and a title) that open by
// the pointer and the keys, and New page under the last adding one; the row's inset, a third heading's weight and a
// mark before a link that leaves, as tokens, each the usual until said. Its shot `page-top` is held to a baseline.
//
//   node test/pages.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('pages', said);
const browser = await launch();

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Alt+Shift+G');
  const view = '.mg-view:not([hidden]) .mg-page-top';
  await page.waitForSelector(`${view} .mg-prose-page`);
  const toast = (words) => page.waitForFunction((words) => [...document.querySelectorAll('.mg-toast')].some((one) => one.textContent.includes(words)), words, { timeout: 3000 }).then(() => true, () => false);

  const row = await page.evaluate((view) => {
    const box = document.querySelector(view);
    const head = box.querySelector('.mg-page-head');
    const title = box.querySelector('.mg-page-title');
    const where = [...box.querySelectorAll('.mg-page-where .mg-page-step')].map((one) => one.textContent);
    return {
      height: head.getBoundingClientRect().height,
      size: getComputedStyle(title).fontSize,
      weight: getComputedStyle(title).fontWeight,
      where,
      icon: box.querySelector('.mg-page-where .mg-page-icon svg') !== null,
      oneLine: Math.abs(title.getBoundingClientRect().top - box.querySelector('.mg-page-where .mg-page-crumb').getBoundingClientRect().top) < 6,
      actions: [...box.querySelectorAll('.mg-page-actions button')].map((one) => one.getAttribute('aria-label') ?? one.textContent.trim()),
      inset: title.closest('.mg-page-head').getBoundingClientRect().left,
      start: box.querySelector('.mg-page-where').getBoundingClientRect().left,
    };
  }, view);
  said(Math.abs(row.height - 44) < 0.5 && row.size === '13px' && row.weight === '600' && row.where.join('') === 'Line/Guides/' && row.icon && row.oneLine, `the top row ${row.height} px tall: where it is (${row.where.join(' ')}), the page's icon, its title at ${row.size} and ${row.weight}, on one line`);
  said(row.actions.join(',') === 'Design,Copy link,Details, comments and history' && Math.round(row.start - row.inset) === 20, `what the page offers at the right, words then icons (${row.actions.join(', ')}); the row 20 px in by default`);

  // The row stays as the page scrolls.
  const before = await page.evaluate((view) => document.querySelector(`${view} .mg-page-head`).getBoundingClientRect().top, view);
  await page.evaluate((view) => (document.querySelector(`${view} .mg-page-body`).scrollTop = 120), view);
  const after = await page.evaluate((view) => document.querySelector(`${view} .mg-page-head`).getBoundingClientRect().top, view);
  await page.evaluate((view) => (document.querySelector(`${view} .mg-page-body`).scrollTop = 0), view);
  said(after === before, 'the top row stays in sight as the page scrolls');

  // The pages under it as blocks, opened by the pointer and the keys; New page adds one.
  const blocks = await page.evaluate((view) => [...document.querySelectorAll(`${view} .mg-prose-page`)].map((one) => ({ title: one.querySelector('.mg-prose-page-title').textContent, icon: one.querySelector('.mg-prose-page-icon svg') !== null, block: getComputedStyle(one).display })), view);
  await page.locator(`${view} .mg-prose-page`).first().click();
  const byPointer = await toast('Open Walking the line');
  await page.locator(`${view} .mg-prose-page`).nth(1).focus();
  await page.keyboard.press('Enter');
  const byKeys = await toast('Open When the cord is pulled');
  await page.locator(`${view} .mg-prose-new-page`).click();
  await page.waitForFunction((view) => document.querySelectorAll(`${view} .mg-prose-page`).length === 4, view, { timeout: 3000 }).catch(() => {});
  const added = await page.evaluate((view) => ({ count: document.querySelectorAll(`${view} .mg-prose-page`).length, last: [...document.querySelectorAll(`${view} .mg-prose-page-title`)].at(-1)?.textContent, newAfter: document.querySelector(`${view} .mg-prose-page:last-of-type + .mg-prose-new-page`) !== null }), view);
  said(blocks.length === 3 && blocks.every((one) => one.icon && one.block === 'flex') && byPointer && byKeys, `the pages under it as blocks with their icons (${blocks.map((one) => one.title).join(', ')}), opened by the pointer and by Enter`);
  said(added.count === 4 && added.last === 'Untitled' && added.newAfter, `New page under the last adds one (${added.last}), New page still under the last`);

  // Tokens: the usual first, then as Mythwright's.
  const typeOf = () =>
    page.evaluate((view) => {
      const box = document.querySelector(view);
      const away = box.querySelector('.mg-prose a[target="_blank"]');
      return { h3: getComputedStyle(box.querySelector('.mg-prose h3')).fontWeight, mark: getComputedStyle(away, '::before').content, start: box.querySelector('.mg-page-where').getBoundingClientRect().left - box.querySelector('.mg-page-head').getBoundingClientRect().left };
    }, view);
  const usual = await typeOf();
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'page-top-inset': 33, 'prose-h3-weight': 700, 'prose-away-mark': 'arrow' }));
  const tuned = await typeOf();
  said(usual.h3 === '650' && usual.mark === 'none' && tuned.h3 === '700' && tuned.mark === '"↗"' && Math.round(tuned.start) === 33, `as tokens: the row's inset (${Math.round(tuned.start)} px), a third heading's weight (${usual.h3} then ${tuned.h3}), a mark before a link that leaves (${usual.mark} then ${tuned.mark})`);
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'page-top-inset': 20, 'prose-h3-weight': 650, 'prose-away-mark': 'none' }));

  await page.evaluate(() => document.activeElement?.blur());
  await page.mouse.move(700, 845);
  await page.waitForFunction(() => !document.querySelector('.mg-toast'), null, { timeout: 8000 }).catch(() => {});
  await pictures.look(page, 'page-top', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });

  const left = await unreachable(page);
  said(left.length === 0, `every command has keys (${left.join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}
process.exit(end('pages'));
