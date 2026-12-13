// The composer's sending (decision 0029), on the demo's Notes: @ offers people and agents and / at the start the app's
// commands, by ↑ ↓ and Enter, Esc letting them go; a note cleared from the field at once and drawn faint with
// "Sending…" until it has arrived; someone named shown typing; ↑ in the empty field recalling what was sent; a refused
// note's words back in the field with the sentence why; a command run from the field. Its shot is held to a baseline.
//
//   node test/sending.mjs [address] [--shots] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('sending', said);
const browser = await launch();

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Alt+n');
  await page.waitForTimeout(300);
  const field = '.notes .mg-composer-field';
  await page.click(field);
  const value = () => page.inputValue(field);
  const offers = () => page.locator('.mg-composer-offers [role="option"]').allTextContents();

  // @: offered as one types, taken by Enter.
  await page.keyboard.type('ask @a');
  await page.waitForTimeout(250);
  const named = await offers();
  await pictures.look(page, 'sending-offers', { mask: ['.mg-topbar .mg-spark'] });
  await page.keyboard.press('Enter');
  await page.waitForTimeout(150);
  said(named[0]?.startsWith('@Ada') && (await value()) === 'ask @Ada ', `@ offers people and agents as one types, and Enter takes one (${named.join(', ')}; "${await value()}")`);

  // Sent: out of the field at once, drawn faint while on its way, then as itself; the one named shown typing.
  await page.keyboard.type('check the paint');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(120);
  const sending = await page.evaluate(() => ({ state: document.querySelector('.notes-note:last-child .mg-sending')?.dataset.state, said: document.querySelector('.notes-note:last-child .mg-sending-said')?.textContent, field: document.querySelector('.notes .mg-composer-field').value }));
  await page.waitForFunction(() => document.querySelector('.notes-note:last-child .mg-sending')?.dataset.state === 'sent' && document.querySelector('.notes .mg-typing')?.textContent, null, { timeout: 4000 }).catch(() => {});
  const arrived = await page.evaluate(() => ({ state: document.querySelector('.notes-note:last-child .mg-sending')?.dataset.state, typing: document.querySelector('.notes .mg-typing')?.textContent }));
  said(sending.state === 'sending' && sending.said === 'Sending…' && sending.field === '' && arrived.state === 'sent', `a note leaves the field at once and is drawn faint, "Sending…", until it has arrived (${sending.state}, then ${arrived.state})`);
  said(arrived.typing === 'Ada is typing…', `the one named is shown typing (${arrived.typing})`);

  // ↑ in the empty field recalls it; ↓ goes back to the empty field.
  await page.keyboard.press('ArrowUp');
  const recalled = await value();
  await page.keyboard.press('ArrowDown');
  said(recalled === 'ask @Ada check the paint' && (await value()) === '', `↑ in the empty field recalls what was sent, ↓ goes back ("${recalled}")`);

  // Refused: the words back in the field, and why under it, as an alert.
  await page.keyboard.type('please refuse this');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(100);
  const gone = await value();
  // Answered when the server answers (700 ms here): waited for by what the page shows, up to 4 s.
  await page.waitForFunction(() => document.querySelector('.notes .mg-composer-note.is-refusal'), null, { timeout: 4000 }).catch(() => {});
  const refusal = await page.evaluate(() => ({ field: document.querySelector('.notes .mg-composer-field').value, said: document.querySelector('.notes .mg-composer-note.is-refusal')?.textContent, role: document.querySelector('.notes .mg-composer-note')?.getAttribute('role'), notes: [...document.querySelectorAll('.notes-note')].length }));
  said(gone === '' && refusal.field === 'please refuse this' && /refused this note/.test(refusal.said ?? '') && refusal.role === 'alert' && refusal.notes === 1, `a refused note's words come back to the field with the sentence why, as an alert (${refusal.said})`);
  await page.fill(field, '');

  // Esc lets the offers go; / at the start offers the app's commands, and one sent from the field is run.
  await page.keyboard.type('@');
  await page.waitForTimeout(150);
  const before = (await offers()).length;
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);
  said(before > 0 && (await offers()).length === 0 && (await value()) === '@', `Esc lets the offers go and keeps what was typed (${before} offered)`);
  await page.fill(field, '');
  const stations = () => page.evaluate(() => [...document.querySelectorAll('.mg-heading')].find((one) => one.textContent.startsWith('Stations'))?.textContent.match(/(\d+)/)?.[1]);
  const was = await stations();
  await page.keyboard.type('/station.a');
  await page.waitForTimeout(200);
  const commands = await offers();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  said(commands.some((one) => one.startsWith('/station.add')) && Number(await stations()) === Number(was) + 1, `/ at the start offers the app's commands, and one sent from the field is run (${was} stations, then ${await stations()})`);
  said(errors.length === 0, `the page threw nothing${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  await page.close();
} finally {
  await browser.close();
}
process.exit(end('sending'));
