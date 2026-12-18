// Inbox lines (decision 0055), on the demo's Inbox (Alt+Q): each line read once it has been in sight a moment; the keys
// along the lines (↑ ↓, j k, Home, End) and on one (r, s, e, d, Enter); Save, Put away and Done fading in over a line's
// end, the last two with Undo; a change the source refuses said on the list; and the list holding still while pointed at,
// what came meanwhile counted at its head and shown by a press. The shot `inbox-lines`.
//
//   node test/inbox.mjs [address] [--shots] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('inbox', said);
const browser = await launch();

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Alt+q');
  await page.waitForSelector('.mg-inbox-line');
  /** Each line as `id unread? saved? gone?`. */
  const lines = () => page.evaluate(() => [...document.querySelectorAll('.mg-inbox-line')].map((one) => `${one.dataset.line}${one.dataset.unread ? ' unread' : ''}${one.dataset.saved ? ' saved' : ''}${one.dataset.gone ? ' gone' : ''}`));
  const toast = () => page.evaluate(() => [...document.querySelectorAll('.mg-toast-text')].map((one) => one.textContent).at(-1) ?? null);

  // Read on sight: the unread lines in sight are read a moment after they are shown.
  const first = await lines();
  await page.waitForFunction(() => !document.querySelector('.mg-inbox-line[data-unread]'), null, { timeout: 5000 }).catch(() => {});
  const read = await lines();
  said(first.filter((one) => one.includes('unread')).length === 3 && read.every((one) => !one.includes('unread')), `the unread lines in sight are read a moment after they are shown (${first.join(', ')} → ${read.join(', ')})`);

  // The keys: along the lines, then r, s, e and d on one.
  await page.locator('.mg-inbox-line').first().focus();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('j');
  const at = await page.evaluate(() => document.activeElement?.dataset.line);
  await page.keyboard.press('r');
  const unread = (await lines()).find((one) => one.startsWith('l3'));
  await page.keyboard.press('s');
  const unsaved = (await lines()).find((one) => one.startsWith('l3'));
  said(at === 'l3' && unread === 'l3 unread saved' && unsaved === 'l3 unread', `↓ and j go along the lines, r marks one unread and s takes its bookmark off (${at}: ${unread}; ${unsaved})`);
  await page.keyboard.press('e');
  await page.waitForFunction(() => !document.querySelector('.mg-inbox-line[data-line="l3"]'));
  const away = await toast();
  const next = await page.evaluate(() => document.activeElement?.dataset.line);
  said(away === 'A line put away' && next === 'l4', `e puts it away, said with Undo, and the keyboard goes on to the next (${away}; ${next})`);
  await page.locator('.mg-toast', { hasText: 'put away' }).locator('.mg-toast-action').click();
  await page.waitForSelector('.mg-inbox-line[data-line="l3"]');
  said((await lines())[0] === 'l3 unread', 'Undo puts it back in the inbox');

  // A list's line has all three, drawn (moonglass-211), and when goes as they come.
  await page.locator('.mg-inbox-line[data-line="l5"]').hover();
  await page.waitForFunction(() => getComputedStyle(document.querySelector('.mg-inbox-line[data-line="l5"] .mg-inbox-meta')).opacity === '0', null, { timeout: 3000 }).catch(() => {});
  const three = await page.evaluate(() => {
    const line = document.querySelector('.mg-inbox-line[data-line="l5"]');
    const buttons = [...line.querySelectorAll('.mg-inbox-button')];
    return { names: buttons.map((one) => one.getAttribute('aria-label')).join(', '), drawn: buttons.every((one) => one.querySelector('svg path')), when: getComputedStyle(line.querySelector('.mg-inbox-meta')).opacity };
  });
  said(three.names === 'Save, Put away, Done' && three.drawn && three.when === '0', `a line pointed at has ${three.names}, and nothing of when under them (${three.when})`);

  await page.click('.mg-inbox-line[data-line="l5"] .mg-inbox-button[data-change="away"]');
  await page.waitForFunction(() => !window.moonglassInbox.lines().some((one) => one.id === 'l5'), null, { timeout: 3000 }).catch(() => {});
  const put = !(await page.evaluate(() => window.moonglassInbox.lines().some((one) => one.id === 'l5')));
  await page.locator('.mg-toast', { hasText: 'put away' }).last().locator('.mg-toast-action').click();
  await page.mouse.move(700, 500);
  const undone = await page.waitForSelector('.mg-inbox-line[data-line="l5"]:not([data-gone])', { timeout: 3000 }).then(() => true, () => false);
  said(put && undone, 'its × puts it away and Undo brings it back');

  // A change refused: a saved line is not done until its bookmark is off.
  await page.locator('.mg-inbox-line[data-line="l1"]').hover();
  await page.click('.mg-inbox-line[data-line="l1"] .mg-inbox-button[data-change="save"]');
  await page.locator('.mg-inbox-line[data-line="l1"]').focus();
  await page.keyboard.press('d');
  const refused = await page.locator('.mg-inbox-refused').textContent({ timeout: 3000 }).catch(() => '');
  said(/A saved line is not done until it is no longer saved/.test(refused ?? ''), `a change the inbox refuses is said on the list (${refused})`);

  // Held still while pointed at: a line that arrives waits at the head, counted, until pressed.
  await page.locator('.mg-inbox-line[data-line="l4"]').hover();
  const before = await lines();
  await page.evaluate(() => window.moonglassInbox.arrive());
  await page.evaluate(() => window.moonglassInbox.arrive());
  await page.waitForSelector('.mg-inbox-waiting');
  const held = await lines();
  const waiting = await page.locator('.mg-inbox-waiting').textContent();
  said(held.join(',') === before.join(',') && waiting === '2 new lines', `pointed at, the list holds still and counts what came (${waiting})`);
  await page.click('.mg-inbox-waiting');
  await page.waitForFunction(() => document.querySelector('.mg-inbox-line')?.dataset.line === 'n2');
  said((await lines()).slice(0, 2).join(',').startsWith('n2'), 'pressed, what came is shown at the head');

  await page.mouse.move(700, 500);
  // The shot once what came has been read by sight (the line marked unread by hand stays unread) and nothing waits.
  await page.waitForFunction(() => !document.querySelector('.mg-inbox-waiting') && !document.querySelector('.mg-inbox-line[data-line^="n"][data-unread]'), null, { timeout: 5000 });
  said((await lines()).includes('l3 unread'), 'a line marked unread by hand is not read again by sight');
  await pictures.look(page, 'inbox-lines', { clip: await page.locator('.mg-inbox').boundingBox() });

  // Answered as a server would (decision 0065): a line put away goes at once, then stays gone once the answer comes;
  // the line the server will not put away goes, comes back with its sentence and the keyboard, and is still there.
  await page.evaluate(() => {
    window.moonglassInbox.slow = true;
    window.moonglassInbox.answerMs = 600;
  });
  const going = async (id) => {
    await page.locator(`.mg-inbox-line[data-line="${id}"]`).focus();
    await page.keyboard.press('e');
    await page.waitForSelector(`.mg-inbox-line[data-line="${id}"][data-gone]`, { timeout: 3000 }).catch(() => {});
    return page.evaluate((id) => Boolean(document.querySelector(`.mg-inbox-line[data-line="${id}"][data-gone]`)) && window.moonglassInbox.lines().some((one) => one.id === id), id);
  };
  const meanwhile = await going('l1');
  await page.waitForFunction(() => !window.moonglassInbox.lines().some((one) => one.id === 'l1'), null, { timeout: 5000 }).catch(() => {});
  const goneAway = !(await page.evaluate(() => window.moonglassInbox.lines().some((one) => one.id === 'l1')));
  said(meanwhile && goneAway && (await toast()) === 'A line put away', `answered later, a line goes at once and stays gone once the answer comes (${await toast()})`);
  const goingRefused = await going('l2');
  await page.waitForSelector('.mg-inbox-refused', { timeout: 5000 }).catch(() => {});
  await page.waitForFunction(() => document.activeElement?.dataset.line === 'l2' && !document.querySelector('.mg-inbox-line[data-line="l2"][data-gone]'), null, { timeout: 3000 }).catch(() => {});
  const back = await page.evaluate(() => ({ refused: document.querySelector('.mg-inbox-refused')?.textContent, gone: Boolean(document.querySelector('.mg-inbox-line[data-line="l2"][data-gone]')), focused: document.activeElement?.dataset.line }));
  said(goingRefused && back.refused === 'The factory keeps this line until order VF-01042 ships: it cannot be put away yet.' && !back.gone && back.focused === 'l2', `refused, the line comes back with the server's sentence and the keyboard (${back.refused})`);
  await page.evaluate(() => (window.moonglassInbox.slow = false));

  const left = await unreachable(page);
  said(left.length === 0, `every command has keys (${left.join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}
process.exit(end('inbox'));
