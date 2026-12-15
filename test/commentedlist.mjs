// Comments on a page in a narrow place as Mythwright's article in a drawer has them (gap 183), on the demo's Spec,
// narrow in grid iron: the words marked, a rule and "Comments on this article" at 14 px and 600 after them, a line each
// thread 28 px tall, its quote at 13 px on 18.2 cut short and its count at 12 px in the faint ink; a press holds the
// thread at the foot of the column, Esc lets it go, Enter on a line opens it; the shot `commented-list`.
//
//   node test/commentedlist.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('commentedlist', said);
const browser = await launch();
const view = '.mg-view:not([hidden]) .demo-spec-narrow';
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
  await palette('Open view: Spec, narrow');
  await viewOpened(page);
  await page.waitForSelector(`${view} .mg-commented-line`);
  await page.waitForFunction(() => document.querySelector('.mg-view:not([hidden])')?.contains(document.activeElement), null, { timeout: 1000 }).catch(() => {});
  await page.evaluate(() => document.activeElement?.blur());

  const at = await page.evaluate((view) => {
    const type = (el) => {
      const s = getComputedStyle(el);
      return { size: s.fontSize, line: s.lineHeight, weight: s.fontWeight, colour: s.color };
    };
    const probe = document.createElement('span');
    probe.style.color = 'var(--mg-faint)';
    document.body.append(probe);
    const faint = getComputedStyle(probe).color;
    probe.remove();
    const list = document.querySelector(`${view} .mg-commented-list`);
    const head = list.querySelector('.mg-commented-list-head');
    const lines = [...list.querySelectorAll('.mg-commented-line')];
    const words = document.querySelector(`${view} .mg-commented-page`).getBoundingClientRect();
    return {
      head: { text: head.textContent, ...type(head) },
      rule: getComputedStyle(list).borderTopWidth,
      after: list.getBoundingClientRect().top >= words.bottom,
      lines: lines.length,
      line: lines[0].getBoundingClientRect().height,
      quote: type(lines[0].querySelector('q')),
      count: { text: lines[0].querySelector('.mg-commented-count').textContent, ...type(lines[0].querySelector('.mg-commented-count')) },
      faint,
      marked: typeof CSS !== 'undefined' && CSS.highlights ? CSS.highlights.size : -1,
      margin: Boolean(document.querySelector(`${view} .mg-commented-margin`)),
    };
  }, view);
  said(at.after && at.rule === '1px' && at.head.text === 'Comments on this article' && at.head.size === '14px' && at.head.weight === '600', `after the words, under a rule, "${at.head.text}" at ${at.head.size} and ${at.head.weight}`);
  said(at.lines >= 2 && near(at.line, 28.2, 0.3) && at.quote.size === '13px' && at.quote.line === '18.2px', `${at.lines} threads a line each, ${at.line.toFixed(1)} px tall, the quote at ${at.quote.size} on ${at.quote.line}`);
  said(/^\d+ comments?$/.test(at.count.text) && at.count.size === '12px' && at.count.colour === at.faint, `how many after it, "${at.count.text}" at ${at.count.size} in the faint ink`);
  said(at.marked !== 0 && !at.margin, `the words are marked and no margin stands beside them (${at.marked} highlights)`);

  const b = await page.locator(view).boundingBox();
  await page.mouse.move(1590, 990);
  await pictures.look(page, 'commented-list', { clip: { x: Math.floor(b.x), y: Math.floor(b.y), width: Math.ceil(b.width), height: Math.min(700, Math.ceil(b.height)) } });

  // A press holds the thread at the foot; Esc lets it go; Enter on a line opens it.
  await page.click(`${view} .mg-commented-line >> nth=0`);
  await page.waitForSelector(`${view} .mg-commented-held .mg-thread`);
  const held = await page.evaluate((view) => {
    const box = document.querySelector(`${view} .mg-commented-held`);
    const column = document.querySelector(view).getBoundingClientRect();
    return { position: getComputedStyle(box).position, bottom: column.bottom - box.getBoundingClientRect().bottom, threads: box.querySelectorAll('.mg-thread').length };
  }, view);
  said(held.position === 'sticky' && held.threads === 1 && held.bottom >= -1, `a press holds its thread at the foot (${held.position}, ${held.threads} thread)`);
  await page.focus(`${view} .mg-commented-page`);
  await page.keyboard.press('Escape');
  await page.waitForSelector(`${view} .mg-commented-held`, { state: 'detached' });
  await page.focus(`${view} .mg-commented-line >> nth=1`);
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${view} .mg-commented-held .mg-thread`);
  const second = await page.evaluate((view) => document.querySelector(`${view} .mg-commented-line[aria-pressed="true"]`) === document.querySelectorAll(`${view} .mg-commented-line`)[1], view);
  said(second, 'Esc lets it go, and Enter on another line holds that one');

  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('commentedlist'));
