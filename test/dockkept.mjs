// A panel that stays is kept as it is, wherever it comes to stand (moonglass-407, decision 0218), on a page of its own with a
// dock of three groups: beside the one with the keyboard a view opens in a group of its own on each side, closes, is folded
// and unfolded and dragged into another new group, and an edge is moved. The panel stays the same elements, with the
// keyboard, the caret, the marked words and every scroll, its page in a frame loaded once and its view's count; no letter
// typed meanwhile is lost; undo goes on in a panel only resized. The same with the main viewport under the panels, and
// with `moveBefore` taken away, but for the frame. On the served demo, starter and templates the dock's elements stand in
// each other as the dock says. It needs `./build`; the last part needs `./serve`.
//
// What is folded, or put away in a narrow window, stays drawn and hidden (moonglass-414, decision 0220): by each way of
// hiding it and showing it again its words, caret, scrolls, page and count are as they were, and no key reaches it. With
// `--measure` it says what hidden panels cost instead, and with `--pictures` writes a picture of what is kept, before and after.
//
//   node test/dockkept.mjs [address] [--measure | --pictures]  the address defaults to http://127.0.0.1:7791

import { build } from 'esbuild';
import { mkdirSync, readFileSync } from 'node:fs';
import { framesAsked, launch, reporter, viewOpened } from '../src/check/browser.mjs';
import { undoCases } from './dockkeptundo.mjs';
import { ownPage } from './ownpage.mjs';

const address = await ownPage();
const { said, end } = reporter();
const browser = await launch();
const fixture = await build({ entryPoints: ['test/dockkeptcase.tsx'], bundle: true, write: false, jsx: 'automatic', jsxImportSource: 'preact' });
const errors = [];
const SIDES = ['left', 'right', 'top', 'bottom'];
const STYLE = `.case{position:fixed;inset:0;display:flex}.case #text,.case #marks,.case #list{display:block;box-sizing:border-box;width:100%;height:100px;overflow:auto}
  .case iframe{height:50px}.case .box{padding-bottom:900px}`;

async function open({ width = 1280, tier = 'full', motion = 'eased', main, third, move = true, caught = errors } = {}) {
  const page = await browser.newPage({ viewport: { width, height: 800 } });
  page.setDefaultTimeout(5000);
  page.on('pageerror', (error) => caught.push(error.message));
  if (!move) await page.addInitScript(() => delete Element.prototype.moveBefore);
  await page.goto('about:blank');
  if (!move) await page.evaluate(() => delete Element.prototype.moveBefore);
  await page.setContent(`<!doctype html><html data-theme="grid-iron" data-tier="${tier}" data-motion="${motion}"><body></body></html>`);
  await page.addStyleTag({ path: 'dist/demo.css' });
  await page.addStyleTag({ content: STYLE });
  await page.addScriptTag({ content: fixture.outputFiles[0].text });
  await page.evaluate(([main, third]) => window.start(main ?? undefined, third ?? undefined), [main, third]);
  await page.waitForFunction(() => window.loads === 1);
  return page;
}

const settle = (page) => viewOpened(page);

/** Puts the keyboard in the text or the box of marks, with a caret, marked words and every scroll away from the start. */
async function ready(page, inside) {
  // Pressed by script: where the box lies under the panels, a pointer need not reach every part of it.
  await page.evaluate(() => document.querySelector('.case #count').click());
  await settle(page);
  await page.evaluate((inside) => {
    const at = (id) => document.querySelector(`.case #${id}`);
    const [text, marks, list] = [at('text'), at('marks'), at('list')];
    const view = text.closest('.mg-view');
    (inside === 'text' ? text : marks).focus({ preventScroll: true });
    if (inside === 'text') text.setSelectionRange(700, 706);
    else getSelection().setBaseAndExtent(marks.children[100].firstChild, 0, marks.children[100].firstChild, 3);
    text.scrollTop = 300;
    marks.scrollTop = 1900;
    list.scrollTop = 500;
    view.scrollTop = 30;
    window.kept = { group: view.closest('.mg-group'), view, text, marks, list, frame: at('page') };
  }, inside);
  await settle(page);
}

const state = (page) =>
  page.evaluate(() => {
    const { group, view, text, marks, list, frame } = window.kept;
    const all = [...document.querySelectorAll('.case .mg-group')];
    return {
      same: group === document.querySelector('.case #text')?.closest('.mg-group') && [view, text, marks, list, frame].every((one) => one.isConnected),
      keyboard: document.activeElement?.id || document.activeElement?.tagName,
      caret: `${text.selectionStart}-${text.selectionEnd}`,
      marked: String(getSelection()),
      scroll: [text, marks, list, view].map((one) => Math.round(one.scrollTop)).join(' '),
      loads: window.loads,
      count: document.querySelector('.case #count')?.textContent,
      stray: all.filter((one) => !one.querySelector(':scope > .mg-body, :scope > .mg-fold-strip')).length,
    };
  });

/** Does each thing beside the box's panel, and says which of what it held changed. */
async function beside(page, inside, { frame = true } = {}) {
  await ready(page, inside);
  const before = await state(page);
  const wrong = [];
  const did = async (what, act, ...args) => {
    await page.evaluate(([act, args]) => window.act[act](...args), [act, args]);
    await settle(page);
    const after = await state(page);
    for (const key of Object.keys(before)) {
      if (key === 'loads' && !frame) continue;
      if (after[key] !== before[key] && !wrong.some((one) => one.startsWith(`${key} `))) wrong.push(`${key} ${before[key]} → ${after[key]} (${what})`);
    }
  };
  for (const side of SIDES) {
    await did(`opened ${side}`, 'open', side);
    await did(`folded ${side}`, 'fold', true);
    await did(`unfolded ${side}`, 'fold', false);
    await did(`dragged from ${side}`, 'drag', side === 'left' ? 'bottom' : 'left', 'three');
    await did(`closed ${side}`, 'close');
  }
  await did('an edge moved', 'edge', 360);
  await did('an edge moved back', 'edge', 320);
  await did('opened as a tab elsewhere', 'join');
  await did('closed there', 'close');
  return wrong;
}

