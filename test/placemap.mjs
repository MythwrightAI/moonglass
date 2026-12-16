// A map of places (moonglass-165, decision 0188), on the demo's Dealer map: every dealer in sight as it opens, on lines of latitude
// and longitude with nothing fetched; a mark pointed at saying its name and chosen by a press; the arrows from dealer to dealer
// read out, Enter choosing, Alt and an arrow panning; zoomed by = and the wheel, fitted again by 0, panned by a drag; tiles the
// app names drawn under the marks with whose they are, and still nothing asked of anywhere.
//
//   node test/placemap.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('placemap', said);
const browser = await launch();
const VIEW = '[data-view="dealer-map"]';

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, colorScheme: 'dark' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  const elsewhere = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (/^https?:$/.test(url.protocol) && url.origin !== new URL(address).origin) elsewhere.push(url.href);
  });
  await page.evaluate(() => window.moonglassDemo.app.openView('dealer-map'));
  await page.waitForSelector(`${VIEW} .mg-placemap-mark`);
  await viewOpened(page, { letGo: true });
  const frame = page.locator(`${VIEW} .mg-placemap-frame`);
  const marks = () =>
    frame.evaluate((one) => {
      const box = one.getBoundingClientRect();
      return Object.fromEntries([...one.querySelectorAll('.mg-placemap-mark')].map((mark) => { const at = mark.getBoundingClientRect(); return [mark.dataset.place, { x: at.left + at.width / 2 - box.left, y: at.top + at.height / 2 - box.top }]; }));
    });
  const box = await frame.boundingBox();
  const inside = (all) => Object.values(all).every((one) => one.x >= 0 && one.y >= 0 && one.x <= box.width && one.y <= box.height);
  const chosen = () => page.locator(`${VIEW} .demo-dealermap-chosen`).innerText();
  const status = () => page.locator(`${VIEW} .mg-placemap-said`).innerText();

  const first = await marks();
  said(Object.keys(first).length === 12 && inside(first) && first.lisbon.x < first.vienna.x && first.copenhagen.y < first.rome.y, 'as it opens every dealer is in sight, each where it is: Lisbon west of Vienna, Copenhagen north of Rome');
  said((await frame.locator('img').count()) === 0 && (await frame.locator('.mg-placemap-lines line').count()) > 3, 'with no tiles named, lines of latitude and longitude stand on the look\'s ground');
  await pictures.look(page, 'place-map', { clip: await page.locator(`${VIEW} .demo-dealermap`).boundingBox() });

  // The pointer.
  await page.mouse.move(box.x + first.paris.x + 3, box.y + first.paris.y + 2);
  await frame.locator('.mg-placemap-tip').waitFor();
  const tip = await frame.locator('.mg-placemap-tip').innerText();
  await page.mouse.click(box.x + first.paris.x + 3, box.y + first.paris.y + 2);
  said(tip === 'Paris Est' && (await chosen()) === 'Paris Est chosen' && (await frame.locator('[data-place="paris"][data-chosen]').count()) === 1, `a mark pointed at says its name, and a press chooses it (${tip})`);
  await page.mouse.move(1400, 980);

  // The keys.
  await frame.focus();
  await page.keyboard.press('ArrowRight');
  const begun = await status();
  await page.keyboard.press('ArrowRight');
  const east = await status();
  await page.keyboard.press('Enter');
  const picked = await chosen();
  said(begun === 'Paris Est, 48.86° N, 2.35° E' && /° E$/.test(east) && east !== begun && picked === `${east.split(',')[0]} chosen`, `the arrows begin at the one chosen and go to the nearest that way, each read out, and Enter chooses it (${east})`);
  const before = await marks();
  await page.keyboard.press('Alt+ArrowLeft');
  await page.waitForFunction((x) => { const one = document.querySelector('[data-view="dealer-map"] [data-place="paris"]').getBoundingClientRect(); const box = document.querySelector('[data-view="dealer-map"] .mg-placemap-frame').getBoundingClientRect(); return Math.abs(one.left + one.width / 2 - box.left - x) > 10; }, before.paris.x);
  const panned = await marks();
  said(panned.paris.x > before.paris.x + 10 && (await status()) === east, `Alt and an arrow pans, the place walked to kept (${Math.round(panned.paris.x - before.paris.x)} px)`);

  // Zoomed and fitted.
  const spread = (all) => all.vienna.x - all.lisbon.x;
  await page.keyboard.press('=');
  await page.waitForFunction((was) => { const at = (id) => document.querySelector(`[data-view="dealer-map"] [data-place="${id}"]`)?.getBoundingClientRect().left; return at('vienna') - at('lisbon') > was * 1.2; }, spread(panned));
  const nearer = await marks();
  await page.keyboard.press('0');
  await page.waitForFunction((was) => { const at = (id) => document.querySelector(`[data-view="dealer-map"] [data-place="${id}"]`)?.getBoundingClientRect().left; return Math.abs(at('vienna') - at('lisbon') - was) < 2; }, spread(first));
  const fitted = await marks();
  said(spread(nearer) > spread(panned) * 1.2 && inside(fitted), `= zooms in and 0 shows every dealer again (${Math.round(spread(panned))} then ${Math.round(spread(nearer))} px from Lisbon to Vienna)`);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  const middle = (all) => Object.entries(all).sort(([, a], [, b]) => Math.hypot(a.x - box.width / 2, a.y - box.height / 2) - Math.hypot(b.x - box.width / 2, b.y - box.height / 2))[0];
  const [still, before0] = middle(fitted);
  await page.mouse.wheel(0, -300);
  await page.waitForFunction(({ id, x }) => { const one = document.querySelector(`[data-view="dealer-map"] [data-place="${id}"]`); const frame = document.querySelector('[data-view="dealer-map"] .mg-placemap-frame').getBoundingClientRect(); const lisbon = document.querySelector('[data-view="dealer-map"] [data-place="lisbon"]'); return one && (!lisbon || lisbon.getBoundingClientRect().left - frame.left < x - 10); }, { id: still, x: before0.x - (before0.x - fitted.lisbon.x) });
  const wheeled = await marks();
  const [held] = middle(wheeled);
  const from = { x: box.x + 30, y: box.y + box.height - 30 };
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let step = 1; step <= 5; step += 1) await page.mouse.move(from.x + step * 20, from.y - step * 10);
  await page.mouse.up();
  await page.waitForFunction(({ id, x }) => { const one = document.querySelector(`[data-view="dealer-map"] [data-place="${id}"]`); const box = document.querySelector('[data-view="dealer-map"] .mg-placemap-frame').getBoundingClientRect(); return one && Math.abs(one.getBoundingClientRect().left + 6 - box.left - x) > 50; }, { id: held, x: wheeled[held].x });
  const dragged = await marks();
  const grown = Math.hypot(wheeled[still].x - box.width / 2, wheeled[still].y - box.height / 2) - Math.hypot(before0.x - box.width / 2, before0.y - box.height / 2);
  said(Object.keys(wheeled).length < 12 || spread(wheeled) > spread(fitted) * 1.1, `the wheel zooms in (${Object.keys(wheeled).length} dealers left in sight, the one nearest the middle ${Math.round(grown)} px further from it)`);
  said(Math.abs(dragged[held].x - wheeled[held].x - 100) < 4 && Math.abs(dragged[held].y - wheeled[held].y + 50) < 4, `a drag pans by as far as it went (${Math.round(dragged[held].x - wheeled[held].x)}, ${Math.round(dragged[held].y - wheeled[held].y)} px)`);
  // Names written beside the marks where each is clear of the rest, and the lines' degrees.
  const words = await frame.evaluate((one) => ({ names: [...one.querySelectorAll('.mg-placemap-name')].map((each) => each.textContent), degrees: [...one.querySelectorAll('.mg-placemap-degree')].map((each) => each.textContent) }));
  said(words.names.length > 0 && words.degrees.some((one) => /° [NS]$/.test(one)) && words.degrees.some((one) => /° [EW]$|^0°$/.test(one)), `names stand beside the marks that have room, and the lines say their degrees (${words.names.length} names; ${words.degrees.slice(0, 4).join(', ')})`);

  // Tiles the app names.
  await page.locator(`${VIEW} .mg-segmented button:has-text("Tiles of our own")`).click();
  await frame.locator('.mg-placemap-tiles img').first().waitFor();
  const tiles = await frame.evaluate((one) => ({ count: one.querySelectorAll('.mg-placemap-tiles img').length, named: [...one.querySelectorAll('.mg-placemap-tiles img')].every((img) => img.src.startsWith('data:image/png')), credit: one.querySelector('.mg-placemap-credit')?.textContent, under: one.querySelector('.mg-placemap-tiles').compareDocumentPosition(one.querySelector('.mg-placemap-mark')) & Node.DOCUMENT_POSITION_FOLLOWING }));
  said(tiles.count > 0 && tiles.named && tiles.credit === 'Tiles drawn by this demo' && tiles.under, `tiles the app names stand under the marks, whose they are said in the corner (${tiles.count} tiles)`);
  said(elsewhere.length === 0, `nothing was asked of anywhere but the demo (${elsewhere.slice(0, 3).join(', ') || 'none'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}
process.exit(end('placemap'));
