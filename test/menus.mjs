// Menus, toasts and native titles (decision 0027), on the demo: a tab's menu by a right-click and by Shift+F10, moved
// through by the arrows and by letters, a submenu by → and by the pointer, Esc giving the keyboard back, a press outside
// closing it, kept inside the window at its corner; a toast with Undo, held while the pointer is on it, leaving after;
// the page dimmed while it waits for its server; and a native title drawn by the kit's tooltip, never the browser's.
// Its shots are held to their baselines (decision 0026).
//
//   node test/menus.mjs [address] [--shots] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, waitForBadge } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';

const address = await ownPage();
const { said, end } = reporter();
const pictures = baselines('menus', said);
const browser = await launch();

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
} finally {
  await browser.close();
}
process.exit(end('menus'));
