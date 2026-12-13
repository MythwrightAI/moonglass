// Vim mode (decision 0041), on the demo: off until turned on in Help and settings; then the Notes field starts in
// Normal, a letter that is no command is not typed, i writes and Esc stops, operators and motions change the words, u
// takes a change back and . does it again, Visual Line and Visual choose and act, the status line says the mode, Enter
// sends only in Insert, the app's own keys still work, the registers are the page's, and turned off it is gone. Its
// shot is held to a baseline.
//
//   node test/vim.mjs [address] [--shots] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('vim', said);
const browser = await launch();

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  const field = page.locator('.notes .mg-composer-field');
  const value = () => field.inputValue();
  const mode = () => page.evaluate(() => { const one = document.querySelector('.mg-vim-status'); return one && !one.hidden ? one.textContent : null; });
  const keys = async (typed) => {
    for (const one of typed.match(/<[^>]+>|./g)) await page.keyboard.press(one.startsWith('<') ? one.slice(1, -1) : one);
  };

  // Off, the field takes letters as ever.
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Alt+n');
  await field.waitFor();
  // Opening a view gives the keyboard to it a frame later: the field is focused after that.
  await page.waitForTimeout(250);
  await field.focus();
  await page.keyboard.type('q');
  const off = await value();
  await page.keyboard.press('Backspace');
  await page.waitForFunction(() => document.querySelector('.notes .mg-composer-field')?.value === '');
  await page.waitForTimeout(100);

  // Turned on in Help and settings.
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('F1');
  await page.waitForSelector('.mg-dialog');
  await page.click('.mg-dialog-section:has-text("Settings")');
  await page.check('label:has-text("Vim mode in text fields") input');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  await field.focus();
  const normal = await mode();
  await keys('q');
  const eaten = await value();
  said(off === 'q' && normal === 'NORMAL' && eaten === '', `off, letters are typed; on, the field starts in Normal (${normal}) and a letter that is no command is not typed`);

  // i writes, Esc stops; operators and motions; u and .
  await keys('i');
  const inserting = await mode();
  await page.keyboard.type('the body line');
  await keys('<Escape>');
  const written = await value();
  await keys('bdw');
  const deleted = await value();
  await keys('u');
  const back = await value();
  await keys('0cw');
  await page.keyboard.type('one');
  await keys('<Escape>w.');
  const again = await value();
  said(inserting === '-- INSERT --' && written === 'the body line' && deleted === 'the body ' && back === 'the body line' && again === 'one one line', `i writes and Esc stops; dw, u, cw and . (${again})`);

  // Visual Line and Visual: yy p, V d, v e y and P; the status line says the mode.
  await keys('yyp');
  const two = await value();
  await keys('V');
  const visualLine = await mode();
  // The pointer put where the shot is the same each time: left where the page began, it stood over the edge between
  // the panes in one run and not in another, as the panes settled (the edge lit when hovered).
  await page.mouse.move(700, 845);
  await pictures.look(page, 'vim-visual-line', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });
  await keys('d');
  const one = await value();
  await keys('0veyP');
  const put = await value();
  said(two === 'one one line\none one line' && visualLine === '-- VISUAL LINE --' && one === 'one one line' && put === 'oneone one line', `yy and p, Visual Line and d, Visual and y (${put}); the status line says ${visualLine}`);

  // / searches, the words typed said in the status line; n finds it again round the end.
  await keys('0/line');
  const searching = await mode();
  await keys('<Enter>');
  const found = await field.evaluate((box) => box.selectionStart);
  await keys('n');
  const foundAgain = await field.evaluate((box) => box.selectionStart);
  said(searching === '/line' && found === 11 && foundAgain === 11, `/ searches, said as it is typed (${searching}), and n finds it again round the end (at ${found}, then ${foundAgain})`);

  // Enter sends in Insert only; the app's own keys still work in Normal.
  const notes = () => page.locator('.notes .notes-note').count();
  const before = await notes();
  await keys('<Enter>');
  const normalEnter = await notes();
  await keys('A<Enter>');
  // Sent once the line has taken it (the demo's line takes 0.7 s), the field empty again.
  await page.waitForSelector('.notes .notes-note .mg-sending[data-state="sent"]', { timeout: 5000 }).catch(() => {});
  await page.waitForFunction(() => document.querySelector('.notes .mg-composer-field')?.value === '' && !document.querySelector('.notes .mg-composer-field')?.disabled, null, { timeout: 5000 }).catch(() => {});
  const sent = await notes();
  await field.focus();
  const afterSend = await mode();
  await page.keyboard.press('Control+k');
  await page.waitForTimeout(300);
  const palette = await page.locator('.mg-palette:not([data-presence="leaving"])').count();
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  said(normalEnter === before && sent === before + 1 && palette === 1, `Enter in Normal moves and sends nothing; in Insert it sends (${before} then ${sent} notes); Ctrl+K still opens the palette`);

  // The registers are the page's: yanked in Notes, put in another box.
  // Still in Insert after sending, the field empty again.
  await field.focus();
  await page.keyboard.type('gearbox');
  await keys('<Escape>0yiw');
  await page.keyboard.press('Alt+u');
  const other = page.locator('.demo-attached-composer .mg-composer-field');
  await other.waitFor();
  await page.waitForTimeout(250);
  await other.focus();
  await keys('p');
  const elsewhere = await other.inputValue();
  said(elsewhere === 'gearbox', `what is yanked in one box is put in another (${elsewhere}); ${afterSend}`);

  // Turned off in Help and settings, the field takes letters again and the status line goes.
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('F1');
  await page.waitForSelector('.mg-dialog');
  await page.click('.mg-dialog-section:has-text("Settings")');
  await page.uncheck('label:has-text("Vim mode in text fields") input');
  await page.keyboard.press('Escape');
  // The dialog gone, then the field holding the keyboard, and the letter typed at once: a key that comes before the
  // frame the box lets go of the letter Vim had under its caret is typed after it, never over it (it was, one copy in
  // three, when the frames were slow).
  await page.waitForFunction(() => !document.querySelector('.mg-dialog'), null, { timeout: 5000 });
  await other.focus();
  await page.waitForFunction(() => document.activeElement?.matches('.demo-attached-composer .mg-composer-field'), null, { timeout: 2000 });
  await page.keyboard.type('x');
  const typedOff = await other.inputValue();
  const offNow = await page.evaluate(() => window.moonglassDemo.app.settingValues.get('vim'));
  said(typedOff === 'gearboxx' && (await mode()) === null && offNow === false, `turned off, the field takes letters after the last and the status line goes (${typedOff})`);

  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} finally {
  await browser.close();
}
process.exit(end('vim'));
