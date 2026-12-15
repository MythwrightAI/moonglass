// Themes to choose from as Mythwright's Settings lists them (gaps 145 and 188), on the demo's Themes in grid iron: each
// card in its own colours whatever the page wears (a light one on the dark page), 115.1 px tall with its bar of six dots
// 26 px tall over its name at 13 px and what it is at 12 on 17.4 in its dim ink; a group under a heading at 12 px on 17.4
// and 600; one stop of Tab, the arrows along the cards through the groups, Enter choosing, In use said; Withdraw under
// one offered; the shot `theme-samples`.
//
//   node test/themes.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('themes', said);
const browser = await launch();
const view = '.mg-view:not([hidden]) .demo-themes';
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
  await palette('Open view: Themes');
  await viewOpened(page);
  await page.waitForSelector(`${view} .mg-theme-sample`);
  await page.waitForFunction(() => document.querySelector('.mg-view:not([hidden])')?.contains(document.activeElement), null, { timeout: 1000 }).catch(() => {});
  await page.evaluate(() => document.activeElement?.blur());

  const at = await page.evaluate((view) => {
    const type = (el) => {
      const s = getComputedStyle(el);
      return { size: s.fontSize, line: s.lineHeight, weight: s.fontWeight, colour: s.color };
    };
    const harbour = document.querySelector(`${view} [data-theme-sample="part-loom-harbour"] .mg-theme-sample`);
    const iron = document.querySelector(`${view} [data-theme-sample="grid-iron"] .mg-theme-sample`);
    const heading = document.querySelector(`${view} .mg-theme-heading`);
    return {
      height: harbour.getBoundingClientRect().height,
      bar: harbour.querySelector('.mg-theme-bar').getBoundingClientRect().height,
      dots: harbour.querySelectorAll('.mg-theme-bar > i').length,
      ground: getComputedStyle(harbour).backgroundColor,
      page: getComputedStyle(document.querySelector('.mg-view:not([hidden])')).backgroundColor,
      name: type(harbour.querySelector('.mg-theme-name')),
      says: type(harbour.querySelector('.mg-theme-says')),
      saysInk: getComputedStyle(harbour).getPropertyValue('--mg-dim').trim(),
      heading: { text: heading.textContent, ...type(heading) },
      used: [iron.getAttribute('aria-checked'), iron.querySelector('.mg-theme-used').textContent, harbour.querySelector('.mg-theme-used').textContent],
      stops: [...document.querySelectorAll(`${view} .mg-theme-sample`)].filter((one) => one.tabIndex === 0).length,
      width: iron.getBoundingClientRect().width,
    };
  }, view);
  said(at.ground === 'rgb(238, 241, 244)' && at.ground !== at.page, `a light theme's card in its own ground (${at.ground}) on the dark page`);
  // Mythwright's card is 116.2 (the edge, a 26 px bar with its rule, 10 + 18.85 + 5 + 17.4 + 5 + 19.95 + 12): its Use it a
  // badge at 11 px with 2 px over and under (gap 271).
  said(near(at.height, 116.2, 0.2) && near(at.bar, 26, 0.1) && at.dots === 6 && at.width >= 190, `a card ${at.height.toFixed(2)} px tall and ${at.width.toFixed(0)} wide, its bar of ${at.dots} dots 26 px with its rule`);
  const parts = await page.evaluate((view) => {
    const used = getComputedStyle(document.querySelector(`${view} [data-theme-sample="part-loom-harbour"] .mg-theme-used`));
    const act = document.querySelector(`${view} .mg-theme-act`);
    return { used: [used.fontSize, used.fontWeight, used.padding].join(' '), act: act ? act.getBoundingClientRect().height : null };
  }, view);
  said(parts.used === '11px 600 2px 8px' && (parts.act === null || near(parts.act, 28, 0.1)), `Use it a badge (${parts.used}), an act under a card a button tall (${parts.act})`);
  said(at.name.size === '13px' && at.says.size === '12px' && at.says.line === '17.4px' && at.saysInk === '#4f5d6a', `its name at ${at.name.size}, what it is at ${at.says.size} on ${at.says.line} in its own dim ink`);
  said(at.heading.text === 'Offered to everybody' && at.heading.size === '12px' && at.heading.line === '17.4px' && at.heading.weight === '600', `a group under "${at.heading.text}" at ${at.heading.size} on ${at.heading.line}, ${at.heading.weight}`);
  said(at.used.join() === 'true,In use,Use it' && at.stops === 1, `the one in use says so (${at.used.join(', ')}), one stop of Tab`);

  const b = await page.locator(view).boundingBox();
  await page.mouse.move(1590, 990);
  await pictures.look(page, 'theme-samples', { clip: { x: Math.floor(b.x), y: Math.floor(b.y), width: Math.min(900, Math.ceil(b.width)), height: Math.min(420, Math.ceil(b.height)) } });

  // The keys: the one in use given the keyboard, → along to the next group, Enter.
  await page.focus(`${view} [data-theme-sample="grid-iron"] .mg-theme-sample`);
  for (let i = 0; i < 3; i += 1) await page.keyboard.press('ArrowRight');
  const on = await page.evaluate(() => document.activeElement?.closest('[data-theme-sample]')?.dataset.themeSample);
  await page.keyboard.press('Enter');
  await page.waitForFunction((view) => document.querySelector(`${view} [data-theme-sample="part-loom-harbour"] .mg-theme-sample`).getAttribute('aria-checked') === 'true', view);
  await page.keyboard.press('End');
  const last = await page.evaluate(() => document.activeElement?.closest('[data-theme-sample]')?.dataset.themeSample);
  said(on === 'part-loom-harbour' && last === 'kiln', `→ goes along the cards into the next group (${on}), Enter chooses it, End to the last (${last})`);
  await page.click(`${view} button[aria-label="Withdraw: Kiln"]`);
  await page.waitForFunction((view) => !document.querySelector(`${view} [data-theme-sample="kiln"]`), view);
  said(true, 'Withdraw under one offered takes it away');

  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('themes'));
