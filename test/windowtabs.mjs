// The demo's window tabs as Mythwright's in grid iron (gap 205), on the bottom group's strip: each tab as wide as its
// words, then by `tab-sizing: even` every tab 220 px wide and 32 tall, 5 px under the row's top, 2 px apart and 7 in,
// narrower together as the window narrows, down to 76 where the row scrolls; a + 1 px after the last tab, 30 px wide and
// as tall as the row, in the faint ink, its words in its tip, opening the Start; a tab's menu with the app's line first
// (Pin to #yard) before the kit's Close. As a browser's (`tab-look: browser`, decision 0208): the row a band darker than
// the page, the chosen tab cut out of it to what is behind, its shoulders cut at its foot and the band over it beside its top,
// the cut following the tab chosen next; as they were once turned off. The shots `window-tabs` and `window-tabs-browser`.
//
//   node test/windowtabs.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';
import { readPng } from '../src/check/png.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('windowtabs', said);
const browser = await launch();
const strip = '[data-group="bottom"] .mg-tabbar';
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
  await page.waitForSelector(`${strip} .mg-tab`);

  const read = () =>
    page.evaluate((strip) => {
      const bar = document.querySelector(strip);
      const row = bar.querySelector('.mg-tabs');
      const b = bar.getBoundingClientRect();
      const tabs = [...row.querySelectorAll('.mg-tab')].map((one) => one.getBoundingClientRect());
      const add = row.querySelector('.mg-tabs-new');
      const a = add?.getBoundingClientRect();
      const probe = document.createElement('span');
      bar.append(probe);
      probe.style.color = 'var(--mg-faint)';
      const faint = getComputedStyle(probe).color;
      probe.remove();
      return {
        sizing: row.dataset.sizing ?? 'words',
        bar: { top: b.top, left: b.left, height: b.height },
        widths: tabs.map((one) => +one.width.toFixed(2)),
        heights: tabs.map((one) => one.height),
        tops: tabs.map((one) => one.top - b.top),
        gaps: tabs.slice(1).map((one, i) => +(one.left - tabs[i].right).toFixed(2)),
        first: tabs[0].left - b.left,
        lastRight: tabs.at(-1).right,
        scrolls: row.scrollWidth > row.clientWidth + 1,
        add: add ? { left: a.left, top: a.top - b.top, width: a.width, height: a.height, colour: getComputedStyle(add).color, faint, label: add.getAttribute('aria-label'), tip: add.dataset.tip, key: add.dataset.tipKey ?? '' } : null,
      };
    }, strip);

  const before = await read();
  said(before.sizing === 'words' && new Set(before.widths).size > 1 && before.add === null, `each tab as wide as its words at first (${before.widths.join(', ')}), no +`);

  await palette("Window tabs as Mythwright's");
  await page.waitForSelector(`${strip} .mg-tabs[data-sizing="even"] .mg-tabs-new`);
  const even = await read();
  said(even.widths.every((one) => near(one, 220)), `every tab 220 px wide (${even.widths.join(', ')})`);
  said(even.heights.every((one) => near(one, 32)) && even.tops.every((one) => near(one, 5)), `32 px tall, ${even.tops[0]} px under the row's top`);
  said(even.gaps.every((one) => near(one, 2)) && near(even.first, 7), `2 px apart (${even.gaps.join(', ')}), the first ${even.first} px in`);
  said(even.add && near(even.add.left, even.lastRight + 1) && near(even.add.width, 30) && near(even.add.top, 0) && near(even.add.height, 37), `a + 1 px after the last tab (${even.add && even.add.left - even.lastRight}), ${even.add?.width} by ${even.add?.height} px over the whole row`);
  said(even.add?.colour === even.add?.faint && even.add?.label === 'New tab' && even.add?.tip === 'New tab', `in the faint ink, named "${even.add?.label}" in its tip`);
  await page.mouse.move(10, 990);
  const bar = await page.locator(strip).boundingBox();
  await pictures.look(page, 'window-tabs', { clip: { x: Math.floor(bar.x), y: Math.floor(bar.y), width: Math.min(Math.ceil(bar.width), 1000), height: Math.ceil(bar.height) } });

  // A tab's menu: the app's line first, then the kit's.
  await page.locator(`${strip} .mg-tab`).first().click({ button: 'right' });
  await page.waitForSelector('.mg-menu .mg-menu-item');
  const lines = await page.evaluate(() => [...document.querySelectorAll('.mg-menu .mg-menu-item .mg-menu-label')].map((one) => one.textContent));
  said(lines[0] === 'Pin to #yard' && lines[1]?.startsWith('Close '), `a tab's menu: ${lines.join(', ')}`);
  const toasts = await page.evaluate(() => document.querySelectorAll('.mg-toast').length);
  await page.click('.mg-menu .mg-menu-item:first-child');
  await page.waitForFunction((was) => document.querySelectorAll('.mg-toast').length > was, toasts, { timeout: 3000 }).catch(() => {});
  said((await page.evaluate(() => [...document.querySelectorAll('.mg-toast')].some((one) => one.textContent.includes('pinned to #yard')))), 'Pin to #yard pressed');

  await page.click(`${strip} .mg-tabs-new`);
  await page.waitForFunction(() => document.querySelector('[data-view="start"]:not([hidden])'), null, { timeout: 3000 }).catch(() => {});
  said((await page.locator('[data-view="start"]:not([hidden])').count()) === 1, 'the + opens the Start');

  // Narrower: the tabs narrower together, then the row scrolls at 76 each.
  await page.setViewportSize({ width: 1000, height: 1000 });
  await page.waitForFunction((strip) => document.querySelector(`${strip} .mg-tab`).getBoundingClientRect().width < 219, strip, { timeout: 3000 }).catch(() => {});
  const narrow = await read();
  said(narrow.widths.every((one) => near(one, narrow.widths[0])) && narrow.widths[0] < 220 && narrow.widths[0] >= 76, `narrower together as the window narrows (${narrow.widths.join(', ')})`);
  // The dock as Mythwright's window has it, its panels squeezing the middle (a narrow window puts them away, 0186).
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'dock-middle': 0 }));
  await page.setViewportSize({ width: 560, height: 1000 });
  await page.waitForFunction((strip) => document.querySelector(`${strip} .mg-tab`).getBoundingClientRect().width < 77, strip, { timeout: 3000 }).catch(() => {});
  const least = await read();
  said(least.widths.every((one) => near(one, 76)) && least.scrolls, `never narrower than 76, the row scrolling (${least.widths.join(', ')})`);
  await page.setViewportSize({ width: 1600, height: 1000 });

  // As a browser's: the band, and the chosen tab cut out of it.
  await palette("Window tabs as a browser's");
  await page.waitForSelector(`${strip}[data-look="browser"]`);
  const pixels = async () => {
    await page.waitForTimeout(0);
    const shot = readPng(await page.screenshot());
    const ratio = shot.width / 1600;
    return (x, y) => {
      const at = (Math.round(y * ratio) * shot.width + Math.round(x * ratio)) * 4;
      return [shot.data[at], shot.data[at + 1], shot.data[at + 2]];
    };
  };
  const same = (a, b) => a.every((one, i) => Math.abs(one - b[i]) <= 2);
  const tabsNow = () => page.evaluate((strip) => [...document.querySelectorAll(`${strip} .mg-tab`)].map((one) => { const r = one.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, chosen: one.getAttribute('aria-selected') === 'true' }; }), strip);
  // The mark at rest where the tab chosen is, before the pixels are read.
  const settled = () => page.waitForFunction((strip) => { const mark = document.querySelector(`${strip} .mg-tab-mark`)?.getBoundingClientRect(); const tab = document.querySelector(`${strip} .mg-tab[aria-selected="true"]`)?.getBoundingClientRect(); return mark && tab && Math.abs(mark.left - tab.left) < 0.5 && Math.abs(mark.width - tab.width) < 0.5 && !document.querySelector(`${strip} .mg-tab-mark`).getAnimations().length; }, strip, { timeout: 3000 }).catch(() => {});
  await page.mouse.move(10, 990);
  await settled();
  const cutAt = async () => {
    const tabs = await tabsNow();
    const chosen = tabs.find((one) => one.chosen);
    const other = tabs.find((one) => !one.chosen);
    const read = await pixels();
    return {
      chosen,
      other,
      inside: read((chosen.left + chosen.right) / 2, chosen.top + 3),
      band: read(other.left + 6, other.top + 3),
      shoulder: read(chosen.left - 2, chosen.bottom - 1),
      beside: read(chosen.left - 2, chosen.top + 3),
      corner: read(chosen.left + 1, chosen.top + 1),
      // The page the tab is of a piece with, just under it: each tab's own, so the next one chosen may stand on another ground.
      under: read((chosen.left + chosen.right) / 2, chosen.bottom + 6),
    };
  };
  const cut = await cutAt();
  const light = (one) => one[0] + one[1] + one[2];
  said(light(cut.inside) > light(cut.band) + 6, `the band darker than the chosen tab, cut out of it (${cut.band} beside ${cut.inside})`);
  said(same(cut.shoulder, cut.inside) && same(cut.beside, cut.band), `its shoulder cut at its foot (${cut.shoulder}), the band over it beside its top (${cut.beside})`);
  said(same(cut.corner, cut.band), `its top corners rounded, the band in them (${cut.corner})`);
  const wasAt = cut.chosen.left;
  await page.locator(`${strip} .mg-tab[aria-selected="false"]`).first().click();
  await page.mouse.move(10, 990);
  await settled();
  const moved = await cutAt();
  said(moved.chosen.left !== wasAt && light(moved.inside) > light(moved.band) + 6 && same(moved.inside, moved.under), `the cut follows the tab chosen next (${wasAt} to ${moved.chosen.left}; ${moved.inside} inside, ${moved.band} the band, ${moved.under} its page under it)`);
  const browserBar = await page.locator(strip).boundingBox();
  await pictures.look(page, 'window-tabs-browser', { clip: { x: Math.floor(browserBar.x), y: Math.floor(browserBar.y), width: Math.min(Math.ceil(browserBar.width), 1000), height: Math.ceil(browserBar.height) + 8 } });
  await palette("Window tabs as a browser's");
  await page.waitForSelector(`${strip}:not([data-look])`);

  await palette("Window tabs as Mythwright's");
  await page.waitForSelector(`${strip} .mg-tabs:not([data-sizing]) .mg-tab`);
  const after = await read();
  said(after.add === null && after.widths.join() === before.widths.join(), `as they were once turned off (${after.widths.join(', ')})`);

  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('windowtabs'));