/** Types on and on while a view opens in a group of its own and closes; whether every letter is where it was typed. */
async function typing(page, how) {
  await ready(page, 'text');
  const start = await page.evaluate((how) => {
    const { app } = window.made();
    const text = window.kept.text;
    text.setSelectionRange(700, 700);
    if (how === 'command' && !app.commands.has('case.beside')) app.commands.add({ id: 'case.beside', name: 'Beside', run: () => window.act.open('right') });
    // Once beside and closed, `toggleView` puts it back in a group of its own, asking for no keyboard.
    if (how === 'toggle') { window.act.open('left'); window.act.close(); }
    return text.value;
  }, how);
  await settle(page);
  for (let turn = 0; turn < 10; turn++) {
    await page.evaluate((how) => {
      const { app } = window.made();
      setTimeout(() => (how === 'command' ? app.run('case.beside') : app.toggleView('extra')), 20);
      setTimeout(() => (how === 'command' ? window.act.close() : app.toggleView('extra')), 70);
    }, how);
    await page.keyboard.type('abcdefghij', { delay: 10 });
    await page.waitForTimeout(40);
  }
  const value = await page.evaluate(() => window.kept.text.value);
  const whole = value === start.slice(0, 700) + 'abcdefghij'.repeat(10) + start.slice(700);
  return { whole, typed: value.length - start.length };
}

const NARROW = { width: 390, height: 800 };
const WIDE_PAGE = { width: 1280, height: 800 };
// A panel's slide as it folds and unfolds, and a drawer's, are over before anything is read.
const still = async (page) => {
  await page.waitForTimeout(350);
  await page.waitForFunction(() => !document.documentElement.classList.contains('mg-folding'));
  await viewOpened(page);
};
const present = (page, selector) => page.evaluate((selector) => Boolean(document.querySelector(selector)), selector);
const mark = (page) => page.locator('.case [data-away] .mg-fold-tab[aria-label="Box"]').click();
/** The panel's mark reached by the keyboard and pressed with Enter. */
const markKey = async (page) => {
  await page.locator('.case [data-away] .mg-fold-tab[aria-label="Box"]').focus();
  await page.keyboard.press('Enter');
};
const call = (page, act, ...args) => page.evaluate(([act, args]) => window.act[act](...args), [act, args]);
const app = (page, name, ...args) => page.evaluate(([name, args]) => void window.made().app[name](...args), [name, args]);

// Each way the box's panel goes out of sight, and comes back.
const AWAY = {
  'folded and unfolded': { undo: true, from: 1280, hide: (page) => app(page, 'foldGroup', 'one', true), show: (page) => app(page, 'foldGroup', 'one', false) },
  'put away by its mark': { undo: true, from: 390, hide: mark, show: mark },
  'put away by Esc': { undo: true, from: 390, hide: (page) => page.keyboard.press('Escape'), show: mark },
  'put away by opening in the middle': { undo: true, from: 390, hide: (page) => app(page, 'openView', 'mid'), show: (page) => app(page, 'openView', 'box') },
  'put away by its mark’s key': { undo: true, from: 390, hide: markKey, show: markKey },
  'the window narrowed and widened': { from: 1280, hide: (page) => page.setViewportSize(NARROW), show: (page) => page.setViewportSize(WIDE_PAGE) },
  'the window narrowed, shown over the middle, widened': { from: 1280, hide: (page) => page.setViewportSize(NARROW), show: (page) => app(page, 'openView', 'box') },
  'folded, then narrowed and widened': {
    from: 1280,
    hide: async (page) => {
      await app(page, 'foldGroup', 'one', true);
      await still(page);
      await page.setViewportSize(NARROW);
      await still(page);
      await page.setViewportSize(WIDE_PAGE);
    },
    show: (page) => app(page, 'foldGroup', 'one', false),
  },
};

const held = (page) =>
  page.evaluate(() => {
    const { view, text, marks, list, frame } = window.kept;
    const found = document.querySelector('.case #text');
    return {
      same: found === text && [view, text, marks, list, frame].every((one) => one.isConnected),
      words: found ? found.value.slice(690, 730) : 'gone',
      caret: found ? `${found.selectionStart}-${found.selectionEnd}` : 'gone',
      scroll: found ? ['text', 'marks', 'list'].map((id) => Math.round(document.querySelector(`.case #${id}`).scrollTop)).join(' ') : 'gone',
      view: found ? Math.round(found.closest('.mg-view').scrollTop) : 'gone',
      loads: window.loads,
      count: document.querySelector('.case #count')?.textContent ?? 'gone',
    };
  });

/** Whether nothing of the box can be seen or reached: no box, no keyboard by Tab, F6, `focusView` or a letter. */
async function outOfReach(page) {
  const wrong = [];
  const at = () =>
    page.evaluate(() => {
      const on = document.activeElement;
      return Boolean(on && on !== document.body && on.closest('.case [data-view="box"]'));
    });
  if (await page.evaluate(() => (window.kept.text.isConnected ? window.kept.text.getClientRects().length > 0 : false))) wrong.push('it is in sight');
  if (await at()) wrong.push('it has the keyboard');
  const was = await page.evaluate(() => window.kept.text.value);
  for (let n = 0; n < 16; n++) {
    await page.keyboard.press('Tab');
    if (await at()) { wrong.push('Tab reaches it'); break; }
  }
  for (let n = 0; n < 6; n++) {
    await app(page, 'focusPane', 1);
    if (await at()) { wrong.push('F6 reaches it'); break; }
  }
  await page.evaluate(() => (document.activeElement?.blur(), window.made().app.focusView('box')));
  await still(page);
  if (await at()) wrong.push('focusView reaches it');
  await page.keyboard.press('q');
  if ((await page.evaluate(() => window.kept.text.value)) !== was) wrong.push('a letter lands in it');
  return wrong;
}

