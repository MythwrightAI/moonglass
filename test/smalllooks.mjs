// Small looks as the classic client has them (moonglass-212), on the demo's Small looks in its grid iron look: a row of tabs
// too long for its room fading at the edge it is cut at, as it is scrolled and as it is given room, one that fits fading
// nowhere; a form's boxes to tick 16 px on lines of 28; a link to a website with the site's own icon, a globe where there is
// none and where the icon does not come; a page's table ruled over, under its head and at its foot, its code in one ink; the
// icon of a page under it in the words' ink and its contents measured; what the page offers dim. Then the Lanes: the mark
// beside a column's name and what a column does, said whole in its menu. Its shots `small-looks` and `column-mark`.
//
//   node test/smalllooks.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('smalllooks', said);
const browser = await launch();
const shown = '.mg-view:not([hidden])';
const near = (a, b, by = 0.6) => Math.abs(a - b) <= by;

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' });
  const errors = [];
  const asked = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('request', (request) => /rims\.example|paint\.example|lost\.example/.test(request.url()) && asked.push(request.url()));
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
  await palette('Open view: Small looks');
  await viewOpened(page, { letGo: true });
  await page.waitForSelector(`${shown} .mg-site-mark`);

  // The rows of tabs.
  const fades = (part, row = '.mg-viewtabs') =>
    page.evaluate(([shown, part, row]) => {
      const one = document.querySelector(`${shown} [data-part="${part}"] ${row}`);
      return [one.hasAttribute('data-fade-left') ? 'left' : '', one.hasAttribute('data-fade-right') ? 'right' : ''].filter(Boolean).join(' and ') + (getComputedStyle(one).maskImage === 'none' ? '' : ', drawn');
    }, [shown, part, row]);
  const scrolled = async (to) => {
    await page.evaluate(([shown, to]) => {
      const one = document.querySelector(`${shown} [data-part="cut"] .mg-viewtabs`);
      one.scrollLeft = to === 'end' ? one.scrollWidth : to;
    }, [shown, to]);
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  };
  const first = await fades('cut');
  await scrolled(80);
  const middle = await fades('cut');
  await scrolled('end');
  const last = await fades('cut');
  await scrolled(0);
  said(first === 'right, drawn' && middle === 'left and right, drawn' && last === 'left, drawn', `a row of tabs too long for its room fades where it is cut (${first}; ${middle}; ${last})`);
  said((await fades('fits')) === '' && (await fades('block', '.mg-tabsblock-row')) === 'right, drawn', "one that fits fades nowhere, and a page's tabs fade too");
  await page.evaluate((shown) => (document.querySelector(`${shown} [data-part="cut"]`).style.width = '1200px'), shown);
  await page.waitForFunction((shown) => !document.querySelector(`${shown} [data-part="cut"] .mg-viewtabs`).hasAttribute('data-fade-right'), shown, { timeout: 3000 }).catch(() => {});
  const roomy = await fades('cut');
  await page.evaluate((shown) => document.querySelector(`${shown} [data-part="cut"]`).style.removeProperty('width'), shown);
  await page.waitForFunction((shown) => document.querySelector(`${shown} [data-part="cut"] .mg-viewtabs`).hasAttribute('data-fade-right'), shown, { timeout: 3000 }).catch(() => {});
  said(roomy === '' && (await fades('cut')) === 'right, drawn', 'given room it fades no more, and again once the room is gone');

  const at = await page.evaluate((shown) => {
    // Of the views shown, a panel's among them, the page's own.
    const root = document.querySelector(`${shown} .demo-smalllooks`).closest('.mg-view');
    const box = (one) => one.getBoundingClientRect();
    const style = (one) => getComputedStyle(one);
    const ink = (name) => {
      const probe = document.body.appendChild(document.createElement('span'));
      probe.style.color = `var(${name})`;
      const said = getComputedStyle(probe).color;
      probe.remove();
      return said;
    };
    const ticks = [...root.querySelectorAll('[data-part="ticks"] label')];
    const links = [...root.querySelectorAll('.mg-prose a[target="_blank"]')].map((one) => ({ picture: one.querySelector('.mg-site-mark img') !== null, globe: one.querySelector('.mg-site-mark .mg-icon') !== null, dot: style(one).content, before: getComputedStyle(one, '::before').content }));
    const table = root.querySelector('.mg-prose table');
    const rule = (one) => `${style(one).borderTopWidth} ${style(one).borderTopColor} ${style(one).borderLeftWidth}`;
    const marks = [...root.querySelectorAll('.mg-prose-code [class^="mg-tok-"]')];
    const contents = [...root.querySelectorAll('.mg-contents-list a')];
    return {
      dim: ink('--mg-dim'),
      line: ink('--mg-line'),
      text: ink('--mg-text'),
      ticks: ticks.map((one) => [box(one.querySelector('input')).width, box(one).height]),
      links,
      head: rule(table.querySelector('th')),
      headGround: style(table.querySelector('th')).backgroundColor,
      under: rule(table.querySelector('tbody tr:first-child td')),
      between: rule(table.querySelector('tbody tr:last-child td')),
      foot: `${style(table).borderBottomWidth} ${style(table).borderBottomColor}`,
      inks: [...new Set(marks.map((one) => style(one).color))],
      marks: marks.length,
      code: style(root.querySelector('.mg-prose-code pre')).color,
      pageIcon: style(root.querySelector('.mg-prose-page-icon')).color,
      size: style(contents[0]).fontSize,
      pitch: box(contents[1]).top - box(contents[0]).top,
      inset: parseFloat(style(contents[0]).paddingLeft),
      offers: [...new Set([...root.querySelectorAll('.mg-page-actions .mg-icon-button')].map((one) => style(one).color))],
    };
  }, shown);
  said(at.ticks.length === 4 && at.ticks.every(([box, line]) => near(box, 16) && near(line, 28)), `a form's boxes to tick are ${at.ticks[0]?.[0]} px, each on a line of ${at.ticks[0]?.[1]}`);
  await page.waitForFunction((shown) => document.querySelectorAll(`${shown} .mg-prose a[target="_blank"] .mg-site-mark .mg-icon`).length === 2, shown, { timeout: 3000 }).catch(() => {});
  const marks = await page.evaluate((shown) => [...document.querySelectorAll(`${shown} .mg-prose a[target="_blank"] .mg-site-mark`)].map((one) => (one.querySelector('img') ? "the site's icon" : one.querySelector('.mg-icon') ? 'a globe' : 'nothing')), shown);
  said(marks.join(', ') === "the site's icon, a globe, a globe" && at.links.every((one) => one.before === 'none') && asked.length === 0, `a link to a website has the site's own icon, or a globe where there is none or it does not come (${marks.join(', ')}), and no site is asked for anything`);
  said(at.head === `1px ${at.dim} 0px` && at.under === `1px ${at.dim} 0px` && at.between === `1px ${at.line} 0px` && at.foot === `1px ${at.dim}` && at.headGround === 'rgba(0, 0, 0, 0)', `a page's table is ruled over, under its head and at its foot, with no uprights and no ground to its head (${at.head}; ${at.between}; ${at.foot})`);
  said(at.marks > 2 && at.inks.length === 1 && at.inks[0] === at.code, `a page's code is in one ink (${at.inks.join(', ')})`);
  said(at.pageIcon === at.text && at.offers.length === 1 && at.offers[0] === at.dim, `a page's icon is in the words' ink and what the page offers is dim (${at.pageIcon}; ${at.offers.join(', ')})`);
  said(at.size === '13px' && near(at.pitch, 23.85) && near(at.inset, 8), `a page's contents at ${at.size}, ${at.pitch.toFixed(2)} px a line, ${at.inset} px in`);
  await page.click(`${shown} [data-part="ticks"] label:nth-child(4)`);
  said(await page.isChecked(`${shown} [data-part="ticks"] label:nth-child(4) input`), 'a press on its words ticks a box');
  await page.click(`${shown} [data-part="ticks"] label:nth-child(4)`);
  await page.mouse.move(1430, 890);
  await page.evaluate(() => document.activeElement?.blur());
  await pictures.look(page, 'small-looks', { clip: await page.locator(`${shown} .mg-page-top`).boundingBox(), mask: ['.mg-toasts'] });

  // A board's column.
  await page.keyboard.press('Control+Alt+b');
  const lanes = `${shown} .mg-board[data-columns="open"]`;
  await page.waitForSelector(`${lanes} .mg-board-card`);
  const button = page.locator(`${lanes} .mg-board-column >> nth=0`).locator('.mg-board-head [aria-haspopup="menu"]');
  const drawn = await button.locator('path').first().getAttribute('d');
  await button.click();
  await page.waitForSelector('.mg-menu:not([data-presence="leaving"]) .mg-menu-note', { timeout: 3000 }).catch(() => {});
  const note = await page.evaluate(() => {
    const one = document.querySelector('.mg-menu:not([data-presence="leaving"]) .mg-menu-note');
    return one && { lines: Math.round(one.getBoundingClientRect().height / parseFloat(getComputedStyle(one).lineHeight)), whole: one.scrollWidth <= one.clientWidth + 1, words: one.textContent };
  });
  said(/a3 3 0 1 0/.test(drawn ?? ''), "a column's button is lines with a small gear");
  said(Boolean(note?.whole) && note.lines >= 2, `what a column does is read whole in its menu, over ${note?.lines} lines (${note?.words})`);
  const b = await page.locator(`${lanes} .mg-board-column >> nth=0`).boundingBox();
  await pictures.look(page, 'column-mark', { clip: { x: b.x, y: b.y - 8, width: 460, height: 300 } });
  await page.keyboard.press('Escape');

  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('smalllooks'));
