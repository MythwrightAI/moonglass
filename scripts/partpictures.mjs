#!/usr/bin/env node
// The picture of each part, taken from the demo by itself (moonglass-159): `docs/shots/parts/<Part>.png`, which the list of
// parts names. The demo hands its parts over (`shareParts`), so each element is known by the part that drew it: every view is
// opened and every sheet there is a command for, and of all the places a part is drawn the one seen whole and best is taken.
// Nothing is written of where a part is: one drawn anywhere in the demo has its picture. It says which are drawn nowhere.
//
//   node scripts/partpictures.mjs [address] [Part …]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { launch, viewOpened, waitForBadge } from '../src/check/browser.mjs';
import { ownPage } from '../test/ownpage.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const OUT = join(ROOT, 'docs/shots/parts');
const given = process.argv.slice(2);
const address = await ownPage(given.filter((one) => one.startsWith('http')));
const only = new Set(given.filter((one) => !one.startsWith('http') && !one.startsWith('--')));
/** What stands over a page is there once it is opened: the view it is in (none for what a command opens), what is done,
 * and the parts whose picture is this one before any other, being empty elsewhere. */
const OPENED = [
  ['', [{ run: 'palette.open' }]],
  ['', [{ run: 'help.shortcuts' }]],
  ['', [{ run: 'search.everything' }, { type: 'paint' }]],
  ['', [{ run: 'drawer.menu' }]],
  ['', [{ run: 'dialog.help' }]],
  ['', [{ run: 'dialog.help' }, '.mg-dialog-section:has-text("Keyboard shortcuts")']],
  ['', [{ run: 'order.new' }]],
  ['', [{ run: 'order.new' }, '.mg-datefield button']],
  ['', [{ run: 'backdrop.controls' }]],
  ['', [{ run: 'transport.play' }, { wait: 4000 }, { run: 'transport.play' }]],
  ['throughput', []],
  ['orders', ['.mg-views-table .mg-row:nth-child(3) .mg-number', '.mg-views-table .mg-row:nth-child(5) .mg-number']],
  ['storage', ['button:has-text("Free up space")']],
  ['tour', ['[data-take-tour]']],
  ['swatches', ['.mg-colour-swatch']],
  ['icons', ['[data-page="handbook"] .mg-page-iconbig']],
  ['reactions', ['.mg-reaction-add']],
  ['columns', ['.demo-columns-arrange', '.mg-pillbox-input']],
  ['running', ['.demo-running-pin']],
  ['message-files', ['.mg-attachment-open']],
  ['card-drawer', ['[data-card]']],
  ['tools', ['.demo-tools .mg-viewtab[data-tab="board"]']],
  ['dealers', ['.demo-places-peek']],
  ['dealers', ['.demo-places-line']],
  ['design', ['.mg-layer[data-depth="1"]'], ['Inspector']],
  ['', ['[role="treeitem"]:has-text("Paint")'], ['PropertyView']],
  ['stage', ['.mg-stagepicks', { press: 'PageDown' }, { press: 'PageDown' }], ['StagePicks']],
  ['lanes', ['.mg-find button'], ['FindWords']],
  ['stream', [{ wait: 1500 }], ['LogView']],
  ['model', [{ wait: 2500 }], ['ModelStage']],
  ['writer', ['.demo-writer-page p', { press: 'Control+a' }]],
  ['writer', ['.demo-writer-page p', { press: 'Control+End' }, { press: 'Enter' }, { type: '/' }]],
  ['extensions', ['.mg-ext-ask input', { type: '1234-abcd.apps.googleusercontent.com' }, 'button:has-text("Turn on")']],
  ['notes', ['.notes textarea', { type: 'The paint is checked' }, { press: 'Enter' }]],
  ['', [{ say: 'Order VF-1042 was saved' }]],
];

/** The parts there are, less the pieces other parts are made with, and the backdrop, which has pictures of its own. */
const parts = new Set(JSON.parse(readFileSync(join(ROOT, 'docs/parts.json'), 'utf8')).filter((one) => !one.helper && !one.code).map((one) => one.name).filter((one) => one !== 'Backdrop' && (!only.size || only.has(one))));

