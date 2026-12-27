// A record's properties as Mythwright's details list, and a row's Open in its first cell (gap 118), on the demo's
// Records in its grid iron look: Open hidden until its row is pointed at, 22 px tall 6 px from the cell's right and top
// at 12 px, opening the row; its properties with no title or headings, a 96 px column of labels at 12 px beside values at
// 13.5 px on lines 25.6 px tall (gap 121), 8 px apart, each name on its value's first line whether it has one, 4 or 22, as
// their letters are inked (moonglass-183), a value starting 6 px out with no box until it is written in and then a box
// as tall; a count refused in a sentence and put back by Esc, then written, the stamps lines of words that move with
// it; a choice; a row opened by Enter. Its shot `record-details`.
//
//   node test/records.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';
import { readPng } from '../src/check/png.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('records', said);
const browser = await launch();
const view = '.mg-view:not([hidden]) .demo-records';
const details = `${view} .mg-inspector[data-look="details"]`;

/**
 * The top and the foot of the first letter inked in a picture from `left` to `right`, within 12 px of `middle`, a row
 * faintly inked counting as the part of a pixel it is. Letters and not boxes: a name's box has its line's room round it
 * and a written value's its edge, so the middles of two boxes may be apart where their words are level.
 */
function letterIn(png, left, right, middle) {
  const at = (x, y) => (y * png.width + x) * 4;
  const sum = (x, y) => png.data[at(x, y)] + png.data[at(x, y) + 1] + png.data[at(x, y) + 2];
  const ground = sum(left, middle);
  const rows = Array.from({ length: 25 }, (_, i) => middle - 12 + i);
  const inked = (x) => Math.max(...rows.map((y) => Math.abs(sum(x, y) - ground))) > 60;
  let from = left;
  while (from < right && !inked(from)) from += 1;
  let to = from;
  while (to < right && inked(to)) to += 1;
  if (from === to) return null;
  const across = Array.from({ length: to - from }, (_, i) => from + i);
  const strong = rows.map((y) => Math.max(...across.map((x) => Math.abs(sum(x, y) - ground))));
  const full = Math.max(...strong);
  const [first, last] = [strong.findIndex((one) => one > 0.12 * full), strong.findLastIndex((one) => one > 0.12 * full)];
  return { top: rows[first] + 1 - strong[first] / full, foot: rows[last] + strong[last] / full };
}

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
    return { id: one.dataset.field, label: { x: label.x, width: label.width, size: getComputedStyle(one.querySelector('.mg-inspect-label')).fontSize }, control: { x: control.x, y: control.y, height: control.height, bottom: control.bottom, size: getComputedStyle(one.querySelector('.mg-inspect-control')).fontSize }, border: box ? getComputedStyle(box).borderTopColor : null, fixed: !box && !one.querySelector('.mg-tagselect, [role=switch]') };
  }), details);
  const name = lines.find((one) => one.id === 'name');
  const station = lines.find((one) => one.id === 'station');
  const stamps = lines.filter((one) => one.fixed);
  const listed = await measure(`${details} .mg-inspect-part`);
  said(heads === 0 && near(name.label.width, 96) && name.label.size === '12px' && name.control.size === '13.5px' && near(name.control.height, 25.6) && near(name.control.x - listed.x, 96 + 14 - 6) && near(station.control.y - name.control.bottom, 8) && name.border === 'rgba(0, 0, 0, 0)', `no title or headings; a ${name.label.width} px column of labels at ${name.label.size} beside values at ${name.control.size} on lines ${name.control.height} px tall ${station.control.y - name.control.bottom} px apart, a value 6 px out from its column with no box`);
  said(stamps.length === 4 && stamps.every((one) => near(one.control.x - listed.x, 96 + 14)) && (await page.evaluate((details) => [...document.querySelectorAll(`${details} .mg-inspect-said`)].map((one) => one.textContent).join('|'), details)) === '2 December 2026|Rowan|12 December 2026|Imani', 'the stamps are lines of the same list, words with no box');

  // A name on its value's first line (moonglass-183): every field as it comes, then a stamp of 4 lines and of 22, read from
  // a picture of the page. The list is laid out centred too, as it was, to see that no value and no row has moved or
  // changed size. The stamp is written in the text the page drew, which it goes on writing in after.
  const stampOf = (lines) => page.evaluate(([details, lines]) => {
    const stamp = document.querySelector(`${details} .mg-inspect-said`);
    const was = stamp.firstChild.data;
    stamp.style.whiteSpace = lines.includes('\n') ? 'pre-line' : '';
    stamp.firstChild.data = lines;
    return was;
  }, [details, lines]);
  const laid = () => page.evaluate((details) => {
    const part = [...document.querySelectorAll(`${details} .mg-inspect-part`)];
    const rows = [...document.querySelectorAll(`${details} .mg-inspect-field`)].flatMap((one) => {
      // A choice is a tag, its letters on a ground of their own: read from its box below, not from the picture.
      if (one.querySelector('.mg-tagselect, .mg-tagbox, [role=switch]')) return [];
      const label = one.querySelector('.mg-inspect-label').getBoundingClientRect();
      const read = one.querySelector('.mg-inspect-said');
      const range = document.createRange();
      if (read) range.selectNodeContents(read);
      const first = read ? range.getClientRects()[0] : one.querySelector('.mg-inspect-control :is(input, select)').getBoundingClientRect();
      const middle = Math.round(first.top + first.height / 2);
      // Those a long value has pushed under the panel's foot are not in the picture.
      if (!document.elementFromPoint(label.left + 2, label.bottom + 6)?.closest('.demo-records')) return [];
      return [{ id: one.dataset.field, kind: read ? 'read' : 'written', name: [Math.floor(label.left) - 1, Math.floor(label.right)], value: [Math.floor(first.left) + (read ? -1 : 2), Math.floor(first.right) - (read ? 0 : 2)], middle }];
    });
    const places = () => [...part, ...document.querySelectorAll(`${details} .mg-inspect-control`)].flatMap((one) => { const box = one.getBoundingClientRect(); return [box.x, box.y, box.width, box.height]; });
    const now = places();
    for (const one of part) one.style.alignItems = 'center';
    const before = places();
    for (const one of part) one.style.alignItems = '';
    return { rows, moved: Math.max(...now.map((one, i) => Math.abs(one - before[i]))) };
  }, details);
  const asDrawn = await stampOf('');
  for (const count of [1, 4, 22]) {
    // Words whose second letter is lower than their capital: read as one with the L, the dot of "Line"'s i stood a pixel over it.
    await stampOf(count === 1 ? asDrawn : Array.from({ length: count }, (_, i) => `Row ${i + 1}`).join('\n'));
    const { rows, moved } = await laid();
    const png = readPng(await page.screenshot({ caret: 'hide', animations: 'disabled' }));
    const off = rows.map((one) => {
      const [name, value] = [letterIn(png, ...one.name, one.middle), letterIn(png, ...one.value, one.middle)];
      return { ...one, foot: name && value ? name.foot - value.foot : NaN, middle: name && value ? (name.top + name.foot - value.top - value.foot) / 2 : NaN };
    });
    const unread = off.filter((one) => Number.isNaN(one.foot)).map((one) => one.id);
    const worst = off.reduce((a, b) => (Math.abs(b.foot) > Math.abs(a.foot) ? b : a));
    const furthest = Math.max(...off.map((one) => Math.abs(one.middle)));
    said(
      off.some((one) => one.kind === 'written') && off.some((one) => one.kind === 'read') && !unread.length && Math.abs(worst.foot) <= 0.5 && furthest <= 1,
      `with a read value of ${count} line${count > 1 ? 's' : ''}, every name's letters stand on its value's first line (${off.length} rows; the furthest ${worst.foot.toFixed(2)} px, ${worst.id}, ${worst.kind}) and their middles ${furthest.toFixed(2)} px apart at most${unread.length ? `; not read: ${unread.join(', ')}` : ''}`,
    );
    said(moved < 0.05, `and no value or row has moved or changed size from where a centred name had them (${moved.toFixed(2)} px at most)`);
  }
  await stampOf(asDrawn);

  // Written in: a box as tall; a refusal, Esc, then a count written.
  const count = `${details} .mg-inspect-field[data-field="count"] input`;
  await page.click(count);
  await page.waitForSelector(`${count}:focus`, { timeout: 3000 });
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
  const state = `${details} .mg-inspect-field[data-field="state"] .mg-tagselect`;
  const tag = await measure(`${state} .mg-choice-tag`, 'font-size');
  const named = await measure(`${details} .mg-inspect-field[data-field="state"] .mg-inspect-label`);
  said(near(tag.height, 21) && tag['font-size'] === '12.5px' && Math.abs(tag.y + tag.height / 2 - (named.y + named.height / 2)) <= 1.5, `a choice is a tag ${tag.height} px tall at ${tag['font-size']}, its name beside its middle (${(tag.y + tag.height / 2 - (named.y + named.height / 2)).toFixed(2)} px)`);
  await page.click(state);
  await page.waitForSelector('.mg-tagselect-list [data-value="Low"] .mg-choice-tag');
  await page.click('.mg-tagselect-list [data-value="Low"]');
  await toast('Door seal: state written');
  said(true, 'a choice written as it is chosen');

  const tags = page.locator(`${details} .mg-tagbox-input`);
  const toggle = page.locator(`${details} [role=switch]`);
  const review = page.locator(`${details} .mg-datefield input`);
  const calendar = page.locator(`${details} .mg-field-button`);
  const grid = page.locator('.mg-calendar [data-at]');
  const button = (name) => page.locator('.mg-calendar').getByRole('button', { name, exact: true });
  const key = (name) => page.keyboard.press(name);
  const failure = page.locator(`${details} [role=alert]`);
  said(await tags.count() === 1 && await toggle.count() === 1 && await review.count() === 1, 'the record offers tags, a switch and a calendar');
  const fullDate = '10 December 2026, 9:30 AM UTC';
  said(await review.inputValue() === fullDate, 'Review says its date at rest');
  await review.click();
  said(await review.inputValue() === '2026-12-10T09:30:00Z' && await review.evaluate(el => el.selectionStart === el.selectionEnd), 'one press gives an editable date without a selection');
  await review.press('Tab');
  said(await review.inputValue() === fullDate, 'leaving restores the words');
  await key('Shift+Tab');
  said(await review.evaluate(el => el === document.activeElement && el.value === '2026-12-10T09:30:00Z' && el.selectionStart === 0 && el.selectionEnd === el.value.length), 'come to by the keys, the whole value is chosen, so that typing replaces it');
  await review.press('Tab');
  await review.click();
  await review.fill('not a day');
  await review.press('Tab');
  said(await review.inputValue() === 'not a day' && await failure.count() > 0, 'an unreadable date stays as typed with its reason');
  await review.press('Escape');
  await review.fill('2027-01-01');
  await review.press('Tab');
  await failure.filter({ hasText: '2026 or earlier' }).waitFor({ timeout: 2500 });
  said(await review.inputValue() === '2027-01-01', 'the app can refuse a typed day without replacing the draft');
  await review.press('Escape');
  page.setDefaultTimeout(4000);
  await tags.click();
  await page.getByRole('option', { name: 'Front', exact: true }).click();
  await key('ArrowDown');
  await key('Enter');
  await tags.fill('Spare');
  await key('Enter');
  const chosen = page.locator(`${details} .mg-tag`);
  said((await chosen.allTextContents()).join() === 'Front,Rear,Spare', 'two offers and a new tag are kept together');
  await tags.fill('Extra');
  await key('Enter');
  await failure.waitFor();
  said(await chosen.count() === 3 && (await failure.innerText()).includes('three'), 'the app refuses a fourth tag');
  await tags.fill('');
  await key('Backspace');
  await page.getByRole('button', { name: 'Remove Rear', exact: true }).click();
  said(await chosen.count() === 1, 'Backspace and Remove each take one tag off');
  await key('Escape');
  await toggle.click();
  await page.waitForSelector(`${details} [role=switch][aria-checked=true]`, { timeout: 3000 });
  const track = await toggle.boundingBox();
  const knob = await toggle.locator('span').boundingBox();
  said(await toggle.isChecked() && track.width === 30 && track.height === 18 && knob.width === 14, 'a press turns the 30 by 18 switch with a 14 px knob');
  await toggle.press('Space');
  said(!(await toggle.isChecked()), 'Space turns it back');
  await calendar.click();
  await grid.waitFor();
  const days = page.locator('.mg-calendar-day');
  await page.waitForSelector('.mg-calendar[data-presence=shown]');
  const first = await days.first().boundingBox();
  const second = await days.nth(1).boundingBox();
  said(await days.count() === 42 && near(first.height, 30) && near(second.x - first.x - first.width, 2) && near((await page.locator('.mg-calendar').boundingBox()).width, 268) && near((await button('Today').boundingBox()).height, 26), 'six weeks of 30 px days with 2 px gaps and a 26 px foot fit in 268 px');
  const selected = await measure('.mg-calendar-day[aria-selected=true]', 'background-color', 'font-weight');
  const ring = await measure('.mg-calendar-day[data-today]', 'box-shadow');
  said(selected['background-color'] === 'rgb(38, 38, 38)' && selected['font-weight'] === '650' && ring['box-shadow'].includes('1px'), 'the chosen day is grey at 650 and today has a ring');
  await page.locator('.mg-calendar-day[aria-selected=true]').hover();
  said((await measure('.mg-calendar-day[aria-selected=true]', 'background-color'))['background-color'] === selected['background-color'], 'the chosen day keeps its ground as it is pointed at');
  await button('Previous year').click();
  await key('Enter');
  said(await review.inputValue() === '2025-12-10T09:30:00Z', 'choosing a year back keeps the time');
  await review.press("Tab");
  said(await review.inputValue() === "10 December 2025, 9:30 AM UTC", "a calendar choice reads in words after Tab");
  await review.press('Alt+ArrowDown');
  await grid.waitFor();
  await key('Shift+PageDown');
  await key('ArrowRight');
  await key('Enter');
  said(await review.inputValue() === '2026-12-11T09:30:00Z', 'Shift and Page Down then Right land on the next day a year ahead');
  await calendar.click();
  await button('Today').click();
  said(await review.inputValue() === '2026-12-14T09:30:00Z', 'Today keeps the time too');
  await calendar.click();
  await grid.waitFor();
  for (const name of ['Today', 'Clear', 'Previous year']) {
    await key('Tab');
    said(await button(name).evaluate(one => one === document.activeElement), `Tab reaches ${name}`);
  }
  await key('Shift+Tab');
  await key('Enter');
  said(await review.inputValue() === '', 'Clear by keyboard leaves no day');
  await review.fill('2026-12-10');
  await review.press('Enter');
  await calendar.click();
  await button('Next year').click();
  await key('Enter');
  await failure.waitFor();
  said(await review.inputValue() === '2026-12-10' && (await failure.innerText()).includes('2026'), 'a refused day returns to the last accepted day');
  await review.press("Tab");
  said(await review.inputValue() === "10 December 2026", "a restored plain day reads in words");

  // A row opened by the keys.
  await page.click(`${view} .mg-row:nth-child(2 of .mg-row) .mg-cell:nth-child(3)`);
  await page.keyboard.press('Enter');
  await page.waitForFunction((view) => document.querySelector(`${view} .demo-records-title`)?.textContent === 'Wiper arm', view);
  said(true, 'Enter on a row opens it');
  await toggle.press('Space');
  await failure.waitFor();
  said(!(await toggle.isChecked()) && (await failure.innerText()).includes('stock'), 'a refused switch stays off');
  await calendar.click();
  await grid.waitFor();
  said(await button('Clear').count() === 0 && await button('Today').isDisabled() && (await button('Today').getAttribute('aria-disabled')) === 'true', 'a required day has no Clear and Today explains why it is unavailable');
  await page.setViewportSize({ width: 390, height: 844 });
  // The calendar scales up as it opens, even after the phone rule has taken effect.
  const phone = await page.waitForFunction(() => {
    const day = document.querySelector('.mg-calendar[data-presence=shown] .mg-calendar-day');
    return innerWidth === 390 && day && Math.abs(day.getBoundingClientRect().height - 40) <= 0.5;
  }, null, { timeout: 3000 }).catch(error => {
    if (error.name !== 'TimeoutError') throw error;
  });
  const height = await days.first().evaluate(day => day.getBoundingClientRect().height);
  said(!!phone && near(height, 40), `days are 40 px tall at phone width (found ${height} px)`);
  await page.setViewportSize({ width: 1920, height: 1080 });
  await key('Escape');
  await review.fill('');
  await review.press('Enter');
  said(await review.evaluate(one => one.getAttribute('aria-required') === 'true' && !one.required) && (await failure.last().innerText()).includes('day'), 'a required day says why it cannot be erased');

  await page.click(`${view} .mg-row:nth-child(1 of .mg-row) .mg-cell:nth-child(3)`);
  await page.keyboard.press('Enter');
  await page.waitForFunction((view) => document.querySelector(`${view} .demo-records-title`)?.textContent === 'Door seal', view);
  await page.hover(`${view} .mg-row:nth-child(3 of .mg-row) .mg-cell:nth-child(3)`);
  await pictures.look(page, 'record-details', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });
  await page.evaluate(() => {
    const { preact, jsx: { jsx: h }, kit } = window.moonglassParts;
    const root = document.body.appendChild(document.createElement('div'));
    root.id = 'date-panel';
    root.style.cssText = 'position:fixed;top:0;width:280px;z-index:500';
    const date = { id: 'stamp', label: 'Stamp', kind: 'date', value: '2026-12-10T09:30:00Z' };
    preact.render(h('div', { children: ['details', 'inspector'].flatMap(look => [true, false].map(writes =>
      h(kit.Inspector, { look, writes, parts: [{ fields: [date, { ...date, fixed: true, id: 'fixed' },
        { id: 'day', label: 'Day', kind: 'date', value: '2026-12-10' }] }], onChange: () => { window.touchedDate = true; } }))) }), root);
  });
  const narrow = page.locator('#date-panel');
  const dateTips = narrow.locator('[data-tip="' + fullDate + '"]');
  said(await dateTips.count() === 8 && await dateTips.evaluateAll(nodes => nodes.every(el =>
    getComputedStyle(el).textOverflow === 'ellipsis' && el.getBoundingClientRect().right <= el.closest('#date-panel').getBoundingClientRect().right + 1)),
    'at 280 px both looks give fixed, read-only and editable dates room and a full tip');
  await narrow.locator('input[readonly]').first().press('Enter');
  said(!await page.evaluate(() => window.touchedDate), 'Enter on a date that can only be read writes nothing');
  const firstStamp = narrow.locator('.mg-datefield input').first();
  await firstStamp.press('Tab');
  said(!await page.evaluate(() => window.touchedDate) && await narrow.locator('input').evaluateAll(nodes => nodes.filter(n => n.value === '2026-12-10').length) === 4,
    'no write on visiting, plain days stay as kept');
  await page.evaluate(() => {
    const root = document.querySelector('#date-panel');
    window.moonglassParts.preact.render(null, root);
    root.remove();
  });

  // A form that starts empty and an app that answers later or changes a value from outside.
  await page.evaluate(() => {
    const { preact, hooks, jsx: { jsx: h }, kit } = window.moonglassParts;
    const root = document.body.appendChild(document.createElement('div'));
    root.id = 'review-fields';
    root.style.cssText = 'position:fixed;left:50px;top:60px;width:400px;padding:16px;background:var(--mg-panel-solid);z-index:500';
    function Example() {
      const [problem, report] = hooks.useState(null);
      const [changed, change] = hooks.useState(false);
      const [, draw] = hooks.useState(0);
      window.drawAgain = () => draw((n) => n + 1);
      window.replaceDetailValues = () => change(true);
      const fields = [
        { id: 'batch', label: 'Batch', kind: 'tags', value: changed ? ['New'] : [], onChange: () => new Promise(resolve => { window.answerTags = resolve; }) },
        { id: 'ready', label: 'Ready', kind: 'switch', value: changed, onChange: () => { throw new Error('Check the batch first.'); } },
      ];
      return h('div', { children: [
        h(kit.Field, { label: 'Visit', required: true, problem, children: h(kit.DateField, {
          label: 'Visit', today: '2026-12-14', value: null, onProblem: report, onChange: () => { window.visitChosen = true; },
          unavailable: day => day === '2026-12-14' ? 'Closed for repairs.' : null,
        }) }),
        h(kit.Inspector, { look: 'details', parts: [{ fields }], onChange: () => {} }),
      ] });
    }
    preact.render(h(Example, {}), root);
  });
  const example = page.locator('#review-fields');
  const visit = example.locator('.mg-datefield input');
  const popup = example.locator('.mg-calendar[data-presence=shown]');
  const openVisit = async () => {
    await visit.press('Alt+ArrowDown');
    await popup.waitFor();
  };
  await visit.press('Tab');
  said(await example.locator('[role=alert]').count() === 0, 'Tab leaves an untouched required day silent');
  await openVisit();
  await key('Tab');
  const today = popup.getByRole('button', { name: 'Today' });
  const hasTip = async (text) => page.locator('.mg-tip[data-presence=shown]').filter({ hasText: text }).waitFor({ timeout: 1800 }).then(() => true, () => false);
  said(await today.evaluate(one => one === document.activeElement) && await hasTip('Closed for repairs.'), 'Tab reaches unavailable Today and shows its reason in a tip');
  await key('Enter');
  said(await popup.locator('[role=alert]').count() === 1, 'Enter on unavailable Today explains why inside the calendar');
  await key('Escape');
  await openVisit();
  const closedDay = popup.locator('[aria-label="2026-12-14"]');
  await closedDay.hover();
  said(await hasTip('Closed for repairs.'), 'a closed day has its reason in a tip');
  // aria-disabled still permits a press to explain the refusal.
  await closedDay.click({ force: true });
  said((await popup.locator('[role=alert]').allTextContents()).join() === 'Closed for repairs.', 'a closed day explains why above the calendar foot');
  await key('Escape');
  await openVisit();
  for (let i = 0; i < 4; i++) await key('Shift+Tab');
  said(await hasTip('Previous year') && await page.locator('.mg-tip kbd').innerText() === 'Shift+PageUp', 'the year tip shows its shortcut');
  for (let i = 0; i < 3 && await popup.count(); i++) await key('Enter');
  said(await popup.locator('[aria-label="Previous year"]:focus').count() === 1 && await popup.locator('[aria-label="December 2023"]').count() === 1 && !(await page.evaluate(() => window.visitChosen)), 'three presses on Previous year leave the keyboard there, three years back with no day chosen');
  await key('Escape');
  const batch = example.locator('.mg-tagbox-input');
  await batch.fill('First');
  await batch.press('Enter');
  said(await batch.inputValue() === 'First', 'a tag waits in its box for an answer');
  // An app that shows it is saving draws the same again, before the answer and after it.
  await page.evaluate(() => window.drawAgain());
  await viewOpened(page);
  await page.evaluate(() => window.answerTags('Choose another batch.'));
  await example.getByText('Choose another batch.').waitFor();
  await page.evaluate(() => window.drawAgain());
  await viewOpened(page);
  said(await example.getByText('Choose another batch.').count() === 1, 'a refusal stays while the app only draws the same again');
  said(await batch.inputValue() === 'First', 'a refusal that comes later keeps the tag typed');
  await batch.press('Enter');
  await batch.fill('Second');
  await page.evaluate(() => window.answerTags(null));
  await example.getByText('Choose another batch.').waitFor({ state: 'detached' });
  said(await batch.inputValue() === 'Second', 'an earlier acceptance leaves a newer draft alone');
  await batch.press('Enter');
  await page.evaluate(() => window.answerTags('Choose another batch.'));
  await example.getByText('Choose another batch.').waitFor();
  await example.locator('[role=switch]').click();
  await example.getByText('Check the batch first.').waitFor();
  said(await example.getByText('Check the batch first.').count() === 1, 'a thrown switch refusal appears under its field');
  await page.evaluate(() => window.replaceDetailValues());
  await example.locator('[aria-checked=true]').waitFor();
  said(await example.locator('.mg-inspect-wrong').count() === 0, 'replacing the values clears the old refusals');
  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('records'));
