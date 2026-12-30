// The dock in a narrow window (moonglass-172, decision 0186), on the demo: the middle keeps its least at every width, the panels
// beside it giving way and then put away to a strip of their tabs' marks, the right one first; a mark, or opening a view
// that is in one, shows the panel over the middle, the keyboard in it, and the same press or Esc puts it away again; the
// middle is not moved by it; and the window wide again, the dock is as it was.
//
//   node test/narrow.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, viewOpened, waitForBadge } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';

const address = await ownPage();
const { said, end } = reporter();
const pictures = baselines('narrow', said);
const browser = await launch();

// What is opened while a panel is shown over the middle, the keyboard in a box of it (moonglass-409): it is seen and has
// the keyboard, whatever way it was opened by; and opened behind, the panel and the keyboard stay.
const WAYS = {
  palette: async (page, one) => {
    await page.keyboard.press('Control+k');
    await page.fill('.mg-palette-field', `Open view: ${one.title}`);
    await page.keyboard.press('Enter');
  },
  key: (page, one) => page.keyboard.press(one.key),
  menu: async (page, one) => {
    await page.keyboard.press('Alt+g');
    await page.locator('.mg-drawer-item', { hasText: one.title }).click();
  },
  rail: (page, one) => page.locator(`.mg-rail-button[aria-label="${one.title}"]`).click(),
};
const OPENED = [
  ['palette', { id: 'viewport', title: 'Body line' }],
  ['palette', { id: 'dealers', title: 'Dealers', closed: true }],
  ['key', { id: 'viewport', title: 'Body line', key: 'Alt+2' }],
  ['key', { id: 'dealers', title: 'Dealers', key: 'Alt+r', closed: true }],
  ['menu', { id: 'motion', title: 'Motion' }],
  ['menu', { id: 'effects', title: 'Effects', closed: true }],
  ['rail', { id: 'viewport', title: 'Body line' }],
  ['rail', { id: 'floor', title: 'Floor plan', closed: true }],
  ['palette', { id: 'resources', title: 'Resources' }],
  ['key', { id: 'resources', title: 'Resources', key: 'Alt+1' }],
  ['rail', { id: 'resources', title: 'Resources' }],
];

/** The demo at `width` with the right panel shown over the middle and the keyboard in the box its Notes are written in. */
async function withPanel(width, { query = 'tier=full', motion, close } = {}) {
  const page = await browser.newPage({ viewport: { width, height: 860 } });
  await page.goto(`${address}/?still&${query}`);
  await page.waitForSelector('[data-away]');
  await viewOpened(page);
  if (motion) await page.evaluate((motion) => window.moonglassDemo.app.setMotion(motion), motion);
  if (close) await page.evaluate((id) => {
    const app = window.moonglassDemo.app;
    if (app.dock.root && JSON.stringify(app.dock.root).includes(`"${id}"`)) app.closeTab(id);
  }, close);
  await viewOpened(page);
  await page.evaluate(() => window.moonglassDemo.app.openView('notes'));
  await page.waitForSelector('.mg-part-over[data-presence="shown"] [data-view="notes"]');
  await viewOpened(page);
  await page.locator('.mg-part-over [data-view="notes"] textarea').first().click();
  await page.evaluate(() => addEventListener('keydown', (event) => {
    if (event.key === 'z') window.typed = { view: event.target.closest?.('[data-view]')?.dataset.view ?? null, over: Boolean(event.target.closest?.('.mg-part-over')) };
  }, true));
  return page;
}

/** A letter typed at once lands in `id` or in no view; then `id` is what is seen in its middle, and has the keyboard. */
async function thereAt(page, id, how) {
  const gone = await page.waitForFunction(() => window.moonglassDemo.app.shownAway === null || window.moonglassDemo.app.away.has('resources') && document.querySelector('.mg-part-over:not([data-presence="leaving"], [hidden]) [data-view="resources"]'), null, { timeout: 2000 }).then(() => true, () => false);
  await page.keyboard.press('z');
  const typed = await page.evaluate(() => window.typed ?? null);
  const seen = await page.waitForFunction((id) => {
    const view = document.querySelector(`[data-view="${id}"]`);
    const box = view?.getBoundingClientRect();
    return box?.width > 0 && view.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)) && view.contains(document.activeElement);
  }, id, { timeout: 2000 }).then(() => true, () => false);
  const at = await page.evaluate(() => document.activeElement?.closest('[data-view]')?.dataset.view ?? document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.tagName);
  said(gone && seen && (typed === null || typed.view === null || typed.view === id), `${how} ${id} is seen and has the keyboard (the keyboard in ${at}, a letter at once in ${typed?.view ?? 'nothing'})`);
}

