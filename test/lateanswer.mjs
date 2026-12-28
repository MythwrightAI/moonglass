// A cell's or a new row's save answered late (moonglass-388): the table takes the keyboard only where it is still in the
// table, or nowhere. Whoever has gone on to another box stays there, and the next cell is chosen all the same. The app's
// answers are let go by hand.
//
//   node test/lateanswer.mjs [address]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { launch, reporter } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';

const address = await ownPage();
const { said, end } = reporter();
const browser = await launch();
const page = await browser.newPage({ viewport: { width: 780, height: 620 } });
page.setDefaultTimeout(4000);
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));

/**
 * A table with a box in a line under its last row, under a heading that takes no keyboard, a box outside it and a button
 * that opens a dialog, whose button asks for a new row and closes it in the same press.
 */
function mount({ foot } = {}) {
  const { kit, jsx, preact } = window.moonglassParts;
  const stage = document.getElementById('late') ?? document.body.appendChild(document.createElement('div'));
  stage.id = 'late';
  stage.style.cssText = 'position:fixed;left:0;top:0;width:460px;height:330px;z-index:60;background:var(--mg-panel-solid);color:var(--mg-text);padding:16px';
  preact.render(null, stage);
  window.asks = [];
  const asked = (told) => new Promise((done) => window.asks.push({ told, done }));
  window.rows = [{ name: 'alpha' }, { name: 'beta' }, { name: 'gamma' }];
  let changed = () => {};
  const source = {
    fields: [{ id: 'name', name: 'Name', editable: true }],
    count: () => window.rows.length,
    read: (from, to) => window.rows.slice(from, to),
    listen: (heard) => ((changed = heard), () => {}),
    change: (index, field, value) => asked(value).then((why) => why || void ((window.rows[index] = { [field]: value }), changed())),
    add: (row) => asked(row.name).then((why) => why || void (window.rows.push(row), changed())),
  };
  window.editing = new kit.ViewEditing();
  const table = jsx.jsx(kit.TableView, { label: 'Names', source, foot, editing: window.editing, under: (index) => (index === 2 ? jsx.jsx('input', { class: 'line-box', 'aria-label': 'Note' }) : null) });
  const ask = () => (window.editing.addRow(), draw(false));
  const draw = (open) =>
    preact.render(
      jsx.jsxs('div', {
        children: [
          jsx.jsx('p', { class: 'nowhere', children: 'Orders' }),
          jsx.jsx('input', { class: 'other-box', 'aria-label': 'Search' }),
          jsx.jsx('button', { class: 'opener', onClick: () => draw(true), children: 'Actions' }),
          jsx.jsx('div', { style: { height: '220px', display: 'flex', position: 'relative' }, children: table }),
          jsx.jsx(kit.Dialog, { open, label: 'Actions', onClose: () => draw(false), children: jsx.jsx('button', { class: 'ask', onClick: ask, children: 'New order' }) }),
        ],
      }),
      stage,
    );
  draw(false);
}

const stage = page.locator('#late');
const grid = stage.locator('[role="grid"]');
const editor = stage.locator('.mg-cell-input');
const search = stage.locator('.other-box');
const line = stage.locator('.line-box');
const frames = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done, 0)))));
const press = async (key) => (await page.keyboard.press(key), await frames());
const answer = async (why = null) => (await page.evaluate((w) => window.asks.at(-1).done(w), why), await frames());
const told = () => page.evaluate(() => window.asks.map((one) => one.told));
const inTable = () => page.evaluate(() => document.activeElement === document.querySelector('#late [role="grid"]'));
const chosen = () => stage.locator('.mg-cell.mg-at').first().textContent();
const holds = () => page.evaluate(() => `${document.activeElement.tagName} ${document.activeElement.getAttribute('aria-label') ?? ''}`);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** A cell of the first column, edited to say `words`, with the keyboard in its editor. */
async function edit(row, words) {
  await stage.locator(`[data-cell-row="${row}"][data-cell-column="0"]`).dblclick();
  await frames();
  await editor.selectText();
  await page.keyboard.insertText(words);
}
/** The new row, written in and sent by Enter. */
async function addOne(words) {
  await stage.locator('.mg-row-new [data-cell-column="0"]').click();
  await frames();
  await page.keyboard.insertText(words);
  await press('Enter');
}

