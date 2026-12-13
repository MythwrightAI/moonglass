// Avatars, a workspace switcher and a page head (decision 0069), on the demo's Handbook (Alt+A): the head's big title
// and its buttons at the right, the body scrolling under a head that stays; Follow by the keys; a stack of four places
// with "+4" and who is in it said; avatars in three sizes, square by the kit's corners or a circle; the switcher's
// lettered tile and bold name opening the app's menu by the keys, a workspace chosen. Its shot `page-head` is held to a
// baseline.
//
//   node test/avatars.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('avatars', said);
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
  await page.keyboard.press('Alt+a');
  const view = '.mg-view:not([hidden]) .mg-page';
  await page.waitForSelector(`${view} .mg-page-title`);

  const head = await page.evaluate((view) => {
    const box = document.querySelector(view);
    const title = box.querySelector('.mg-page-title');
    const actions = box.querySelector('.mg-page-actions').getBoundingClientRect();
    const stack = box.querySelector('.mg-avatars');
    return {
      title: title.textContent,
      size: parseFloat(getComputedStyle(title).fontSize),
      right: Math.round(box.getBoundingClientRect().right - actions.right),
      stack: [...stack.children].map((one) => one.textContent),
      said: stack.getAttribute('aria-label'),
    };
  }, view);
  said(head.title === 'Safety on the line' && head.size >= 22 && head.right < 40, `the head's big title (${head.size} px) and its buttons at the right (${head.right} px from the edge)`);
  said(head.stack.join(' ') === 'AL BO CV +4' && head.said === 'Here: Ana Lima, Ben Okafor, Cleo Varga and 4 more', `a stack of four places, the last "+4" (${head.stack.join(' ')}), who is in it said`);

  // The body scrolls under the head, which stays.
  const before = await page.evaluate((view) => document.querySelector(`${view} .mg-page-head`).getBoundingClientRect().top, view);
  await page.evaluate((view) => (document.querySelector(`${view} .mg-page-body`).scrollTop = 200), view);
  const scrolled = await page.evaluate((view) => ({ head: document.querySelector(`${view} .mg-page-head`).getBoundingClientRect().top, body: document.querySelector(`${view} .mg-page-body`).scrollTop }), view);
  said(scrolled.body === 200 && scrolled.head === before, `the body scrolls under the head (${scrolled.body} px), the head where it was`);
  await page.evaluate((view) => (document.querySelector(`${view} .mg-page-body`).scrollTop = 0), view);

  // Follow by the keys.
  await page.focus(`${view} .mg-page-actions .mg-button`);
  await page.keyboard.press('Enter');
  await page.waitForFunction((view) => document.querySelector(`${view} .mg-page-actions .mg-button`)?.getAttribute('aria-pressed') === 'true', view, { timeout: 3000 }).catch(() => {});
  said((await page.locator(`${view} .mg-page-actions .mg-button`).first().textContent()) === 'Following', 'Follow is pressed by the keys, and says Following');

  // Avatars: three sizes, square by the kit's corners or a circle.
  const avatars = await page.evaluate(() =>
    [...document.querySelectorAll('.mg-view:not([hidden]) .demo-team-avatars .mg-avatar')].map((one) => ({ w: Math.round(one.getBoundingClientRect().width), r: getComputedStyle(one).borderTopLeftRadius, text: one.textContent })),
  );
  said(avatars.map((one) => one.w).join(',') === '20,28,40,40' && avatars[0].r === '2px' && avatars[3].r === '50%' && avatars[2].text === 'LB', `avatars in three sizes (${avatars.map((one) => one.w).join(', ')}), nearly square or a circle, initials from a name (${avatars[2].text})`);

  // The switcher: its tile and bold name; its menu by the keys, a workspace chosen.
  const switcher = `${view} .mg-switcher`;
  const tile = await page.evaluate((switcher) => ({ tile: document.querySelector(`${switcher} .mg-switcher-tile`).textContent, weight: getComputedStyle(document.querySelector(`${switcher} .mg-switcher-name`)).fontWeight }), switcher);
  await page.focus(switcher);
  await page.keyboard.press('Enter');
  await page.waitForSelector('.mg-menu [role="menuitemradio"], .mg-menu [role="menuitemcheckbox"], .mg-menu [role="menuitem"]', { timeout: 3000 }).catch(() => {});
  const items = await page.evaluate(() => [...document.querySelectorAll('.mg-menu [role^="menuitem"]')].map((one) => one.textContent.trim()));
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.waitForFunction((switcher) => document.querySelector(`${switcher} .mg-switcher-name`)?.textContent === 'Paint Shop', switcher, { timeout: 3000 }).catch(() => {});
  const chosen = await page.evaluate((switcher) => ({ name: document.querySelector(`${switcher} .mg-switcher-name`).textContent, tile: document.querySelector(`${switcher} .mg-switcher-tile`).textContent }), switcher);
  said(tile.tile === 'VF' && Number(tile.weight) >= 700 && items.some((one) => one.includes('Suppliers')) && chosen.name === 'Paint Shop' && chosen.tile === 'PS', `the switcher's tile (${tile.tile}) and bold name; its menu by the keys (${items.join(', ')}) chose ${chosen.name}`);

  await page.evaluate(() => document.activeElement?.blur());
  await page.mouse.move(700, 845);
  await pictures.look(page, 'page-head', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });

  const left = await unreachable(page);
  said(left.length === 0, `every command has keys (${left.join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}
process.exit(end('avatars'));
