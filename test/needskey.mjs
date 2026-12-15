// A line of the app's under one row and words in a tone with no ground (gaps 134 and 135), on the demo's Small parts
// in its grid iron look: an agents list whose painter says under its line, across it, "Needs a key" in the warn ink at
// 12.5 px and 600 with no ground, its key and Set 24 px tall; that row taller by the line, the rows under it laid on
// after it, its own line 30 px over lines of 30 as Mythwright's agent's (gap 284), the others as tall as ever; Set
// pressed without choosing the row; the keys still moving along the rows. Its shot `row-under`, the part alone.
//
//   node test/needskey.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('needskey', said);
const browser = await launch();
const part = '.mg-view:not([hidden]) [data-part="under"]';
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
  await page.waitForSelector(`${part} .mg-row-under`);
  // The line is measured as it is first drawn: wait for the rows to be laid with what it measured.
  await page.waitForFunction((part) => {
    const rows = [...document.querySelectorAll(`${part} .mg-row`)];
    const under = document.querySelector(`${part} .mg-row-under`);
    return rows.length === 4 && Math.abs(rows[1].getBoundingClientRect().bottom - under.getBoundingClientRect().bottom) < 1.5;
  }, part, { timeout: 5000 });

  // The view gives the keyboard to what it holds a frame or so after it opens: let that come, then let it go, so the
  // picture shows nothing holding it.
  const letGo = async () => {
    await page.waitForFunction(() => document.querySelector('.mg-view:not([hidden])')?.contains(document.activeElement), null, { timeout: 1000 }).catch(() => {});
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    await page.evaluate(() => document.activeElement?.blur());
  };
  const read = () =>
    page.evaluate((part) => {
      const box = (one) => {
        const b = one.getBoundingClientRect();
        const s = getComputedStyle(one);
        return { top: b.top, bottom: b.bottom, left: b.left, right: b.right, width: b.width, height: b.height, size: s.fontSize, weight: s.fontWeight, colour: s.color, ground: s.backgroundColor };
      };
      const ink = (value) => {
        const probe = document.createElement('span');
        probe.style.color = value;
        document.body.append(probe);
        const said = getComputedStyle(probe).color;
        probe.remove();
        return said;
      };
      const rows = [...document.querySelectorAll(`${part} .mg-row`)];
      return {
        warn: ink('var(--mg-warn)'),
        rows: rows.map((one) => ({ ...box(one), under: Boolean(one.querySelector('.mg-row-under')), selected: one.getAttribute('aria-selected') })),
        under: box(document.querySelector(`${part} .mg-row-under`)),
        word: box(document.querySelector(`${part} .mg-row-under .mg-badge`)),
        set: box(document.querySelector(`${part} .mg-row-under button`)),
      };
    }, part);
  let at = await read();
  const [first, painter, last, inspector] = at.rows;
  said(!first.under && painter.under && !last.under && inspector.under, 'only the painter and the inspector have lines under their rows');
  // Gap 210: an agent needing two keys has a line for each, its row taller by both.
  const lines = await page.evaluate((part) => document.querySelectorAll(`${part} .mg-row-under`).length, part);
  said(lines === 3 && near(inspector.height, 90, 0.5) && near(inspector.top, last.bottom, 1), `the inspector's two keys are a line each (${lines} lines in all), its row ${inspector.height.toFixed(1)} px as Mythwright's 90`);
  // Gap 284: the row's own line 30 px over its keys (`underLead`), each key's line 30, as Mythwright's agent's line.
  said(near(first.height, last.height) && near(at.under.height, 30) && near(painter.height, 30 + at.under.height, 0.5), `its row is ${painter.height} px, its own line 30 and the line's ${at.under.height}; a row's ${first.height}`);
  said(near(last.top, painter.bottom, 1) && near(painter.top, first.bottom, 1), 'the rows under it are laid on after it');
  said(near(at.under.left, painter.left, 1) && near(at.under.width, painter.width, 1) && at.under.top >= painter.top + 30 - 1.5, `the line stands across the row (${at.under.width} px) under its cells`);
  said(at.word.size === '12.5px' && at.word.weight === '600' && at.word.colour === at.warn && at.word.ground === 'rgba(0, 0, 0, 0)', `"Needs a key" in the warn ink at ${at.word.size} and ${at.word.weight}, with no ground`);
  said(near(at.set.height, 24), `Set is ${at.set.height} px tall`);
  await letGo();
  const b = await page.locator(part).boundingBox();
  await page.mouse.move(1590, 990);
  await pictures.look(page, 'row-under', { clip: { x: Math.floor(b.x) - 4, y: Math.floor(b.y) - 4, width: Math.ceil(b.width) + 8, height: Math.ceil(b.height) + 8 } });

  await page.click(`${part} .mg-row-under button`);
  await page.waitForFunction(() => [...document.querySelectorAll('.mg-toast')].some((one) => one.textContent.includes('painter: PAINT_KEY is asked for')), null, { timeout: 5000 });
  at = await read();
  said(at.rows[1].selected !== 'true', 'Set is pressed without choosing its row');
  await page.click(`${part} .mg-row >> nth=0`);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction((part) => document.querySelectorAll(`${part} .mg-row`)[2]?.getAttribute('aria-selected') === 'true', part, { timeout: 5000 });
  said(true, "the keys move along the rows past the line");
  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('needskey'));
