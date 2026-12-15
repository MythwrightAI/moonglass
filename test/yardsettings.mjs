// The Yard settings in grid iron, a settings page as Mythwright's System: the app's own marks before the sections' names
// (a path and a drawing, 14 px in the faint ink, the text's ink on the one chosen; gap 196), words beside a section's
// title in the dim ink taking the room as `.panel-head .muted` (gap 197) and beside a panel's (gap 272), a section of
// three panels each under its own head 20 px apart (gap 198), ↓ along them at their addresses. The shot `yard-settings`.
//
//   node test/yardsettings.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('yardsettings', said);
const browser = await launch();
const body = '.mg-view:not([hidden]) .mg-settings-page[data-look="page"]';

try {
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 }, colorScheme: 'dark' });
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
  await palette('Open view: Yard settings');
  await viewOpened(page);
  await page.waitForSelector(`${body} [data-panel="gates"]`);

  const marks = await page.evaluate((body) => {
    const line = (id) => document.querySelector(`${body} .mg-dialog-section[data-section="${id}"] .mg-settings-glyph`);
    const mark = (id) => {
      const one = line(id);
      const b = one?.getBoundingClientRect();
      return one ? { path: one.querySelector('path')?.getAttribute('d') ?? '', own: Boolean(one.querySelector('.demo-bay-mark')), width: b.width, colour: getComputedStyle(one).color } : null;
    };
    return { gates: mark('gates'), bays: mark('bays'), yard: mark('yard'), faint: getComputedStyle(document.documentElement).getPropertyValue('--mg-faint').trim() };
  }, body);
  said(marks.gates?.path.startsWith('M4 20V9') && marks.bays?.own && marks.yard !== null, `the app's own marks before the names: a path for Gates, a drawing for Bays, the kit's glyph for Yard`);
  said(marks.gates?.width === 14 && marks.bays?.width === 14, `each 14 px (${marks.gates?.width}, ${marks.bays?.width})`);

  const head = await page.evaluate((body) => {
    const box = document.querySelector(`${body} [data-panel="gates"] .mg-settings-head`);
    const title = box.querySelector('.mg-settings-title').getBoundingClientRect();
    const words = box.querySelector('.mg-settings-said');
    const w = words.getBoundingClientRect();
    const action = box.querySelector('.mg-settings-action').getBoundingClientRect();
    const s = getComputedStyle(words);
    const panel = document.querySelector(`${body} [data-panel="gates"] .mg-boxed[data-said]`);
    return { text: words.textContent, gap: w.left - title.right, toAction: action.left - w.right, colour: s.color, dim: getComputedStyle(document.querySelector(body)).getPropertyValue('--mg-dim').trim(), wrap: s.whiteSpace, size: s.fontSize, panel: panel?.querySelector('.mg-boxed-head-said')?.textContent, panelTitle: panel ? getComputedStyle(panel.querySelector('.mg-boxed-title')).flexGrow : null };
  }, body);
  said(head.text === 'what lorries come in by, and when each is opened' && Math.round(head.gap) === 8 && Math.round(head.toAction) === 8 && head.wrap === 'nowrap', `words beside the title, 8 px after it and taking the room to the action (${Math.round(head.gap)}, ${Math.round(head.toAction)}), on one line`);
  said(head.size === '13px', `at ${head.size} in the dim ink (${head.colour})`);
  said(head.panel === 'kept with the yard, and shown at each gate' && head.panelTitle === '0', `a panel's words beside its title (${head.panel}), the title as wide as its words`);

  await page.click(`${body} .mg-dialog-section[data-section="yard"]`);
  await page.waitForSelector(`${body} [data-panel="close"]`);
  const panels = await page.evaluate((body) => {
    const boxes = [...document.querySelectorAll(`${body} .mg-settings-box`)];
    return { titles: boxes.map((one) => one.querySelector('.mg-settings-title').textContent).join(' | '), gaps: boxes.slice(1).map((one, i) => Math.round(one.getBoundingClientRect().top - boxes[i].getBoundingClientRect().bottom)), said: boxes[1]?.querySelector('.mg-settings-said')?.textContent, hash: decodeURIComponent(location.hash) };
  }, body);
  said(panels.titles === 'Yard | Hours | Close this yard' && panels.gaps.join(',') === '20,20' && panels.said === 'when the gates open and close', `a section of three panels, each under its own head (${panels.titles}), ${panels.gaps.join(' and ')} px apart`);
  said(panels.hash === '#/yard/yard', `the section at its own address (${panels.hash})`);
  await page.mouse.move(1390, 890);
  await pictures.look(page, 'yard-settings', { clip: await page.locator(`${body}`).boundingBox(), mask: ['.mg-toasts'] });
  await page.focus(`${body} .mg-dialog-section[aria-selected="true"]`);
  await page.keyboard.press('Home');
  await page.waitForFunction(() => decodeURIComponent(location.hash) === '#/yard', null, { timeout: 3000 }).catch(() => {});
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction(() => decodeURIComponent(location.hash) === '#/yard/bays', null, { timeout: 3000 }).catch(() => {});
  said((await page.evaluate(() => decodeURIComponent(location.hash))) === '#/yard/bays', 'Home, then ↓ to Bays at its address');

  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('yardsettings'));