/** Writes in the box, takes it out of sight by `way` and brings it back; what of it changed. */
async function roundTrip(name, way, { move = true, tier = 'full', motion = 'eased', main } = {}) {
  const page = await open({ move, tier, motion, main });
  try {
    if (way.from === 390) {
      await page.setViewportSize(NARROW);
      await page.waitForSelector('.case [data-away]');
      await app(page, 'openView', 'box');
      await page.waitForSelector('.case .mg-part-over[data-presence="shown"] #text');
      await still(page);
      await page.evaluate(() => (window.loads = 1));
    }
    await ready(page, 'text');
    await page.evaluate(() => window.kept.text.setSelectionRange(700, 700));
    await page.keyboard.type('half a sentence');
    await page.evaluate(() => (window.kept.text.scrollTop = 300));
    await settle(page);
    const before = await held(page);
    await way.hide(page);
    await still(page);
    const out = await outOfReach(page);
    said(!out.length, `${name}: what is hidden takes no keyboard and shows nothing${out.length ? ` (${out.join(', ')})` : ''}`);
    await way.show(page);
    await page.waitForFunction(() => document.querySelector('.case #text')?.getClientRects().length > 0, null, { timeout: 3000 }).catch(() => {});
    await still(page);
    const after = await held(page);
    // Without moveBefore a frame that changes its place in the page is loaded again.
    const keys = Object.keys(before).filter((key) => move || key !== 'loads');
    const wrong = keys.filter((key) => after[key] !== before[key]).map((key) => `${key} ${before[key]} → ${after[key]}`);
    said(!wrong.length, `${name}: the words, the caret, the scrolls, the page in the frame and the count are as they were${wrong.length ? ` (${wrong.join('; ')})` : ''}`);
    if (!wrong.some((one) => one.startsWith('words') || one.startsWith('same'))) {
      await page.evaluate(() => (window.kept.text.focus({ preventScroll: true }), window.kept.text.setSelectionRange(715, 715)));
      await page.keyboard.type(' more');
      const value = await page.evaluate(() => window.kept.text.value.slice(700, 720));
      said(value === 'half a sentence more', `${name}: it is written on (${JSON.stringify(value)})`);
      for (let n = 0; n < 6; n++) await page.keyboard.press('Control+z');
      const undone = await page.evaluate(() => !window.kept.text.value.includes('half'));
      // Where the panel is not moved, the browser's undo goes on (decision 0221).
      if (way.undo) said(undone, `${name}: Ctrl+Z takes back what was written before it was hidden`);
      else console.log(`      undo of what was written before, ${name}: ${undone ? 'goes on' : 'is lost'}`);
    }
  } catch (error) {
    said(false, `${name}: ${error.message.split('\n')[0]}`);
  }
  await page.close();
}

