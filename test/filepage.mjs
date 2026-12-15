// A project's file as Mythwright opens one (gap 159), on the demo's Project file in its grid iron look: the head where it is and
// the name on one line at 15 px on 21.75, the name at 650 on the path's line, how many lines and how large beside it at
// 13 px in the faint ink; the file filling the page under the head, 12.5 px on 1.55 with 4 px over its first line, the
// numbers ruled off at their right and the words 6 px from the rule, no search until Ctrl+F asks for it (then floating
// at the top right, Esc clearing it and Esc again taking it away), the browser's own text box over the words when
// edited. Its shot `file-page`.
//
//   node test/filepage.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('filepage', said);
const browser = await launch();
const body = '.mg-view:not([hidden]) .demo-file';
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
  await palette('Open view: Project file');
  await viewOpened(page);
  await page.waitForSelector(`${body} .mg-code-line`);

  const read = () =>
    page.evaluate((body) => {
      const root = document.querySelector(body);
      const box = (selector) => {
        const one = root.querySelector(selector);
        if (!one) return null;
        const b = one.getBoundingClientRect();
        const s = getComputedStyle(one);
        return { top: b.top, bottom: b.bottom, left: b.left, right: b.right, width: b.width, height: b.height, size: s.fontSize, line: s.lineHeight, weight: s.fontWeight, colour: s.color, rule: s.borderRightWidth, padding: s.paddingLeft, position: s.position, text: one.textContent };
      };
      const faint = getComputedStyle(document.documentElement).getPropertyValue('--mg-faint').trim();
      const probe = document.createElement('span');
      probe.style.color = faint;
      document.body.append(probe);
      const faintInk = getComputedStyle(probe).color;
      probe.remove();
      return {
        faintInk,
        head: box('.mg-page-head'),
        crumb: box('.mg-page-crumb'),
        title: box('.mg-page-title'),
        said: box('.mg-page-said'),
        page: box('.mg-page'),
        code: box('.mg-code-box'),
        line: box('.mg-code-line'),
        words: box('.mg-code-text'),
        num: box('.mg-code-num'),
        bar: box('.mg-code-bar'),
        area: box('.mg-code-area'),
        lines: root.querySelectorAll('.mg-code-line').length,
        beside: box('.mg-page-beside .mg-segmented'),
        choice: box('.mg-page-beside [role="radio"]'),
        gear: box('.mg-page-actions .mg-icon-button, .mg-page-actions button'),
      };
    }, body);

  let at = await read();
  said(at.crumb.size === '15px' && at.crumb.line === '21.75px' && at.crumb.text === 'shop', `where it is is at ${at.crumb.size} on ${at.crumb.line}, as Mythwright's file head`);
  said(at.title.size === '15px' && at.title.weight === '650' && near(at.title.top, at.crumb.top) && at.title.left > at.crumb.right, `the name at ${at.title.size} and ${at.title.weight} at the path's end on its line (${at.title.top.toFixed(1)} against ${at.crumb.top.toFixed(1)})`);
  said(at.said.size === '13px' && at.said.line === '18.85px' && at.said.colour === at.faintInk && /20 lines/.test(at.said.text), `how many lines and how large at ${at.said.size} on ${at.said.line} in the faint ink (${at.said.text})`);
  // Gap 200: View and Edit follow the name on its line as Mythwright's pills, 24 in 30, the gear at the right; the row
  // as tall as the pills, so the name stands 17.6 px down the head, the gear 15 and the file 52 (14 over, 10 under).
  said(at.beside && at.beside.left > at.said.left - 400 && at.beside.left > at.title.right && at.beside.right < at.said.left && near(at.choice.height, 24, 0.1) && near(at.beside.height, 30, 0.1), `View and Edit follow the name, before what is said, ${at.choice?.height} in ${at.beside?.height}`);
  said(near(at.title.top - at.head.top, 17.6, 0.6) && near(at.gear.top - at.head.top, 15, 0.6) && near(at.head.height, 54, 0.6), `the name ${(at.title.top - at.head.top).toFixed(1)} px down the head, the gear ${(at.gear.top - at.head.top).toFixed(1)}, the head ${at.head.height.toFixed(1)} tall`);
  said(at.words.size === '12.5px' && near(parseFloat(at.words.line), 19.375, 0.01) && near(at.line.height, 19.375, 0.05), `a line is ${at.words.size} on ${at.words.line}, ${at.line.height.toFixed(3)} px tall, as Mythwright's editor`);
  said(near(at.code.top, at.head.bottom, 0.5) && near(at.line.top, at.code.top + 4, 0.5) && near(at.code.bottom, at.page.bottom, 0.5), `the file fills the page under the head, its first line 4 px down (${(at.line.top - at.code.top).toFixed(1)}), to the page's foot`);
  said(at.num.rule === '1px' && near(at.words.left, at.num.right, 0.5) && at.words.padding === '6px', `the numbers are ruled off at their right and the words stand ${at.words.padding} from the rule`);
  said(at.bar === null, 'no search is drawn until it is asked for');

  await page.mouse.move(1590, 990);
  await pictures.look(page, 'file-page', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });

  await page.focus(`${body} .mg-code-box`);
  await page.keyboard.press('Control+f');
  await page.waitForFunction((body) => document.activeElement?.matches(`${body} .mg-code-find-field`), body, { timeout: 5000 });
  at = await read();
  said(at.bar && at.bar.position === 'absolute' && near(at.code.right - at.bar.right, 16, 0.5) && near(at.bar.top - at.code.top, 6, 0.5), `Ctrl+F floats the search at the top right, ${at.bar ? (at.code.right - at.bar.right).toFixed(1) : '?'} px in and ${at.bar ? (at.bar.top - at.code.top).toFixed(1) : '?'} down, holding the keyboard`);
  await page.keyboard.type('= 4');
  await page.waitForSelector(`${body} .mg-code-found`);
  const found = await page.textContent(`${body} .mg-code-found`);
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${body} .mg-code-line.is-found`);
  said(/4 matches/.test(found), `it finds what is typed (${found}) and Enter goes to it`);
  await page.keyboard.press('Escape');
  await page.waitForFunction((body) => !document.querySelector(`${body} .mg-code-found`), body);
  await page.keyboard.press('Escape');
  await page.waitForFunction((body) => !document.querySelector(`${body} .mg-code-bar`) && document.activeElement?.matches(`${body} .mg-code-box`), body, { timeout: 5000 });
  said(true, 'Esc clears the search, and Esc again takes it away and gives the file the keyboard');

  await page.click(`${body} .mg-segmented [role="radio"]:has-text("Edit"), ${body} .mg-segmented button:has-text("Edit")`);
  await page.waitForSelector(`${body} .mg-code-area`);
  at = await read();
  said(near(parseFloat(at.area.padding), at.words.left - at.code.left + 6, 0.6) && near(at.area.top, at.line.top, 0.5), `edited, the text box's letters stand on the words (its inset ${at.area.padding}, the words at ${(at.words.left - at.code.left + 6).toFixed(1)})`);
  await page.focus(`${body} .mg-code-area`);
  await page.keyboard.press('Control+End');
  await page.keyboard.type('\nclosed = "sun"');
  await page.waitForFunction((body) => /21 lines/.test(document.querySelector(`${body} .mg-page-said`)?.textContent ?? ''), body, { timeout: 5000 });
  said(true, 'a line typed is drawn and counted in the head');
  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('filepage'));
