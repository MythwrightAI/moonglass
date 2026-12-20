// A first app (moonglass-166): the small whole app `panel.mjs new --app` makes has nothing wrong with it as it comes, its
// types and tests with it, and a fault put into it is told. Opened as one page it is used: an item added by its key and
// named, removed from a row's menu and brought back by Undo, a row pressed the while still opened, there again after a reload, saved to a file. In a sandboxed
// frame, where nothing is kept and the system's own dialogs are refused, it says so and the file is still saved.
//
//   node test/firstapp.mjs     (it serves itself; the address the suite gives is not used)

import { execFile } from 'node:child_process';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join, resolve } from 'node:path';
import { launch, reporter } from '../src/check/browser.mjs';

const { said, end } = reporter();
const ROOT = resolve(import.meta.dirname, '..');
const OUT = join(ROOT, `test/out/firstapp-${process.pid}`);
const folder = join(OUT, 'src');
const panel = (...args) => new Promise((done) => execFile(process.execPath, [join(ROOT, 'scripts/panel.mjs'), ...args], { cwd: ROOT }, (error, out, err) => done({ code: error?.code ?? 0, out: out + err })));

let browser;
let server;
try {
  const made = await panel('new', 'stock-room', '--app', '--to', folder);
  said(made.code === 0 && /small whole app/.test(made.out) && /work\.ts/.test(made.out), 'an app is made in the folder named, and says what each of its files is');
  const looked = await panel('look', folder);
  said(looked.code === 0 && /^3 panels, \d+ commands, 3 states$/m.test(looked.out) && /states\.png/.test(looked.out), `as it comes nothing is wrong with it (${looked.out.trim().split('\n').at(-1)})`);

  const main = readFileSync(join(folder, 'main.tsx'), 'utf8');
  // A line of the app's written another way since would leave the app as it was, and the fault never put in.
  const swapped = (text, from, to) => {
    if (!text.includes(from)) throw new Error(`the first app no longer says ${JSON.stringify(from)}: write here what it says now`);
    return text.replace(from, () => to);
  };
  const fault = async (what, from, to, wanted) => {
    writeFileSync(join(folder, 'main.tsx'), swapped(main, from, to));
    const { code, out } = await panel('look', folder);
    said(code === 1 && wanted.test(out), `${what} is told (${(wanted.exec(out)?.[0] ?? out.slice(0, 300)).replace(/\s+/g, ' ').slice(0, 120)})`);
    writeFileSync(join(folder, 'main.tsx'), main);
  };
  await fault('a command with no key', "'mod+o': 'file.open'", '', /no key reaches the command file\.open/);
  await fault('something asked of the network', 'const files = localFiles();', "const files = localFiles();\nvoid fetch('http://127.0.0.1:9/').catch(() => {});", /it asks the network for http:\/\/127\.0\.0\.1:9/);
  await fault('code that does not build', "from './work.ts';", "from './works.ts';", /it does not build:\nmain\.tsx:\d+: /);

  await fault("a key of the kit's bound to something else", "'alt+n': 'item.add'", "'alt+up': 'item.add'", /warned of: Alt\+Up is a key of the kit's, place\.up .*takes: true/);
  await fault('a state that cannot be come to', "    return {\n      dispose: work.dispose,", "    app.commands.add({ id: 'never', name: 'Never', paletteOnly: true, run: () => {} });\n    work.change([], 'Nothing');\n    return {\n      dispose: work.dispose,", /the state “one that is low” was not come to: nothing to press says "Gloves, large"/);
  const panels = readFileSync(join(folder, 'panels.tsx'), 'utf8');
  writeFileSync(join(folder, 'panels.tsx'), swapped(panels, ' rowKey={(row) => String(row.id)}', ''));
  const unkeyed = await panel('look', folder);
  writeFileSync(join(folder, 'panels.tsx'), panels);
  said(unkeyed.code === 1 && /warned of: Items: its rows can be pressed and have no rowKey/.test(unkeyed.out), 'a table whose rows may be pressed and have no key is told');

  const out = join(OUT, 'dist/index.html');
  writeFileSync(join(folder, 'main.tsx'), swapped(main, '{ shared: kept });', "{ shared: kept, panelMenu: { name: 'Widgets', label: panel => panel.title } });"));
  const one = await panel('page', folder, '--out', out);
  const html = readFileSync(out, 'utf8');
  said(one.code === 0 && !/<link|<script[^>]+src=/.test(html), `one page is written with everything in it (${Math.round(html.length / 1024)} KB)`);
  server = createServer((asked, answer) => answer.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(asked.url === '/framed' ? '<!doctype html><iframe sandbox="allow-scripts allow-downloads" src="/" style="width:1300px;height:800px"></iframe>' : html));
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  const home = `http://127.0.0.1:${server.address().port}`;

  browser = await launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(home);
  const rows = (where) => where.locator('.mg-row:not(.mg-band)');
  await rows(page).first().waitFor();
  const widgets = page.locator('.tpl-menu-name', { hasText: /^Widgets$/ });
  await widgets.click({ timeout: 3000 });
  const lines = page.getByRole('menuitemcheckbox');
  const titles = await lines.locator('.tpl-menu-label').allTextContents();
  const command = await page.evaluate(() => window.app.commands.get('panel.levels').name);
  said(titles.join(', ') === 'Items, One item, Levels' && command === 'Show or hide Levels', 'Widgets shows titles alone and keeps Show or hide Levels for the palette and keys');
  await lines.last().click();
  await widgets.click();
  said(await lines.last().getAttribute('aria-checked') === 'false', 'pressing Levels clears its check in Widgets');
  await lines.last().click();
  // As it comes no words are under 12 px; a dense app lowers the least by a token.
  const least = () => page.evaluate(() => Math.min(...[...document.querySelectorAll('body *')].filter((one) => one.checkVisibility() && [...one.childNodes].some((node) => node.nodeType === 3 && node.textContent.trim())).map((one) => parseFloat(getComputedStyle(one).fontSize))));
  const usual = await least();
  await page.evaluate(() => window.app.tokens.apply({ 'least-words': 0 }));
  const dense = await least();
  await page.evaluate(() => window.app.tokens.apply({}, { whole: true }));
  said(usual >= 12 && dense < 12, `no words are drawn under 12 px as it comes (${usual} px), and a dense app's may be (${dense} px)`);

  // The keys the page says are taken are those that are, anywhere in an app as it comes.
  const taken = await page.evaluate(() => [...new Set(window.app.bindings().filter((one) => one.context === 'anywhere' && !/^(item|file|edit)\./.test(one.command ?? '')).map((one) => one.keys))]);
  const written = readFileSync(join(ROOT, 'docs/first-app.md'), 'utf8').split('## The keys that are taken')[1].split('\n## ')[0];
  const inTable = new Set([...written.matchAll(/`([^`]+)`/g)].map((one) => one[1].toLowerCase()));
  const unsaid = taken.filter((keys) => !inTable.has(keys) && !/^alt\+[1-9]$/.test(keys));
  said(taken.length > 15 && unsaid.length === 0, `every key that is taken is in the table of them (${unsaid.join(', ') || `${taken.length} of them`})`);

  // A key bound to the work while nothing is typed leaves a button its Space.
  await page.evaluate(() => window.app.keymaps.add({ id: 'check', bindings: [{ keys: 'space', command: 'item.add', context: 'not-typing', layer: 'package' }] }));
  await page.locator('.tpl-menu-name').first().focus();
  await page.keyboard.press('Space');
  const menu = await page.locator('.tpl-menu-list').first().waitFor({ timeout: 3000 }).then(() => true, () => false);
  const kept = await rows(page).count();
  await page.keyboard.press('Escape');
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Space');
  await page.waitForFunction(() => document.querySelectorAll('.mg-row:not(.mg-band)').length === 4, undefined, { timeout: 3000 }).catch(() => {});
  const added = await rows(page).count();
  await page.evaluate(() => (window.app.run('edit.undo'), window.app.keymaps.remove?.('check')));
  said(menu && kept === 3 && added === 4, `Space bound to the work presses a button that has the keyboard, and does the work where none has (${kept}, then ${added})`);

  await page.keyboard.press('Alt+n');
  await page.waitForFunction(() => document.activeElement?.matches('.stock-room-one input'));
  await page.keyboard.type('Tape, 50 mm');
  await page.keyboard.press('Enter');
  const four = await page.waitForFunction(() => [...document.querySelectorAll('.mg-row')].some((row) => row.textContent.includes('Tape, 50 mm')), undefined, { timeout: 5000 }).then(() => true, () => false);
  said(four && (await rows(page).count()) === 4, 'Alt+N adds an item with the keyboard in its name, and what is typed there is in the table');

  await rows(page).nth(1).click({ button: 'right' });
  await page.locator('[role="menuitem"]:has-text("Remove")').click();
  await page.waitForFunction(() => document.querySelectorAll('.mg-row:not(.mg-band)').length === 3);
  const gone = !(await page.locator('.mg-view').first().innerText()).includes('Gloves');
  await page.locator('.mg-toast button:has-text("Undo")').click();
  await page.waitForFunction(() => document.querySelectorAll('.mg-row:not(.mg-band)').length === 4);
  said(gone, "an item is removed from its row's menu, and Undo on the notice brings it back");

  // A row that comes back above one being pressed moves it on, and the press is its still (moonglass-168).
  await rows(page).nth(0).click({ button: 'right' });
  await page.locator('[role="menuitem"]:has-text("Remove")').click();
  await page.waitForFunction(() => document.querySelectorAll('.mg-row:not(.mg-band)').length === 3);
  const tape = await page.locator('.mg-row:has-text("Filters for the paint booth")').boundingBox();
  await page.mouse.move(tape.x + 120, tape.y + tape.height / 2);
  await page.mouse.down();
  await page.keyboard.press('Control+z');
  await page.waitForFunction(() => document.querySelectorAll('.mg-row:not(.mg-band)').length === 4);
  await page.mouse.up();
  const open = await page.waitForFunction(() => document.querySelector('.stock-room-one input')?.value.startsWith('Filters'), undefined, { timeout: 5000 }).then(() => true, () => false);
  said(open, 'a row pressed as another comes back above it is the one opened');

  await page.reload();
  await rows(page).first().waitFor();
  said((await rows(page).count()) === 4 && (await page.locator('.mg-view').first().innerText()).includes('Tape, 50 mm'), 'what was made is there when the page is opened again');

  // A panel narrower than its table says that there are more columns, until the last is in sight (moonglass-169).
  const more = () => page.evaluate(() => { const table = document.querySelector('.mg-table'); return { more: table.dataset.more !== undefined, faded: getComputedStyle(table).maskImage !== 'none' }; });
  const frames = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(done)))));
  const wide = await more();
  await page.setViewportSize({ width: 780, height: 900 });
  await frames();
  const narrow = await more();
  await page.evaluate(() => (document.querySelector('.mg-table').scrollLeft = 10000));
  await frames();
  const at = await more();
  await page.setViewportSize({ width: 1440, height: 900 });
  said(!wide.more && narrow.more && narrow.faded && !at.more, `a table cut off at its panel's edge fades there, and not at its end (${[wide, narrow, at].map((one) => one.more).join(', ')})`);

  // In a frame of no origin, as a prototype is shown.
  await page.goto(`${home}/framed`);
  const frame = page.frameLocator('iframe');
  await rows(frame).first().waitFor();
  const told = await frame.locator('.tpl-said').innerText({ timeout: 5000 });
  await rows(frame).first().click();
  const [saved] = await Promise.all([page.waitForEvent('download', { timeout: 10000 }), page.keyboard.press('Control+s')]);
  const items = JSON.parse(readFileSync(await saved.path(), 'utf8'));
  said(/gone when the page is closed/.test(told) && (await rows(frame).count()) === 3 && saved.suggestedFilename() === 'stock-room.json' && items.length === 3, `in a sandboxed frame it says that nothing is kept, and a file is still saved (${saved.suggestedFilename()}, ${items.length} items)`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser?.close();
  server?.close();
  rmSync(OUT, { recursive: true, force: true });
}
process.exit(end('firstapp'));
