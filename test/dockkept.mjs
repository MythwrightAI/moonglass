// A panel that stays is kept as it is, wherever it comes to stand (moonglass-407, decision 0218), on a page of its own with a
// dock of three groups: beside the one with the keyboard a view opens in a group of its own on each side, closes, is folded
// and unfolded and dragged into another new group, and an edge is moved. The panel stays the same elements, with the
// keyboard, the caret, the marked words and every scroll, its page in a frame loaded once and its view's count; no letter
// typed meanwhile is lost; undo goes on in a panel only resized. The same with the main viewport under the panels, and
// with `moveBefore` taken away, but for the frame. On the served demo, starter and templates the dock's elements stand in
// each other as the dock says. It needs `./build`; the last part needs `./serve`.
//
//   node test/dockkept.mjs [address]   the address defaults to http://127.0.0.1:7791

import { build } from 'esbuild';
import { launch, reporter, viewOpened } from '../src/check/browser.mjs';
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

  // The dock's elements in each other, as the dock says, in the pages that ship.
  const templates = ['video-editor', 'image-editor', 'spreadsheet', 'content-editor', 'simulation'];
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