async function hidden() {
  for (const [name, way] of Object.entries(AWAY)) await roundTrip(name, way);
  for (const [how, options] of [['with motion off', { motion: 'calm' }], ['flat', { tier: 'flat' }], ['without moveBefore', { move: false }], ['with the main viewport under the panels', { main: 'mid' }]]) {
    for (const name of ['folded and unfolded', 'put away by its mark', 'the window narrowed and widened']) await roundTrip(`${how}, ${name}`, AWAY[name], options);
  }

  // Nothing is built before it is seen; from then on it is kept until it is closed or taken down by the app.
  for (const [how, size, folded] of [['folded from the start', WIDE_PAGE, true], ['put away from the start', NARROW, false]]) {
    const page = await browser.newPage({ viewport: size });
    page.setDefaultTimeout(5000);
    page.on('pageerror', (error) => errors.push(error.message));
    await page.setContent('<!doctype html><html data-theme="grid-iron" data-tier="full"><body></body></html>');
    await page.addStyleTag({ path: 'dist/demo.css' });
    await page.addStyleTag({ content: STYLE });
    await page.addScriptTag({ content: fixture.outputFiles[0].text });
    await page.evaluate((folded) => window.start(undefined, undefined, undefined, folded), folded);
    await still(page);
    const [show, hide] = folded ? [() => app(page, 'foldGroup', 'one', false), () => app(page, 'foldGroup', 'one', true)] : [() => mark(page), () => mark(page)];
    const first = await present(page, '.case #text');
    await show();
    await still(page);
    const shown = await present(page, '.case #text');
    await hide();
    await still(page);
    const after = await present(page, '.case #text');
    said(!first && shown && after, `${how}: a view is built as it is first shown, and kept from then on (${first}, ${shown}, ${after})`);
    await app(page, 'closeTab', 'box');
    await still(page);
    said(!(await present(page, '.case #text')), `${how}: closed while hidden, it is taken down at once`);
    await page.close();
  }

  for (const [name, way] of [['folded', AWAY['folded and unfolded']], ['put away', AWAY['the window narrowed and widened']]]) {
    const page = await open();
    for (const view of ['drops', 'surf', 'talk']) await call(page, 'tab', view);
    for (const view of ['drops', 'talk', 'surf', 'box']) {
      await app(page, 'openView', view);
      await still(page);
    }
    await app(page, 'openView', 'surf');
    await still(page);
    await way.hide(page);
    await still(page);
    const drawn = await page.evaluate(() => window.surf.drawn);
    for (let n = 0; n < 5; n++) await page.evaluate(() => window.made().app.frames.invalidate());
    await page.waitForTimeout(3200);
    const found = await page.evaluate(() => ({ ...window.surf, read: window.read.length, drops: Boolean(document.querySelector('.case [data-view="drops"]')), surface: Boolean(document.querySelector('.case [data-view="surf"] .mg-surface')) }));
    said(found.surface && !found.shown && found.drawn === drawn && found.gone === 0, `${name}: a surface is kept, told it is hidden and draws nothing (${JSON.stringify(found)})`);
    said(!found.drops, `${name}: a view the app has taken down (\`putAway: 'down'\`) is taken down`);
    said(found.read === 0, `${name}: no message is counted as read in it`);
    await way.show(page);
    await app(page, 'openView', 'talk');
    await page.waitForFunction(() => window.read.length === 3, null, { timeout: 8000 }).catch(() => {});
    said((await page.evaluate(() => window.read.length)) === 3, `${name}: and shown again its messages are read`);
    await page.evaluate(() => window.made().app.views);
    await way.hide(page);
    await still(page);
    await page.evaluate(() => window.made().app.setDock((was) => ({ ...was, root: JSON.parse(JSON.stringify(was.root).replace('"surf",', '').replace(',"surf"', '')) })));
    await still(page);
    said(await page.evaluate(() => window.surf.gone === 1 && !document.querySelector('.case [data-view="surf"]')), `${name}: a view that leaves the dock while hidden is taken down at once`);
    await page.close();
  }

  // A layout kept by the version before (folded said in it), and Reset the layout.
  {
    const page = await open();
    await ready(page, 'text');
    await page.evaluate(() => window.made().app.setDock((was) => ({ ...JSON.parse(JSON.stringify(was)), root: JSON.parse(JSON.stringify(was.root).replace('"id":"one",', '"id":"one","folded":true,')) })));
    await still(page);
    const folded = await present(page, '.case [data-group="one"] .mg-fold-strip');
    await call(page, 'reset');
    await still(page);
    const state = await held(page);
    said(folded && state.same && state.count === '1', `a kept layout that says folded folds it, and Reset the layout unfolds it with what it held (${JSON.stringify(state)})`);
    await page.close();
  }

  // Two docks on a page, each with a panel of the same id put away.
  {
    const page = await open();
    await page.evaluate(() => ((window.other = window.second()), void (window.other.root.style.top = '50%')));
    await still(page);
    await page.setViewportSize(NARROW);
    await still(page);
    await page.evaluate(() => window.other.app.openView('box'));
    await still(page);
    await page.evaluate(() => window.made().app.openView('box'));
    await still(page);
    await page.evaluate(() => window.other.app.showAway(null));
    await still(page);
    const found = await page.evaluate(() => [...document.querySelectorAll('.mg-workbench')].map((dock) => [dock.querySelectorAll('[data-view="box"]').length, Boolean(dock.querySelector('.mg-part-over:not([hidden]) #text'))]));
    said(JSON.stringify(found) === '[[1,true],[1,false]]', `two docks on a page keep their own panels (${JSON.stringify(found)})`);
    await page.close();
  }

  // The starter and the templates, every panel folded and unfolded, wide and narrow.
  const templates = ['video-editor', 'image-editor', 'spreadsheet', 'content-editor', 'simulation', 'messaging'];
  for (const path of ['starter/', ...templates.map((id) => `templates/?t=${id}&keep=0`)]) {
    for (const size of [{ width: 1280, height: 800 }, NARROW]) {
      const page = await browser.newPage({ viewport: size });
      const thrown = [];
      page.on('pageerror', (error) => (thrown.push(error.message), errors.push(error.message)));
      await page.goto(`${address}/${path}${path.includes('?') ? '&' : '?'}still&tier=flat`);
      await page.waitForSelector('.mg-workbench .mg-group', { state: 'attached' });
      await viewOpened(page);
      // Every view in a panel that may be folded is marked, folded by the panel's command and unfolded by its mark.
      const lost = [];
      let folds = 0;
      const ids = await page.evaluate(() => [...document.querySelectorAll('.mg-workbench section.mg-group[data-group]:not([data-away])')].map((one) => one.dataset.group));
      for (const id of ids) {
        const views = await page.evaluate((id) => {
          const all = [...document.querySelectorAll(`.mg-workbench [data-group="${id}"] > .mg-body > .mg-view`)];
          for (const one of all) one.dataset.marked = id;
          return all.length;
        }, id);
        // A group that stays is not folded, and is passed by.
        await page.evaluate((id) => window.moonglassDemo.app.foldGroup(id, true), id);
        await viewOpened(page);
        if (!(await present(page, `.mg-workbench [data-group="${id}"] > .mg-fold-strip`))) continue;
        folds++;
        await page.locator(`.mg-workbench [data-group="${id}"] .mg-fold-tab`).first().click();
        await viewOpened(page);
        const kept = await page.evaluate((id) => document.querySelectorAll(`[data-marked="${id}"]`).length, id);
        if (kept !== views) lost.push(`${id} ${views} → ${kept}`);
      }
      if (size.width === 390) {
        const marks = page.locator('.mg-workbench [data-away] .mg-fold-tab');
        for (let n = 0; n < (await marks.count()); n++) {
          await marks.nth(n).click();
          await page.waitForSelector('.mg-part-over[data-presence="shown"]');
          await viewOpened(page);
          await page.evaluate(() => document.querySelectorAll('.mg-part-over .mg-view').forEach((one) => (one.dataset.over = '1')));
          const views = await page.evaluate(() => document.querySelectorAll('.mg-part-over .mg-view').length);
          await marks.nth(n).click();
          await page.waitForSelector('.mg-part-over', { state: 'hidden' });
          const kept = await page.evaluate(() => document.querySelectorAll('.mg-workbench [data-over]').length);
          if (kept < views) lost.push(`a panel put away ${views} → ${kept}`);
          await page.evaluate(() => document.querySelectorAll('[data-over]').forEach((one) => delete one.dataset.over));
        }
      }
      said(!lost.length && !thrown.length, `${path} at ${size.width} px: ${folds} panels folded and unfolded and those put away shown and put away keep their views${lost.length ? ` (${lost.join('; ')})` : ''}${thrown.length ? ` (${thrown[0]})` : ''}`);
      await page.close();
    }
  }
}

/** A page with a dock at `width`, its view `view` as a tab of the first group and shown, over the middle where narrow. */
async function showing(view, { width = 1280, motion = 'eased', caught } = {}) {
  const page = await open({ motion, ...(caught ? { caught } : {}) });
  if (view !== 'box') await call(page, 'tab', view);
  await still(page);
  if (width !== 1280) {
    await page.setViewportSize(NARROW);
    await page.waitForSelector('.case [data-away]');
  }
  await app(page, 'openView', view);
  await still(page);
  return page;
}

/** A dock taken off the page while a panel is shown over the middle, on its way out or shut. */
async function takenOff() {
  for (const [when, two] of [['open', false], ['on its way out', false], ['shut', false], ['open', true], ['on its way out', true], ['shut', true]]) {
    const thrown = [];
    const page = await showing('surf', { width: 390, caught: thrown });
    if (two) {
      await page.evaluate(() => ((window.other = window.second()), void (window.other.root.style.top = '50%')));
      await still(page);
    }
    if (when === 'shut') {
      await app(page, 'showAway', null);
      await still(page);
    }
    const failed = await page.evaluate(async (leaving) => {
      const one = window.made();
      if (leaving) {
        one.app.showAway(null);
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      }
      try {
        window.off(one);
        return '';
      } catch (error) {
        return error.message;
      }
    }, when === 'on its way out');
    await page.waitForTimeout(700);
    const found = await page.evaluate(() => {
      const root = window.made().root;
      return { left: root.childElementCount, groups: root.querySelectorAll('.mg-group').length, disposed: window.surf.gone, mounted: window.surf.mounted };
    });
    let other = true;
    if (two) {
      await page.evaluate(() => window.other.app.openView('box'));
      await still(page);
      other = await present(page, '.mg-part-over #text');
    }
    said(!failed && !thrown.length && found.left === 0 && found.groups === 0 && found.disposed === 1 && found.mounted === 1 && other, `a dock taken off the page with a panel over the middle ${when}${two ? ', a second dock beside it going on' : ''}: no error, nothing left, its surface disposed once (${JSON.stringify(found)}${failed ? `; ${failed}` : ''}${thrown.length ? `; ${thrown[0]}` : ''})`);
    await page.close();
  }
}

