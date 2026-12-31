// Menus, toasts and native titles (decision 0027), on the demo: a tab's menu by a right-click and by Shift+F10, moved
// through by the arrows and by letters, a submenu by → and by the pointer, Esc giving the keyboard back, a press outside
// closing it, kept inside the window at its corner; a menu that only has words to read (moonglass-439), opened, read out,
// copied from and closed in each way, and at 400 px wide; a toast with Undo, held while the pointer is on it, leaving after;
// the page dimmed while it waits for its server; and a native title drawn by the kit's tooltip, never the browser's.
// Its shots are held to their baselines (decision 0026).
//
//   node test/menus.mjs [address] [--shots] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, waitForBadge } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';
import { stayed } from './staying.mjs';

const address = await ownPage();
const { said, end } = reporter();
const pictures = baselines('menus', said);
const browser = await launch();

/**
 * A menu that only has words to read (moonglass-439), on a button of the check's own: opened by a press, Enter, Shift+F10 and a
 * right press, a dialog by its title with the keyboard on its words, closed in each way with the keyboard back on the button,
 * its words marked and copied, a line to choose coming while it is open, and scrolled by the arrows where it is tall.
 */
async function wordsAlone(page) {
  const SENTENCE = 'Only who made this order may remove it. Ask them, or make a copy and change that.';
  const pane = '.mg-menu-layer[data-presence="shown"] .mg-menu';
  await putWords(page, SENTENCE);
  const button = page.locator('#check-words');
  const opened = () => page.locator(pane).waitFor({ timeout: 3000 }).then(() => true, () => false);
  const closed = () => page.locator('.mg-menu').first().waitFor({ state: 'detached', timeout: 3000 }).then(() => true, () => false);
  const keyboard = () => page.evaluate(() => document.activeElement?.id || document.activeElement?.className || document.activeElement?.tagName);
  // The keyboard is given a frame later where a press elsewhere closed it.
  const keyboardOn = (id) => page.waitForFunction((id) => document.activeElement?.id === id, id, { timeout: 2000 }).then(() => true, () => false);
  const state = () =>
    page.evaluate((pane) => {
      const one = document.querySelector(pane);
      return one && { role: one.getAttribute('role'), modal: one.getAttribute('aria-modal'), focused: one === document.activeElement, words: document.activeElement === one.querySelector('.mg-menu-note'), hidden: one.querySelector('.mg-menu-note')?.getAttribute('role') ?? null, ring: Boolean(document.activeElement?.matches(':focus-visible')), lit: one.querySelectorAll('[data-current]').length, expanded: document.querySelector('#check-words').getAttribute('aria-expanded') };
    }, pane);
  // As the browser hands it to a screen reader, and not as the attributes say.
  const reader = await page.context().newCDPSession(page);
  const heard = async () => {
    const { result } = await reader.send('Runtime.evaluate', { expression: `document.querySelector('${pane}')` });
    const { nodes } = await reader.send('Accessibility.getPartialAXTree', { objectId: result.objectId, fetchRelatives: false });
    return { role: nodes[0]?.role?.value, name: nodes[0]?.name?.value, words: nodes[0]?.description?.value };
  };

  await page.click('#check-silent');
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  said((await page.locator('.mg-menu').count()) === 0, 'a menu of words alone whose app says nothing does not open, as before');

  await button.click();
  const pressed = await opened();
  said(pressed, 'a menu that only has words to read opens by a press on its button');
  if (!pressed) return void (await page.evaluate(() => window.checkWords.gone()));
  const now = await state();
  const read = await heard();
  said(now.words && !now.ring && now.lit === 0 && now.expanded === 'true', `the keyboard is on its words, with no ring after a press, and nothing is lit (${now.lit} lit, its button expanded ${now.expanded})`);
  said(read.role === 'dialog' && read.name === 'Why not' && now.hidden === null && !read.words && now.modal === null, `it is read out as a ${read.role}, "${read.name}", then its words as the keyboard is on them, once, and holds nothing back`);
  for (const key of ['o', 'ArrowDown', 'ArrowUp', 'Home', 'End']) await page.keyboard.press(key);
  const typed = await state();
  said(typed?.words && typed.lit === 0, 'letters and the arrows do nothing in it');

  // Its words marked by a drag and copied, the menu open meanwhile.
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.evaluate(() => navigator.clipboard.writeText(''));
  const ends = await page.evaluate((pane) => {
    const range = document.createRange();
    range.selectNodeContents(document.querySelector(`${pane} .mg-menu-note`));
    const all = [...range.getClientRects()];
    const [from, to] = [all[0], all.at(-1)];
    return { from: [from.left + 0.5, from.top + from.height / 2], to: [to.right - 0.5, to.top + to.height / 2] };
  }, pane);
  await page.mouse.move(...ends.from);
  await page.mouse.down();
  await page.mouse.move(...ends.to, { steps: 8 });
  await page.mouse.up();
  await page.keyboard.press('Control+c');
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  const after = await state();
  said(copied.trim() === SENTENCE && after?.words, `its words are marked by a drag and copied by Ctrl+C ("${copied.trim()}"), the menu still open`);

  // Each way of closing it, and where the keyboard is after.
  for (const [name, key] of [['Esc', 'Escape'], ['Enter', 'Enter'], ['Space', ' '], ['Tab', 'Tab']]) {
    if (!(await page.locator(pane).count())) await button.click();
    await opened();
    await page.keyboard.press(key);
    said((await closed()) && (await keyboardOn('check-words')), `${name} closes it, the keyboard back on its button (${await keyboard()})`);
  }
  await button.click();
  await opened();
  await button.click();
  said((await closed()) && (await keyboardOn('check-words')), `a press on its button closes it, the keyboard on the button (${await keyboard()})`);
  await button.click();
  await opened();
  await page.click('#check-beside');
  said((await closed()) && (await keyboardOn('check-words')), `a press elsewhere closes it, the keyboard back on its button where the press gave it to nothing (${await keyboard()})`);
  await button.click();
  await opened();
  await page.click('#check-box');
  const away = await closed();
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  said(away && (await keyboard()) === 'check-box', `a press into a box closes it, and the box keeps the keyboard (${await keyboard()})`);

  // Opened by the keys and by a right press.
  for (const key of ['Enter', 'Shift+F10']) {
    await button.focus();
    await page.keyboard.press(key);
    const came = await opened();
    const by = came ? await state() : null;
    await page.keyboard.press('Escape');
    said(came && by.words && by.ring && by.role === 'dialog' && by.lit === 0 && (await closed()) && (await keyboardOn('check-words')), `${key} opens it, the keyboard seen on its words and nothing lit, and Esc gives it back`);
  }
  await button.click({ button: 'right' });
  said((await opened()) && (await state()).role === 'dialog', 'a right press opens it');

  // A line to choose comes while it is open: a menu again, in the same pane, and as any other from there.
  await page.evaluate((pane) => {
    document.querySelector(pane).dataset.checkKept = '';
    window.checkWords.line();
  }, pane);
  await page.locator(`${pane} .mg-menu-item`).waitFor({ timeout: 2000 }).catch(() => {});
  const line = await state();
  const again = await heard();
  const kept = await page.locator(`${pane}[data-check-kept]`).count();
  said(kept === 1 && again.role === 'menu' && !again.words && line.focused && line.lit === 0, `a line coming while it is open makes it a ${again.role} again, the same pane with the keyboard in it and nothing lit`);
  await page.keyboard.press('ArrowDown');
  const lit = await page.evaluate((pane) => document.querySelector(`${pane} [data-current] .mg-menu-label`)?.textContent, pane);
  await page.keyboard.press('Enter');
  await closed();
  const ran = await page.evaluate(() => window.checkWords.asked);
  said(lit === 'Ask them' && ran === 1, `↓ and Enter choose the line that came (${lit})`);

  // Taller than its room: the arrows scroll it, and the page under it stays.
  await page.evaluate(() => window.checkWords.many());
  await button.click();
  await opened();
  const scrolled = () => page.evaluate((pane) => [document.querySelector(pane).scrollTop, document.scrollingElement.scrollTop], pane);
  const [top] = await scrolled();
  await page.keyboard.press('ArrowDown');
  const [down] = await scrolled();
  await page.keyboard.press('End');
  const [foot, under] = await scrolled();
  await page.keyboard.press('Home');
  const [home] = await scrolled();
  said(top === 0 && down > 0 && foot > down && home === 0 && under === 0, `where it is taller than its room the arrows scroll it (${top}, ${down}, End ${foot}, Home ${home})`);
  await page.keyboard.press('Escape');
  await closed();
  await page.evaluate(() => window.checkWords.gone());
}

