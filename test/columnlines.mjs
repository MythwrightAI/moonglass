// The Stones in grid iron, a column's menu with Mythwright's lines (gap 226): its head's mark a button choosing the
// column's icon, 28 px; the kit's lines in the app's order among its own (Change type, Calculate, Freeze up to here,
// Insert, Duplicate, Delete); what a line holds now at its end in the faint ink at 12 px before its ›; at the foot a quiet
// line in the faint ink and words said in an ink that can be read, at 12 px, never chosen, marked by a drag and copied
// with the menu open (moonglass-434); Calculate's lines by the keys, what it holds said again. The shot `column-lines`.
//
//   node test/columnlines.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';

const address = await ownPage();
const { said, end } = reporter();
const pictures = baselines('columnlines', said);
const browser = await launch();
const view = '.mg-view:not([hidden]) .demo-stones';
const open = '.mg-menu-layer[data-presence="shown"] .mg-menu[data-look="column"]';
const head = `${view} [role="columnheader"][data-menu-context="carts"]`;
const near = (a, b, by = 0.5) => Math.abs(a - b) <= by;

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
  const closed = () => page.waitForSelector('.mg-menu-layer', { state: 'detached', timeout: 3000 }).catch(() => {});
  await palette('Look: grid-iron');
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'grid-iron');
  await palette('Open view: Stones');
  await viewOpened(page);
  await page.waitForSelector(head);
  await page.click(head);
  await page.waitForSelector(open);

  const menu = await page.evaluate((open) => {
    const root = document.querySelector(open);
    const probe = document.createElement('span');
    root.append(probe);
    probe.style.color = 'var(--mg-faint)';
    const faint = getComputedStyle(probe).color;
    probe.style.color = 'color-mix(in srgb, var(--mg-text) 25%, var(--mg-dim))';
    const readable = getComputedStyle(probe).color;
    probe.style.color = 'color-mix(in srgb, var(--mg-text) 75%, var(--mg-dim))';
    const strong = getComputedStyle(probe).color;
    probe.remove();
    const lines = [...root.querySelectorAll('.mg-menu-item, .mg-menu-note, .mg-menu-line')].map((one) =>
      one.classList.contains('mg-menu-line') ? '—' : one.classList.contains('mg-menu-note') ? `note:${one.textContent}` : one.querySelector('.mg-menu-label').textContent,
    );
    const figure = [...root.querySelectorAll('.mg-menu-item')].find((one) => one.textContent.startsWith('Calculate'));
    const said = figure.querySelector('.mg-menu-said');
    const more = figure.querySelector('.mg-menu-more');
    const quiet = root.querySelector('.mg-menu-item.is-quiet');
    const note = root.querySelector('.mg-menu-note');
    const mark = root.querySelector('button.mg-menu-head-mark');
    const m = mark?.getBoundingClientRect();
    const s = said.getBoundingClientRect();
    const f = figure.getBoundingClientRect();
    return {
      faint,
      readable,
      strong,
      lines,
      said: [said.textContent, getComputedStyle(said).color, getComputedStyle(said).fontSize, f.right - s.right, more ? more.getBoundingClientRect().left - s.right : null],
      quiet: quiet ? [getComputedStyle(quiet).color, getComputedStyle(quiet).fontSize] : null,
      note: note ? [getComputedStyle(note).color, getComputedStyle(note).fontSize, note.getAttribute('role')] : null,
      mark: mark ? [m.width, m.height, mark.getAttribute('aria-label')] : null,
      danger: [...root.querySelectorAll('.mg-menu-item.is-danger .mg-menu-label')].map((one) => one.textContent),
    };
  }, open);
  const order = menu.lines.join(' | ');
  said(
    order.startsWith('— | Change type | — | Filter by Carts… | Sort ascending | Sort descending | Group by Carts | Calculate | Freeze up to here | Hide Carts | — | Move left | Move right | Insert left | Insert right | Duplicate column | — | Delete column | — | What filling it takes | Declared by'),
    `the kit's lines among the app's in its order (${order})`,
  );
  said(menu.said[0] === 'Nothing' && menu.said[1] === menu.readable && menu.said[2] === '12px' && menu.said[4] !== null && menu.said[4] >= 0, `what Calculate holds now at its end, "${menu.said[0]}" in an ink that can be read at ${menu.said[2]}, before its ›`);
  said(menu.quiet?.[0] === menu.faint && menu.quiet?.[1] === '12px', `a quiet line at the foot in the faint ink at ${menu.quiet?.[1]}`);
  said(menu.note?.[0] === menu.readable && menu.note?.[0] !== menu.faint && menu.note?.[1] === '12px' && menu.note?.[2] === 'presentation', `words said at the foot in an ink that can be read (${menu.note?.[0]}) at 12 px, never a line`);
  said(menu.mark && near(menu.mark[0], 28) && near(menu.mark[1], 28) && menu.mark[2] === 'Icon of Carts', `the head's mark a button, ${menu.mark?.[0]} px, "${menu.mark?.[2]}"`);
  said(menu.danger.join() === 'Delete column', 'Delete column in the danger ink');
  await page.mouse.move(10, 890);
  const box = await page.locator(open).boundingBox();
  await pictures.look(page, 'column-lines', { clip: { x: Math.floor(box.x), y: Math.floor(box.y), width: Math.ceil(box.width), height: Math.ceil(box.height) } });

  // End goes to the last line that can be chosen: the quiet one, never the words under it.
  await page.focus(open);
  await page.keyboard.press('End');
  const last = await page.evaluate((open) => document.querySelector(`${open} .mg-menu-item[data-current] .mg-menu-label`)?.textContent, open);
  said(last?.startsWith('Declared by'), `End to the quiet line, the words under it passed by (${last})`);
  const quietLit = await page.evaluate((open) => getComputedStyle(document.querySelector(`${open} .mg-menu-item.is-quiet[data-current]`)).color, open);
  said(quietLit === menu.faint, `the quiet line stays in the faint ink while lit (${quietLit})`);
  const lit = () => page.evaluate((open) => document.querySelector(`${open} .mg-menu-item[data-current] .mg-menu-label`)?.textContent, open);
  await page.keyboard.press('ArrowDown');
  const first = await lit();
  await page.keyboard.press('ArrowUp');
  const back = await lit();
  said(first === 'Change type' && back === last, `↓ and ↑ pass the words by too (${first}, ${back})`);

  // The words marked by a drag and copied, the menu open meanwhile.
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.evaluate(() => navigator.clipboard.writeText(''));
  const words = await page.evaluate((open) => {
    const note = document.querySelector(`${open} .mg-menu-note`);
    const range = document.createRange();
    range.selectNodeContents(note);
    const all = range.getClientRects();
    const from = all[0];
    const to = all[all.length - 1];
    return { text: note.textContent, from: [from.left + 0.5, from.top + from.height / 2], to: [to.right - 0.5, to.top + to.height / 2] };
  }, open);
  const toastsBefore = await page.evaluate(() => document.querySelectorAll('.mg-toast').length);
  const drag = async (from, to) => {
    await page.mouse.move(...from);
    await page.mouse.down();
    await page.mouse.move(...to, { steps: 8 });
    await page.mouse.up();
  };
  const marked = () => page.evaluate(() => getSelection().toString());
  await drag(words.from, words.to);
  const selected = await marked();
  await page.keyboard.press('Control+c');
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  said(selected.trim() === words.text && copied.trim() === words.text && (await page.locator(open).count()) === 1, `the words marked by a drag ("${selected}") and copied by Ctrl+C ("${copied}"), the menu still open`);

  // A drag from the words onto a line chooses nothing.
  await page.evaluate(() => getSelection().removeAllRanges());
  const line = await page.locator(`${open} .mg-menu-item:has-text("Duplicate column")`).boundingBox();
  await drag(words.from, [line.x + line.width / 2, line.y + line.height / 2]);
  const toastsAfter = await page.evaluate(() => document.querySelectorAll('.mg-toast').length);
  const still = await page.locator(open).count();
  said(still === 1 && toastsAfter === toastsBefore, `a drag from the words onto a line chooses nothing, the menu still open (${still} menu, ${toastsAfter - toastsBefore} new toasts)`);
  await page.evaluate(() => getSelection().removeAllRanges());

  // Calculate's lines by the keys, then what it holds said again.
  const at = (label) => page.evaluate(([open, label]) => [...document.querySelectorAll(`${open} .mg-menu-item`)].findIndex((one) => one.querySelector('.mg-menu-label')?.textContent === label), [open, label]);
  const figureAt = await at('Calculate');
  await page.keyboard.press('Home');
  for (let i = 0; i < 20; i += 1) {
    const now = await page.evaluate((open) => document.querySelector(`${open} .mg-menu-item[data-current] .mg-menu-label`)?.textContent, open);
    if (now === 'Calculate') break;
    await page.keyboard.press('ArrowDown');
  }
  const saidLit = await page.evaluate((open) => getComputedStyle(document.querySelector(`${open} .mg-menu-item[data-current] .mg-menu-said`)).color, open);
  said(saidLit === menu.strong && saidLit !== menu.readable, `what Calculate holds is stronger on the lit line (${saidLit})`);
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(() => document.querySelectorAll('.mg-menu-layer .mg-menu').length > 1, null, { timeout: 3000 }).catch(() => {});
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await closed();
  await page.click(head);
  await page.waitForSelector(open);
  const now = await page.evaluate((open) => [...document.querySelectorAll(`${open} .mg-menu-item`)].find((one) => one.textContent.startsWith('Calculate'))?.querySelector('.mg-menu-said')?.textContent, open);
  said(figureAt > 0 && now === 'Count', `Calculate's Count chosen by the keys, said at its end again ("${now}")`);

  // The mark pressed.
  const toasts = await page.evaluate(() => document.querySelectorAll('.mg-toast').length);
  await page.click(`${open} button.mg-menu-head-mark`);
  await page.waitForFunction((was) => document.querySelectorAll('.mg-toast').length > was, toasts, { timeout: 3000 }).catch(() => {});
  said(await page.evaluate(() => [...document.querySelectorAll('.mg-toast')].some((one) => one.textContent.includes('Choose the icon Carts'))), "the mark pressed asks for the column's icon");
  await closed();

  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('columnlines'));
