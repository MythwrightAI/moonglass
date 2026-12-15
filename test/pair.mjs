// A two-way choice as Mythwright's For me and For everyone (gap 160), on the demo's Small parts in its grid iron look:
// a Segmented given its options' height, 26 px each in a box 32 px tall; chosen by a press and by the arrows, its mark
// under the one chosen. Its shot `choice-pair`, the part alone.
//
//   node test/pair.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('pair', said);
const browser = await launch();
const part = '.mg-view:not([hidden]) [data-part="choice"]';
const near = (a, b, by = 0.5) => Math.abs(a - b) <= by;

try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, colorScheme: 'dark' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  const palette = async (name) => {
    await page.keyboard.press('Control+k');
    await page.waitForSelector('.mg-palette-field');
    await page.keyboard.type(name);
    await page.waitForFunction((name) => document.querySelector('.mg-palette:not([data-presence="leaving"]) .mg-palette-list [aria-selected="true"] span')?.textContent === name, name, { timeout: 5000 });
    await page.keyboard.press('Enter');
    await page.waitForSelector('.mg-palette:not([data-presence="leaving"])', { state: 'detached', timeout: 5000 });
  };
  await palette('Look: grid-iron');
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'grid-iron');
  await palette('Open view: Small parts');
  await viewOpened(page);
  await page.waitForSelector(`${part} .mg-segmented`);
  // The view gives the keyboard to what it holds a frame or so after it opens: let that come, then let it go, so the
  // picture shows nothing holding it.
  const letGo = async () => {
    await page.waitForFunction(() => document.querySelector('.mg-view:not([hidden])')?.contains(document.activeElement), null, { timeout: 1000 }).catch(() => {});
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    await page.evaluate(() => document.activeElement?.blur());
  };
  const read = () =>
    page.evaluate((part) => {
      const group = document.querySelector(`${part} .mg-segmented`);
      const options = [...group.querySelectorAll('[role="radio"]')];
      const mark = group.querySelector('.mg-segmented-mark').getBoundingClientRect();
      const chosen = group.querySelector('[aria-checked="true"]').getBoundingClientRect();
      return { box: group.getBoundingClientRect().height, options: options.map((one) => one.getBoundingClientRect().height), chosen: group.querySelector('[aria-checked="true"]').textContent, markAt: Math.abs(mark.left - chosen.left) < 1 && Math.abs(mark.width - chosen.width) < 1 };
    }, part);
  // The mark is placed a frame after the group is drawn.
  await page.waitForFunction((part) => {
    const group = document.querySelector(`${part} .mg-segmented`);
    const mark = group?.querySelector('.mg-segmented-mark');
    return mark && getComputedStyle(mark).display !== 'none';
  }, part, { timeout: 5000 });
  let at = await read();
  said(near(at.box, 32) && at.options.every((one) => near(one, 26)), `the choice is ${at.box} px tall, its options ${at.options.join(' and ')}`);
  said(at.chosen === 'For me' && at.markAt, `"${at.chosen}" chosen, the mark under it`);
  await letGo();
  const b = await page.locator(part).boundingBox();
  await page.mouse.move(1590, 990);
  await pictures.look(page, 'choice-pair', { clip: { x: Math.floor(b.x) - 4, y: Math.floor(b.y) - 4, width: Math.ceil(b.width) + 8, height: Math.ceil(b.height) + 8 } });
  await page.click(`${part} [role="radio"]:has-text("For everyone")`);
  await page.waitForFunction((part) => document.querySelector(`${part} [aria-checked="true"]`)?.textContent === 'For everyone', part, { timeout: 5000 });
  said(true, 'a press chooses For everyone');
  await page.keyboard.press('ArrowLeft');
  await page.waitForFunction((part) => document.querySelector(`${part} [aria-checked="true"]`)?.textContent === 'For me' && document.activeElement?.textContent === 'For me', part, { timeout: 5000 });
  at = await read();
  said(near(at.box, 32), '← chooses For me again with the keyboard on it, the box as tall');
  // Gaps 270 and 282: an option's room at its sides by the token, Mythwright's pills' 10 against the usual 12.
  const widths = () => page.evaluate((part) => [...document.querySelectorAll(`${part} [role="radio"]`)].map((one) => one.getBoundingClientRect().width), part);
  const wide = await widths();
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'segmented-side': 10 }));
  await page.waitForFunction(({ part, was }) => document.querySelector(`${part} [role="radio"]`).getBoundingClientRect().width < was - 1, { part, was: wide[0] }, { timeout: 3000 }).catch(() => {});
  const narrow = await widths();
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'segmented-side': 12 }));
  said(narrow.every((one, i) => near(wide[i] - one, 4, 0.1)), `segmented-side 10 makes each option 4 px narrower (${wide.map((one, i) => (one - narrow[i]).toFixed(1)).join(', ')})`);
  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('pair'));
