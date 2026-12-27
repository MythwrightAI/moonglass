// The dock in a narrow window (moonglass-172, decision 0186), on the demo: the middle keeps its least at every width, the panels
// beside it giving way and then put away to a strip of their tabs' marks, the right one first; a mark, or opening a view
// that is in one, shows the panel over the middle, the keyboard in it, and the same press or Esc puts it away again; the
// middle is not moved by it; and the window wide again, the dock is as it was.
//
//   node test/narrow.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('narrow', said);
const browser = await launch();

try {
  for (const [title, key] of [['Steps', 'Alt+y'], ['Workspace', 'Alt+Shift+k'], ['Rail', 'Alt+Shift+y'], ['Pages', 'Alt+s'], ['Inspector', 'Alt+i']]) {
    const id = title.toLowerCase();
    for (const ask of ['palette', key, ...(id === 'steps' ? ['address'] : [])]) {
      const fresh = await browser.newPage({ viewport: { width: 400, height: 860 } });
      await fresh.goto(`${address}/?still&tier=flat${ask === 'address' ? '#/steps' : ''}`);
      await fresh.waitForSelector('[data-away]');
      await viewOpened(fresh);
      if (ask === 'palette') {
        await fresh.keyboard.press('Control+k');
        await fresh.fill('.mg-palette-field', `Open view: ${title}`);
        await fresh.keyboard.press('Enter');
      } else if (ask === key) await fresh.keyboard.press(key);
      await viewOpened(fresh);
      const focused = await fresh.waitForFunction(id =>
        document.querySelector(`.mg-part-over[data-presence="shown"] [data-view="${id}"]`)?.contains(document.activeElement),
        id, { timeout: 2000 }).then(() => true, () => false);
      said(focused, `at 400 px ${ask} shows ${title} with the keyboard in it`);
      if (id === 'inspector' && ask === key) {
        await fresh.keyboard.press(key);
        await viewOpened(fresh);
        said(await fresh.evaluate(() => window.moonglassDemo.app.dock.closed.some(one => one.view === 'inspector')), 'Alt+I again closes Inspector');
      }
      await fresh.close();
    }
  }

  const page = await browser.newPage({ viewport: { width: 1440, height: 860 }, colorScheme: 'dark' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => window.moonglassDemo.app.openView('orders'));
  await viewOpened(page, { letGo: true });
  const state = (target = page) =>
    target.evaluate(() => {
      const dock = document.querySelector('.mg-workbench').getBoundingClientRect();
      const of = (id) => { const box = document.querySelector(`[data-group="${id}"]`)?.getBoundingClientRect(); return box ? Math.round(box.width) : null; };
      return { main: of('main'), left: of('side'), strips: document.querySelectorAll('[data-away]').length, over: document.querySelector('.mg-part-over:not([data-presence="leaving"])') !== null, out: [...document.querySelectorAll('[data-group]')].some((one) => one.getBoundingClientRect().right > dock.right + 1) };
    });
  const size = async (width) => {
    await page.setViewportSize({ width, height: 860 });
    await viewOpened(page);
    return state();
  };
  const wide = await state();
  const seen = [];
  for (const width of [1280, 1100, 980, 900, 820, 740, 660, 600]) seen.push({ width, ...(await size(width)) });
  const least = Math.min(...seen.map((one) => one.main));
  said(wide.strips === 0 && least >= 359, `from 1440 to 600 px the middle is never under its least, 360 px (${seen.map((one) => `${one.width}: ${one.main}`).join(', ')})`);
  const counts = seen.map((one) => one.strips);
  said(counts.every((one, n) => n === 0 || one >= counts[n - 1]) && counts.at(-1) === 2 && counts.includes(1) && seen.every((one) => !one.out), `the panels are put away one at a time, and nothing stands outside the window (${counts.join(', ')})`);

  // By a mark, and away by it again.
  const before = await size(760);
  const mark = page.locator('[data-away] .mg-fold-tab').first();
  const name = await mark.getAttribute('aria-label');
  await mark.click();
  await page.waitForSelector('.mg-part-over[data-presence="shown"]');
  await viewOpened(page);
  const shown = await state();
  const held = await page.evaluate(() => Boolean(document.activeElement?.closest('.mg-part-over')));
  said(shown.over && held && shown.main === before.main && (await mark.getAttribute('aria-expanded')) === 'true', `${name}'s mark shows its panel over the middle, which is not moved (${before.main} then ${shown.main} px), the keyboard in it`);
  await page.mouse.move(400, 850);
  await pictures.look(page, 'dock-narrow');
  await mark.click();
  await page.waitForFunction(() => !document.querySelector('.mg-part-over'));
  await mark.click();
  await page.waitForSelector('.mg-part-over[data-presence="shown"]');
  await page.keyboard.press('Escape');
  const escaped = await page.waitForFunction(() => !document.querySelector('.mg-part-over'), null, { timeout: 3000 }).then(() => true, () => false);
  said(escaped, 'the same mark puts it away again, and so does Esc');

  // A view in it that is opened by the palette, or anything else, is shown.
  await page.evaluate(() => window.moonglassDemo.app.openView('notes'));
  const opened = await page.waitForFunction(() => document.querySelector('.mg-part-over[data-presence="shown"] [data-view="notes"]')?.contains(document.activeElement), null, { timeout: 3000 }).then(() => true, () => false);
  said(opened, 'a view that is in it, opened by anything, is shown over the middle with the keyboard in it');

  const again = await size(1440);
  said(again.strips === 0 && !again.over && again.main === wide.main, `wide again, the dock is as it was (${again.main} px, ${wide.main} before)`);
  // A fresh window has no earlier wide measurement. Use the same saved layout on both paths.
  const original = await page.evaluate(() => window.moonglassDemo.app.dock);
  const apply = async (dock) => {
    await page.evaluate((dock) => window.moonglassDemo.app.setDock(() => dock), dock);
    await viewOpened(page);
  };
  const large = structuredClone(original);
  large.root.second.sizing.secondPx = 860;
  await apply(large);
  for (const width of [1000, 700, 400]) {
    const resized = await size(width);
    const fresh = await browser.newPage({ viewport: { width, height: 860 } });
    await fresh.addInitScript((layout) => localStorage.setItem('moonglass-demo-layout-8', JSON.stringify(layout)), large);
    await fresh.goto(`${address}/?still&tier=full`);
    await fresh.waitForSelector('[data-group="main"]');
    await viewOpened(fresh);
    const opened = await state(fresh);
    said(JSON.stringify(opened) === JSON.stringify(resized) && (width === 400 ? opened.strips === 2 && opened.main > 250 : opened.main >= 359),
      `860 px panel at ${width} px, opened and resized alike (${opened.main} and ${resized.main} px, ${opened.strips} and ${resized.strips} strips)`);
    await fresh.close();
  }
  await size(700);
  await apply({ ...original, root: original.root.second.first });
  await apply(large);
  said((await state()).main >= 359, 'opening a panel at 700 px gives the middle its least');
  await size(1440);
  await apply(original);
  // A person's own drag of an edge is what the middle is to be: the least undoes none of it.
  await size(900);
  const edge = await page.locator('[data-split="s-drawer"] > .mg-edge').boundingBox();
  await page.mouse.move(edge.x + edge.width / 2, edge.y + 200);
  await page.mouse.down();
  await page.mouse.move(edge.x - 160, edge.y + 200, { steps: 6 });
  await viewOpened(page);
  const release = await state();
  await page.mouse.up();
  await viewOpened(page);
  const dragged = await state();
  said(dragged.main === release.main && dragged.main < 300 && dragged.strips === 0, `an edge dragged so that the middle is narrower than its least stays where it was let go (${dragged.main} px)`);
  const back = async (how, expected) => {
    const smaller = await size(860);
    await size(1440);
    const returned = await size(900);
    said(Math.abs(smaller.main - expected) <= 1 && Math.abs(returned.main - expected) <= 1,
      `${how} keeps ${expected} px when narrower and after widening (${smaller.main}, ${returned.main})`);
  };
  await back('Dragging', dragged.main);
  await page.locator('[data-split="s-drawer"] > .mg-edge').press('ArrowRight');
  await viewOpened(page);
  await back('The arrow', dragged.main + 16);
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'dock-middle': 0 }));
  const off = await size(760);
  said(off.strips === 0, 'with the least at 0 nothing is put away');
  await page.close();

  const video = await browser.newPage({ viewport: { width: 700, height: 800 } });
  video.on('pageerror', (error) => errors.push(error.message));
  await video.goto(`${address}/templates/?t=video-editor&keep=0`);
  const preview = video.locator('[data-group="viewer"]');
  await preview.waitFor();
  const layout = async (width) => {
    await video.setViewportSize({ width, height: 800 });
    await viewOpened(video);
    return { width: Math.round((await preview.boundingBox()).width), away: await video.locator('[data-group="away-s-viewer"]').count() };
  };
  const fresh = await layout(700);
  await layout(900);
  const divider = await video.locator('[data-split="s-viewer"] > .mg-edge').boundingBox();
  await video.mouse.move(divider.x + divider.width / 2, divider.y + 80);
  await video.mouse.down();
  await video.mouse.move(divider.x - 135, divider.y + 80, { steps: 6 });
  await video.mouse.up();
  for (const folded of [true, false]) {
    await video.evaluate((to) => window.moonglassTemplate.app.foldGroup('browser', to), folded);
    await video.waitForFunction((folded) => !document.documentElement.classList.contains('mg-folding')
      && document.querySelector('[data-group="browser"]').classList.contains('mg-group-folded') === folded, folded);
  }
  const pulled = await layout(700);
  said(!pulled.away && pulled.width < fresh.width, `after folding and reopening the other panel the pull still holds at 700 px (${pulled.width} px)`);
  await layout(900);
  await video.keyboard.press('Alt+0');
  await viewOpened(video);
  const reset = await layout(700);
  said(fresh.away === 1 && reset.away === fresh.away && reset.width === fresh.width,
    `after Reset at 900 px the preview at 700 px matches a fresh window (${reset.width} vs ${fresh.width} px, ${reset.away} vs ${fresh.away} strips)`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}
process.exit(end('narrow'));
