// A tab's side peek (decision 0058), on the demo's Dealers (Alt+R): a dealer peeked at beside the list without leaving
// it; an order opened inside the peek as a step of the peek's own trail, ‹ and › (Alt and the arrows) along it; each
// tab its own peek, kept while another tab is shown; Esc shuts it and gives the keyboard back to what opened it; opened
// by the keys, and opened as a tab of its own by Ctrl+Enter. Its shot is held to a baseline.
//
//   node test/peek.mjs [address] [--shots] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('peek', said);
const browser = await launch();

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  const hash = () => page.evaluate(() => decodeURIComponent(location.hash));
  const peek = () =>
    page.evaluate(() => {
      const one = document.querySelector('.mg-peek:not([hidden]):not([data-presence="leaving"])');
      const view = document.querySelector('.mg-view[data-view="dealers"]');
      return one
        ? {
            title: one.querySelector('.mg-peek-title')?.textContent,
            back: !one.querySelector('[aria-label="Back"]').disabled,
            forward: !one.querySelector('[aria-label="Forward"]').disabled,
            inside: one.contains(document.activeElement),
            beside: Math.round(view.getBoundingClientRect().right) <= Math.round(one.getBoundingClientRect().left) + 1,
          }
        : null;
    });
  const titled = (title) => page.waitForFunction((title) => document.querySelector('.mg-peek:not([hidden]):not([data-presence="leaving"]) .mg-peek-title')?.textContent === title, title, { timeout: 5000 }).catch(() => {});

  // Alt+R opens the Dealers; Peek shows a dealer at the right, the list still there and the address the list's.
  await page.keyboard.press('Alt+r');
  await page.waitForSelector('.demo-places-peek');
  await page.click('.demo-places-peek[aria-label="Peek at Lyon Motors"]');
  await titled('Lyon Motors');
  await page.waitForFunction(() => document.querySelector('.mg-peek')?.contains(document.activeElement), null, { timeout: 3000 }).catch(() => {});
  const first = await peek();
  said(first?.title === 'Lyon Motors' && first.beside && first.inside && (await hash()) === '#/dealers' && (await page.locator('.mg-view[data-view="dealers"] .demo-places-line').count()) > 0, `Peek shows a dealer beside the list, the keyboard in it, the address still the list's (${first?.title}; ${await hash()})`);

  // An order opened inside the peek is a step of the peek's trail; Alt and the arrows go along it.
  const order = (await page.locator('.mg-peek .demo-places-line').first().locator('span').first().textContent()).trim();
  await page.locator('.mg-peek .demo-places-line').first().click();
  await titled(order);
  const walked = await peek();
  said(walked?.title === order && walked.back && !walked.forward && (await hash()) === '#/dealers', `an order opened in the peek is a step of its own trail (${walked?.title}), the tab where it was`);
  await page.locator('.mg-peek').focus();
  await page.keyboard.press('Alt+ArrowLeft');
  await titled('Lyon Motors');
  const back = await peek();
  await page.keyboard.press('Alt+ArrowRight');
  await titled(order);
  const on = await peek();
  said(back?.title === 'Lyon Motors' && back.forward && on?.title === order && (await hash()) === '#/dealers', `Alt+← and Alt+→ go along the peek's trail, not the tab's (${back?.title}, then ${on?.title})`);
  await page.mouse.move(700, 840);
  await pictures.look(page, 'peek-open', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });

  // Each tab its own: another tab has none, and the Dealers' is there again as it was.
  await page.keyboard.press('Alt+8');
  await page.waitForFunction(() => document.querySelector('.mg-view[data-view="orders"]:not([hidden])'), null, { timeout: 5000 });
  const elsewhere = await page.evaluate(() => document.querySelectorAll('.mg-peek:not([hidden])').length);
  await page.keyboard.press('Alt+r');
  await titled(order);
  const again = await peek();
  said(elsewhere === 0 && again?.title === order, `another tab shows no peek, and the Dealers' is kept as it was (${again?.title})`);

  // Esc shuts it, the keyboard back on the Peek that opened it.
  await page.locator('.mg-peek').focus();
  await page.keyboard.press('Escape');
  const shut = await page.waitForSelector('.mg-peek', { state: 'detached', timeout: 3000 }).then(() => true, () => false);
  await page.waitForFunction(() => document.activeElement?.matches('.demo-places-peek'), null, { timeout: 3000 }).catch(() => {});
  const keyboard = await page.evaluate(() => document.activeElement?.getAttribute('aria-label'));
  said(shut && keyboard === 'Peek at Lyon Motors' && (await page.evaluate(() => !document.querySelector('.mg-view[data-view="dealers"][data-peeked]'))), `Esc shuts the peek, the list whole again, the keyboard back on what opened it (${keyboard})`);

  // By the keys: Enter on a Peek opens it; Ctrl+Enter opens what it shows as a tab of its own.
  await page.locator('.demo-places-peek[aria-label="Peek at Oslo Motors"]').focus();
  await page.keyboard.press('Enter');
  await titled('Oslo Motors');
  await page.waitForFunction(() => document.querySelector('.mg-peek')?.contains(document.activeElement), null, { timeout: 3000 }).catch(() => {});
  await page.keyboard.press('Control+Enter');
  await page.waitForFunction(() => location.hash === '#/dealers/oslo', null, { timeout: 3000 }).catch(() => {});
  await page.waitForSelector('.mg-peek', { state: 'detached', timeout: 3000 }).catch(() => {});
  const tabbed = await page.evaluate(() => [...document.querySelectorAll('[data-group="main"] .mg-tab')].map((one) => one.textContent.trim()));
  said((await hash()) === '#/dealers/oslo' && tabbed.includes('Oslo Motors') && tabbed.includes('Dealers') && (await page.locator('.mg-peek').count()) === 0, `Enter on a Peek opens it, and Ctrl+Enter opens what it shows as a tab of its own (${tabbed.join(', ')})`);

  const left = await unreachable(page);
  said(left.length === 0, `every command has keys (${left.join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}
process.exit(end('peek'));