/** The check's own button, a box and a place that takes no keyboard, and its menus of words. */
function putWords(page, sentence) {
  return page.evaluate((sentence) => {
    const { menus } = window.moonglassDemo.app;
    const heard = new Set();
    const note = { kind: 'heading', note: true, label: sentence };
    let items = [note];
    const words = {
      asked: 0,
      line: () => ((items = [note, { id: 'ask', label: 'Ask them', run: () => void (words.asked += 1) }]), heard.forEach((one) => one())),
      many: () => (items = Array.from({ length: 60 }, () => note)),
    };
    const spec = { title: 'Why not', items: () => items, listen: (one) => (heard.add(one), () => heard.delete(one)) };
    const taken = [menus.add({ id: 'check.words', toRead: true, ...spec }), menus.add({ id: 'check.silent', ...spec })];
    const box = document.body.appendChild(document.createElement('div'));
    box.style.cssText = 'position: fixed; left: 20px; top: 200px; z-index: 100; display: flex; flex-wrap: wrap; gap: 8px; width: 240px; padding: 8px; background: var(--mg-panel-solid)';
    box.innerHTML = `<button type="button" id="check-words" class="mg-button" data-menu="check.words" aria-haspopup="dialog">Why not</button>
      <button type="button" id="check-silent" class="mg-button" data-menu="check.silent" aria-haspopup="menu">Silent</button>
      <input id="check-box" aria-label="A box" style="order: 3; margin-top: 160px" /><div id="check-beside" style="order: 4">Beside</div>`;
    // As the kit's own buttons open a menu (openMenuOf).
    for (const one of box.querySelectorAll('button')) one.addEventListener('click', () => (one.focus(), one.dispatchEvent(new KeyboardEvent('keydown', { key: 'ContextMenu', bubbles: true, cancelable: true }))));
    window.checkWords = Object.assign(words, { gone: () => (box.remove(), taken.forEach((one) => one())) });
  }, sentence);
}

