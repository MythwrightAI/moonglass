// A record's properties as Mythwright's details list, and a row's Open in its first cell (gap 118), on the demo's
// Records in its grid iron look: Open hidden until its row is pointed at, 22 px tall 6 px from the cell's right and top
// at 12 px, opening the row; its properties with no title or headings, a 96 px column of labels at 12 px beside values at
// 13.5 px on lines 25.6 px tall (gap 121), 8 px apart, each name level with its value's first line whether it has one, 4 or
// 22 (moonglass-183), a value starting 6 px out with no box until it is written in and then a box
// as tall; a count refused in a sentence and put back by Esc, then written, the stamps lines of words that move with
// it; a choice; a row opened by Enter. Its shot `record-details`.
//
//   node test/records.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('records', said);
const browser = await launch();
const view = '.mg-view:not([hidden]) .demo-records';
const details = `${view} .mg-inspector[data-look="details"]`;

try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, colorScheme: 'dark' });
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
  await palette('Open view: Records');
  await viewOpened(page);
  await page.waitForSelector(`${view} .mg-row .mg-cell-open`, { state: 'attached' });
  const near = (a, b, by = 0.5) => Math.abs(a - b) <= by;
  const measure = (selector, ...names) => page.evaluate(([selector, names]) => {
    const one = document.querySelector(selector);
    if (!one) return null;
    const box = one.getBoundingClientRect();
    const said = getComputedStyle(one);
    return { x: box.x, y: box.y, width: box.width, height: box.height, right: box.right, bottom: box.bottom, ...Object.fromEntries(names.map((name) => [name, said.getPropertyValue(name)])) };
  }, [selector, names]);
  const toast = (words) => page.waitForSelector(`.mg-toast-text:text-is("${words}")`, { timeout: 5000 });

  // Open in the first cell.
  const firstCell = `${view} .mg-row:nth-child(1 of .mg-row) .mg-cell-lead`;
  await page.mouse.move(1900, 1060);
  const hidden = await measure(`${firstCell} .mg-cell-open`, 'visibility');
  await page.hover(`${view} .mg-row:nth-child(1 of .mg-row) .mg-cell:nth-child(3)`);
  await page.waitForFunction((at) => getComputedStyle(document.querySelector(`${at} .mg-cell-open`)).visibility === 'visible', firstCell);
  const open = await measure(`${firstCell} .mg-cell-open`, 'font-size', 'padding-left');
  const cell = await measure(firstCell);
  said(hidden.visibility === 'hidden' && near(open.height, 22) && near(cell.right - open.right, 6) && near(open.y - cell.y, 6) && open['font-size'] === '12px' && open['padding-left'] === '8px', `Open is hidden until its row is pointed at, then ${open.height} px tall, ${cell.right - open.right} px from its cell's right and ${open.y - cell.y} from its top, at ${open['font-size']}`);
  await page.click(`${firstCell} .mg-cell-open`);
  await page.waitForSelector(`${details}`);
  const title = await page.evaluate((view) => document.querySelector(`${view} .demo-records-title`).textContent, view);
  said(title === 'Door seal', `a press on Open opens its row (${title})`);

  // The details list.
  const heads = await page.evaluate((details) => document.querySelectorAll(`${details} :is(h3, h4)`).length, details);
  const lines = await page.evaluate((details) => [...document.querySelectorAll(`${details} .mg-inspect-field`)].map((one) => {
    const label = one.querySelector('.mg-inspect-label').getBoundingClientRect();
    const control = one.querySelector('.mg-inspect-control').getBoundingClientRect();
    const box = one.querySelector('.mg-inspect-control :is(input, select)');
    return { id: one.dataset.field, label: { x: label.x, width: label.width, size: getComputedStyle(one.querySelector('.mg-inspect-label')).fontSize }, control: { x: control.x, y: control.y, height: control.height, bottom: control.bottom, size: getComputedStyle(one.querySelector('.mg-inspect-control')).fontSize }, border: box ? getComputedStyle(box).borderTopColor : null, fixed: !box };
  }), details);
  const name = lines.find((one) => one.id === 'name');
  const station = lines.find((one) => one.id === 'station');
  const stamps = lines.filter((one) => one.fixed);
  const listed = await measure(`${details} .mg-inspect-part`);
  said(heads === 0 && near(name.label.width, 96) && name.label.size === '12px' && name.control.size === '13.5px' && near(name.control.height, 25.6) && near(name.control.x - listed.x, 96 + 14 - 6) && near(station.control.y - name.control.bottom, 8) && name.border === 'rgba(0, 0, 0, 0)', `no title or headings; a ${name.label.width} px column of labels at ${name.label.size} beside values at ${name.control.size} on lines ${name.control.height} px tall ${station.control.y - name.control.bottom} px apart, a value 6 px out from its column with no box`);
  said(stamps.length === 4 && stamps.every((one) => near(one.control.x - listed.x, 96 + 14)) && (await page.evaluate((details) => [...document.querySelectorAll(`${details} .mg-inspect-said`)].map((one) => one.textContent).join('|'), details)) === '2 December 2026|Rowan|12 December 2026|Imani', 'the stamps are lines of the same list, words with no box');

  // A name on its value's first line (moonglass-183): every field as it comes, then a stamp of 4 lines and of 22. Each is
  // laid out centred too, as it was, to see that no value and no row has moved or changed size.
  const levels = (count) => page.evaluate(([details, count]) => {
    const part = [...document.querySelectorAll(`${details} .mg-inspect-part`)];
    const stamp = document.querySelector(`${details} .mg-inspect-said`);
    // Written into the text the page drew, which it goes on writing in after.
    const words = stamp.firstChild;
    const was = words.data;
    if (count > 1) [stamp.style.whiteSpace, words.data] = ['pre-line', Array.from({ length: count }, (_, i) => `Line ${i + 1}`).join('\n')];
    const middle = (box) => box.top + box.height / 2;
    const off = [...document.querySelectorAll(`${details} .mg-inspect-field`)].map((one) => {
      const read = one.querySelector('.mg-inspect-said');
      const range = document.createRange();
      if (read) range.selectNodeContents(read);
      const first = read ? range.getClientRects()[0] : one.querySelector('.mg-inspect-control :is(input, select)').getBoundingClientRect();
      return { id: one.dataset.field, kind: read ? 'read' : 'written', by: middle(one.querySelector('.mg-inspect-label').getBoundingClientRect()) - middle(first) };
    });
    const places = () => [...part, ...document.querySelectorAll(`${details} .mg-inspect-control`)].flatMap((one) => { const box = one.getBoundingClientRect(); return [box.x, box.y, box.width, box.height]; });
    const now = places();
    for (const one of part) one.style.alignItems = 'center';
    const before = places();
    for (const one of part) one.style.alignItems = '';
    [stamp.style.whiteSpace, words.data] = ['', was];
    return { off, moved: Math.max(...now.map((one, i) => Math.abs(one - before[i]))) };
  }, [details, count]);
  for (const count of [1, 4, 22]) {
    const { off, moved } = await levels(count);
    const worst = off.reduce((a, b) => (Math.abs(b.by) > Math.abs(a.by) ? b : a));
    said(off.some((one) => one.kind === 'written') && off.some((one) => one.kind === 'read') && Math.abs(worst.by) <= 1, `with a read value of ${count} line${count > 1 ? 's' : ''}, every name is level with its value's first line (the furthest ${worst.by.toFixed(2)} px, ${worst.id}, ${worst.kind})`);
    said(moved < 0.05, `and no value or row has moved or changed size from where a centred name had them (${moved.toFixed(2)} px at most)`);
  }

  // Written in: a box as tall; a refusal, Esc, then a count written.
  const count = `${details} .mg-inspect-field[data-field="count"] input`;
  await page.click(count);
  const boxed = await measure(count, 'border-top-color');
  said(boxed['border-top-color'] !== 'rgba(0, 0, 0, 0)' && near(boxed.height, 25.6), `pressed, a value is a box ${boxed.height} px tall (its border ${boxed['border-top-color']})`);
  await page.keyboard.press('Control+a');
  await page.keyboard.type('many');
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${details} .mg-inspect-wrong:text-is("A count is a whole number, as 12.")`);
  const wrong = await measure(`${details} .mg-inspect-wrong`);
  await page.keyboard.press('Escape');
  await page.waitForFunction((count) => document.querySelector(count).value === '240', count);
  said(near(wrong.x - listed.x, 96 + 14, 1), 'a count refused is said in a sentence under its value, and Esc puts back what it said');
  await page.keyboard.press('Control+a');
  await page.keyboard.type('250');
  await page.keyboard.press('Enter');
  await toast('Door seal: count written');
  await page.waitForFunction((details) => [...document.querySelectorAll(`${details} .mg-inspect-said`)].at(-1)?.textContent === 'You', details);
  said(true, 'a count written by Enter, its Last edited by now the one who wrote it');
  await page.selectOption(`${details} .mg-inspect-field[data-field="state"] select`, 'Low');
  await toast('Door seal: state written');
  said(true, 'a choice written as it is chosen');

  // A row opened by the keys.
  await page.click(`${view} .mg-row:nth-child(2 of .mg-row) .mg-cell:nth-child(3)`);
  await page.keyboard.press('Enter');
  await page.waitForFunction((view) => document.querySelector(`${view} .demo-records-title`)?.textContent === 'Wiper arm', view);
  said(true, 'Enter on a row opens it');

  await page.click(`${view} .mg-row:nth-child(1 of .mg-row) .mg-cell:nth-child(3)`);
  await page.keyboard.press('Enter');
  await page.waitForFunction((view) => document.querySelector(`${view} .demo-records-title`)?.textContent === 'Door seal', view);
  await page.hover(`${view} .mg-row:nth-child(3 of .mg-row) .mg-cell:nth-child(3)`);
  await pictures.look(page, 'record-details', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });
  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('records'));
