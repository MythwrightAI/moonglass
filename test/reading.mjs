// A card's peek as Mythwright draws it (gaps 168, 143 and 144), on the demo's Reading in its grid iron look. Who is on
// the work, each a line boxed on the page's ground 6 by 8 px in, a name over what they are at 11.5 px on 16.675 in the
// faint ink, 47.5 px a line and 4 apart. An article opened beside the list: Open in browser on the peek's head line
// after the title, pressed; its words at 13 px on 20.8, a second heading at 18 on 23.4 and a third at 16, 12
// px between paragraphs, no rule; Esc closing it. Its shot `reading-peek`, the peek alone.
//
//   node test/reading.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('reading', said);
const browser = await launch();
const view = '.mg-view:not([hidden]) .demo-reading';
const peek = '.mg-peek:not([hidden])';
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
  await palette('Open view: Reading');
  await viewOpened(page);
  await page.waitForSelector(`${view} .mg-boxed-line`);

  const members = await page.evaluate((view) => {
    const probe = document.createElement('span');
    document.body.append(probe);
    probe.style.color = 'var(--mg-faint)';
    const faint = getComputedStyle(probe).color;
    probe.style.color = 'var(--mg-bg)';
    const ground = getComputedStyle(probe).color;
    probe.remove();
    const lines = [...document.querySelectorAll(`${view} .mg-boxed-line`)];
    const boxes = lines.map((one) => one.getBoundingClientRect());
    const said = getComputedStyle(lines[0].querySelector('.mg-boxed-said'));
    const s = getComputedStyle(lines[0]);
    return { faint, ground, height: boxes[0].height, width: boxes[0].width, apart: boxes[1].top - boxes[0].bottom, pad: s.padding, bg: s.backgroundColor, size: said.fontSize, line: said.lineHeight, ink: said.color };
  }, view);
  said(near(members.height, 47.5) && members.pad === '6px 8px' && members.bg === members.ground, `a member's line ${members.height} px, ${members.pad} in, on the page's ground`);
  said(members.size === '11.5px' && members.line === '16.675px' && members.ink === members.faint, `what they are at ${members.size} on ${members.line} in the faint ink`);
  said(near(members.apart, 4) && near(members.width, 361), `lines ${members.apart} px apart, ${members.width} px wide`);

  await page.click(`${view} .demo-reading-link`);
  await page.waitForSelector(`${peek} .mg-prose[data-look="article"] p`);
  await page.waitForFunction((peek) => document.querySelector(peek)?.getAttribute('data-presence') !== 'entering', peek, { timeout: 3000 }).catch(() => {});
  const read = await page.evaluate((peek) => {
    const root = document.querySelector(peek);
    const head = root.querySelector('.mg-peek-head').getBoundingClientRect();
    const title = root.querySelector('.mg-peek-title').getBoundingClientRect();
    const acts = root.querySelector('.mg-peek-acts');
    const button = acts?.querySelector('button')?.getBoundingClientRect();
    const p = root.querySelectorAll('.mg-prose p');
    const ps = getComputedStyle(p[0]);
    const h2 = getComputedStyle(root.querySelector('.mg-prose h2'));
    const h3 = getComputedStyle(root.querySelector('.mg-prose h3'));
    return {
      onLine: Boolean(acts) && button.top >= head.top && button.bottom <= head.bottom && button.left >= title.right - 1,
      buttonHeight: button?.height,
      words: [ps.fontSize, ps.lineHeight, ps.marginBottom],
      h2: [h2.fontSize, h2.lineHeight, h2.fontWeight, h2.borderBottomWidth, h2.marginTop],
      h3: [h3.fontSize, h3.lineHeight],
    };
  }, peek);
  said(read.onLine && near(read.buttonHeight, 28), `Open in browser on the peek's head line after its title, ${read.buttonHeight} px`);
  said(read.words.join(' ') === '13px 20.8px 12px', `its words at ${read.words[0]} on ${read.words[1]}, ${read.words[2]} apart`);
  said(read.h2.join(' ') === '18px 23.4px 600 0px 18px' && read.h3.join(' ') === '16px 20.8px', `a second heading at ${read.h2[0]} on ${read.h2[1]} and ${read.h2[2]} with no rule, ${read.h2[4]} over it; a third at ${read.h3[0]}`);
  const box = await page.locator(peek).boundingBox();
  await page.mouse.move(10, 990);
  await pictures.look(page, 'reading-peek', { clip: { x: Math.floor(box.x), y: Math.floor(box.y), width: Math.ceil(box.width), height: Math.min(Math.ceil(box.height), 420) } });
  const toasts = await page.evaluate(() => document.querySelectorAll('.mg-toast').length);
  await page.click(`${peek} .mg-peek-acts button`);
  await page.waitForFunction((was) => document.querySelectorAll('.mg-toast').length > was, toasts, { timeout: 3000 }).catch(() => {});
  said((await page.evaluate(() => document.querySelectorAll('.mg-toast').length)) > toasts, 'Open in browser pressed in the head');
  await page.focus(`${peek}`);
  await page.keyboard.press('Escape');
  await page.waitForSelector(peek, { state: 'detached', timeout: 3000 }).catch(() => {});
  said((await page.locator(peek).count()) === 0, 'Esc puts the peek away');
  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('reading'));
