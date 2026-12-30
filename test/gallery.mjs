// The templates' gallery checked beside each template's own page, at the three widths the gallery shows (three cards a
// row, two, and one): the cards of a row as tall as each other, each picture as wide as its card's inside at the
// frame's proportions, nothing wider than the window; each picture's frame and groups where the template's own page
// draws them at the frame it is drawn for, to the pixel; and each template's own page at the gallery's narrower widths
// kept inside the window, its parts sized in pixels giving way. Its shot `templates-gallery-two`.
//
//   node test/gallery.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';

const address = await ownPage();
const browser = await launch();
const { said, end } = reporter();
const pictures = baselines('gallery', said);
const WIDTHS = [
  { width: 1440, columns: 3 },
  { width: 800, columns: 2 },
  { width: 420, columns: 1 },
];

/** The gallery's cards, and each picture's frame and groups as its SVG draws them, at the nominal frame's pixels. */
const gallery = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('[data-template-card]')].map((a) => {
      const img = a.querySelector('img');
      const svg = new DOMParser().parseFromString(decodeURIComponent(img.src.split(',')[1]), 'image/svg+xml').documentElement;
      const scale = 1440 / Number(svg.getAttribute('width'));
      const rect = (r) => ['x', 'y', 'width', 'height'].map((one) => Math.round(Number(r.getAttribute(one)) * scale));
      const card = a.getBoundingClientRect();
      const picture = img.getBoundingClientRect();
      const pad = parseFloat(getComputedStyle(a).paddingLeft) + parseFloat(getComputedStyle(a).borderLeftWidth);
      return {
        id: a.dataset.templateCard,
        card: { x: card.x, y: card.y, width: card.width, height: card.height },
        picture: { width: picture.width, height: picture.height },
        inside: card.width - 2 * pad,
        boxes: Object.fromEntries([...svg.querySelectorAll('g[data-view]')].map((g) => [g.dataset.view, rect(g.querySelector('rect'))])),
      };
    }),
  );

/** A template's own page: its bar, options and tools, and each group by the view it shows, in the page's pixels. */
const own = (page) =>
  page.evaluate(() => {
    const rect = (el) => {
      if (!el) return null;
      const b = el.getBoundingClientRect();
      return [b.x, b.y, b.width, b.height].map(Math.round);
    };
    return {
      bar: rect(document.querySelector('.mg-topbar')),
      scrolled: document.documentElement.scrollWidth - innerWidth,
      groups: [...document.querySelectorAll('.mg-group')].map((group) => ({ view: [...group.querySelectorAll('[data-view]')].find((one) => one.offsetParent)?.dataset.view ?? null, rect: rect(group) })),
    };
  });

try {
  for (const { width, columns } of WIDTHS) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    await page.goto(`${address}/templates/`);
    await page.waitForFunction(() => [...document.querySelectorAll('[data-template-card] img')].every((one) => one.complete && one.naturalWidth > 0), null, { timeout: 5000 });
    const cards = await gallery(page);
    const rows = new Map();
    for (const card of cards) rows.set(Math.round(card.card.y), [...(rows.get(Math.round(card.card.y)) ?? []), card]);
    const first = [...rows.values()][0];
    const even = [...rows.values()].every((row) => row.every((one) => Math.abs(one.card.height - row[0].card.height) < 0.5));
    const fitted = cards.every((one) => Math.abs(one.picture.width - one.inside) < 0.5 && Math.abs(one.picture.width / one.picture.height - 1.6) < 0.01);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    said(first.length === columns && even && fitted && overflow <= 0, `at ${width} px the gallery shows ${first.length} cards a row, a row's cards as tall as each other, each picture ${Math.round(cards[0].picture.width)} by ${Math.round(cards[0].picture.height)} filling its card's inside, nothing past the window`);
    if (width === 800) {
      await page.mouse.move(width - 4, 4);
      await pictures.look(page, 'templates-gallery-two');
    }

    for (const card of cards) {
      const opened = await browser.newPage({ viewport: { width, height: 900 } });
      const errors = [];
      opened.on('pageerror', (error) => errors.push(error.message));
      await opened.goto(`${address}/templates/?t=${card.id}&keep=0`);
      await opened.waitForSelector('.mg-group');
      await opened.waitForFunction(() => [...document.querySelectorAll('.mg-group')].every((one) => one.getBoundingClientRect().width > 0));
      const real = await own(opened);
      // One that fills the frame itself (decision 0232) has no bar, and its one group is the window.
      const bare = (await opened.locator('.tpl[data-bare]').count()) === 1;
      if (bare) said(real.bar === null && real.groups.length === 1 && real.groups[0].rect.join() === [0, 0, width, 900].join(), `${card.id} at ${width} px has no bar and fills the window (${real.groups.map((one) => one.rect).join('; ')})`);
      if (width === 1440) {
        const misses = real.groups.filter((one) => {
          const drawn = card.boxes[one.view];
          return !drawn || drawn.some((n, at) => Math.abs(n - one.rect[at]) > 1);
        });
        said(misses.length === 0 && Object.keys(card.boxes).length === real.groups.length && (bare || real.bar[3] === 48), `${card.id}: its picture draws each of its ${real.groups.length} groups where its own page does at 1440 by 900, to the pixel${misses.length ? ` (not ${misses.map((one) => `${one.view} at ${one.rect} but ${card.boxes[one.view]}`).join('; ')})` : ''}`);
      } else {
        const past = real.groups.filter((one) => one.rect[0] < 0 || one.rect[0] + one.rect[2] > width);
        said(real.scrolled <= 0 && (bare || real.bar[0] === 0) && past.length === 0, `${card.id}: its own page at ${width} px stays inside the window, every group within it${past.length ? ` (not ${past.map((one) => `${one.view} at ${one.rect}`).join('; ')})` : ''}`);
      }
      said(errors.length === 0, `${card.id} at ${width} px threw nothing${errors.length ? `: ${errors.join(' | ')}` : ''}`);
      await opened.close();
    }
    await page.close();
  }
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('gallery'));
