// The table that edits, in the built demo's Parts view, in a headless Chromium (helpers in src/check/browser.mjs),
// with the keyboard alone but for the first click:
//
// - a cell is chosen with a click and the keys; Enter edits it, Enter saves and goes down; typing begins an edit, Tab
//   saves and goes right, Shift+Tab left; Esc leaves it as it was;
// - a number, a choice, a day and a checkbox are each edited as they are; the app's no is shown with its sentence;
// - the New row is filled in a cell at a time and added with Enter, or refused with a sentence;
// - the table's keys are in the ? sheet, every command has keys, and the chosen cell's glow is drawn at full only.
//
//   node test/cells.mjs [address]     the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable } from '../src/check/browser.mjs';

const address = process.argv[2] ?? 'http://127.0.0.1:7791';
const browser = await launch();
const { said, end } = reporter();
const pictures = baselines('cells', said);
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('pageerror', (error) => said(false, `the page threw: ${error.message}`));
  await page.goto(address);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.click('[role="tab"]:has-text("Parts")');
  const table = '[data-view="parts"] .mg-table';
  await page.waitForSelector(`${table} .mg-row`);
  // Paused, so the line's frames do not crowd the check.
  await page.keyboard.press('p');

  const cell = (row, col) => page.locator(`${table} .mg-row[aria-rowindex="${row + 2}"] [role="gridcell"]`).nth(col);
  const text = async (row, col) => (await cell(row, col).textContent()).trim();
  const chosen = () =>
    page.evaluate((selector) => {
      const at = document.querySelector(`${selector} .mg-at`);
      const row = at?.closest('.mg-row');
      return at && row ? [Number(row.getAttribute('aria-rowindex')) - 2, [...row.querySelectorAll('[role="gridcell"]')].indexOf(at)] : null;
    }, table);
  const editing = () => page.evaluate(() => document.activeElement?.matches('.mg-cell-input') ?? false);
  const alert = async () => ((await page.locator(`${table} .mg-table-said`).count()) ? (await page.locator(`${table} .mg-table-said`).textContent()).trim() : '');

  await cell(0, 0).click();
  said(JSON.stringify(await chosen()) === '[0,0]', 'a click chooses the cell');
  await page.keyboard.press('Enter');
  said(await editing(), 'Enter edits it');
  await page.keyboard.press('Control+a');
  await page.keyboard.type('Cross member');
  await page.keyboard.press('Enter');
  await page.waitForFunction((selector) => document.activeElement?.matches(selector), table);
  said((await text(0, 0)) === 'Cross member' && JSON.stringify(await chosen()) === '[1,0]', `Enter saves and goes down (${await text(0, 0)}, now at ${await chosen()})`);

  await page.keyboard.type('Gearbox, six speed');
  await page.keyboard.press('Tab');
  await page.waitForFunction((selector) => document.activeElement?.matches(selector), table);
  said((await text(1, 0)) === 'Gearbox, six speed' && JSON.stringify(await chosen()) === '[1,1]', 'typing begins an edit with what was typed; Tab saves and goes right');
  await page.keyboard.press('Shift+Tab');
  said(JSON.stringify(await chosen()) === '[1,0]', 'Shift+Tab goes left');

  await page.keyboard.press('ArrowDown');
  await page.keyboard.type('Nothing kept');
  await page.keyboard.press('Escape');
  said((await text(2, 0)) === 'Door, left' && !(await editing()), 'Esc leaves the cell as it was');

  await page.keyboard.press('Enter');
  await page.keyboard.press('Control+a');
  await page.keyboard.press('Backspace');
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${table} .mg-table-said`);
  said((await alert()) === 'A part needs a name.' && (await editing()), `the app's no is shown with its sentence, the cell still being edited ("${await alert()}")`);
  await page.keyboard.press('Escape');
  said((await alert()) === '' && (await text(2, 0)) === 'Door, left', 'Esc then leaves it as it was, and the sentence goes');

  // A number: what is not one is refused before the app is asked; one is saved.
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.type('lots');
  await page.keyboard.press('Enter');
  said((await alert()).startsWith('Qty takes a number'), `a number column refuses what is not one ("${await alert()}")`);
  await page.keyboard.press('Control+a');
  await page.keyboard.type('30');
  await page.keyboard.press('Enter');
  await page.waitForFunction((selector) => document.activeElement?.matches(selector), table);
  said((await text(2, 2)) === '30', 'and saves one');

  // A choice from its list.
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Enter');
  said(await page.evaluate(() => document.activeElement?.tagName === 'SELECT'), 'a choice is edited with its list');
  await page.selectOption(`${table} select.mg-cell-input`, 'Paint');
  await page.keyboard.press('Enter');
  await page.waitForFunction((selector) => document.activeElement?.matches(selector), table);
  said((await text(2, 1)) === 'Paint', 'and saved from it');

  // A day.
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  said(await page.evaluate(() => document.activeElement?.getAttribute('type') === 'date'), 'a day is edited with a date field');
  await page.fill(`${table} input.mg-cell-input`, '2027-03-04');
  await page.keyboard.press('Enter');
  await page.waitForFunction((selector) => document.activeElement?.matches(selector), table);
  said((await text(2, 3)) === '2027-03-04', 'and saved');

  // A checkbox: Space ticks it.
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowRight');
  const before = await cell(2, 4).locator('.mg-check').getAttribute('aria-label');
  await page.keyboard.press('Space');
  await page.waitForFunction(([selector, was]) => document.querySelector(`${selector} .mg-row[aria-rowindex="4"] [role="gridcell"]:nth-of-type(6) .mg-check`)?.getAttribute('aria-label') !== was, [table, before]);
  said(before === 'No' && (await cell(2, 4).locator('.mg-check').getAttribute('aria-label')) === 'Yes', 'Space ticks a checkbox cell');

  // A column that may not be edited is not.
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  said(!(await editing()), 'a column that does not say it may be changed is not edited');

  // The New row.
  await page.keyboard.press('End');
  const rows = await page.locator(`${table} .mg-row`).count();
  said((await page.locator(`${table} .mg-row-new`).textContent()).includes('New part') && (await chosen())?.[0] === rows - 1, 'End reaches the New row, at the end');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Wing mirror');
  await page.keyboard.press('Tab');
  await page.selectOption(`${table} select.mg-cell-input`, 'Body');
  await page.keyboard.press('Tab');
  await page.keyboard.type('6');
  await page.keyboard.press('Enter');
  await page.waitForFunction(([selector, count]) => document.querySelectorAll(`${selector} .mg-row`).length === count + 1, [table, rows]);
  const added = (await page.locator(`${table} .mg-row`).nth(rows - 1).textContent()) ?? '';
  said(added.includes('Wing mirror') && added.includes('Body') && added.includes('6') && (await chosen())?.[0] === rows, `the New row is filled in a cell at a time and added with Enter ("${added}"), the New row chosen again`);
  await page.keyboard.press('Enter');
  await page.keyboard.type('Gearbox, six speed');
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${table} .mg-table-said`);
  said((await alert()).startsWith('There is a part called Gearbox, six speed already'), `a row the app will not add is refused with its sentence ("${await alert()}")`);
  await page.keyboard.press('Escape');
  said((await page.locator(`${table} .mg-row`).count()) === rows + 1 && !(await editing()), 'Esc lets the New row go');

  // The sheet and the keys.
  const missing = await unreachable(page);
  said(missing.length === 0, `every command has keys or is palette-only${missing.length ? `: ${missing.join(', ')}` : ''}`);
  await page.click('[role="tab"]:has-text("Stations")');
  await page.click('[data-view="stations"] .mg-table');
  await page.keyboard.press('?');
  await page.waitForSelector('.mg-sheet');
  const sheet = await page.locator('.mg-sheet').textContent();
  said(['In a table', 'Editing a cell of a table', 'Save the cell and go down', 'Save the cell and go right', 'Leave the cell as it was', 'Tick or untick a checkbox cell'].every((one) => sheet.includes(one)), 'the ? sheet lists the table\'s keys, in a table and editing a cell');
  await page.keyboard.press('Escape');

  // Switches in a row (moonglass-247), in grid iron: measured, turned at once while the app is asked, refused and put back, by Space,
  // no row opened by one, a press twice turning it twice, and one that may not be turned faint.
  const wore = await page.evaluate(() => ({ theme: document.documentElement.dataset.theme ?? null, light: document.documentElement.hasAttribute('data-light') }));
  await page.evaluate(() => {
    document.documentElement.dataset.theme = 'grid-iron';
    const { preact, jsx, hooks, kit } = window.moonglassParts;
    const box = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'check-switch' }));
    box.style.cssText = 'position:fixed;left:200px;top:100px;width:460px;height:190px;z-index:60;background:var(--mg-panel-solid)';
    window.switchOpened = [];
    window.switchAsked = [];
    const Agents = () => {
      const [rows, set] = hooks.useState([['Line keeper', true, true], ['Night watch', false, true], ['Painter', false, false]].map(([name, listens, plans]) => ({ name, listens, plans })));
      const source = hooks.useMemo(() => ({
        fields: [{ id: 'name', name: 'Name', width: 180 }, { id: 'listens', name: 'Listens', width: 110, kind: 'checkbox', tickAs: 'switch', editable: true }, { id: 'plans', name: 'Plans', width: 110, kind: 'checkbox', tickAs: 'switch' }],
        count: () => rows.length, read: (from, to) => rows.slice(from, to), stands: () => 'here',
        change: (at, field, value) => new Promise((done) => {
          window.switchAsked.push(`${rows[at].name} ${value}`);
          window.switchAnswer = (why) => { if (!why) set(rows.map((one, n) => (n === at ? { ...one, [field]: value } : one))); done(why); };
        }),
      }), [rows]);
      return jsx.jsx(kit.TableView, { source, label: 'Agents turned', look: 'grid', rowKey: (row) => row.name, onOpen: (row) => window.switchOpened.push(row.name) });
    };
    preact.render(jsx.jsx(Agents, {}), box);
  });
  const agents = '#check-switch [role="grid"]';
  const flag = (row, name) => page.locator(`${agents} .mg-row`, { hasText: row }).locator(`[role="switch"][aria-label="${name}"]`);
  await page.waitForSelector(`${agents} [role="switch"]`);
  const states = () => page.evaluate((agents) => [...document.querySelectorAll(`${agents} [role="switch"]`)].map((one) => (one.getAttribute('aria-checked') === 'true' ? 'on' : 'off')).join(), agents);
  const until = (want) => page.waitForFunction(([agents, want]) => [...document.querySelectorAll(`${agents} [role="switch"]`)].map((one) => (one.getAttribute('aria-checked') === 'true' ? 'on' : 'off')).join() === want, [agents, want], { timeout: 3000 }).then(() => true, () => false);
  const laid = await page.evaluate((agents) => {
    const [may, not] = [...document.querySelectorAll(`${agents} .mg-row [role="switch"]`)];
    const b = may.getBoundingClientRect();
    const cell = may.closest('.mg-cell').getBoundingClientRect();
    return { size: `${b.width}x${b.height}`, knob: may.firstElementChild.getBoundingClientRect().width, middle: b.top + b.height / 2 - cell.top - cell.height / 2, left: b.left - cell.left, faint: getComputedStyle(not).opacity, full: getComputedStyle(may).opacity };
  }, agents);
  said(laid.size === '30x18' && laid.knob === 14 && Math.abs(laid.middle) < 1 && laid.left < 14 && laid.faint === '0.5' && laid.full === '1', `a switch in a row is ${laid.size} with a knob of ${laid.knob}, one that may not be turned faint (${laid.faint})`);
  await page.mouse.move(2, 2);
  const switchShot = async (name) => {
    await page.evaluate(() => Promise.all(document.querySelector('#check-switch').getAnimations({ subtree: true }).map((one) => one.finished.catch(() => null))));
    await pictures.look(page, name, { clip: await page.locator('#check-switch').boundingBox() });
  };
  await switchShot('cell-switches');
  await page.evaluate(() => document.documentElement.setAttribute('data-light', ''));
  await switchShot('cell-switches-light');
  await page.evaluate(() => document.documentElement.removeAttribute('data-light'));
  await flag('Night watch', 'Listens').click();
  const atOnce = await until('on,on,on,on,off,off');
  await page.evaluate(() => window.switchAnswer('Night watch has no key, so it cannot listen.'));
  const put = await until('on,on,off,on,off,off');
  await page.waitForSelector('#check-switch .mg-table-said', { timeout: 3000 }).catch(() => {});
  const why = await page.locator('#check-switch .mg-table-said').textContent().catch(() => null);
  said(atOnce && put && why === 'Night watch has no key, so it cannot listen.', `turned by a press it shows so at once, and refused it goes back and says why (${why})`);
  await page.keyboard.press('Space');
  const keyed = await until('on,on,on,on,off,off');
  await page.evaluate(() => window.switchAnswer());
  await page.waitForFunction((agents) => document.querySelector(agents).getAttribute('aria-busy') !== 'true', agents, { timeout: 3000 }).catch(() => {});
  const stays = await states();
  await flag('Painter', 'Plans').click({ force: true });
  await flag('Painter', 'Plans').dblclick({ force: true });
  const asked = await page.evaluate(() => window.switchAsked.join());
  await flag('Painter', 'Listens').dblclick();
  const twice = await page.evaluate(() => window.switchAsked.length);
  await page.evaluate(() => window.switchAnswer());
  const opened = await page.evaluate(() => window.switchOpened.join());
  said(keyed && stays === 'on,on,on,on,off,off' && asked === 'Night watch true,Night watch true' && twice === 3 && opened === '', `Space turns it too, one that may not be turned asks nothing, and no press on one opens its row (${asked}; ${opened || 'none opened'})`);
  await page.evaluate((wore) => {
    window.moonglassParts.preact.render(null, document.querySelector('#check-switch'));
    document.querySelector('#check-switch').remove();
    if (wore.theme === null) delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = wore.theme;
    document.documentElement.toggleAttribute('data-light', wore.light);
  }, wore);

  // A cell chosen by a press has no mark of its own, only its row (moonglass-348). The first arrow marks the cell it goes to: it
  // glows at full, and has a plain line at flat.
  await page.click('[role="tab"]:has-text("Parts")');
  await cell(0, 0).click();
  const glow = async (tier) => {
    await page.click(`.mg-segments button:has-text("${tier}")`);
    await cell(0, 0).click();
    const marks = () => page.evaluate((selector) => {
      const at = document.querySelector(`${selector} .mg-at`);
      return { cell: getComputedStyle(at).boxShadow, row: getComputedStyle(at.closest('.mg-row')).boxShadow };
    }, table);
    const pressed = await marks();
    await page.keyboard.press('ArrowDown');
    await page.waitForFunction((selector) => document.querySelector(`${selector} .mg-at`)?.closest('.mg-row').getAttribute('aria-rowindex') === '3', table);
    return { pressed, keyed: (await marks()).cell };
  };
  const full = await glow('full');
  const flat = await glow('flat');
  said([full, flat].every((one) => one.pressed.cell === 'none' && one.pressed.row.includes('inset')), `a press marks the row and not the cell, at full and at flat (cell ${flat.pressed.cell}; row ${flat.pressed.row})`);
  said(full.keyed.includes('14px') && !flat.keyed.includes('14px') && flat.keyed.includes('inset'), `an arrow marks the cell, which glows at full only (full: ${full.keyed}; flat: ${flat.keyed})`);

  // Reduced motion: calm, so nothing in the table eases.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  await page.click('[role="tab"]:has-text("Parts")');
  await page.waitForSelector(`${table} .mg-row`);
  const calm = await page.evaluate((selector) => [document.documentElement.dataset.motion, getComputedStyle(document.querySelector(`${selector} .mg-row`)).transitionDuration], table);
  said(calm[0] === 'calm' && calm[1].split(',').every((one) => parseFloat(one) === 0), `asked for reduced motion, the table changes at once (${calm.join(', ')})`);
} finally {
  await browser.close();
}
process.exit(end('cells'));
