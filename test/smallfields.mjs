// The Small fields in grid iron, as Mythwright's design library edits a token beside its list: boxes, a select and a
// colour 28 px tall with their words at 12 px (`mg-fields-small`, gap 187); the select's list headed where its choices'
// group changes (gap 189), the keys passing over a heading, a press on one choosing nothing, Enter choosing. Its shot
// `small-fields`, the editor with its list open.
//
//   node test/smallfields.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('smallfields', said);
const browser = await launch();
const part = '.mg-view:not([hidden]) [data-part="token"]';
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
  await palette('Open view: Small fields');
  await viewOpened(page);
  await page.waitForSelector(`${part} .mg-select`);
  await page.waitForFunction(() => document.querySelector('.mg-view:not([hidden])')?.contains(document.activeElement), null, { timeout: 1000 }).catch(() => {});
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  await page.evaluate(() => document.activeElement?.blur());

  const at = await page.evaluate((part) => {
    const of = (selector) => {
      const one = document.querySelector(`${part} ${selector}`);
      const b = one.getBoundingClientRect();
      const s = getComputedStyle(one);
      return { height: b.height, width: b.width, size: s.fontSize };
    };
    return { name: of('input.mg-input'), select: of('.mg-select'), hex: of('.mg-colourfield .mg-input'), swatch: of('.mg-colour-swatch'), save: of('button.mg-button') };
  }, part);
  said(near(at.name.height, 28) && at.name.size === '12px', `a box ${at.name.height} px tall at ${at.name.size}`);
  said(near(at.select.height, 28) && at.select.size === '12px', `a select ${at.select.height} px tall at ${at.select.size}`);
  said(near(at.hex.height, 28) && near(at.swatch.height, 28) && near(at.swatch.width, 32), `a colour's box ${at.hex.height} px and its swatch ${at.swatch.width} by ${at.swatch.height}`);
  said(near(at.save.height, 28), `Save ${at.save.height} px, as tall as the fields`);

  // The list, headed where the group changes; the keys pass over a heading.
  await page.focus(`${part} .mg-select`);
  await page.keyboard.press('ArrowDown');
  const list = '.mg-listbox-pop:not([data-presence="leaving"]) .mg-listbox';
  await page.waitForSelector(list);
  await page.waitForFunction((list) => document.querySelector(list)?.closest('.mg-popup')?.dataset.presence !== 'entering', list, { timeout: 5000 }).catch(() => {});
  const heads = await page.evaluate((list) => [...document.querySelectorAll(`${list} .mg-listbox-head`)].map((one) => ({ text: one.textContent, role: one.getAttribute('role'), weight: getComputedStyle(one).fontWeight })), list);
  said(heads.map((one) => one.text).join(', ') === 'Colours, Lengths, Type' && heads.every((one) => one.role === 'presentation' && one.weight === '600'), `the list headed ${heads.map((one) => one.text).join(', ')}, each at 600 and no choice`);
  const current = () => page.evaluate((list) => document.querySelector(`${list} [data-current]`)?.textContent, list);
  const first = await current();
  await page.keyboard.press('ArrowDown');
  const second = await current();
  said(first === 'Its own value' && second === 'paint.base', `↓ goes from ${first} over the heading to ${second}`);
  const b = await page.locator(part).boundingBox();
  const pop = await page.locator(list).boundingBox();
  await pictures.look(page, 'small-fields', { clip: { x: Math.floor(b.x) - 4, y: Math.floor(b.y) - 4, width: Math.ceil(Math.max(b.x + b.width, pop.x + pop.width) - b.x) + 8, height: Math.ceil(Math.max(b.y + b.height, pop.y + pop.height) - b.y) + 8 } });
  await page.click(`${list} .mg-listbox-head:text-is("Lengths")`);
  const stillOpen = await page.evaluate((list) => !!document.querySelector(list), list);
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.mg-listbox-pop', { state: 'detached', timeout: 5000 });
  const chosen = await page.textContent(`${part} .mg-select-value`);
  said(stillOpen && chosen === 'type.label', `a press on a heading chooses nothing and leaves the list open; End and Enter choose ${chosen}`);

  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('smallfields'));