async function openedOverAPanel() {
  for (const width of [390, 760]) {
    for (const [name, look] of [['full', {}], ['flat', { query: 'tier=flat' }], ['motion off', { motion: 'off' }]]) {
      // Every way at full; at the other two, one of each kind of keyboard to be handed on.
      for (const [way, one] of name === 'full' ? OPENED : [OPENED[0], OPENED[3], OPENED[8]]) {
        const page = await withPanel(width, { ...look, close: one.closed ? one.id : undefined });
        await WAYS[way](page, one);
        await thereAt(page, one.id, `at ${width} px, ${name}, ${one.closed ? 'closed ' : ''}by the ${way}:`);
        await page.close();
      }
    }

    // Places, gone to from the panel, and Back: in tabs and in place.
    for (const mode of ['tabs', 'in-place']) {
      const page = await withPanel(width, { query: mode === 'in-place' ? 'tier=full&inplace' : 'tier=full' });
      const link = () => page.evaluate(() => {
        const made = document.createElement('button');
        made.id = 'to-dealers';
        made.textContent = 'To the dealers';
        made.style.cssText = 'position: relative; z-index: 100';
        made.onclick = () => window.moonglassDemo.app.places.go(window.dealersAt ?? '/dealers');
        document.querySelector('.mg-part-over [data-view="notes"]').prepend(made);
      });
      await link();
      await page.click('#to-dealers');
      await thereAt(page, 'dealers', `at ${width} px, ${mode}, a link in the panel:`);
      await page.evaluate(() => window.moonglassDemo.app.places.go('/dealers/oslo', 'here'));
      await viewOpened(page);
      await page.evaluate(() => window.moonglassDemo.app.openView('notes'));
      await page.waitForSelector('.mg-part-over[data-presence="shown"] [data-view="notes"]');
      await viewOpened(page);
      await page.locator('.mg-part-over [data-view="notes"] textarea').first().click();
      await page.goBack();
      const back = await page.waitForFunction(() => {
        const view = document.querySelector('[data-view="dealers"]');
        const box = view?.getBoundingClientRect();
        return window.moonglassDemo.app.shownAway === null && box?.width > 0 && view.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)) && view.contains(document.activeElement);
      }, null, { timeout: 3000 }).then(() => true, () => false);
      said(back, `at ${width} px, ${mode}, Back with the panel over the middle shows the page and gives it the keyboard`);
      await page.close();
    }

    // Opened behind while somebody writes in the panel.
    const page = await withPanel(width);
    const box = page.locator('.mg-part-over [data-view="notes"] textarea').first();
    const was = await box.inputValue();
    await page.evaluate(() => setTimeout(() => window.moonglassDemo.app.openView('floor', { behind: true }), 100));
    await page.keyboard.type('written without a pause', { delay: 20 });
    await viewOpened(page);
    const held = await page.evaluate(() => ({
      over: Boolean(document.querySelector('.mg-part-over[data-presence="shown"] [data-view="notes"]')),
      opened: document.querySelector('[data-group="main"] .mg-view:not([hidden])')?.dataset.view ?? window.moonglassDemo.app.dock.root,
    }));
    const now = await box.inputValue().catch(() => '');
    said(held.over && held.opened === 'floor' && now === `${was}written without a pause`, `at ${width} px, a view opened behind leaves the panel, the keyboard and every letter typed (${JSON.stringify(now)}, ${held.opened} chosen)`);
    await page.close();
  }

  const wide = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  await wide.goto(`${address}/?still&tier=full`);
  await viewOpened(wide);
  await wide.locator('[data-view="notes"]').count() || await wide.evaluate(() => window.moonglassDemo.app.openView('notes'));
  await viewOpened(wide);
  await wide.evaluate(() => window.moonglassDemo.app.openView('notes'));
  await viewOpened(wide);
  await wide.locator('[data-view="notes"] textarea').first().click();
  await wide.evaluate(() => window.moonglassDemo.app.openView('floor', { behind: true }));
  await viewOpened(wide);
  said(await wide.evaluate(() => Boolean(document.activeElement?.closest('[data-view="notes"]')) && Boolean(document.querySelector('[data-view="floor"]'))), 'in a wide window a view opened behind is opened and takes no keyboard');
  // In the very group that is written in, it is a tab and not chosen.
  await wide.locator('[data-view="notes"] textarea').first().click();
  await wide.evaluate(() => window.moonglassDemo.app.openView('inspector', { behind: true }));
  await viewOpened(wide);
  const beside = await wide.evaluate(() => ({ keyboard: document.activeElement?.closest('[data-view]')?.dataset.view ?? null, inspector: document.querySelector('[data-view="inspector"]')?.hidden }));
  said(beside.keyboard === 'notes' && beside.inspector === true, `opened behind in the group somebody writes in, a view is a tab there, and the box and its keyboard stay (${JSON.stringify(beside)})`);
  await wide.close();
}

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

  await openedOverAPanel();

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
      // A panel put away and kept, hidden, at rest or in its shut drawer, is not on the screen (decisions 0220 and 0221).
      const of = (id) => { const box = document.querySelector(`[data-group="${id}"]:not(.mg-resting > *)`)?.getBoundingClientRect(); return box ? Math.round(box.width) : null; };
      return { main: of('main'), left: of('side'), strips: document.querySelectorAll('[data-away]').length, over: document.querySelector('.mg-part-over:not([data-presence="leaving"], [hidden])') !== null, out: [...document.querySelectorAll('[data-group]')].some((one) => one.getBoundingClientRect().right > dock.right + 1) };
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
  await page.waitForFunction(() => !document.querySelector('.mg-part-over:not([hidden])'));
  await mark.click();
  await page.waitForSelector('.mg-part-over[data-presence="shown"]');
  await page.keyboard.press('Escape');
  const escaped = await page.waitForFunction(() => !document.querySelector('.mg-part-over:not([hidden])'), null, { timeout: 3000 }).then(() => true, () => false);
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