/** A view the app has taken down keeps its place, by each way of hiding it. */
async function downKeeps() {
  const places = (page) => page.evaluate(() => [document.querySelector('.case [data-view="deep"]'), document.querySelector('.case #own')].map((one) => (one ? Math.round(one.scrollTop) : 'gone')).join(' '));
  for (const name of ['folded and unfolded', 'put away by its mark', 'put away by opening in the middle', 'the window narrowed and widened']) {
    const way = AWAY[name];
    const narrow = way.from === 390;
    const page = await showing('deep', { width: way.from });
    const hide = narrow && name === 'put away by its mark' ? () => page.locator('.case [data-away] .mg-fold-tab[aria-label="deep"]').click() : () => (name.includes('opening') ? app(page, 'openView', 'mid') : way.hide(page));
    const show = narrow ? () => app(page, 'openView', 'deep') : () => (name.includes('narrowed') ? way.show(page) : app(page, 'foldGroup', 'one', false));
    await page.evaluate(() => [document.querySelector('.case [data-view="deep"]'), document.querySelector('.case #own')].forEach((one) => (one.scrollTop = 300)));
    await still(page);
    const before = await places(page);
    await hide();
    await still(page);
    const down = await page.evaluate(() => !document.querySelector('.case #own')?.getClientRects().length);
    await show();
    await still(page);
    const after = await places(page);
    said(down && before === '300 300' && after === before, `a view taken down, ${name}: it stands where it was, itself and its kept box (${before} → ${after})`);
    await page.close();
  }
}

/** Reads `of` after each frame is painted, for `ms`. */
const everyFrame = (page, ms, of) =>
  page.evaluate(
    ([ms, of]) =>
      new Promise((done) => {
        const read = new Function(`return (${of})()`);
        const found = [];
        const until = performance.now() + ms;
        const frame = () =>
          requestAnimationFrame(() =>
            setTimeout(() => {
              found.push(read());
              if (performance.now() < until) frame();
              else done(found);
            }),
          );
        frame();
      }),
    [ms, String(of)],
  );

const PUT = {
  folded: { width: 1280, hide: (page) => app(page, 'foldGroup', 'one', true), show: (page) => app(page, 'foldGroup', 'one', false) },
  'put away': { width: 390, hide: (page) => app(page, 'showAway', null), show: (page, view) => app(page, 'openView', view) },
};

/** What somebody does while the panel is still sliding stays: nothing put back late takes the place from them. */
async function nobodyMoved() {
  const acts = {
    'the wheel turned': {
      id: 'list',
      was: 500,
      act: async (page) => {
        const at = await page.evaluate(() => {
          const box = document.querySelector('.case #list').getBoundingClientRect();
          return { x: Math.min(box.x + box.width / 2, innerWidth - 2), y: box.y + 20 };
        });
        await page.mouse.move(at.x, at.y);
        await page.mouse.wheel(0, 200);
      },
    },
    'letters written at the end': {
      id: 'text',
      was: 300,
      act: async (page) => {
        await page.evaluate(() => {
          const text = document.querySelector('.case #text');
          text.focus({ preventScroll: true });
          text.setSelectionRange(text.value.length, text.value.length);
        });
        await page.keyboard.type('yz');
      },
    },
  };
  for (const [how, way] of Object.entries(PUT)) {
    for (const motion of ['eased', 'calm']) {
      for (const [what, { id, was, act }] of Object.entries(acts)) {
        const page = await showing('box', { width: way.width, motion });
        await ready(page, 'text');
        await page.evaluate(() => (window.kept.text.scrollTop = 300));
        await settle(page);
        await way.hide(page);
        await still(page);
        await way.show(page, 'box');
        await page.waitForTimeout(100);
        await act(page);
        const then = await everyFrame(page, 700, `() => Math.round(document.querySelector('.case #${id}').scrollTop)`);
        const left = then.findIndex((one) => Math.abs(one - was) > 3);
        const back = left < 0 || then.slice(left).some((one) => Math.abs(one - was) <= 3);
        said(!back && Math.abs(then.at(-1) - was) > 10,`${how}, ${motion === 'calm' ? 'motion off' : 'sliding'}, ${what} 100 ms after: it stays (put back ${was}; after ${[...new Set(then)].join(' ')})`);
        await page.close();
      }
    }
  }
}

/** A panel hidden again before its slide is over keeps the places it was left with, not those read halfway. */
async function hiddenHalfway() {
  const page = await showing('box');
  await ready(page, 'text');
  const places = () => page.evaluate(() => [window.kept.text.scrollTop, document.querySelector('.case #list').scrollTop].map(Math.round).join(' '));
  await page.evaluate(() => ((window.kept.text.scrollTop = 300), (document.querySelector('.case #list').scrollTop = 500)));
  await settle(page);
  const before = await places();
  await app(page, 'foldGroup', 'one', true);
  await still(page);
  await app(page, 'foldGroup', 'one', false);
  await page.waitForTimeout(60);
  await app(page, 'foldGroup', 'one', true);
  await still(page);
  await app(page, 'foldGroup', 'one', false);
  await still(page);
  const after = await places();
  said(after === before, `folded again while still sliding open, then unfolded: the places are the ones it was left with (${before} → ${after})`);
  await page.close();
}

const LISTS = {
  messages: ['.mg-messages-list', '.mg-messages-line[data-key]'],
  logged: ['.mg-log-lines', '.mg-log-line[data-key]'],
  tailed: ['.mg-table', '.mg-table-rows > *'],
};

