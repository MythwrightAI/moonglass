// Tables of figures as Mythwright's plain lists (gaps 228 and 229), on the demo's Plain rows in grid iron: tokens a row
// 32 px with a 28 px value in its middle, 2 px from its top; variables a list of lines 28 px tall with no heads seen and
// no rules, the name taking the room and the value and Remove 8 px apart; Remove pressed; the shot `plain-rows`.
//
//   node test/plainrows.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('plainrows', said);
const browser = await launch();
const view = '.mg-view:not([hidden]) .demo-smallparts';
const near = (a, b, by = 0.5) => Math.abs(a - b) <= by;

try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, colorScheme: 'dark', reducedMotion: 'reduce' });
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
  await palette('Open view: Plain rows');
  await viewOpened(page);
  await page.waitForSelector(`${view} [data-part="list"] tbody tr`);
  await page.waitForFunction(() => document.querySelector('.mg-view:not([hidden])')?.contains(document.activeElement), null, { timeout: 1000 }).catch(() => {});
  await page.evaluate(() => document.activeElement?.blur());

  const read = () =>
    page.evaluate((view) => {
      const least = [...document.querySelectorAll(`${view} [data-part="least"] tbody tr`)];
      const value = least[0].querySelector('button').getBoundingClientRect();
      const row = least[0].getBoundingClientRect();
      const lines = [...document.querySelectorAll(`${view} [data-part="list"] tbody tr`)];
      const cells = [...lines[0].querySelectorAll('td')].map((one) => one.getBoundingClientRect());
      const kids = [...lines[0].querySelectorAll('td')].map((one) => one.firstElementChild?.getBoundingClientRect() ?? null);
      const head = document.querySelector(`${view} [data-part="list"] thead`).getBoundingClientRect();
      return {
        least: least.map((one) => one.getBoundingClientRect().height),
        value: { height: value.height, top: value.top - row.top },
        lines: lines.map((one) => one.getBoundingClientRect().height),
        rule: getComputedStyle(lines[0].querySelector('td')).borderBottomStyle,
        head: head.height,
        first: cells[0].width / lines[0].getBoundingClientRect().width,
        apart: cells[2].left - cells[1].right + (kids[2] ? kids[2].left - cells[2].left : 0),
        name: getComputedStyle(lines[0].querySelector('code')).fontSize,
      };
    }, view);
  const at = await read();
  said(at.least.every((one) => near(one, 32, 0.1)) && near(at.value.height, 28, 0.1) && near(at.value.top, 2, 0.6), `a token's row is ${at.least[0]} px with its ${at.value.height} px value ${at.value.top.toFixed(1)} px from its top`);
  said(at.lines.every((one) => near(one, 28, 0.1)) && at.rule === 'none' && at.head <= 1, `a variable's line is ${at.lines[0]} px with no rule (${at.rule}) and no heads seen`);
  said(at.first > 0.5 && near(at.apart, 8, 0.6), `the name takes the room (${(at.first * 100).toFixed(0)}%), the value and Remove ${at.apart.toFixed(1)} px apart`);

  const b = await page.locator(view).boundingBox();
  await page.mouse.move(1590, 990);
  await pictures.look(page, 'plain-rows', { clip: { x: Math.floor(b.x), y: Math.floor(b.y), width: Math.min(720, Math.ceil(b.width)), height: Math.min(320, Math.ceil(b.height)) } });

  await page.click(`${view} [data-part="list"] tbody tr >> nth=0 >> button:text-is("Remove")`);
  await page.waitForFunction((view) => document.querySelectorAll(`${view} [data-part="list"] tbody tr`).length === 2, view);
  said(true, 'Remove takes its line away');

  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('plainrows'));
