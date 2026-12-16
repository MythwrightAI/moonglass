// Prose drawn as the page it is published as (gap 90), on the demo's Published (Alt+Shift+X): the Readme on the page's
// own ground, light or dark as the system says and always one by `page-scheme`; its one column in the middle; the page's
// type, headings and room; a block of code on the wash with no head and no highlighter's marks; links in the page's
// accent; square corners unless `page-corners` says soft; the column and the type by tokens. Its shot `prose-published`
// is held to a baseline.
//
//   node test/published.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('published', said);
const browser = await launch();

try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 860 }, colorScheme: 'light' });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('dialog', (dialog) => (errors.push(`a dialog opened: ${dialog.message()}`), dialog.dismiss()));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Alt+Shift+X');
  const prose = '.mg-view:not([hidden]) .mg-prose[data-look="page"]';
  await page.waitForSelector(`${prose} h1`, { timeout: 5000 });
  const frame = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));

  const read = () =>
    page.evaluate((prose) => {
      // A colour mixed in sRGB is said as color(srgb …): said here as rgb(…), as the browser says one written so.
      const rgb = (said) => {
        const mixed = /^color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)\)$/.exec(said);
        return mixed ? `rgb(${mixed.slice(1).map((one) => Math.round(Number(one) * 255)).join(', ')})` : said;
      };
      const box = document.querySelector(prose);
      const sheet = box.querySelector('.mg-prose-sheet');
      const style = (one) => getComputedStyle(one);
      const [b, s] = [box, sheet].map((one) => one.getBoundingClientRect());
      const css = style(box);
      const pre = box.querySelector('.mg-prose-code pre');
      const keyword = box.querySelector('.mg-tok-keyword');
      return {
        ground: rgb(css.backgroundColor),
        ink: rgb(css.color),
        pad: `${css.paddingTop} ${css.paddingRight} ${css.paddingBottom}`,
        type: `${css.fontSize}/${css.lineHeight}`,
        column: Math.round(s.width),
        middle: Math.abs(s.left - b.left - (b.right - s.right)) < 1,
        h1: `${style(box.querySelector('h1')).fontSize}/${style(box.querySelector('h1')).fontWeight} ${style(box.querySelector('h1')).marginTop}`,
        h2: `${style(box.querySelector('h2')).fontSize} ${style(box.querySelector('h2')).borderBottomWidth}`,
        h3: style(box.querySelector('h3')).fontSize,
        p: style(box.querySelector('p')).marginTop,
        head: style(box.querySelector('.mg-prose-code-head')).display,
        pre: `${style(pre).paddingTop} ${style(pre).paddingLeft}`,
        wash: rgb(style(box.querySelector('.mg-prose-code')).backgroundColor),
        plain: style(keyword).color === style(pre).color,
        link: rgb(style(box.querySelector('a[href="mailto:line@example.org"]')).color),
        corners: `${style(box.querySelector('p code')).borderTopLeftRadius} ${style(box.querySelector('.mg-prose-code')).borderTopLeftRadius} ${style(box.querySelector('.mg-prose-image')).borderTopLeftRadius}`,
        quote: `${style(box.querySelector('blockquote')).borderLeftWidth} ${rgb(style(box.querySelector('blockquote')).color)}`,
        cell: `${style(box.querySelector('td')).paddingTop} ${style(box.querySelector('td')).paddingLeft}`,
      };
    }, prose);

  // Light, as the system says: the page's paper and ink, its room and type, the column in the middle.
  // Opened at its top: the keyboard given to its first stop (a table far down) without scrolling to it.
  await page.waitForFunction((prose) => document.querySelector(prose)?.contains(document.activeElement), prose, { timeout: 3000 }).catch(() => {});
  const top = await page.evaluate((prose) => {
    let scrolled = 0;
    for (let at = document.querySelector(prose); at; at = at.parentElement) scrolled += at.scrollTop;
    return { scrolled, stop: document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.tagName };
  }, prose);
  said(top.scrolled === 0, `it opens at its top, nothing scrolled to its first stop (${top.scrolled} px; the keyboard on ${top.stop})`);
  const light = await read();
  said(light.ground === 'rgb(244, 243, 239)' && light.ink === 'rgb(29, 31, 35)', `on the page's own ground in its ink, light as the system says (${light.ground}, ${light.ink})`);
  said(light.pad === '44px 28px 96px' && light.type === '16px/26.88px' && light.column === 720 && light.middle, `the page's room (${light.pad}) and type (${light.type}), one column ${light.column} px wide in the middle`);
  said(light.h1 === '32px/700 12.8px' && light.h2 === '23.2px 0px' && light.h3 === '18.88px' && light.p === '11.2px', `headings as the page has them (h1 ${light.h1}, h2 ${light.h2}, h3 ${light.h3}), ${light.p} round a paragraph`);
  said(light.head === 'none' && light.pre === '14px 16px' && light.wash === 'rgb(236, 234, 228)' && light.plain, `a block of code on the wash (${light.wash}), ${light.pre} in, with no head and no highlighter's marks`);
  said(light.link === 'rgb(180, 106, 0)' && light.quote === '3px rgb(86, 94, 107)' && light.cell === '6px 10px', `links in the page's accent (${light.link}), a quote's bar and ink (${light.quote}), a cell ${light.cell} in`);
  said(light.corners === '0px 0px 0px', `square corners by default (${light.corners})`);
  await page.evaluate((prose) => {
    document.activeElement?.blur();
    for (let at = document.querySelector(prose); at; at = at.parentElement) at.scrollTop = 0;
  }, prose);
  await frame();
  await page.mouse.move(5, 855);
  await pictures.look(page, 'prose-published', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });

  // Dark as the system says; then always light, and always dark, by `page-scheme`.
  await page.emulateMedia({ colorScheme: 'dark' });
  await frame();
  const dark = await read();
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'page-scheme': 'light' }));
  await frame();
  const heldLight = await read();
  await page.emulateMedia({ colorScheme: 'light' });
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'page-scheme': 'dark' }));
  await frame();
  const heldDark = await read();
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'page-scheme': 'system' }));
  said(dark.ground === 'rgb(15, 17, 20)' && dark.ink === 'rgb(230, 232, 235)' && dark.link === 'rgb(232, 163, 61)' && heldLight.ground === 'rgb(244, 243, 239)' && heldDark.ground === 'rgb(15, 17, 20)', `dark as the system says (${dark.ground}, links ${dark.link}); held light (${heldLight.ground}) and dark (${heldDark.ground}) by page-scheme`);

  // Soft corners, the column and the type by tokens; taken off, the usual again.
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'page-corners': 'soft', 'page-column': 600, 'page-size': 15, 'page-line': 1.6 }));
  await frame();
  const tuned = await read();
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'least-words': 0 }, { whole: true }));
  await frame();
  const again = await read();
  said(tuned.corners === '4px 8px 6px' && tuned.column === 600 && tuned.middle && tuned.type === '15px/24px' && JSON.stringify(again) === JSON.stringify(light), `by tokens: soft corners (${tuned.corners}), a column of ${tuned.column} px, type ${tuned.type}; taken off, as before`);

  const left = await unreachable(page);
  said(left.length === 0, `every command has keys (${left.join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}
process.exit(end('published'));
