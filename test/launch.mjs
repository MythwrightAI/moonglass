// Parts of Mythwright's start screen and board (gaps 142, 151 and 161), on the demo's Launch in its grid iron look. Lines
// that run a command bare until pointed at, 32 px tall and 10 px in, the panel's ground with the line's edge as they are
// pointed at and the strong line's edge with the keyboard; their keys a cap a key at 11.5 px on the raised ground, a thin
// + between, presses apart; a small heading with the app's class and part. A board searched: each column's count saying
// how many it shows of how many ("0 of 2"), the words found marked on the third grey, the count whole again once the
// search is gone. Its shot `launch-parts`.
//
//   node test/launch.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('launch', said);
const browser = await launch();
const view = '.mg-view:not([hidden]) .demo-launch';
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
  await palette('Open view: Launch');
  await viewOpened(page);
  await page.waitForSelector(`${view} .mg-button-line.bare`);
  await page.mouse.move(10, 990);
  await page.evaluate(() => document.activeElement?.blur());

  const inks = await page.evaluate(() => {
    const probe = document.createElement('span');
    document.body.append(probe);
    const ink = (name) => ((probe.style.color = `var(${name})`), getComputedStyle(probe).color);
    const all = { line: ink('--mg-line'), strong: ink('--mg-line-strong'), panel: ink('--mg-panel-solid'), raised: ink('--mg-raised-solid'), dim: ink('--mg-dim'), text: ink('--mg-text'), third: ink('--mg-switch-off') };
    probe.remove();
    return all;
  });
  const line = `${view} .mg-button-line.bare`;
  // The pointer away from the lines, and the first line's ground let go of as it fades (it rested on the line now and then).
  await page.mouse.move(5, 795);
  await page.waitForFunction((line) => getComputedStyle(document.querySelector(line)).backgroundColor === 'rgba(0, 0, 0, 0)', line, { timeout: 3000 }).catch(() => {});
  const bare = await page.evaluate((line) => {
    const one = document.querySelector(line);
    const s = getComputedStyle(one);
    const caps = [...one.querySelectorAll('.mg-keycap')];
    const cap = getComputedStyle(caps[0]);
    return {
      box: [one.getBoundingClientRect().height, s.paddingLeft, s.backgroundColor, s.borderTopColor],
      caps: caps.map((one) => one.textContent),
      cap: [cap.fontSize, cap.backgroundColor, cap.borderTopColor, cap.color, caps[0].getBoundingClientRect().width >= 24],
      plus: one.querySelectorAll('.mg-keycaps-plus').length,
      heard: one.querySelector('.mg-keycaps').getAttribute('aria-label'),
      sequence: [...document.querySelectorAll(line)][2].querySelectorAll('.mg-keycaps-press').length,
    };
  }, line);
  said(near(bare.box[0], 32) && bare.box[1] === '10px' && bare.box[2] === 'rgba(0, 0, 0, 0)', `a line ${bare.box[0]} px tall, ${bare.box[1]} in, with no ground until pointed at`);
  said(bare.caps.join(' ') === 'Ctrl K' && bare.plus === 1 && bare.heard === 'Ctrl K', `its keys a cap a key (${bare.caps.join(', ')}), a + between, heard as "${bare.heard}"`);
  said(bare.cap[0] === '11.5px' && bare.cap[1] === inks.raised && bare.cap[2] === inks.strong && bare.cap[3] === inks.dim && bare.cap[4], `a cap at ${bare.cap[0]} on the raised ground with the strong line's edge, 24 px wide at least`);
  said(bare.sequence === 2, 'the presses of a sequence apart');
  await page.evaluate(() => document.activeElement?.blur());
  await page.hover(line);
  await page.waitForFunction(({ line, panel, edge }) => getComputedStyle(document.querySelector(line)).backgroundColor === panel && getComputedStyle(document.querySelector(line)).borderTopColor === edge, { line, panel: inks.panel, edge: inks.line }, { timeout: 3000 }).catch(() => {});
  const pointed = await page.evaluate((line) => [getComputedStyle(document.querySelector(line)).backgroundColor, getComputedStyle(document.querySelector(line)).borderTopColor], line);
  said(pointed[0] === inks.panel && pointed[1] === inks.line, `pointed at, the panel's ground with the line's edge (${pointed.join(' ')} against ${inks.panel} ${inks.line})`);
  await page.mouse.move(10, 990);
  await page.focus(line);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Shift+Tab');
  await page.waitForFunction(({ line, edge }) => getComputedStyle(document.querySelector(line)).borderTopColor === edge, { line, edge: inks.strong }, { timeout: 3000 }).catch(() => {});
  const keyed = await page.evaluate((line) => [getComputedStyle(document.querySelector(line)).borderTopColor, document.activeElement === document.querySelector(line)], line);
  said(keyed[0] === inks.strong && keyed[1], 'with the keyboard, the strong line\'s edge');
  const toasts = await page.evaluate(() => document.querySelectorAll('.mg-toast').length);
  await page.keyboard.press('Enter');
  await page.waitForFunction((was) => document.querySelectorAll('.mg-toast').length > was, toasts, { timeout: 3000 }).catch(() => {});
  said((await page.evaluate(() => [...document.querySelectorAll('.mg-toast')].some((one) => one.textContent.includes('Open the palette: run')))), 'Enter runs it');

  const heads = await page.evaluate((view) => [...document.querySelectorAll(`${view} .mg-small-heading`)].map((one) => `${one.classList.contains('demo-launch-heading')} ${one.dataset.part}`), view);
  said(heads.join(', ') === 'true start, true board', `a small heading takes the app's class and part (${heads.join(', ')})`);

  const counts = () => page.evaluate((view) => [...document.querySelectorAll(`${view} .mg-board-count`)].map((one) => one.textContent), view);
  said((await counts()).join(', ') === '2, 2, 1', `counts while nothing is sought: ${(await counts()).join(', ')}`);
  await page.fill(`${view} .demo-launch-find`, 'shelves');
  await page.waitForFunction((view) => document.querySelector(`${view} .mg-board-count`)?.textContent === '1 of 2', view, { timeout: 3000 }).catch(() => {});
  const found = await counts();
  said(found.join(', ') === '1 of 2, 1 of 2, 0 of 1', `each column says how many of how many while found: ${found.join(', ')}`);
  const marks = await page.evaluate((view) => {
    const all = [...document.querySelectorAll(`${view} .mg-board-card mark.mg-found`)];
    return { words: all.map((one) => one.textContent), ground: all[0] && getComputedStyle(all[0]).backgroundColor, ink: all[0] && getComputedStyle(all[0]).color };
  }, view);
  said(marks.words.join(', ') === 'shelves, shelves' && marks.ground === inks.third && marks.ink === inks.text, `the words found marked on the third grey (${marks.words.join(', ')})`);
  const box = await page.locator(view).boundingBox();
  await pictures.look(page, 'launch-parts', { clip: { x: Math.floor(box.x), y: Math.floor(box.y), width: 800, height: 560 } });
  await page.fill(`${view} .demo-launch-find`, '');
  await page.waitForFunction((view) => document.querySelector(`${view} .mg-board-count`)?.textContent === '2', view, { timeout: 3000 }).catch(() => {});
  said((await counts()).join(', ') === '2, 2, 1' && (await page.locator(`${view} mark.mg-found`).count()) === 0, 'the counts whole and nothing marked once the search is gone');
  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('launch'));