/** A new row asked for from a dialog: opened by its button outside the table, the button in it pressed by Enter. */
async function askFromDialog() {
  await stage.locator('.opener').click();
  await frames();
  await page.locator('.ask').focus();
  await press('Enter');
}
/** The new row is open with the keyboard, and what is typed at once is in it. */
async function writtenIn(must) {
  // Waited for, not counted in frames: under a foot the row takes two draws to open, one more than elsewhere.
  await page.waitForFunction(() => document.activeElement?.matches('#late .mg-cell-input'), null, { timeout: 1000 }).catch(() => {});
  must((await editor.count()) === 1, `no new row is open; the keyboard is in ${await holds()}`);
  if (await editor.count()) {
    await page.keyboard.type('delta');
    must((await editor.inputValue()) === 'delta', `the new row says ${JSON.stringify(await editor.inputValue())}; the keyboard is in ${await holds()}`);
  }
}

/** One case: every place it goes wrong, the first said. */
async function check(name, run, options) {
  const wrongs = [];
  const must = (ok, what) => ok || wrongs.push(what);
  errors.length = 0;
  try {
    await page.evaluate(mount, options);
    await frames();
    await run(must);
  } catch (failed) {
    wrongs.push(failed.message.split('\n')[0]);
  }
  must(!errors.length, `an error on the page: ${errors[0]}`);
  said(!wrongs.length, wrongs.length ? `${name}: ${wrongs[0]}${wrongs.length > 1 ? ` (and ${wrongs.length - 1} more)` : ''}` : name);
}

/** Goes to `box`, types, lets the answer come, types on: every letter is to be there, and `next` chosen. */
async function goOn(must, box, next) {
  await box.click();
  await page.keyboard.type('se');
  await answer();
  await page.keyboard.type('arch');
  must((await box.inputValue()) === 'search', `the box says ${JSON.stringify(await box.inputValue())} of "search"; the keyboard is in ${await holds()}`);
  must((await editor.count()) === 0, 'a cell is being edited');
  must((await chosen()) === next, `the chosen cell says ${JSON.stringify(await chosen())}, not ${JSON.stringify(next)}`);
  must((await told()).length === 1, `the app was told ${JSON.stringify(await told())}`);
}

