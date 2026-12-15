// A tone on its own and a choice of the nine, as Mythwright's card types draw them (gap 128), on the demo's Tools' Board
// tab in its grid iron look: each type's mark a 16 px ring with a dot in its tone's colour beside its name at 600; New
// type's colour nine round swatches of 22 px, 6 px apart, the chosen ringed in the text's ink, chosen by a press and
// by the arrows, Home and End, the group one stop of Tab; the mark beside the name in the tone chosen, and a type made
// in it. Its shot `tone-choice`.
//
//   node test/tones.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('tones', said);
const browser = await launch();
const body = '.mg-view:not([hidden]) .demo-tools .demo-tools-body';
const swatch = (tone) => `${body} .mg-tone-swatch[data-tone="${tone}"]`;

const near = (a, b, by = 0.5) => Math.abs(a - b) <= by;

try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, colorScheme: 'dark' });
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
  await palette('Open view: Tools');
  await viewOpened(page);
  await page.click('.mg-view:not([hidden]) .demo-tools .mg-viewtab[data-tab="board"]');
  await page.waitForSelector(`${body} .demo-type-list`);
  // A tone's colour as a tag of it is drawn.
  const toneColour = (tone) =>
    page.evaluate((tone) => {
      const probe = document.createElement('span');
      probe.className = 'mg-pill';
      probe.dataset.tone = String(tone);
      document.body.append(probe);
      probe.style.color = getComputedStyle(probe).getPropertyValue('--mg-tag').trim();
      const colour = getComputedStyle(probe).color;
      probe.remove();
      return colour;
    }, tone);
  const checked = () => page.evaluate((body) => [...document.querySelectorAll(`${body} .mg-tone-swatch`)].findIndex((one) => one.getAttribute('aria-checked') === 'true'), body);
  const focusedTone = () => page.evaluate(() => document.activeElement?.classList.contains('mg-tone-swatch') ? Number(document.activeElement.dataset.tone) : null);

  // Each type's mark beside its name.
  const rows = await page.evaluate((body) => [...document.querySelectorAll(`${body} .demo-type-row`)].map((row) => {
    const mark = row.querySelector('.mg-tone-mark svg').getBoundingClientRect();
    const name = row.querySelector('.demo-type-name');
    return { width: mark.width, height: mark.height, gap: name.getBoundingClientRect().x - mark.right, top: mark.y - name.getBoundingClientRect().y, colour: getComputedStyle(row.querySelector('.mg-tone-mark')).color, weight: getComputedStyle(name).fontWeight, tone: row.querySelector('.mg-tone-mark').dataset.tone };
  }), body);
  const red = await toneColour(5);
  said(rows.length === 3 && rows.every((one) => near(one.width, 16) && near(one.height, 16) && near(one.gap, 8) && one.weight === '600') && rows[0].colour === red && new Set(rows.map((one) => one.colour)).size === 3, `each type's mark is a ${rows[0].width} px ring ${rows[0].gap} px before its name at ${rows[0].weight}, in its tone (${rows.map((one) => one.colour).join(', ')})`);

  // The nine swatches.
  const swatches = await page.evaluate((body) => [...document.querySelectorAll(`${body} .mg-tone-swatch`)].map((one) => {
    const box = one.getBoundingClientRect();
    const said = getComputedStyle(one);
    return { x: box.x, y: box.y, width: box.width, height: box.height, round: said.borderTopLeftRadius, shadow: said.boxShadow, checked: one.getAttribute('aria-checked'), label: one.getAttribute('aria-label'), tab: one.tabIndex, ground: said.backgroundColor };
  }), body);
  said(swatches.length === 9 && swatches.every((one) => near(one.width, 22) && near(one.height, 22) && one.round === '50%') && near(swatches[1].x - swatches[0].x, 28) && swatches[0].checked === 'true' && swatches[0].shadow.includes('4px') && !swatches[1].shadow.includes('4px') && swatches.filter((one) => one.tab === 0).length === 1 && new Set(swatches.map((one) => one.ground)).size >= 8, `nine round swatches of ${swatches[0].width} px, ${swatches[1].x - swatches[0].x - 22} px apart, ${swatches[0].label} chosen and ringed, one stop of Tab`);

  // By a press, and by the keys.
  await page.click(swatch(4));
  await page.waitForFunction((selector) => document.querySelector(selector).getAttribute('aria-checked') === 'true', swatch(4));
  const blue = await toneColour(4);
  const named = await page.evaluate((body) => getComputedStyle(document.querySelector(`${body} .demo-type-named .mg-tone-mark`)).color, body);
  said(named === blue, `a swatch pressed is chosen, the mark beside the name drawn in it (${named})`);
  await page.waitForFunction(() => document.activeElement?.classList.contains('mg-tone-swatch'));
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(() => document.activeElement?.dataset.tone === '5');
  const right = [await checked(), await focusedTone()];
  await page.keyboard.press('End');
  await page.waitForFunction(() => document.activeElement?.dataset.tone === '8');
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(() => document.activeElement?.dataset.tone === '0');
  await page.keyboard.press('ArrowUp');
  await page.waitForFunction(() => document.activeElement?.dataset.tone === '8');
  await page.keyboard.press('Home');
  await page.waitForFunction(() => document.activeElement?.dataset.tone === '0');
  await page.keyboard.press('ArrowLeft');
  await page.waitForFunction(() => document.activeElement?.dataset.tone === '8');
  const end = await checked();
  await page.keyboard.press('Tab');
  const out = await page.evaluate(() => !document.activeElement?.classList.contains('mg-tone-swatch'));
  await page.keyboard.press('Shift+Tab');
  const back = await focusedTone();
  said(right[0] === 5 && right[1] === 5 && end === 8 && out && back === 8, `→ chooses the next, End and Home the ends, ← and ↑ round them, and Tab leaves the group in one step and comes back to the one chosen (${back})`);

  // A type made in the tone chosen.
  await page.fill(`${body} .demo-type-input`, 'Spike');
  await page.click(`${body} .demo-type-create`);
  await page.waitForSelector(`${body} .demo-type-row[data-type="Spike"]`);
  const made = await page.evaluate((body) => document.querySelector(`${body} .demo-type-row[data-type="Spike"] .mg-tone-mark`).dataset.tone, body);
  said(made === '8', `a type made is marked in the tone chosen (${made})`);

  await page.click(swatch(2));
  await page.mouse.move(1900, 1060);
  await pictures.look(page, 'tone-choice', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });
  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('tones'));
