// An outline's lazy children (decision 0067), on the demo's Archive (Alt+Z): a year opened by the keys shows a loading
// line, then its months, asked of the source once; a month opened in turn the same; shut and opened again nothing is
// asked; the year on tape refused in a sentence in its place, in the error ink, and asked again by Enter on it, then
// had. Its shot `lazy-outline` is held to a baseline.
//
// Then many opened at once (moonglass-454), on a page of its own (`test/lazycase.tsx`): 135 projects by Expand all,
// answered one by one within a quarter of a second, drawn a few times and not once for each; one late, which the others do
// not wait for; one refused, and asked again; the keyboard kept on its line; the outline taken away meanwhile.
//
//   node test/lazy.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { build } from 'esbuild';
import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';

const address = await ownPage();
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

  // Many opened at once (moonglass-454), on a page of their own: 135 projects by Expand all, answered one by one.
  const many = await browser.newPage({ viewport: { width: 900, height: 640 } });
  const wrong = [];
  many.on('pageerror', (error) => wrong.push(error.message));
  await many.setContent('<!doctype html><html data-theme="grid-iron"><body><div id="root"></div></body></html>');
  await many.addStyleTag({ path: 'dist/demo.css' });
  const fixture = await build({ entryPoints: ['test/lazycase.tsx'], bundle: true, write: false, jsx: 'automatic', jsxImportSource: 'preact' });
  await many.addScriptTag({ content: fixture.outputFiles[0].text });
  const COUNT = 135;
  const expand = async (options) => {
    await many.evaluate((options) => window.show(options), { count: COUNT, over: 250, ...options });
    await many.waitForSelector('[data-line="p135"]');
    await many.evaluate(() => window.expand());
  };
  /** Waits until this many of what the projects hold are drawn, and says how many are. */
  const drawn = async (count) => {
    await many.waitForFunction((count) => document.querySelectorAll('.mg-outline-line[aria-level="2"]:not(.mg-outline-placeholder)').length >= count, count, { timeout: 30000 }).catch(() => {});
    return many.evaluate(() => document.querySelectorAll('.mg-outline-line[aria-level="2"]:not(.mg-outline-placeholder)').length);
  };
  const seen = () => many.evaluate(() => ({ ...window.seen }));
  /** The words of the line that stands right under `id`'s own. */
  const under = (id) => many.evaluate((id) => document.querySelector(`[data-line="${id}"]`)?.nextElementSibling?.querySelector('.mg-outline-name')?.textContent, id);

  await expand({});
  const all = await drawn(COUNT * 6);
  const together = await seen();
  said(all === COUNT * 6 && together.drawn < 12, `${COUNT} opened at once and answered one by one: the outline drawn ${together.drawn} times, ${all} lines come, the last drawing ${Math.round(together.took)} ms after the press, the page still for ${Math.round(together.still)} ms at the longest`);

  // One two seconds late: the others do not wait for it, and its own line says so until it comes.
  await expand({ slow: { id: 'p70', ms: 2000 } });
  const others = await drawn((COUNT - 1) * 6);
  const meanwhile = { said: await under('p70'), ...(await seen()) };
  said(others === (COUNT - 1) * 6 && meanwhile.said === 'Loading…' && !meanwhile.answered.includes('p70'), `one answered late: ${others} lines of the others in sight before it, its own line "${meanwhile.said}"`);
  const late = await drawn(COUNT * 6);
  said(late === COUNT * 6 && (await under('p70')) === 'Page 1', `then it comes (${late} lines)`);

  // One refused among them: why on its own line, and Enter there asks for it again.
  const why = 'Project 70 is being moved: ask again in a moment.';
  await expand({ refused: { id: 'p70', why } });
  await drawn((COUNT - 1) * 6);
  await many.waitForSelector('.mg-outline-placeholder.is-refused', { timeout: 5000 }).catch(() => {});
  const reason = await under('p70');
  const refusals = await many.locator('.mg-outline-placeholder').count();
  said(reason === why && refusals === 1, `one refused among them: its own line says why (${reason})`);
  await many.locator('.mg-outline-placeholder.is-refused').focus();
  await many.keyboard.press('Enter');
  const again = await drawn(COUNT * 6);
  said(again === COUNT * 6 && (await under('p70')) === 'Page 1' && (await seen()).asked.filter((one) => one === 'p70').length === 2, `Enter on it asks again, and it comes (${again} lines)`);

  // The keyboard on a line in the middle, before any answer comes.
  await expand({ waits: true });
  await many.waitForFunction((count) => window.seen.asked.length === count, COUNT);
  await many.locator('[data-line="p68"]').focus();
  const before = await seen();
  await many.evaluate(() => window.begin());
  const came = await drawn(COUNT * 6);
  const holds = await many.evaluate(() => document.activeElement?.dataset.line);
  said(before.answered.length === 0 && came === COUNT * 6 && holds === 'p68', `the keyboard on a line in the middle is on it still once all have come (${holds})`);

  // Taken off the page with answers held: the first after about 2 ms, the twentieth after about 37.
  await expand({ leaves: 20 });
  await many.waitForFunction((count) => window.seen.answered.length === count, COUNT);
  await many.evaluate(() => new Promise((done) => setTimeout(done, 100)));
  const empty = await many.evaluate(() => document.getElementById('root').childElementCount === 0);
  said(empty && wrong.length === 0, `taken off the page while answers are held, nothing goes wrong (${wrong.join('; ') || 'no page errors'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}
process.exit(end('lazy'));