try {
  await page.goto(`${address}/?still&tier=flat`);
  await page.waitForFunction(() => window.moonglassParts && window.moonglassDemo?.app);

  await check('Enter, then a box outside the table: every letter is in that box, and the next cell is chosen', async (must) => {
    await edit(0, 'one');
    await press('Enter');
    await goOn(must, search, 'beta');
    // Back in the table, it goes on from there.
    await grid.focus();
    await press('ArrowDown');
    must((await chosen()) === 'gamma', `↓ once back went to ${JSON.stringify(await chosen())}`);
  });

  await check('Enter, then a box in a line under a row: every letter is in that box', async (must) => {
    await edit(0, 'one');
    await press('Enter');
    await goOn(must, line, 'beta');
  });

  await check('Esc and Tab, then the late answer: the keyboard stays where Tab took it', async (must) => {
    await edit(2, 'three');
    await press('Enter');
    await press('Escape');
    await press('Tab');
    must(await line.evaluate((el) => el === document.activeElement), `Tab went to ${await holds()}`);
    await answer();
    must(await line.evaluate((el) => el === document.activeElement), `the answer moved the keyboard to ${await holds()}`);
    must((await editor.count()) === 0, 'the cell stayed open');
  });

  await check('a new row added, then a box outside the table: every letter is in that box', async (must) => {
    await addOne('delta');
    await goOn(must, search, 'New');
    must(same(await page.evaluate(() => window.rows.map((row) => row.name)), ['alpha', 'beta', 'gamma', 'delta']), 'the row was not added');
  });

  await check('refused with the keyboard elsewhere: the reason is shown, the cell stays open, the keyboard is left', async (must) => {
    await edit(0, 'one');
    await press('Enter');
    await search.click();
    await answer('That name is taken.');
    await page.keyboard.type('search');
    must((await search.inputValue()) === 'search', `the box says ${JSON.stringify(await search.inputValue())}`);
    must((await editor.count()) === 1 && (await editor.inputValue()) === 'one', 'the cell did not stay open with its words');
    must((await stage.locator('.mg-table-said').textContent()) === 'That name is taken.', 'the reason is not shown');
  });

  await check('Enter with the keyboard left alone: the arrows go on from the next cell', async (must) => {
    await edit(0, 'one');
    await press('Enter');
    await answer();
    must(await inTable(), `the keyboard is in ${await holds()}`);
    must((await chosen()) === 'beta', `the chosen cell says ${JSON.stringify(await chosen())}`);
    await press('ArrowDown');
    must((await chosen()) === 'gamma', `↓ went to ${JSON.stringify(await chosen())}`);
  });

  await check('Enter, then a press on nothing that takes the keyboard: the table has it once answered', async (must) => {
    await edit(0, 'one');
    await press('Enter');
    await stage.locator('.nowhere').click();
    await answer();
    must(await inTable(), `the keyboard is in ${await holds()}`);
  });

  await check('a new row added with the keyboard left alone: the table has it', async (must) => {
    await addOne('delta');
    await answer();
    must(await inTable(), `the keyboard is in ${await holds()}`);
  });

  await check('Enter, then the table taken away before the answer: nothing goes wrong on the page (moonglass-394)', async (must) => {
    await edit(0, 'one');
    await press('Enter');
    await page.evaluate(() => window.moonglassParts.preact.render(null, document.getElementById('late')));
    must((await grid.count()) === 0, 'the table is still there');
    await answer();
    must(same(await told(), ['one']), `the app was told ${JSON.stringify(await told())}`);
  });

  await check('a new row asked for during a save, then another box: the row is chosen and the box keeps the keyboard', async (must) => {
    await edit(0, 'one');
    await press('Enter');
    await page.evaluate(() => window.editing.addRow());
    await goOn(must, search, 'New');
  });

  await check('a new row asked for during a save, the keyboard left alone: it is written in', async (must) => {
    await edit(0, 'one');
    await press('Enter');
    await page.evaluate(() => window.editing.addRow());
    await answer();
    must(await editor.evaluate((el) => el === document.activeElement), `the keyboard is in ${await holds()}`);
  });

  await check('a new row asked for from a box outside the table: it is written in, as ever', async (must) => {
    await search.click();
    await page.evaluate(() => window.editing.addRow());
    await frames();
    must(await editor.evaluate((el) => el === document.activeElement), `the keyboard is in ${await holds()}`);
  });

  await check('a new row asked for from a dialog that closes, nothing being saved: it is written in', async (must) => {
    await askFromDialog();
    await writtenIn(must);
  });

  await check('a new row asked for from a dialog during a save: once answered it is written in', async (must) => {
    await edit(0, 'one');
    await press('Enter');
    await askFromDialog();
    await answer();
    await writtenIn(must);
  });

  await check('a new row asked for from a dialog during a save, then another box: the box keeps the keyboard', async (must) => {
    await edit(0, 'one');
    await press('Enter');
    await askFromDialog();
    await goOn(must, search, 'New');
  });

  await check(
    'a new row asked for from a dialog, the table with a foot: it is written in',
    async (must) => {
      await askFromDialog();
      await writtenIn(must);
    },
    { foot: {} },
  );
} finally {
  await browser.close();
}
process.exit(end('lateanswer'));