/** The kit's lists that keep their own place are left to it: at their end, or at what was read. */
async function ownPlaces() {
  for (const [view, [box, line]] of Object.entries(LISTS)) {
    const reading = `() => {
      const box = document.querySelector('.case [data-view="${view}"] ${box}');
      const top = box.getBoundingClientRect().top;
      const first = [...box.querySelectorAll('${line}')].map((one) => [one.textContent, Math.round(one.getBoundingClientRect().top - top)]).filter((one) => one[1] >= 40).sort((a, b) => a[1] - b[1])[0];
      return {
        seen: box.clientHeight > 0,
        sliding: box.closest('.mg-part')?.getAnimations().length > 0,
        end: Math.round(box.scrollHeight - box.clientHeight - box.scrollTop),
        first: first ? first.join(' @ ') : '',
      };
    }`;
    const now = (page) => page.evaluate((of) => new Function(`return (${of})()`)(), reading);
    for (const [how, way] of Object.entries(PUT)) {
      for (const motion of ['eased', 'calm']) {
        for (const up of [false, true]) {
          for (const come of [5, 0]) {
            const page = await showing(view, { width: way.width, motion });
            if (up) {
              await page.evaluate(([view, box]) => (document.querySelector(`.case [data-view="${view}"] ${box}`).scrollTop -= 400), [view, box]);
              await still(page);
            }
            const before = await now(page);
            await way.hide(page);
            await still(page);
            await page.evaluate(([view, come]) => window.push[view](come), [view, come]);
            await still(page);
            const frames = everyFrame(page, 900, reading);
            await way.show(page, view);
            const all = (await frames).filter((one) => one.seen);
            const rest = all.slice(all.findIndex((one) => !one.sliding));
            const holds = (one) => (up ? one.first === before.first : one.end <= 1);
            const wrong = rest.filter((one) => !holds(one));
            await page.evaluate((view) => window.push[view](1), view);
            await still(page);
            const next = await now(page);
            const name = `${view}, ${how}, ${motion === 'calm' ? 'motion off' : 'sliding'}, ${up ? 'read 400 px up' : 'at its end'}, ${come} lines come`;
            said(rest.length > 3 && !wrong.length && holds(next), `${name}: ${up ? 'what was read stands where it stood' : 'it stands at its end and follows'} (${up ? `${before.first} → ${[...new Set(wrong.map((one) => one.first))].join(' | ') || 'kept'}, then ${next.first}` : `from the end ${[...new Set(rest.map((one) => one.end))].join(' ')}, then ${next.end}`}; ${wrong.length} of ${rest.length} frames wrong)`);
            await page.close();
          }
        }
      }
    }
  }
}

/** What the page's renderer holds: its JS heap and elements after a collection, and its process's memory. */
async function memory(page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('HeapProfiler.collectGarbage');
  await cdp.send('HeapProfiler.collectGarbage');
  await cdp.send('Performance.enable');
  const metrics = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((one) => [one.name, one.value]));
  const all = await browser.newBrowserCDPSession();
  const pids = (await all.send('SystemInfo.getProcessInfo')).processInfo.filter((one) => one.type === 'renderer').map((one) => one.id);
  let kb = 0;
  for (const pid of pids) kb += Number(/VmRSS:\s+(\d+)/.exec(readFileSync(`/proc/${pid}/status`, 'utf8'))?.[1] ?? 0);
  await cdp.detach();
  await all.detach();
  return { heap: (metrics.JSHeapUsedSize / 1e6).toFixed(1), nodes: metrics.Nodes, documents: metrics.Documents, rss: Math.round(kb / 1024), task: metrics.TaskDuration };
}

/** The memory and the rest of hidden panels, kept and taken down (as before): for the card, not a check. */
async function measure() {
  for (const down of [true, false]) {
    const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
    await page.setContent('<!doctype html><html data-theme="grid-iron" data-tier="full"><body></body></html>');
    await page.addStyleTag({ path: 'dist/demo.css' });
    await page.addStyleTag({ content: STYLE });
    await page.addScriptTag({ content: fixture.outputFiles[0].text });
    await page.evaluate((down) => (window.tenApp = window.ten(down)), down);
    await page.waitForFunction(() => window.loads === 10);
    for (let n = 0; n < 10; n++) await page.evaluate((n) => window.tenApp.foldGroup(`p${n}`, true), n);
    await still(page);
    await page.waitForTimeout(1500);
    const before = await memory(page);
    const { asked } = await framesAsked(page, 5000);
    const after = await memory(page);
    console.log(`ten panels folded, ${down ? 'taken down (putAway: down)' : 'kept hidden'}: heap ${before.heap} MB, ${before.nodes} nodes, ${before.documents} documents, renderer ${before.rss} MB; at rest over 5 s ${asked} frames asked, ${((after.task - before.task) * 1000).toFixed(0)} ms of tasks`);
    await page.close();
  }
  for (const down of [true, false]) {
    const rounds = [];
    for (let round = 0; round < 3; round++) {
      const page = await browser.newPage({ viewport: NARROW });
      await page.goto(`${address}/?still&tier=full`);
      await page.waitForSelector('[data-away]');
      await viewOpened(page);
      if (down) await page.evaluate(() => window.moonglassDemo.app.views.list().forEach((view) => (view.putAway = 'down')));
      const count = await page.locator('[data-away] .mg-fold-tab').count();
      const openAll = async () => {
        const times = [];
        for (let n = 0; n < count; n++) {
          times.push(await page.evaluate(async (n) => {
            const start = performance.now();
            document.querySelectorAll('[data-away] .mg-fold-tab')[n].click();
            await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
            return performance.now() - start;
          }, n));
          await page.waitForTimeout(500);
        }
        await page.evaluate(() => window.moonglassDemo.app.showAway(null));
        await page.waitForTimeout(700);
        return times.reduce((sum, one) => sum + one, 0) / times.length;
      };
      const first = await openAll();
      const again = await openAll();
      rounds.push({ count, first, again, ...(await memory(page)) });
      await page.close();
    }
    const middle = (key) => rounds.map((one) => Number(one[key])).sort((a, b) => a - b)[1];
    console.log(`the demo at 390 px, ${down ? 'as before (taken down)' : 'kept'}: ${rounds[0].count} views opened; opening one first ${middle('first').toFixed(0)} ms, again ${middle('again').toFixed(0)} ms; put away: heap ${middle('heap')} MB, ${middle('nodes')} nodes, renderer ${middle('rss')} MB (median of 3)`);
  }
}