const browser = await launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
// Nothing is asked of anywhere but the demo's own server, whatever is pressed.
await page.route((url) => /^https?:$/.test(url.protocol) && url.origin !== new URL(address).origin, (route) => route.abort());
// As each part is drawn, its elements are kept by its name. Preact's own names are short ones in its built files.
await page.addInitScript(() => {
  const drawn = (window.drawnParts = new Map());
  let shared;
  Object.defineProperty(window, 'moonglassParts', {
    configurable: true,
    get: () => shared,
    set: (value) => {
      shared = value;
      const names = new Map(Object.entries(value.kit).filter(([name, part]) => /^[A-Z][a-z]/.test(name) && typeof part === 'function').map(([name, part]) => [part, name]));
      const was = value.preact.options.diffed;
      value.preact.options.diffed = (vnode) => {
        const name = names.get(vnode.type);
        if (name) drawn.set(name, (drawn.get(name) ?? new Set()).add(vnode));
        was?.(vnode);
      };
      // Kept until it is taken out: one that shows nothing now may be what is opened next.
      const gone = value.preact.options.unmount;
      value.preact.options.unmount = (vnode) => {
        drawn.get(names.get(vnode.type))?.delete(vnode);
        gone?.(vnode);
      };
    },
  });
});
const begin = async () => {
  // As it opens for a person new to it: what was opened before is kept in the page's storage.
  await page.evaluate(() => localStorage.clear()).catch(() => {});
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  // A caret that blinks is in one picture and not in the next.
  await page.addStyleTag({ content: '* { caret-color: transparent !important }' });
};
await begin();

/** The best place each part is drawn at now: its box, and how good it is (0 is best). */
const places = () =>
  page.evaluate(() => {
    // What is drawn on the page's body for it (`OnBody`) is in a box its first hook holds.
    const onBody = (vnode) => [...(vnode.__c?.__H?.__ ?? [])].map((hook) => hook.__?.current).find((one) => one instanceof HTMLElement && one.className === 'mg-on-body');
    const domOf = (vnode) => {
      if (vnode?.__e?.nodeType === 1 && typeof vnode.type === 'string') return [vnode.__e];
      const box = vnode && onBody(vnode);
      return box ? [...box.children] : (vnode?.__k ?? []).flatMap((one) => (one ? domOf(one) : []));
    };
    const found = {};
    for (const [name, vnodes] of window.drawnParts) {
      for (const vnode of vnodes) {
        const all = domOf(vnode).filter((one) => one.isConnected && one.checkVisibility({ opacityProperty: true, visibilityProperty: true }));
        if (!all.length) continue;
        // A sheet with what dims the page round it: the sheet alone.
        const sheet = (one) => (one.offsetWidth >= innerWidth && one.offsetHeight >= innerHeight && [...one.querySelectorAll('[role="dialog"]')].find((each) => each.offsetWidth < innerWidth)) || one;
        const every = all.map((one) => sheet(one).getBoundingClientRect()).filter((one) => one.width > 1 && one.height > 1);
        // What dims the page beside its sheet is no part of the sheet's picture.
        const apart = every.filter((one) => one.width < innerWidth || one.height < innerHeight);
        const boxes = apart.length ? apart : every;
        if (!boxes.length) continue;
        const box = { left: Math.min(...boxes.map((one) => one.left)), top: Math.min(...boxes.map((one) => one.top)), right: Math.max(...boxes.map((one) => one.right)), bottom: Math.max(...boxes.map((one) => one.bottom)) };
        const [width, height] = [box.right - box.left, box.bottom - box.top];
        // What is seen of it: inside the window and every box that scrolls or hides round it, and nothing over its middle.
        const seen = { left: Math.max(0, box.left), top: Math.max(0, box.top), right: Math.min(innerWidth, box.right), bottom: Math.min(innerHeight, box.bottom) };
        for (let up = all[0].parentElement; up; up = up.parentElement) {
          if (getComputedStyle(up).overflow === 'visible') continue;
          const at = up.getBoundingClientRect();
          Object.assign(seen, { left: Math.max(seen.left, at.left), top: Math.max(seen.top, at.top), right: Math.min(seen.right, at.right), bottom: Math.min(seen.bottom, at.bottom) });
        }
        if (seen.right - seen.left < 4 || seen.bottom - seen.top < 4) continue;
        const at = document.elementFromPoint((seen.left + seen.right) / 2, (seen.top + seen.bottom) / 2);
        // What takes no press (a caret of somebody else's) is seen through by the page's own answer.
        const seenThrough = getComputedStyle(all[0]).pointerEvents === 'none';
        if (!seenThrough && (!at || !all.some((one) => one.contains(at) || at.contains(one)))) continue;
        const share = ((seen.right - seen.left) * (seen.bottom - seen.top)) / (width * height);
        // A picture about as large as a card is read best; one cut off only where there is no other.
        const size = Math.abs(Math.log((width * height) / (480 * 280)));
        const bad = (share < 0.98 ? 4 + 4 * (1 - share) : 0) + size;
        if (!found[name] || bad < found[name].bad) found[name] = { bad, cut: share < 0.98, clip: { x: seen.left, y: seen.top, width: seen.right - seen.left, height: seen.bottom - seen.top } };
      }
    }
    return found;
  });

