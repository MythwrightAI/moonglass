// Places (decision 0046), on the demo's dealers (Alt+R): a dealer and an order gone to in the same tab under a
// breadcrumb, the address in the bar; Alt and the arrows, and the browser's own Back and Forward, along the tab's walk,
// each place shown again as it was left (its scroll, the line chosen, its history open, its notes half written); the
// question before unsaved notes are let go of (Stay, a Save refused and said, Discard them, Save and go) going on and
// closing the tab; an address opened by itself; two workspaces each with its own tabs; and, shown one thing at a
// time (`?inplace`), a view gone to in place and a crumb opened apart by Ctrl. Its shot is held to a baseline.
//
//   node test/places.mjs [address] [--shots] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('places', said);
const browser = await launch();

try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 860 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  const hash = () => page.evaluate(() => decodeURIComponent(location.hash));
  const crumbs = () => page.evaluate(() => [...document.querySelectorAll('.mg-view:not([hidden]) .mg-crumbs li')].map((one) => one.textContent.replace('›', '').trim()));
  const tabs = (group = 'main') => page.evaluate((group) => [...document.querySelectorAll(`[data-group="${group}"] .mg-tab`)].map((one) => one.textContent.trim()), group);
  const body = () => page.locator('.mg-view:not([hidden]) .mg-place-body');
  const settle = () => page.waitForTimeout(150);
  const toMain = () => page.evaluate(() => document.activeElement?.blur());

  // Alt+R opens the dealers; a dealer goes on in the same tab, under a breadcrumb, the bar saying where.
  await page.keyboard.press('Alt+r');
  await page.waitForSelector('.demo-places-line');
  const opened = await hash();
  await page.click('.demo-places-line:has-text("Oslo Motors")');
  await page.waitForSelector('.mg-crumbs');
  said(opened === '#/dealers' && (await hash()) === '#/dealers/oslo' && (await crumbs()).join(' › ') === 'Dealers › Oslo Motors' && (await tabs()).includes('Oslo Motors') && !(await tabs()).includes('Dealers'), `a dealer goes on in the Dealers tab under a breadcrumb (${(await crumbs()).join(' › ')}), the bar saying ${await hash()}`);

  // Scrolled down and a line chosen, an order opened by Enter; then its history opened and notes half written.
  await body().evaluate((one) => (one.scrollTop = 1500));
  await settle();
  const chosenLine = page.locator('.mg-view:not([hidden]) .demo-places-line').nth(48);
  const chosen = (await chosenLine.locator('span').first().textContent()).trim();
  await chosenLine.focus();
  const scrolled = await body().evaluate((one) => one.scrollTop);
  await page.keyboard.press('Enter');
  await page.waitForSelector('.demo-places-notes');
  const orderCrumbs = (await crumbs()).join(' › ');
  await page.click('.demo-places-fold');
  await page.fill('.demo-places-notes', 'Ring the dealer before it ships.');
  await page.evaluate(() => document.activeElement?.blur());
  await pictures.look(page, 'places-order', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });
  said(orderCrumbs === `Dealers › Oslo Motors › ${chosen}` && (await hash()) === `#/dealers/oslo/orders/${chosen}` && (await page.locator('#demo-order-history li').count()) > 0, `Enter opens the order in the same tab (${orderCrumbs})`);

  // Alt+← comes back to the dealer as it was left: its scroll and the line chosen; Alt+→ to the order as it was.
  await toMain();
  await page.keyboard.press('Alt+ArrowLeft');
  await page.waitForSelector('.mg-view:not([hidden]) .demo-places-line[data-chosen]');
  await page.waitForTimeout(100);
  const back = { hash: await hash(), top: await body().evaluate((one) => one.scrollTop), chosen: (await page.locator('.mg-view:not([hidden]) .demo-places-line[data-chosen] span').first().textContent()).trim() };
  said(back.hash === '#/dealers/oslo' && Math.abs(back.top - scrolled) < 2 && back.chosen === chosen, `Alt+← shows the dealer as it was left: scrolled to ${Math.round(back.top)} (was ${Math.round(scrolled)}), ${back.chosen} chosen`);
  await toMain();
  await page.keyboard.press('Alt+ArrowRight');
  await page.waitForSelector('.demo-places-notes');
  const again = { open: await page.locator('.demo-places-fold').getAttribute('aria-expanded'), notes: await page.inputValue('.demo-places-notes'), saved: (await page.locator('.demo-places-row .demo-places-faint').textContent()).trim() };
  said(again.open === 'true' && again.notes === 'Ring the dealer before it ships.' && again.saved === 'Not saved', `Alt+→ shows the order as it was: its history open, its notes half written (${again.saved})`);

  // The browser's own Back and Forward go along the same walk.
  await page.goBack();
  await page.waitForSelector('.mg-view:not([hidden]) .demo-places-line[data-chosen]');
  const browserBack = await hash();
  await page.goForward();
  await page.waitForSelector('.demo-places-notes');
  said(browserBack === '#/dealers/oslo' && (await hash()) === `#/dealers/oslo/orders/${chosen}` && (await page.inputValue('.demo-places-notes')) === 'Ring the dealer before it ships.', `the browser's Back and Forward go the same way (${browserBack}, then the order with its notes)`);

  // Going on with the notes unsaved asks: Stay stays; Save and go, the notes too long, is refused and said; Discard them goes.
  await page.click('.mg-crumb:has-text("Oslo Motors")');
  await page.waitForSelector('.mg-leaving[data-presence="shown"], .mg-leaving:not([data-presence])');
  const question = (await page.locator('.mg-leaving-said').textContent()).trim();
  await page.click('.mg-leaving [data-answer="stay"]');
  await settle();
  const stayed = await hash();
  await page.fill('.demo-places-notes', 'x'.repeat(230));
  await page.click('.mg-crumb:has-text("Oslo Motors")');
  await page.click('.mg-leaving [data-answer="save"]');
  await page.waitForSelector('.mg-leaving-refused');
  const refusal = (await page.locator('.mg-leaving-refused').textContent()).trim();
  // The pointer put at rest on an empty part of the page: left on the button it pressed, the button's hover was drawn or
  // not by when the refusal came (424 px, one of three copies at once).
  await page.mouse.move(1280, 640);
  await page.waitForTimeout(100);
  await pictures.look(page, 'places-leaving', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });
  await page.click('.mg-leaving [data-answer="discard"]');
  await page.waitForSelector('.mg-view:not([hidden]) .demo-places-line');
  said(/^SO-\d+ has changes that are not saved/.test(question) && stayed === `#/dealers/oslo/orders/${chosen}` && /^Notes are kept to 200 letters: shorten them by 30\.$/.test(refusal) && (await hash()) === '#/dealers/oslo', `leaving unsaved notes asks (${question.slice(0, 40)}…): Stay stays, a Save refused is said (${refusal}), Discard them goes on`);

  // Closing a tab with unsaved notes asks too; Save and go saves them and closes it.
  await page.click('.mg-view:not([hidden]) .demo-places-line >> nth=3');
  await page.waitForSelector('.demo-places-notes');
  await page.fill('.demo-places-notes', 'Short and saved.');
  await toMain();
  await page.keyboard.press('Alt+w');
  await page.waitForSelector('.mg-leaving [data-answer="save"]');
  await page.click('.mg-leaving [data-answer="save"]');
  await page.waitForSelector('.mg-leaving', { state: 'detached' });
  const closed = await tabs();
  said(!closed.some((one) => /^SO-/.test(one)), `closing the tab with notes unsaved asks; Save and go closes it (${closed.join(', ')})`);

  // An address opened by itself shows its place.
  await page.goto(`${address}/?still&tier=full#/dealers/lyon`);
  await page.waitForSelector('.mg-crumbs');
  said((await crumbs()).join(' › ') === 'Dealers › Lyon Motors', `an address opened by itself shows its place (${(await crumbs()).join(' › ')})`);

  // Two workspaces, each with its own tabs, kept as they were while the other shows.
  const lineTabs = await tabs();
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Alt+Shift+w');
  await settle();
  const paintTabs = await tabs();
  const paintBottom = await tabs('bottom');
  await page.keyboard.press('Alt+Shift+w');
  await settle();
  said(paintTabs.join(',') === 'Dealers,Spec' && paintBottom.join(',') === 'Charts' && (await tabs()).join(',') === lineTabs.join(',') && (await crumbs()).join(' › ') === 'Dealers › Lyon Motors', `Alt+Shift+W shows the Paint shop's tabs (${paintTabs.join(', ')}; ${paintBottom.join(', ')}), and again the Body line's as they were`);

  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);

  // Shown one thing at a time: the dealers gone to where places go, a step back from; a crumb opened apart by Ctrl.
  const inPlace = await context.newPage();
  inPlace.on('pageerror', (error) => errors.push(error.message));
  await inPlace.goto(`${address}/?still&tier=full&inplace#/viewport`);
  await waitForBadge(inPlace, '.line-badge');
  await inPlace.evaluate(() => document.activeElement?.blur());
  const mainTabs = () => inPlace.evaluate(() => [...document.querySelectorAll('[data-group="main"] .mg-tab')].map((one) => one.textContent.trim()));
  const before = await mainTabs();
  await inPlace.keyboard.press('Alt+r');
  await inPlace.waitForSelector('.demo-places-line');
  const gone = await mainTabs();
  await inPlace.click('.demo-places-line:has-text("Porto Motors")');
  await inPlace.waitForSelector('.mg-crumbs');
  // Ctrl and a press is left to the browser, which opens the crumb's address in a tab of its own: heard here as the
  // press comes up to the window unanswered, and stopped there (a third demo in a browser with no window is too many).
  await inPlace.evaluate(() => window.addEventListener('click', (event) => ((window.apartPress = { left: !event.defaultPrevented, href: event.target.closest('a')?.getAttribute('href') }), event.preventDefault()), { once: true }));
  await inPlace.click('.mg-crumb:has-text("Dealers")', { modifiers: ['Control'] });
  const apart = await inPlace.evaluate(() => window.apartPress);
  const apartAt = apart?.left ? decodeURIComponent(new URL(apart.href, address).hash) : null;
  await inPlace.goBack();
  await inPlace.waitForSelector('.mg-view:not([hidden]) .demo-places-line');
  const backTo = await mainTabs();
  said(!before.includes('Dealers') && gone.length === before.length && gone.includes('Dealers') && !gone.includes('Body line') && apartAt === '#/dealers' && backTo.includes('Dealers') && (await inPlace.evaluate(() => location.hash)) === '#/dealers', `in place, the dealers take the Body line's place (${gone.length} tabs as before); Ctrl opens a crumb apart (${apartAt}); Back comes back`);

  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} finally {
  await browser.close();
}
process.exit(end('places'));
