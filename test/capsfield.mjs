// A field's label in small capitals (gap 162), on the demo's Small parts in its grid iron look: Field look="caps" says
// its label at 11 px on 15.95 in capitals 0.05em apart, in the faint ink, 4 px over its box; a press on the label gives
// its box the keyboard. Its shot `field-caps`, the part alone.
//
//   node test/capsfield.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('capsfield', said);
const browser = await launch();
const part = '.mg-view:not([hidden]) [data-part="caps"]';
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
  await page.waitForSelector(`${part} .mg-field-caps`);
  // The view gives the keyboard to what it holds a frame or so after it opens: let that come, then let it go.
  await page.waitForFunction(() => document.querySelector('.mg-view:not([hidden])')?.contains(document.activeElement), null, { timeout: 1000 }).catch(() => {});
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  await page.evaluate(() => document.activeElement?.blur());

  const at = await page.evaluate((part) => {
    const field = document.querySelector(`${part} .mg-field-caps`);
    const label = field.querySelector('.mg-field-label');
    const input = field.querySelector('input');
    const s = getComputedStyle(label);
    const probe = document.createElement('span');
    probe.style.color = 'var(--mg-faint)';
    document.body.append(probe);
    const faint = getComputedStyle(probe).color;
    probe.remove();
    return { size: s.fontSize, line: s.lineHeight, spacing: s.letterSpacing, upper: s.textTransform, colour: s.color, faint, gap: input.getBoundingClientRect().top - label.getBoundingClientRect().bottom };
  }, part);
  said(at.size === '11px' && at.line === '15.95px' && at.upper === 'uppercase' && at.spacing === '0.55px', `a field's label at ${at.size} on ${at.line} in capitals ${at.spacing} apart`);
  said(at.colour === at.faint && near(at.gap, 4), `in the faint ink, ${at.gap} px over its box`);
  const b = await page.locator(part).boundingBox();
  await page.mouse.move(1590, 990);
  await pictures.look(page, 'field-caps', { clip: { x: Math.floor(b.x) - 4, y: Math.floor(b.y) - 4, width: Math.ceil(b.width) + 8, height: Math.ceil(b.height) + 8 } });
  await page.click(`${part} .mg-field-caps .mg-field-label >> nth=0`);
  await page.waitForFunction((part) => document.activeElement === document.querySelector(`${part} .mg-field-caps input`), part, { timeout: 5000 });
  await page.keyboard.type('Ana');
  said((await page.inputValue(`${part} .mg-field-caps input >> nth=0`)) === 'Ana', 'a press on the label gives its box the keyboard, and what is typed goes in');
  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('capsfield'));