/** A message half written in a panel, something opened in the middle and the panel shown again, before and after: a picture. */
async function pictures() {
  const shots = [];
  for (const down of [true, false]) {
    const page = await browser.newPage({ viewport: { width: 390, height: 780 } });
    await page.goto(`${address}/?still&tier=full`);
    await page.waitForSelector('[data-away]');
    await viewOpened(page);
    const app = (name, id) => page.evaluate(([name, id]) => void window.moonglassDemo.app[name](id), [name, id]);
    // Taken down as it is put away is what every panel did before.
    if (down) await page.evaluate(() => (window.moonglassDemo.app.views.get('notes').putAway = 'down'));
    await app('openView', 'notes');
    await still(page);
    await page.locator('.mg-part-over [data-view="notes"] textarea').first().click();
    await page.keyboard.type('Half a message, before I look up the dealer');
    await app('openView', 'dealers');
    await still(page);
    await app('openView', 'notes');
    await still(page);
    shots.push((await page.screenshot()).toString('base64'));
    await page.close();
  }
  const page = await browser.newPage({ viewport: { width: 820, height: 820 } });
  const one = (title, shot) => `<figure style="margin:0"><figcaption style="font:600 16px sans-serif;padding:8px 0">${title}</figcaption><img width="390" src="data:image/png;base64,${shot}"></figure>`;
  await page.setContent(`<body style="margin:8px;display:flex;gap:24px;background:#fff;color:#000">${one('Before: the words are gone', shots[0])}${one('After: the words are there', shots[1])}</body>`);
  mkdirSync('test/out', { recursive: true });
  await page.screenshot({ path: 'test/out/dockkept-390.png' });
  await page.close();
}

if (process.argv.includes('--pictures')) {
  await pictures();
  await browser.close();
  process.exit(0);
}

if (process.argv.includes('--measure')) {
  await measure();
  await browser.close();
  process.exit(0);
}

