// An outline's lazy children (decision 0067), on the demo's Archive (Alt+Z): a year opened by the keys shows a loading
// line, then its months, asked of the source once; a month opened in turn the same; shut and opened again nothing is
// asked; the year on tape refused in a sentence in its place, in the error ink, and asked again by Enter on it, then
// had. Its shot `lazy-outline` is held to a baseline.
//
//   node test/lazy.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('lazy', said);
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
  await page.keyboard.press('Alt+z');
  const outline = '.mg-view:not([hidden]) .mg-outline';
  await page.waitForSelector(`${outline} [data-line="2026"]`);
  const lines = () => page.evaluate((outline) => [...document.querySelectorAll(`${outline} .mg-outline-line`)].map((one) => one.querySelector('.mg-outline-name')?.textContent), outline);
  const fetched = () => page.evaluate(() => [...window.moonglassArchive.fetched]);
  const line = (id) => `${outline} [data-line="${id}"]`;

  // A year opened by the keys: a loading line under it at once, then its months, asked once.
  await page.locator(line('2026')).focus();
  await page.keyboard.press('ArrowRight');
  await page.waitForSelector(`${outline} .mg-outline-placeholder.is-loading`, { timeout: 3000 }).catch(() => {});
  const loading = await lines();
  await page.waitForSelector(line('2026-1'), { timeout: 5000 }).catch(() => {});
  const months = await lines();
  said(loading.join('|') === '2026|Loading…|2025|2024|2023' && months.slice(1, 4).join('|') === 'January|February|March' && (await fetched()).join() === '2026', `a year opened shows a loading line, then its months (${months.length - 4} of them), asked once`);

  // A month opened in turn: its reports.
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowRight');
  await page.waitForSelector(line('2026-1-w1'), { timeout: 5000 }).catch(() => {});
  const reports = (await lines()).filter((one) => one?.startsWith('Week'));
  said(reports.join('|') === 'Week 1 report, January 2026|Week 2 report, January 2026', `a month opened in turn shows its reports (${reports.join(', ')})`);

  // Shut and opened again: what came is kept, nothing asked again.
  await page.click(`${line('2026')} .mg-outline-name`);
  await page.keyboard.press('ArrowLeft');
  await page.waitForSelector(line('2026-1'), { state: 'detached', timeout: 3000 }).catch(() => {});
  const shut = await page.locator(line('2026-1')).count();
  await page.keyboard.press('ArrowRight');
  await page.waitForSelector(line('2026-1'), { timeout: 3000 }).catch(() => {});
  said(shut === 0 && (await page.locator(line('2026-1')).count()) === 1 && (await fetched()).join() === '2026,2026-1', `shut and opened again, nothing is asked again (${(await fetched()).join(', ')})`);
  await page.keyboard.press('ArrowLeft');

  // The year on tape: refused in a sentence in its place, in the error ink; Enter on it asks again, and it comes.
  await page.click(`${line('2023')} .mg-outline-name`);
  await page.keyboard.press('ArrowRight');
  await page.waitForSelector(`${outline} .mg-outline-placeholder.is-refused`, { timeout: 5000 }).catch(() => {});
  const refused = await page.evaluate((outline) => {
    const one = document.querySelector(`${outline} .mg-outline-placeholder.is-refused`);
    return one && { said: one.textContent.trim(), ink: getComputedStyle(one).color, error: getComputedStyle(document.documentElement).getPropertyValue('--mg-error').trim() };
  }, outline);
  const hex = (rgb) => `#${rgb.match(/\d+/g).slice(0, 3).map((n) => Number(n).toString(16).padStart(2, '0')).join('')}`;
  said(refused?.said === 'The 2023 reports are on tape: ask again in a moment, while they are read.' && hex(refused.ink) === refused.error, `refused, the sentence stands in the children's place in the error ink (${refused?.said})`);
  await page.mouse.move(700, 845);
  await pictures.look(page, 'lazy-outline', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction((outline) => document.activeElement?.classList.contains('is-refused'), outline, { timeout: 3000 }).catch(() => {});
  await page.keyboard.press('Enter');
  await page.waitForSelector(line('2023-1'), { timeout: 5000 }).catch(() => {});
  said((await page.locator(line('2023-1')).count()) === 1 && (await fetched()).filter((one) => one === '2023').length === 2, 'Enter on the refusal asks again, and the months come');

  const left = await unreachable(page);
  said(left.length === 0, `every command has keys (${left.join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}
process.exit(end('lazy'));