const best = new Map();
async function take(where, first = []) {
  for (const [name, { bad: seen, cut, clip }] of Object.entries(await places())) {
    const bad = seen - (first.includes(name) ? 20 : 0);
    if (!parts.has(name) || bad > (best.get(name)?.bad ?? Infinity) - 0.3) continue;
    const room = { x: Math.max(0, Math.floor(clip.x) - 6), y: Math.max(0, Math.floor(clip.y) - 6) };
    const shot = { ...room, width: Math.min(1440 - room.x, Math.ceil(clip.width) + 12), height: Math.min(900 - room.y, Math.ceil(clip.height) + 12) };
    const png = await page.screenshot({ clip: shot });
    // One with nothing in it comes to next to nothing as a file: it is kept only until there is another.
    const worse = bad + (png.length < 260 + (shot.width * shot.height) / 90 ? 6 : 0);
    if (worse < (best.get(name)?.bad ?? Infinity)) best.set(name, { bad: worse, cut: cut || worse > bad, where, png });
  }
}
/** Takes what is seen, then what is further down: each part not had whole yet is brought into sight. */
async function walk(where, first = []) {
  await take(where, first);
  const tried = new Set();
  for (let n = 0; n < 8; n += 1) {
    // Only a part whose picture is wanted: asked for a few by name, every other drawn would use up the turns.
    const next = await page.evaluate(([wanted, had]) => {
      for (const [name, vnodes] of window.drawnParts) {
        if (!wanted.includes(name) || had.includes(name)) continue;
        for (const vnode of vnodes) {
          const one = vnode.__e;
          // Drawn again since, under another.
          if (one && !one.isConnected) vnodes.delete(vnode);
          if (one?.nodeType !== 1 || !one.isConnected || !one.checkVisibility()) continue;
          one.scrollIntoView({ block: 'center' });
          return name;
        }
      }
      return null;
    }, [[...parts], [...tried, ...[...best].filter(([, one]) => !one.cut).map(([name]) => name)]]);
    if (!next) return;
    tried.add(next);
    await rest();
    await take(where);
  }
}
/** Waits until what was begun is still. The keyboard is let go of, so that no focus line is in a picture, but never while a
 * sheet is open, which Esc would no longer close. */
let over = false;
const rest = async () => {
  await viewOpened(page, { letGo: !over });
  await page.evaluate(() => Promise.race([Promise.all(document.getAnimations().filter((one) => one.effect?.getComputedTiming().iterations !== Infinity).map((one) => one.finished.catch(() => {}))), new Promise((done) => setTimeout(done, 1200))]));
};

await rest();
await take('the demo as it opens');
for (const [view, steps, first = []] of OPENED) {
  if (view) await page.evaluate((id) => window.moonglassDemo.app.openView(id), view);
  await rest();
  const said = `${view || 'the demo'}, ${steps.map((one) => (typeof one === 'string' ? one : Object.values(one)[0])).join(', ') || 'again'}`;
  over = true;
  try {
    for (const step of steps) {
      if (typeof step === 'string') await page.locator(step).filter({ visible: true }).first().click({ timeout: 3000 });
      else if (step.type) await page.keyboard.type(step.type);
      else if (step.press) await page.keyboard.press(step.press);
      else if (step.say) await page.evaluate((said) => window.moonglassDemo.app.toasts.add(said), step.say);
      else if (step.wait) await page.waitForTimeout(step.wait);
      else if ((await page.evaluate((id) => window.moonglassDemo.app.run(id), step.run)) === false) throw new Error(`the demo has no ${step.run}`);
      await rest();
    }
    await page.waitForTimeout(250);
    await walk(said, first);
  } catch (error) {
    console.log(`${said}: ${error.message.split('\n')[0]}`);
  }
  for (let n = 0; n < 3; n += 1) await page.keyboard.press('Escape');
  over = false;
  await rest();
  // What is still open after that would stand over all that follows: begun anew.
  if (await page.evaluate(() => [...document.querySelectorAll('[aria-modal="true"]')].some((one) => one.checkVisibility() && !one.closest('[data-presence="leaving"]')))) await begin();
}
const views = await page.evaluate(() => window.moonglassDemo.app.views.list().map((one) => one.id));
for (const id of views) {
  await page.evaluate((id) => window.moonglassDemo.app.openView(id), id);
  await rest();
  await walk(`view ${id}`);
}
mkdirSync(OUT, { recursive: true });
for (const [name, { png }] of best) if (parts.has(name)) writeFileSync(join(OUT, `${name}.png`), png);
await browser.close();
for (const [name, { where, bad }] of [...best].sort()) if (process.env.WHERE) console.log(`${name}: ${where} (${bad.toFixed(1)})`);
const none = [...parts].filter((one) => !best.has(one));
console.log(`${parts.size - none.length} parts have their picture; ${none.length} are drawn nowhere the demo shows by itself${none.length ? `: ${none.join(', ')}` : ''}`);