try {
  const runs = [
    ['beside the other panels', {}],
    ['with the main viewport under the panels', { main: 'mid' }],
    ['with the box itself under the panels', { main: 'box' }],
    ['under, at 800 px', { main: 'mid', width: 800 }],
    ['under, flat', { main: 'mid', tier: 'flat' }],
    ['under, with motion off', { main: 'mid', motion: 'calm' }],
  ];
  for (const [name, options] of runs) {
    const page = await open(options);
    for (const inside of ['text', 'marks']) {
      const wrong = await beside(page, inside);
      said(!wrong.length, `${name}, the keyboard in the ${inside}: the panel is kept as a view beside it opens, is folded, dragged and closed, and an edge moves${wrong.length ? `: ${wrong.join('; ')}` : ''}`);
      await page.evaluate(() => window.act.reset());
      await settle(page);
    }
    await page.close();
  }

  const page = await open();
  for (const how of ['command', 'toggle']) {
    const { whole, typed } = await typing(page, how);
    said(whole, `no letter is lost as a view opens ten times over by ${how === 'command' ? 'a command' : '`toggleView`, asking for no keyboard,'} and closes (${typed} of 100)`);
    await page.evaluate(() => (window.act.close(), window.act.reset()));
    await settle(page);
  }
  await ready(page, 'text');
  await page.evaluate(() => (window.act.open('right'), window.act.close(), window.made().app.openView('extra')));
  await settle(page);
  said(await page.evaluate(() => Boolean(document.activeElement?.closest('[data-view="extra"]'))), 'a view opened with the keyboard asked for has it');
  await page.evaluate(() => window.act.close());
  await settle(page);

  // Undo, in a panel that is only resized.
  await ready(page, 'text');
  const was = await page.evaluate(() => window.kept.text.value);
  await page.keyboard.type('zz');
  await page.evaluate(() => window.act.edge(380));
  await settle(page);
  await page.keyboard.press('Control+z');
  const undone = await page.evaluate(() => window.kept.text.value);
  said(undone === was.slice(0, 700) + was.slice(700) && !undone.includes('zz'), 'in a panel only resized, undo goes on over what was typed before');

  // Another panel put away for want of room leaves this one as it is.
  await page.evaluate(() => window.act.reset());
  await settle(page);
  await ready(page, 'text');
  const wide = await state(page);
  await page.setViewportSize({ width: 700, height: 800 });
  await page.waitForSelector('.case [data-away]');
  await settle(page);
  const narrow = await state(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForFunction(() => !document.querySelector('.case [data-away]'));
  await settle(page);
  const again = await state(page);
  const held = (one) => one.same && one.keyboard === 'text' && one.caret === wide.caret && one.loads === 1;
  said(held(narrow) && held(again), `a panel put away for want of room, and back, leaves the one beside it as it was (${JSON.stringify(narrow)})`);

  // Two docks on a page, one taken off it and put on again; a group that goes and comes back.
  await page.evaluate(() => {
    window.other = window.second();
    window.other.root.style.visibility = 'hidden';
  });
  await settle(page);
  await ready(page, 'text');
  await page.evaluate(() => window.act.open('top'));
  await settle(page);
  const two = await state(page);
  await page.evaluate(() => (window.stop(window.other), (window.other = window.second()), window.stop(window.other)));
  await page.evaluate(() => window.act.close());
  await settle(page);
  await page.evaluate(() => window.act.open('top'));
  await settle(page);
  const left = await page.evaluate(() => ({ groups: document.querySelectorAll('.mg-group').length, extra: document.querySelectorAll('[data-view="extra"]').length, strays: document.querySelectorAll('.mg-parked').length }));
  said(two.same && two.keyboard === 'text' && left.groups === 4 && left.extra === 1 && left.strays === 0, `with a second dock put on and taken off, and a group gone and back, only the groups there are are on the page (${JSON.stringify(left)})`);
  await page.close();

  const old = await open({ move: false });
  said(await old.evaluate(() => !('moveBefore' in Element.prototype)), 'the page has no moveBefore');
  for (const inside of ['text', 'marks']) {
    const wrong = await beside(old, inside, { frame: false });
    said(!wrong.length, `without moveBefore, the keyboard in the ${inside}: all but the frame is kept${wrong.length ? `: ${wrong.join('; ')}` : ''}`);
    await old.evaluate(() => window.act.reset());
    await settle(old);
  }
  await old.close();

  // A view's ref is called with its box in the page: at the first drawing, and as it opens in a group of its own.
  {
    const first = await open({ third: 'refs' });
    await settle(first);
    const found = await first.evaluate(() => ({ seen: window.seen, keyboard: document.activeElement?.id }));
    said(found.seen.length === 1 && found.seen[0].connected && found.seen[0].width > 0 && found.keyboard === 'refs', `at the page's first drawing a view's ref finds its box in the page and gives it the keyboard (${JSON.stringify(found)})`);
    await first.close();
    const later = await open();
    for (const side of SIDES) {
      await ready(later, 'text');
      await later.evaluate((side) => ((window.seen.length = 0), window.act.beside('refs', side)), side);
      await settle(later);
      const found = await later.evaluate(() => ({ seen: window.seen, keyboard: document.activeElement?.id }));
      said(found.seen.length === 1 && found.seen[0].connected && found.seen[0].width > 0 && found.keyboard === 'refs', `as a view opens in a group of its own at the ${side}, its ref finds the box in the page and gives it the keyboard (${JSON.stringify(found)})`);
      await later.evaluate(() => window.act.shut('refs'));
      await settle(later);
    }
    await later.close();
  }

  // A view's place is kept as its group closes, and is its own again as it opens.
  for (const move of [true, false]) {
    const page = await open({ move });
    const at = () => page.evaluate(() => Math.round(document.querySelector('.case [data-view="long"]').scrollTop));
    await page.evaluate(() => window.act.beside('long', 'right'));
    await settle(page);
    await page.evaluate(() => (document.querySelector('.case [data-view="long"]').scrollTop = 300));
    await settle(page);
    const before = await at();
    await page.evaluate(() => window.act.shut('long'));
    await settle(page);
    await page.evaluate(() => window.act.beside('long', 'right'));
    await settle(page);
    const after = await at();
    said(before === 300 && after === 300, `${move ? 'with' : 'without'} moveBefore, a view scrolled in a group of its own is where it was left once closed and opened again (${before} → ${after})`);
    await page.close();
  }

  // A view that throws as it is first drawn leaves the panel beside it in its place.
  {
    const thrown = [];
    const page = await open({ caught: thrown });
    await ready(page, 'text');
    const start = await page.evaluate(() => (window.kept.text.setSelectionRange(700, 700), window.kept.text.value));
    await page.evaluate(() => window.act.beside('throws', 'left'));
    await settle(page);
    const where = () =>
      page.evaluate(() => {
        const box = window.kept.text.getBoundingClientRect();
        return { left: Math.round(box.left), width: Math.round(box.width), keyboard: document.activeElement?.id };
      });
    const placed = await where();
    await page.keyboard.type('xyz');
    const value = await page.evaluate(() => window.kept.text.value);
    said(placed.left >= 0 && placed.left < 1280 && placed.width > 0 && value === start.slice(0, 700) + 'xyz' + start.slice(700), `a view that throws as it is first drawn leaves the box's panel in its place and the letters typed after in it (${JSON.stringify(placed)})`);
    await page.evaluate(() => window.act.shut('throws'));
    await settle(page);
    const next = { ...(await where()), ...(await page.evaluate(() => ({ groups: document.querySelectorAll('.case section.mg-group').length, parked: document.querySelectorAll('.case .mg-parked').length }))) };
    await page.keyboard.type('q');
    const then = await page.evaluate(() => window.kept.text.value);
    // Preact's own tree is broken by a throw nobody catches, so only the box is held to here.
    said(next.left >= 0 && next.width > 0 && then.includes('xyzq'), `and through the next change of the layout, closing it, the box stays in sight and takes letters on (${JSON.stringify(next)}; errors: ${thrown.join(' / ')})`);
    await page.close();
  }

  // A word being put together while a view opens beside it stands once, when it is done.
  {
    const page = await open();
    await ready(page, 'text');
    const start = await page.evaluate(() => (window.kept.text.setSelectionRange(700, 700), window.kept.text.value));
    await page.evaluate(() => {
      window.ends = 0;
      window.kept.text.addEventListener('compositionend', () => window.ends++);
    });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.imeSetComposition', { text: 'にほ', selectionStart: 2, selectionEnd: 2 });
    await page.evaluate(() => window.act.open('right'));
    await settle(page);
    const ended = await page.evaluate(() => window.ends);
    await cdp.send('Input.imeSetComposition', { text: 'にほん', selectionStart: 3, selectionEnd: 3 });
    await cdp.send('Input.insertText', { text: '日本' });
    const value = await page.evaluate(() => window.kept.text.value);
    said(value === start.slice(0, 700) + '日本' + start.slice(700), `a word being put together as a view opens beside it stands there once when done, and nothing is lost (${ended} ends of it at the opening; ${JSON.stringify(value.slice(695, 712))})`);
    await page.close();
  }

  // What is folded or put away is hidden, not taken down (moonglass-414).
  await hidden();
  await undoCases({ said, open, still, app, call, mark, AWAY, NARROW, WIDE_PAGE })();
  await takenOff();
  await downKeeps();
  await nobodyMoved();
  await hiddenHalfway();
  await ownPlaces();

  // The dock's elements in each other, as the dock says, in the pages that ship.
  const templates = ['video-editor', 'image-editor', 'spreadsheet', 'content-editor', 'simulation', 'messaging'];
  for (const path of ['', 'starter/', ...templates.map((id) => `templates/?t=${id}&keep=0`)]) {
    const shipped = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    shipped.on('pageerror', (error) => errors.push(error.message));
    await shipped.goto(`${address}/${path}${path.includes('?') ? '&' : '?'}still&tier=flat`);
    await shipped.waitForSelector('.mg-workbench .mg-group', { state: 'attached' });
    await viewOpened(shipped);
    const found = await shipped.evaluate(() => {
      const dock = document.querySelector('.mg-workbench');
      const wrong = [];
      const node = (el) => {
        if (el.matches('section.mg-group')) return;
        const [first, edge, second] = el.children;
        if (!el.matches('div.mg-split') || !first?.matches('div.mg-part') || !edge?.matches('.mg-edge') || !second?.matches('div.mg-part')) return void wrong.push(el.className);
        for (const part of [first, second]) {
          if (part.children.length !== 1) wrong.push(`a part holding ${part.children.length}`);
          else node(part.firstElementChild);
        }
      };
      node(dock.firstElementChild);
      return { wrong, groups: dock.querySelectorAll('section.mg-group[data-group]').length };
    });
    said(!found.wrong.length && found.groups > 0, `${path || 'the demo'}: the dock's splits, parts and groups stand in each other as ever (${found.groups} groups${found.wrong.length ? `; ${found.wrong.join(', ')}` : ''})`);
    await shipped.close();
  }
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}
process.exit(end('dockkept'));