/** At 400 px wide under a finger: a long sentence wraps inside the window, opened by a press at its edge and by a long press. */
async function wordsNarrow() {
  const context = await browser.newContext({ viewport: { width: 400, height: 700 }, hasTouch: true });
  const page = await context.newPage();
  await page.goto(`${address}/?still&tier=full`);
  await page.waitForFunction(() => window.moonglassDemo?.app && document.querySelector('.mg-tab'));
  await putWords(page, 'This order cannot be removed while it is being packed, because what is in the boxes already is counted against it. Wait until it has left, or ask whoever packs it to take it off the line first, and then remove it from here.');
  const pane = page.locator('.mg-menu-layer[data-presence="shown"] .mg-menu');
  const inside = async () => {
    if (!(await pane.waitFor({ timeout: 3000 }).then(() => true, () => false))) return null;
    return pane.evaluate((one) => {
      const { left, top, right, bottom } = one.getBoundingClientRect();
      return { ok: left >= 0 && top >= 0 && right <= innerWidth && bottom <= innerHeight && one.scrollWidth <= one.clientWidth, at: [left, right].map(Math.round), tall: Math.round(bottom - top) };
    });
  };
  await page.evaluate(() => (document.querySelector('#check-words').parentElement.style.left = '150px'));
  await page.click('#check-words');
  const pressed = await inside();
  said(pressed?.ok && pressed.tall > 40, `at 400 px a long sentence wraps inside the window (from ${pressed?.at[0]} to ${pressed?.at[1]} px, ${pressed?.tall} px tall)`);
  await page.keyboard.press('Escape');
  await page.locator('.mg-menu').first().waitFor({ state: 'detached', timeout: 3000 }).catch(() => {});
  const box = await page.locator('#check-words').boundingBox();
  const finger = await context.newCDPSession(page);
  await finger.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }] });
  const held = await inside();
  await finger.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  said(held?.ok, `a long press opens it inside the window too (from ${held?.at[0]} to ${held?.at[1]} px)`);
  await context.close();
}

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await page.waitForSelector('.mg-tab');
  // The top bar settled: the graphics path found and the tier drawn, so the pictures are the same each time.
  await waitForBadge(page, '.line-badge');
  await page.waitForTimeout(500);
  const menu = () =>
    page.evaluate(() =>
      [...document.querySelectorAll('.mg-menu')].map((one) => ({
        level: Number(one.dataset.level),
        items: [...one.querySelectorAll('.mg-menu-label')].map((label) => label.textContent),
        current: one.querySelector('[data-current] .mg-menu-label')?.textContent ?? null,
        focused: one === document.activeElement,
        box: one.getBoundingClientRect().toJSON(),
      })),
    );

  // A right-click on a tab: its menu at the pointer, nothing chosen yet; the arrows and letters move through it.
  const tab = page.locator('.mg-tab:has-text("Orders")');
  const at = await tab.boundingBox();
  await page.mouse.click(at.x + 20, at.y + at.height / 2, { button: 'right' });
  await page.waitForTimeout(250);
  let open = await menu();
  said(open.length === 1 && open[0].items.join() === 'Close Orders,Close the others,Move to' && open[0].current === null && open[0].focused && Math.abs(open[0].box.left - (at.x + 20)) < 2, `a right-click on a tab opens its menu at the pointer, the keyboard in it (${open[0]?.items.join(', ')})`);
  await page.keyboard.press('ArrowDown');
  const first = (await menu())[0].current;
  await page.keyboard.press('m');
  const lettered = (await menu())[0].current;
  said(first === 'Close Orders' && lettered === 'Move to', `↓ chooses the first item and a letter the one it starts (${first}, then ${lettered})`);
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(250);
  open = await menu();
  said(open.length === 2 && open[1].focused && open[1].current !== null && open[1].box.left >= open[0].box.left + open[0].box.width - 4, `→ opens the submenu beside it, its first item chosen (${open[1]?.items.join(', ')})`);
  await pictures.look(page, 'menu-tab', { mask: ['.mg-topbar .mg-spark'] });
  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(100);
  open = await menu();
  said(open.length === 1 && open[0].focused, '← closes the submenu and the keyboard is back in the menu');
  await page.keyboard.press('p');
  const keysKept = await page.evaluate(() => window.moonglassDemo.app.selection.current);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  const back = await page.evaluate(() => ({ menus: document.querySelectorAll('.mg-menu').length, focused: document.activeElement?.textContent }));
  said(back.menus === 0 && /Orders/.test(back.focused ?? '') && keysKept === null, `Esc closes it and gives the keyboard back to the tab; a letter typed in it reached no key of the app (${back.focused?.trim()})`);

  // The first line already has the keyboard when the pointer comes to rest on it.
  await page.evaluate(() => {
    const { menus } = window.moonglassDemo.app;
    menus.add({ id: 'destinations', title: 'Orders', items: () => [
      { id: 'move', label: 'Move to', items: [{ id: 'side', label: 'Side panel' }, { id: 'main', label: 'Main panel' }] },
      { id: 'close', label: 'Close Orders' },
    ] });
    menus.show('destinations', { x: 300, y: 120 }, null, true);
  });
  await page.locator('.mg-menu[data-level="0"] [data-current] .mg-menu-label:text-is("Move to")').hover();
  const child = page.locator('.mg-menu[data-level="1"]');
  const hovered = await child.waitFor({ timeout: 1500 }).then(() => true, () => false);
  said(hovered, 'resting on the first line lit by the keyboard opens its submenu');
  if (hovered) {
    await page.keyboard.press('ArrowDown');
    said((await menu())[1]?.current === 'Side panel', '↓ enters the first line of the hovered submenu');
    await page.keyboard.press('Escape');
    await child.waitFor({ state: 'detached' });
  }
  await page.keyboard.press('Escape');
  await page.locator('.mg-menu').first().waitFor({ state: 'detached' });

  // The keys at a line's end in an ink that can be read, stronger on the lit line (moonglass-436).
  await page.evaluate(() => {
    const { menus } = window.moonglassDemo.app;
    menus.add({ id: 'check.keys', title: 'Keys', items: () => [{ id: 'sort', label: 'Sort', key: 'Ctrl+K', run: () => {} }] });
    menus.show('check.keys', { x: 300, y: 120 }, null, false);
  });
  await page.locator('.mg-menu kbd').waitFor();
  const keys = () =>
    page.evaluate(() => {
      const probe = document.body.appendChild(document.createElement('span'));
      const of = (share) => ((probe.style.color = `color-mix(in srgb, var(--mg-text) ${share}%, var(--mg-dim))`), getComputedStyle(probe).color);
      const kbd = document.querySelector('.mg-menu kbd');
      const found = { rest: of(25), lit: of(75), ink: getComputedStyle(kbd).color, current: Boolean(kbd.closest('[data-current]')) };
      probe.remove();
      return found;
    });
  const keysAtRest = await keys();
  await page.keyboard.press('ArrowDown');
  await page.locator('.mg-menu [data-current] kbd').waitFor();
  const keysLit = await keys();
  said(!keysAtRest.current && keysAtRest.ink === keysAtRest.rest && keysLit.current && keysLit.ink === keysLit.lit && keysLit.ink !== keysAtRest.ink, `the keys at a line's end in the small words' ink (${keysAtRest.ink}), stronger on the lit line (${keysLit.ink})`);
  await page.keyboard.press('Escape');
  await page.locator('.mg-menu').first().waitFor({ state: 'detached' });

  await wordsAlone(page);

  // Shift+F10 on the tab: below it, its first item chosen; Enter runs it.
  await tab.focus();
  await page.keyboard.press('Shift+F10');
  await page.waitForTimeout(250);
  open = await menu();
  said(open.length === 1 && open[0].current === 'Close Orders' && open[0].box.top >= at.y + at.height - 1, `Shift+F10 opens it below the tab, its first item chosen (${open[0]?.current})`);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  said((await page.locator('.mg-tab:has-text("Orders")').count()) === 0, 'Enter runs the item chosen: the tab is closed');
  await page.evaluate(() => window.moonglassDemo.app.run('view.reopen'));
  await page.waitForTimeout(200);

  // At the window's corner it is kept inside; a press outside closes it.
  await page.evaluate(() => {
    const one = document.querySelector('.mg-tab');
    one.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 1435, clientY: 855 }));
  });
  await page.waitForTimeout(250);
  open = await menu();
  said(open.length === 1 && open[0].box.right <= 1440 - 5 && open[0].box.bottom <= 860 - 5, `opened at the window's corner it is kept inside it (${Math.round(open[0]?.box.right)}, ${Math.round(open[0]?.box.bottom)})`);
  await page.mouse.click(700, 500);
  await page.waitForTimeout(250);
  said((await menu()).length === 0, 'a press outside it closes it');

  // A submenu by the pointer: resting on its item opens it; its item moves the tab.
  const motion = await page.locator('.mg-tab:has-text("Motion")').boundingBox();
  await page.mouse.click(motion.x + 20, motion.y + motion.height / 2, { button: 'right' });
  await page.waitForTimeout(250);
  const move = await page.locator('.mg-menu-item:has-text("Move to")').boundingBox();
  await page.mouse.move(move.x + 20, move.y + move.height / 2, { steps: 4 });
  await page.waitForTimeout(400);
  open = await menu();
  const target = open[1]?.items[0];
  if (open.length === 2) await page.click('.mg-menu[data-level="1"] .mg-menu-item');
  await page.waitForTimeout(300);
  const moved = await page.evaluate(() => document.querySelector('.mg-tab[aria-selected] ') && [...document.querySelectorAll('[data-group]')].find((one) => one.querySelector('.mg-tab')?.textContent && [...one.querySelectorAll('.mg-tab')].some((t) => /Motion/.test(t.textContent)))?.dataset.group);
  said(open.length === 2 && moved && moved !== 'main', `resting on Move to opens its submenu, and its item moves the tab (${target}; now in ${moved})`);

  // A toast with Undo: said to a screen reader, held while the pointer is on it, and its Undo undoes.
  const stations = () => page.evaluate(() => [...document.querySelectorAll('.mg-heading')].find((one) => one.textContent.startsWith('Stations'))?.textContent.match(/(\d+)/)?.[1]);
  const before = await stations();
  await page.evaluate(() => window.moonglassDemo.app.run('station.remove'));
  await page.waitForTimeout(400);
  const toast = await page.evaluate(() => ({ text: document.querySelector('.mg-toast .mg-toast-text')?.textContent, action: document.querySelector('.mg-toast-action')?.textContent, status: document.querySelector('.mg-toasts')?.getAttribute('role') }));
  const removed = await stations();
  await pictures.look(page, 'toast', { mask: ['.mg-topbar .mg-spark'] });
  await page.click('.mg-toast-action');
  await page.waitForTimeout(400);
  said(toast.text === 'Station removed' && toast.action === 'Undo' && toast.status === 'status' && Number(removed) === Number(before) - 1 && (await stations()) === before && (await page.locator('.mg-toast').count()) === 0, `a toast says what was done with Undo, as a status; Undo puts it back and the toast goes (${before}, ${removed}, then ${await stations()} stations)`);
  await page.evaluate(() => window.moonglassDemo.app.toasts.add('A short word', { ms: 1200 }));
  await page.waitForTimeout(300);
  const short = await page.locator('.mg-toast:has-text("A short word")').boundingBox();
  await page.mouse.move(short.x + 20, short.y + short.height / 2);
  await page.waitForTimeout(2000);
  const held = await page.locator('.mg-toast:has-text("A short word")').count();
  await page.mouse.move(500, 400);
  await page.waitForTimeout(2200);
  const left = await page.locator('.mg-toast:has-text("A short word")').count();
  said(held === 1 && left === 0, `a toast is held while the pointer is on it, and leaves after (${held} held past its time, ${left} after)`);

  // Long enough to be read (moonglass-442): 18 words are there at 5 s and gone by 7, and a time of the app's own wins.
  const LONG = 'The order was saved, but the stock in the second warehouse is still being counted and may change.';
  const long = stayed(page, '.mg-toast-text', LONG);
  await page.evaluate((words) => window.moonglassDemo.app.toasts.add(words), LONG);
  const read = await long;
  const OWN = `${LONG} Look again tomorrow.`;
  const own = stayed(page, '.mg-toast-text', OWN);
  await page.evaluate((words) => window.moonglassDemo.app.toasts.add(words, { ms: 1200 }), OWN);
  const cut = await own;
  said(read.left >= 5000 && read.gone !== null && read.gone <= 7000, `a notice of 18 words is there at 5 s and gone by 7 (leaving after ${read.left} ms, gone after ${read.gone})`);
  said(cut.left >= 1100 && cut.gone !== null && cut.gone < 3000, `one given a time of its own, 1.2 s, is gone at that, however long (leaving after ${cut.left} ms, gone after ${cut.gone})`);

  // Waiting for the server: the page dimmed with a word, said as a status, until it answers.
  await page.evaluate(() => window.moonglassDemo.app.run('server.wait'));
  await page.waitForTimeout(400);
  const waiting = await page.evaluate(() => ({ word: document.querySelector('.mg-waiting[role="status"]')?.textContent, covers: document.elementFromPoint(700, 400)?.closest('.mg-waiting') !== null }));
  await page.waitForTimeout(3300);
  said(waiting.word === 'Waiting for the server…' && waiting.covers && (await page.locator('.mg-waiting').count()) === 0, `the page dims with "${waiting.word}" while it waits for its server, and comes back`);

  // A native title: drawn by the kit's tooltip, the attribute moved off so the browser's never shows.
  await page.keyboard.press('F1');
  await page.waitForTimeout(300);
  await page.click('.mg-dialog-section:has-text("About")');
  await page.waitForTimeout(200);
  const titled = await page.locator('.demo-titled').boundingBox();
  await page.mouse.move(titled.x + 10, titled.y + titled.height / 2);
  await page.waitForTimeout(700);
  const tip = await page.evaluate(() => ({ tip: document.querySelector('.mg-tip span')?.textContent, title: document.querySelector('.demo-titled').getAttribute('title'), data: document.querySelector('.demo-titled').dataset.tip }));
  said(tip.tip === 'Said by a title attribute, drawn by moon glass' && tip.title === null && tip.data === tip.tip, `a native title is drawn by the kit's tooltip and moved off the element (${tip.tip}; title ${tip.title})`);
  said(errors.length === 0, `the page threw nothing${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  await page.close();
  await wordsNarrow();
} finally {
  await browser.close();
}
process.exit(end('menus'));
