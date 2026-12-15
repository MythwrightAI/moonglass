// Switches as Mythwright's System sections have them (gap 215), on the demo's Section switches in grid iron: the switch
// before its words, 8 px apart, the words at 13 px and 400 in the words' ink, the line 24 px; turned by a press and by
// Space; one the reader may not turn faded, not turned by a press, and saying why after its words in the faint ink; the
// shot `system-switches`.
//
//   node test/systemswitches.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('systemswitches', said);
const browser = await launch();
const view = '.mg-view:not([hidden]) .demo-system-switches';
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
  await palette('Open view: Section switches');
  await viewOpened(page);
  await page.waitForSelector(`${view} .mg-prop-switch`);
  await page.waitForFunction(() => document.querySelector('.mg-view:not([hidden])')?.contains(document.activeElement), null, { timeout: 1000 }).catch(() => {});
  await page.evaluate(() => document.activeElement?.blur());

  const read = () =>
    page.evaluate((view) => {
      const probe = document.createElement('span');
      probe.style.color = 'var(--mg-faint)';
      document.body.append(probe);
      const faint = getComputedStyle(probe).color;
      probe.style.color = 'var(--mg-text)';
      const text = getComputedStyle(probe).color;
      probe.remove();
      return [...document.querySelectorAll(`${view} .mg-prop:has(.mg-prop-switch)`)].map((line) => {
        const sw = line.querySelector('.mg-prop-switch').getBoundingClientRect();
        const label = line.querySelector('.mg-prop-label');
        const words = label.getBoundingClientRect();
        const s = getComputedStyle(label);
        const why = line.querySelector('.mg-prop-refused');
        return { height: line.getBoundingClientRect().height, before: sw.right <= words.left, gap: words.left - sw.right, size: s.fontSize, weight: s.fontWeight, ink: s.color === text, on: line.querySelector('.mg-prop-switch').getAttribute('aria-checked'), why: why?.textContent ?? null, whyFaint: why ? getComputedStyle(why).color === faint : null, opacity: getComputedStyle(line.querySelector('.mg-prop-switch')).opacity };
      });
    }, view);
  const at = await read();
  const [code, links, wall] = at;
  said(at.length === 3 && at.every((one) => one.before && near(one.gap, 8, 0.5)), `each switch stands before its words, ${code.gap} px from them`);
  said(code.size === '12px' && code.weight === '400' && code.ink && near(code.height, 24, 0.1) && near(links.height, 24, 0.1), `the words at ${code.size} and ${code.weight} in the words' ink (gap 280), the line ${code.height} px`);
  // Gap 281: a checkbox before its words, the line as tall as its words.
  const check = await page.evaluate((view) => {
    const line = document.querySelector(`${view} [data-part="views"] .mg-prop`);
    const box = line.querySelector('input[type="checkbox"]').getBoundingClientRect();
    const words = line.querySelector('.mg-prop-label');
    return { before: box.right <= words.getBoundingClientRect().left, height: line.getBoundingClientRect().height, size: getComputedStyle(words).fontSize, line: getComputedStyle(words).lineHeight };
  }, view);
  said(check.before && near(check.height, 17.4, 0.1) && check.size === '12px', `a checkbox before its words at ${check.size} on ${check.line}, its line ${check.height} px`);
  said(wall.why === 'Only the owner may turn this.' && wall.whyFaint && wall.opacity === '0.5', `one that may not be turned is faded and says why in the faint ink ("${wall.why}")`);

  const b = await page.locator(view).boundingBox();
  await page.mouse.move(1590, 990);
  await pictures.look(page, 'system-switches', { clip: { x: Math.floor(b.x), y: Math.floor(b.y), width: Math.min(700, Math.ceil(b.width)), height: Math.min(300, Math.ceil(b.height)) } });

  await page.click(`${view} [data-part="links"] .mg-prop-switch`);
  await page.focus(`${view} [data-part="code"] .mg-prop-switch`);
  await page.keyboard.press('Space');
  // A press on the refused one, as the pointer would give it (it is said disabled, so no wait for it to be enabled).
  await page.evaluate((view) => document.querySelector(`${view} [data-part="wall"] .mg-prop-switch`).click(), view);
  await page.waitForFunction((view) => document.querySelector(`${view} [data-part="links"] .mg-prop-switch`).getAttribute('aria-checked') === 'true', view);
  const after = await read();
  said(after[1].on === 'true' && after[0].on === 'false' && after[2].on === 'false', `a press turns one on, Space another off, and the refused one stays (${after.map((one) => one.on).join(', ')})`);

  await page.focus(`${view} [data-part="views"] input[type="checkbox"]`);
  await page.keyboard.press('Space');
  await page.waitForFunction((view) => !document.querySelector(`${view} [data-part="views"] input[type="checkbox"]`).checked, view, { timeout: 3000 }).catch(() => {});
  said(await page.evaluate((view) => !document.querySelector(`${view} [data-part="views"] input[type="checkbox"]`).checked, view), 'Space turns the checkbox off');
  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('systemswitches'));
