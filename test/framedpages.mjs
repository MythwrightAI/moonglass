// The Framed pages in grid iron (decision 0149): a page that is not the app's in a frame of no origin, as tall as it says
// up to its tallest and told the reader's colours, one that could not be read said so (gap 137); a box put into full
// screen with Exit full screen over its corner and Esc (gap 138); a page in place in a message as Mythwright's, its foot
// at 12 px with Open larger, Full screen and the app's acts, opened larger in the viewer's plain look (gap 186); a
// hand-back the app draws in the viewer with no Save (gap 141); a place to drop files 76.8 px tall at 361 px, files chosen
// and dropped (gap 194); a composer asking about three files as they come and taking one alone at once (gap 195). The
// shot `framed-pages`, the page in a message alone.
//
//   node test/framedpages.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { TIP_WAIT_MS } from '../src/core/tooltip.ts';
import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';
import { tabRound } from './tabround.mjs';

const address = await ownPage();
const { said, end } = reporter();
const pictures = baselines('framedpages', said);
const browser = await launch();
const view = '.mg-view:not([hidden])';
const near = (a, b, by = 0.5) => Math.abs(a - b) <= by;

try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1200 }, colorScheme: 'dark' });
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
  await palette('Open view: Framed pages');
  await viewOpened(page, { letGo: true });
  const shown = `${view} [data-part="shown-page"]`;
  await page.waitForSelector(`${shown} iframe[data-view-frame="booth-readings"]`);

  // Gap 137: the page says how tall it is once it is told the colours; the long one held at its tallest; the frame sandboxed.
  await page.waitForFunction((shown) => document.querySelector(`${shown} iframe`).getBoundingClientRect().height !== 96, shown, { timeout: 5000 }).catch(() => {});
  await page.waitForFunction((view) => document.querySelector(`${view} iframe[data-view-frame="booth-long"]`)?.getBoundingClientRect().height === 160, view, { timeout: 5000 }).catch(() => {});
  const frames = await page.evaluate(({ shown, view }) => {
    const one = document.querySelector(`${shown} iframe`);
    const long = document.querySelector(`${view} iframe[data-view-frame="booth-long"]`);
    let reached = 'no';
    try {
      reached = one.contentDocument ? 'yes' : 'no';
    } catch {
      reached = 'no';
    }
    return { height: one.getBoundingClientRect().height, long: long.getBoundingClientRect().height, sandbox: one.getAttribute('sandbox'), policy: /default-src 'none'/.test(one.getAttribute('srcdoc')), reached, missing: document.querySelector(`${view} [data-part="page-frame"] .mg-view-missing`)?.textContent };
  }, { shown, view });
  said(frames.height > 96 && frames.height < 480 && frames.long === 160, `a page as tall as it says once told (${frames.height} px), the long one held at its tallest (${frames.long})`);
  said(frames.sandbox === 'allow-scripts' && frames.policy && frames.reached === 'no', `the frame of no origin (${frames.sandbox}), its page under a policy, nothing of it reached from here`);
  said(frames.missing === 'This page could not be shown.', `one that could not be read said so (${frames.missing})`);

  // Gap 186: the box and its foot as Mythwright's.
  const foot = await page.evaluate((shown) => {
    const box = document.querySelector(`${shown} .mg-shown-page`);
    const f = box.querySelector('.mg-shown-page-foot');
    const s = getComputedStyle(f);
    return { border: getComputedStyle(box).borderTopWidth, max: getComputedStyle(box).maxWidth, size: s.fontSize, pad: s.padding, rule: s.borderTopWidth, words: [...f.querySelectorAll('span, button, a')].map((one) => one.textContent.trim()).filter(Boolean).join(' | '), clip: Boolean(f.querySelector('svg')) };
  }, shown);
  said(foot.border === '1px' && foot.max === '760px' && foot.size === '12px' && foot.pad === '5px 10px' && foot.rule === '1px' && foot.clip, `the box ${foot.border} round, up to ${foot.max}; its foot at ${foot.size}, ${foot.pad} in under a rule, the paper clip first`);
  said(foot.words === 'booth-readings.html | Open larger | Full screen | Add to project…', `the foot says ${foot.words}`);
  const b = await page.locator(`${shown} .mg-shown-page`).boundingBox();
  await page.mouse.move(1590, 1190);
  await pictures.look(page, 'framed-pages', { clip: { x: Math.floor(b.x) - 4, y: Math.floor(b.y) - 4, width: Math.ceil(b.width) + 8, height: Math.ceil(b.height) + 8 } });
  await page.click(`${shown} .mg-shown-page-foot button:has-text("Open larger")`);
  await page.waitForSelector('.mg-viewer.is-plain iframe[data-view-frame="booth-readings"]', { timeout: 3000 });
  const larger = await page.evaluate(() => ({ width: document.querySelector('.mg-viewer.is-plain').getBoundingClientRect().width, line: document.querySelector('.mg-viewer.is-plain .mg-viewer-line')?.textContent }));
  await page.waitForFunction(() => document.activeElement?.closest('.mg-viewer') !== null, null, { timeout: 3000 }).catch(() => {});
  said(near(larger.width, 620) && /booth-readings\.html/.test(larger.line) && /Add to project…/.test(larger.line), `Open larger: the viewer's plain look ${larger.width} px wide with the page in it (${larger.line})`);
  const through = await tabRound(page, '.mg-viewer.is-plain');
  said(through.out.length === 0 && through.seen.includes('iframe.mg-view-frame') && through.seen.some((one) => one.startsWith('button.')), `Tab goes through the page and out of it into the window again, both ways (${through.left}; reached ${through.seen.join(', ')})`);
  await page.focus('.mg-viewer.is-plain');
  await page.keyboard.press('Escape');
  await page.waitForSelector('.mg-viewer.is-plain', { state: 'detached', timeout: 3000 }).catch(() => {});
  said((await page.locator('.mg-viewer.is-plain').count()) === 0, 'Esc puts it away');

  // Gap 138: into full screen with Exit over the corner, and out by Esc.
  const enabled = await page.evaluate(() => document.fullscreenEnabled);
  if (enabled) {
    await page.click(`${view} [data-part="page-frame"] .mg-full-enter`);
    await page.waitForFunction(() => document.fullscreenElement?.classList.contains('mg-full-box'), null, { timeout: 3000 }).catch(() => {});
    const inFull = await page.evaluate(() => {
      const exit = document.fullscreenElement?.querySelector('.mg-full-exit');
      const frame = document.fullscreenElement?.querySelector('iframe');
      return { exit: exit ? getComputedStyle(exit).display !== 'none' : false, focused: document.activeElement === exit, fill: frame ? Math.round(frame.getBoundingClientRect().height) === Math.round(document.fullscreenElement.getBoundingClientRect().height) : false };
    });
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.fullscreenElement, null, { timeout: 3000 }).catch(() => {});
    const out = await page.evaluate(() => ({ full: Boolean(document.fullscreenElement), exit: getComputedStyle(document.querySelector('.mg-view:not([hidden]) [data-part="page-frame"] .mg-full-exit')).display }));
    said(inFull.exit && inFull.focused && inFull.fill && !out.full && out.exit === 'none', `in full screen the page fills the box with Exit full screen over its corner holding the keyboard; Esc leaves (${out.full ? 'still in' : 'out'}, its Exit ${out.exit})`);
  } else said(false, 'the browser offers no full screen here');

  // Gap 141: a hand-back drawn by the app in the viewer, with nothing to save.
  await page.click(`${view} [data-open-hand-back]`);
  await page.waitForSelector('.mg-viewer [data-hand-back]', { timeout: 3000 });
  await page.waitForFunction(() => document.activeElement?.closest('.mg-viewer') !== null, null, { timeout: 3000 }).catch(() => {});
  const back = await page.evaluate(() => ({ pictures: document.querySelectorAll('.mg-viewer [data-hand-back] .demo-hand-back-picture').length, headings: [...document.querySelectorAll('.mg-viewer [data-hand-back] h2')].map((one) => one.textContent).join(' | '), save: document.querySelectorAll('.mg-viewer a[download]').length }));
  said(back.pictures === 2 && back.headings === 'What was done | What is left' && back.save === 0, `a hand-back drawn by the app: its pictures first, then ${back.headings}; no Save (${back.save})`);
  const head = page.locator('.mg-viewer-head');
  const source = head.getByRole('button', { name: 'Source' });
  await source.waitFor({ timeout: 2000 });
  if (process.argv.includes('--shots')) await page.locator('.mg-viewer').screenshot({ path: 'docs/shots/viewer-wide.png' });
  await source.click();
  said((await page.locator('.mg-viewer pre').textContent()).includes('## What was done'), 'Source in the head shows the Markdown by a press');
  await page.keyboard.press('Enter');
  await source.waitFor();
  said(await source.evaluate(el => el === document.activeElement), 'Enter returns to the preview with focus on Source');

  await page.setViewportSize({ width: 320, height: 740 });
  const more = head.getByRole('button', { name: 'More actions' });
  await more.waitFor({ timeout: 2000 });
  said(await head.evaluate(el => el.scrollWidth <= el.clientWidth) && !(await source.isVisible()), 'the buttons fold and the head fits');
  await page.focus('.mg-viewer');
  const folded = await tabRound(page, '.mg-viewer', 12);
  said(folded.out.length === 0, `with its buttons folded Tab and Shift+Tab go round inside the window (${folded.left})`);
  for (const key of ['Tab', 'Shift+Tab']) {
    await more.click();
    await page.waitForSelector('[role="menu"]:focus-within');
    await page.keyboard.press(key);
    await page.waitForSelector('[role="menu"]', { state: 'detached', timeout: 2000 }).catch(() => {});
    const shut = (await page.locator('[role="menu"]').count()) === 0;
    said(shut && await more.evaluate(el => el === document.activeElement), `${key} in More actions closes it (${shut}) and gives the keyboard back to …`);
    if (!shut) await page.keyboard.press('Escape');
  }
  await more.click();
  const line = page.getByRole('menuitem', { name: 'Source' });
  await line.waitFor();
  if (process.argv.includes('--shots')) await page.screenshot({ path: 'docs/shots/viewer-narrow.png' });
  await line.click();
  await page.waitForSelector('.mg-viewer pre');
  said(await more.evaluate(el => el === document.activeElement), 'Source from the menu returns focus to More actions');
  await page.keyboard.press('Enter');
  await page.waitForSelector('[role="menu"]:focus-within');
  await page.keyboard.press('Escape');
  await page.waitForSelector('.mg-viewer-head button:focus');
  said(await more.evaluate(el => el === document.activeElement), 'Esc leaves the menu with focus back in the viewer');
  await page.keyboard.press('Enter');
  await page.waitForSelector('[role="menu"]:focus-within');
  await page.keyboard.press('Home');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.mg-viewer [data-hand-back]');
  said(await more.evaluate(el => el === document.activeElement), 'Preview by keyboard returns focus to More actions');
  await page.setViewportSize({ width: 1600, height: 1200 });
  await source.waitFor();
  said(await source.evaluate(el => el === document.activeElement), 'the buttons unfold with focus still in the viewer');
  await page.keyboard.press('Escape');
  await page.waitForSelector('.mg-viewer', { state: 'detached', timeout: 3000 }).catch(() => {});

  said(await page.locator('[data-open-hand-back]:focus').count() === 1, 'Esc returns to Read the hand-back');

  // Gap 194: the drop place as Mythwright's, a file chosen and two dropped.
  const drop = `${view} [data-part="drop-files"]`;
  const box = await page.evaluate((drop) => {
    const one = document.querySelector(`${drop} .mg-drop-files`);
    const s = getComputedStyle(one);
    return { height: one.getBoundingClientRect().height, style: s.borderTopStyle, focus: one.tabIndex };
  }, drop);
  said(near(box.height, 76.8) && box.style === 'dashed' && box.focus === 0, `the drop place ${box.height} px tall at 361 px, ${box.style}, taking the keyboard`);
  await page.setInputFiles(`${drop} input[type="file"]`, { name: 'humidity.csv', mimeType: 'text/csv', buffer: Buffer.from('coat,humidity\n1,58\n') });
  await page.waitForFunction((drop) => document.querySelector(`${drop} [data-dropped]`).textContent === 'humidity.csv', drop, { timeout: 3000 }).catch(() => {});
  await page.evaluate((drop) => {
    const target = document.querySelector(`${drop} .mg-drop-files`);
    const carried = new DataTransfer();
    carried.items.add(new File(['a'], 'seal.png', { type: 'image/png' }));
    carried.items.add(new File(['b'], 'door.png', { type: 'image/png' }));
    target.dispatchEvent(new DragEvent('dragover', { dataTransfer: carried, bubbles: true, cancelable: true }));
    window.__lit = target.hasAttribute('data-over');
    target.dispatchEvent(new DragEvent('drop', { dataTransfer: carried, bubbles: true, cancelable: true }));
  }, drop);
  await page.waitForFunction((drop) => document.querySelector(`${drop} [data-dropped]`).textContent.includes('door.png'), drop, { timeout: 3000 }).catch(() => {});
  const dropped = await page.evaluate((drop) => document.querySelector(`${drop} [data-dropped]`).textContent, drop);
  said(dropped === 'humidity.csv, seal.png, door.png', `a file chosen and two dropped handed to the app (${dropped})`);

  // Gap 195: the composer asks about three files as they come, and takes one alone at once.
  const asking = `${view} [data-part="asking-composer"]`;
  await page.setInputFiles(`${asking} input[type="file"]`, ['a', 'b', 'c'].map((name) => ({ name: `${name}.txt`, mimeType: 'text/plain', buffer: Buffer.from(name) })));
  await page.waitForSelector('.mg-dialog :text("Attach 3 files?")', { timeout: 3000 });
  const before = await page.locator(`${asking} .mg-composer-chip`).count();
  await page.click('.mg-dialog button:has-text("Only the first")');
  await page.waitForFunction((asking) => document.querySelectorAll(`${asking} .mg-composer-chip`).length === 1, asking, { timeout: 3000 }).catch(() => {});
  const after = await page.evaluate((asking) => [...document.querySelectorAll(`${asking} .mg-composer-chip-name`)].map((one) => one.textContent).join(', '), asking);
  await page.waitForFunction(() => ![...document.querySelectorAll('.mg-dialog')].some((one) => /Attach \d files/.test(one.textContent)), null, { timeout: 3000 }).catch(() => {});
  await page.setInputFiles(`${asking} input[type="file"]`, { name: 'd.txt', mimeType: 'text/plain', buffer: Buffer.from('d') });
  await page.waitForFunction((asking) => document.querySelectorAll(`${asking} .mg-composer-chip`).length === 2, asking, { timeout: 3000 }).catch(() => {});
  const alone = await page.evaluate((asking) => ({ chips: [...document.querySelectorAll(`${asking} .mg-composer-chip-name`)].map((one) => one.textContent).join(', '), asked: [...document.querySelectorAll('.mg-dialog')].filter((one) => /Attach \d files/.test(one.textContent)).length }), asking);
  said(before === 0 && after === 'a.txt', `three files asked about before they are taken (${before} taken while asked), the answer keeping ${after}`);
  said(alone.chips === 'a.txt, d.txt' && alone.asked === 0, `one alone taken at once, unasked (${alone.chips})`);

  // Rest on the embedded page, then the same tab with and without room for its name.
  await page.clock.install();
  const rest = async (target) => {
    await target.hover();
    await page.clock.fastForward(TIP_WAIT_MS);
    return page.locator('.mg-tip span').allTextContents();
  };
  const frame = page.locator(`${shown} iframe`);
  const overFrame = await rest(frame);
  said(!overFrame.length && await frame.evaluate((el) => el.getAttribute('aria-label') === 'booth-readings.html' && !el.matches('[title], [data-tip]')), 'the embedded page keeps its accessible name without a tip');
  const title = page.locator('.mg-tab-title', { hasText: /^Framed pages$/ });
  const whole = await rest(title);
  said(!whole.length && await title.evaluate((el) => el.scrollWidth <= el.clientWidth), 'a tab with room for its name shows no tip');
  await page.mouse.move(0, 0);
  await title.evaluate((el) => { el.style.maxWidth = '30px'; });
  const cut = await rest(title);
  said(cut[0] === 'Framed pages' && await title.evaluate((el) => el.scrollWidth > el.clientWidth), 'a cut tab shows its whole name as a tip');
  await title.evaluate((el) => el.style.removeProperty('max-width'));
  await page.locator('.mg-tip').waitFor({ state: 'detached', timeout: 3000 });
  said(await title.evaluate((el) => el.matches(':hover') && el.scrollWidth <= el.clientWidth), 'the tip goes when the name fits again under the pointer');

  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('framedpages'));
