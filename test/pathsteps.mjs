// A path of steps drawn as Mythwright's Stages draw a card's path (gap 169), on the demo's Reading in its grid iron look,
// 361 px wide. Each step a box 44 px tall, its title at 12.5 px on 18.125 and 600; past on the raised ground with the
// strong line's edge, now with the text's edge 2 px and 13 px taller for its line more, ahead dashed in the dim ink; a
// branch under its box 22 px in; the words of a turn at 11 px beside the line. Where it is now holds the keyboard; ↓ and
// Home along the steps; Enter opens what happened there in place under the step, the steps after it moved down clear of
// it; Esc lets it go with the keyboard back on the step; a press chooses one and again lets it go; what its strokes mean
// under it at 12 px, a solid stroke and a dashed one (gap 234). Its shot `path-steps`.
//
//   node test/pathsteps.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('pathsteps', said);
const browser = await launch();
const part = '.mg-view:not([hidden]) .demo-reading-path';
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
  await page.waitForSelector(`${part} .mg-path-step`);
  await page.locator(part).scrollIntoViewIfNeeded();

  const read = await page.evaluate((part) => {
    const probe = document.createElement('span');
    document.body.append(probe);
    const ink = (name) => ((probe.style.color = `var(${name})`), getComputedStyle(probe).color);
    const inks = { text: ink('--mg-text'), dim: ink('--mg-dim'), strong: ink('--mg-line-strong'), raised: ink('--mg-raised-solid'), panel: ink('--mg-panel-solid'), error: ink('--mg-error') };
    probe.remove();
    const root = document.querySelector(part);
    const path = root.querySelector('.mg-path').getBoundingClientRect();
    const box = (id) => root.querySelector(`[data-step="${id}"]`);
    const rect = (id) => box(id).getBoundingClientRect();
    const style = (id) => getComputedStyle(box(id));
    const title = getComputedStyle(box('backlog').querySelector('.mg-path-title'));
    const when = [...root.querySelectorAll('.mg-path-when')].map((one) => one.textContent);
    const whenSize = getComputedStyle(root.querySelector('.mg-path-when')).fontSize;
    return {
      inks,
      width: path.width,
      title: [title.fontSize, title.lineHeight, title.fontWeight, title.color],
      past: [rect('backlog').height, rect('backlog').width, style('backlog').backgroundColor, style('backlog').borderTopColor],
      now: [rect('doing').height, style('doing').borderTopWidth, style('doing').borderTopColor],
      ahead: [style('review').borderTopStyle, style('review').borderTopColor, style('review').backgroundColor],
      mark: getComputedStyle(box('doing').querySelector('.mg-path-mark')).color,
      branch: [rect('asks').left - rect('doing').left, rect('asks').top - rect('doing').bottom, rect('asks').width],
      apart: rect('ready').top - rect('backlog').bottom,
      when,
      whenSize,
      reviewTop: rect('review').top,
      tabbed: root.querySelector('.mg-path-step[tabindex="0"]')?.dataset.step,
    };
  }, part);
  const { inks } = read;
  said(near(read.width, 361), `the path ${read.width} px wide`);
  said(read.title.join(' ') === `12.5px 18.125px 600 ${inks.text}`, `a step's title at ${read.title[0]} on ${read.title[1]} and ${read.title[2]}`);
  said(near(read.past[0], 44) && near(read.past[1], 357) && read.past[2] === inks.raised && read.past[3] === inks.strong, `a step past ${read.past[0]} px tall and ${read.past[1]} wide, on the raised ground with the strong line's edge`);
  said(near(read.now[0], 57) && read.now[1] === '2px' && read.now[2] === inks.text, `where it is now ${read.now[0]} px with its line more, its edge ${read.now[1]} in the text's ink`);
  said(read.ahead[0] === 'dashed' && read.ahead[1] === inks.dim && read.ahead[2] === inks.panel, 'a step ahead dashed in the dim ink on the panel\'s ground');
  said(read.mark === inks.error, 'how it was left marked in its tone');
  said(near(read.branch[0], 22) && read.branch[1] > 10 && near(read.branch[2], 335), `a branch ${read.branch[0]} px in under its step, ${read.branch[2]} wide`);
  said(near(read.apart, 18), `steps ${read.apart} px apart where nothing is said between`);
  said(read.when.includes('while it waits on an answer') && read.when.includes('once it is worked') && read.whenSize === '11px', `the words of each turn beside the line at ${read.whenSize}`);
  said(read.tabbed === 'doing', 'where it is now holds the keyboard');
  // Gap 234: what the strokes mean, under the path.
  const legend = await page.evaluate((part) => {
    const p = document.querySelector(`${part} .mg-path-legend`);
    const path = document.querySelector(`${part} .mg-path`).getBoundingClientRect();
    const strokes = [...p.querySelectorAll('.mg-path-stroke')].map((one) => [one.getBoundingClientRect().width, getComputedStyle(one).borderTopWidth, getComputedStyle(one).borderTopStyle]);
    return { words: p.textContent.replace(/\s+/g, ' ').trim(), size: getComputedStyle(p).fontSize, line: getComputedStyle(p).lineHeight, under: p.getBoundingClientRect().top - path.bottom, strokes };
  }, part);
  said(legend.words.startsWith('where it has been where it is expected to go') && legend.size === '12px' && legend.line === '17.4px' && near(legend.under, 6), `what its strokes mean under it at ${legend.size} on ${legend.line}, ${legend.under} px down`);
  said(legend.strokes.map((one) => one.join(' ')).join(', ') === '18 2px solid, 18 2px dashed', `a solid stroke and a dashed one 18 px long (${legend.strokes.map((one) => one.join(' ')).join(', ')})`);

  const box = await page.locator(`${part} .mg-path`).boundingBox();
  await page.mouse.move(10, 990);
  await pictures.look(page, 'path-steps', { clip: { x: Math.floor(box.x) - 4, y: Math.floor(box.y) - 4, width: Math.ceil(box.width) + 8, height: Math.ceil(box.height) + 8 } });

  // By the keys: Home, ↓ along, Enter opening in place, Esc letting it go.
  await page.focus(`${part} [data-step="doing"]`);
  await page.keyboard.press('Home');
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction((part) => document.activeElement === document.querySelector(`${part} [data-step="ready"]`), part, { timeout: 3000 }).catch(() => {});
  said(await page.evaluate((part) => document.activeElement === document.querySelector(`${part} [data-step="ready"]`), part), 'Home and ↓ go along the steps');
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${part} .mg-path-opened`, { timeout: 3000 }).catch(() => {});
  await page.waitForFunction(({ part, was }) => document.querySelector(`${part} [data-step="review"]`).getBoundingClientRect().top > was + 20, { part, was: read.reviewTop }, { timeout: 3000 }).catch(() => {});
  const opened = await page.evaluate((part) => {
    const root = document.querySelector(part);
    const what = root.querySelector('.mg-path-opened')?.getBoundingClientRect();
    const ready = root.querySelector('[data-step="ready"]').getBoundingClientRect();
    const doing = root.querySelector('[data-step="doing"]').getBoundingClientRect();
    return what && { under: what.top - ready.bottom, clear: doing.top - what.bottom, left: what.left - ready.left, selected: root.querySelector('[data-step="ready"]').getAttribute('aria-selected') };
  }, part);
  said(opened && near(opened.under, 10) && opened.clear >= 17 && near(opened.left, 22) && opened.selected === 'true', `Enter opens what happened there in place, ${opened?.under} px under the step and 22 in, the steps after moved clear`);
  await page.keyboard.press('Escape');
  await page.waitForSelector(`${part} .mg-path-opened`, { state: 'detached', timeout: 3000 }).catch(() => {});
  said((await page.locator(`${part} .mg-path-opened`).count()) === 0 && (await page.evaluate((part) => document.activeElement === document.querySelector(`${part} [data-step="ready"]`), part)), 'Esc lets it go, the keyboard on the step');

  // By a press: chosen, then let go by a press again.
  await page.click(`${part} [data-step="asks"]`);
  await page.waitForSelector(`${part} .mg-path-opened`, { timeout: 3000 }).catch(() => {});
  said((await page.locator(`${part} .mg-path-opened`).textContent().catch(() => '')).includes('Asks'), 'a press on a branch opens what is to happen there');
  await page.click(`${part} [data-step="asks"]`);
  await page.waitForSelector(`${part} .mg-path-opened`, { state: 'detached', timeout: 3000 }).catch(() => {});
  said((await page.locator(`${part} .mg-path-opened`).count()) === 0, 'pressed again, it is let go');
  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('pathsteps'));
