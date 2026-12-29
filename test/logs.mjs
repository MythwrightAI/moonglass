// A log that follows a stream (decision 0084), on the demo's Run log (Alt+Shift+L): opened at its foot with only the
// lines in sight drawn, monospace, times and levels quiet and an error in the error ink; lines written followed at the
// foot, and while read above kept still and counted, the count's button going back down; earlier lines fetched near the
// top with what is read kept still, down to the line saying the first were let go of; a search by Ctrl+F with Enter and
// Shift+Enter between the lines found, and Esc; Copy; lines kept to one row and scrolled sideways. Its shot `log-view`
// is held to a baseline.
//
//   node test/logs.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';
import { earlierLineChecks } from './older.mjs';
import { ownPage } from './ownpage.mjs';

const address = await ownPage();
const { said, end } = reporter();
const pictures = baselines('logs', said);
const browser = await launch();

try {
  await earlierLineChecks(browser, address, said);
  const context = await browser.newContext({ viewport: { width: 1440, height: 860 } });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: address });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Alt+Shift+L');
  const log = '.mg-view:not([hidden]) .demo-stream > .mg-log';
  const lines = `${log} > .mg-log-lines`;
  await page.waitForSelector(`${lines} .mg-log-line`);
  const frames = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  const atFoot = () => page.evaluate((lines) => { const el = document.querySelector(lines); return el.scrollTop + el.clientHeight >= el.scrollHeight - 2; }, lines);
  const inkOf = (value) => page.evaluate((value) => { const probe = document.createElement('span'); probe.style.color = value; document.body.append(probe); const ink = getComputedStyle(probe).color; probe.remove(); return ink; }, value);
  await page.waitForFunction((lines) => { const el = document.querySelector(lines); return el.scrollHeight > el.clientHeight && el.scrollTop + el.clientHeight >= el.scrollHeight - 2; }, lines, { timeout: 5000 }).catch(() => {});
  const lastText = () => page.evaluate((lines) => [...document.querySelectorAll(`${lines} .mg-log-line`)].sort((a, b) => parseFloat(b.style.top) - parseFloat(a.style.top))[0]?.querySelector('.mg-log-text')?.textContent, lines);

  // Opened at its foot, only the lines in sight drawn, monospace on Mythwright's measures.
  const first = await page.evaluate((lines) => {
    const el = document.querySelector(lines);
    const drawn = [...el.querySelectorAll('.mg-log-line')];
    const style = getComputedStyle(el);
    const error = drawn.find((one) => one.dataset.tone === 'error');
    const time = el.querySelector('.mg-log-time');
    return { drawn: drawn.length, font: style.fontFamily, size: style.fontSize, row: Math.round(drawn.find((one) => one.dataset.tone === 'quiet')?.getBoundingClientRect().height ?? 0), pad: style.padding, errorInk: error && getComputedStyle(error).color, timeInk: time && getComputedStyle(time).color, time: time?.textContent, level: el.querySelector('.mg-log-level')?.textContent };
  }, lines);
  said((await atFoot()) && first.drawn < 120 && /mono/i.test(first.font) && first.size === '12px' && first.row === 18 && first.pad === '10px 12px', `opened at its foot with ${first.drawn} lines drawn of 2,000, monospace at ${first.size} on rows of ${first.row} px, ${first.pad} inside`);
  said(first.errorInk === (await inkOf('var(--mg-error)')) && first.timeInk === (await inkOf('var(--mg-faint)')) && /^\d\d:\d\d:\d\d$/.test(first.time ?? '') && Boolean(first.level), `a line's time (${first.time}) and level (${first.level}) said quietly, an error in the error ink`);

  // Lines written are followed at the foot.
  await page.evaluate(() => window.moonglassStream.write(5));
  await page.waitForFunction((lines) => [...document.querySelectorAll(`${lines} .mg-log-line`)].some((one) => one.dataset.key === '12004'), lines, { timeout: 3000 }).catch(() => {});
  await frames();
  said((await atFoot()) && /VF-02333|plc: heartbeat 12004|12004/.test((await lastText()) ?? ''), `lines written are followed at the foot (the last: ${(await lastText())?.slice(0, 40)})`);

  // Read above: lines written keep what is read still and are counted; the count goes back down.
  await page.evaluate((lines) => (document.querySelector(lines).scrollTop -= 600), lines);
  await frames();
  const reading = await page.evaluate((lines) => { const el = document.querySelector(lines); const box = el.getBoundingClientRect(); const one = [...el.querySelectorAll('.mg-log-line')].sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top).find((each) => each.getBoundingClientRect().top >= box.top); return { key: one.dataset.key, y: one.getBoundingClientRect().top }; }, lines);
  await page.evaluate(() => window.moonglassStream.write(3));
  await page.waitForSelector(`${log} .mg-log-came`, { timeout: 3000 }).catch(() => {});
  await frames();
  const still = await page.evaluate(({ lines, key }) => document.querySelector(`${lines} .mg-log-line[data-key="${key}"]`)?.getBoundingClientRect().top ?? null, { lines, key: reading.key });
  const came = await page.evaluate((log) => document.querySelector(`${log} .mg-log-came`)?.textContent ?? null, log);
  await page.click(`${log} .mg-log-came`).catch(() => {});
  await page.waitForFunction((log) => !document.querySelector(`${log} .mg-log-came`), log, { timeout: 3000 }).catch(() => {});
  await frames();
  const back = await atFoot();
  await page.evaluate(() => window.moonglassStream.write(2));
  await frames();
  await frames();
  said(still !== null && Math.abs(still - reading.y) < 1 && came === '3 new lines ↓' && back && (await atFoot()), `read above, lines written keep line ${reading.key} still (${still === null ? 'gone' : (still - reading.y).toFixed(1)} px) and are counted (${came}); the count's button goes back to the foot, which follows again`);

  // Earlier lines near the top, what is read kept still, down to the line that says the first were let go of.
  let kept = true;
  for (let round = 0; round < 6; round += 1) {
    await page.evaluate((lines) => (document.querySelector(lines).scrollTop = 30), lines);
    await frames();
    const before = await page.evaluate((lines) => { const el = document.querySelector(lines); const box = el.getBoundingClientRect(); const one = [...el.querySelectorAll('.mg-log-line[data-kind="line"]')].sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top).find((each) => each.getBoundingClientRect().top >= box.top); return one && { key: one.dataset.key, y: one.getBoundingClientRect().top }; }, lines);
    await page.waitForFunction((lines) => !document.querySelector(`${lines} .mg-log-said[role="status"]`) && document.querySelector(lines).scrollTop > 100, lines, { timeout: 3000 }).catch(() => {});
    await frames();
    if (!before) break;
    const after = await page.evaluate(({ lines, key }) => document.querySelector(`${lines} .mg-log-line[data-key="${key}"]`)?.getBoundingClientRect().top ?? null, { lines, key: before.key });
    const top = await page.evaluate((lines) => document.querySelector(lines).scrollTop, lines);
    if (top <= 100) break;
    if (after === null || Math.abs(after - before.y) > 1) kept = false;
  }
  await page.evaluate((lines) => (document.querySelector(lines).scrollTop = 0), lines);
  await frames();
  const head = await page.evaluate((lines) => ({ said: document.querySelector(`${lines} .mg-log-said`)?.textContent, first: [...document.querySelectorAll(`${lines} .mg-log-line[data-kind="line"]`)].sort((a, b) => parseFloat(a.style.top) - parseFloat(b.style.top))[0]?.dataset.key }), lines);
  said(kept && head.said === 'The first 4,000 lines were let go of.' && head.first === '4000', `earlier lines fetched near the top, what was read kept still, down to line ${head.first} under "${head.said}"`);

  // A search: Ctrl+F from the lines, Enter and Shift+Enter between the lines found, Esc.
  await page.focus(lines);
  await page.keyboard.press('Control+f');
  const field = await page.evaluate(() => document.activeElement?.classList.contains('mg-log-find-field'));
  await page.keyboard.type('torque check failed');
  await page.waitForFunction((log) => /lines$/.test(document.querySelector(`${log} .mg-log-found`)?.textContent ?? ''), log, { timeout: 3000 }).catch(() => {});
  const count = await page.evaluate((log) => document.querySelector(`${log} .mg-log-found`)?.textContent, log);
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${lines} .mg-log-line.is-found mark`, { timeout: 3000 }).catch(() => {});
  const one = await page.evaluate(({ log, lines }) => { const el = document.querySelector(lines); const found = el.querySelector('.mg-log-line.is-found'); const box = found?.getBoundingClientRect(); const room = el.getBoundingClientRect(); return { said: document.querySelector(`${log} .mg-log-found`)?.textContent, inSight: Boolean(box) && box.top >= room.top && box.bottom <= room.bottom, mark: found?.querySelector('mark')?.textContent, key: found?.dataset.key }; }, { log, lines });
  await page.keyboard.press('Shift+Enter');
  await page.waitForFunction(({ log, was }) => document.querySelector(`${log} .mg-log-found`)?.textContent !== was, { log, was: one.said }, { timeout: 3000 }).catch(() => {});
  const round = await page.evaluate((log) => document.querySelector(`${log} .mg-log-found`)?.textContent, log);
  const total = count?.replace(' lines', '');
  await page.keyboard.press('Escape');
  const cleared = await page.evaluate((log) => document.querySelector(`${log} .mg-log-find-field`).value === '' && !document.querySelector(`${log} mark`), log);
  await page.keyboard.press('Escape');
  const backTo = await page.evaluate(() => document.activeElement?.classList.contains('mg-log-lines'));
  said(field && one.said === `1 of ${total}` && one.inSight && one.mark?.toLowerCase() === 'torque check failed' && round === `${total} of ${total}` && cleared && backTo, `Ctrl+F finds ${count}; Enter brings the first into sight marked (${one.said}), Shift+Enter goes round to ${round}; Esc clears, Esc again gives the keyboard back to the lines`);

  // Its box shorter and then as it was (moonglass-216): at the foot it stays there and follows.
  const footed = async (px) => {
    await page.evaluate(({ lines, px }) => { const el = document.querySelector(lines); el.style.cssText = px === null ? '' : `flex:none;height:${px}px`; }, { lines, px });
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(done)))));
    return page.evaluate((lines) => { const el = document.querySelector(lines); return { tall: el.clientHeight, off: Math.round(el.scrollHeight - el.clientHeight - el.scrollTop) }; }, lines);
  };
  await page.evaluate((lines) => { const el = document.querySelector(lines); el.scrollTop = el.scrollHeight; }, lines);
  const whole = await footed(null);
  const cut = await footed(whole.tall - 140);
  const back2 = await footed(null);
  said(whole.off <= 1 && whole.tall - cut.tall >= 130 && cut.off <= 1 && back2.off <= 1, `at its foot it stays there as its box is ${whole.tall}, ${cut.tall} and ${back2.tall} px (${whole.off}, ${cut.off}, ${back2.off} px off)`);

  // Copy puts the log on the clipboard, a line a line.
  await page.click(`${log} .mg-log-copy`);
  await page.waitForFunction((log) => document.querySelector(`${log} .mg-log-copy`)?.textContent === 'Copied', log, { timeout: 3000 }).catch(() => {});
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  const copiedLines = copied.split('\n');
  said(copiedLines.length === 8010 && copiedLines.at(-1) === 'conveyor: segment 4 moving at 3.0 m/min' && copiedLines[0].startsWith('debug') === false, `Copy puts the log on the clipboard a line a line, its words alone (${copiedLines.length.toLocaleString('en-GB')} lines, the last "${copiedLines.at(-1)}")`);

  // One row a line, scrolled sideways: the app's Wrap tool at the end of the row.
  await page.click(`${log} .mg-log-tools button[aria-pressed]`);
  await page.evaluate((lines) => { const el = document.querySelector(lines); el.scrollTop = el.scrollHeight; }, lines);
  await frames();
  await frames();
  const rows = await page.evaluate((lines) => { const el = document.querySelector(lines); const drawn = [...el.querySelectorAll('.mg-log-line[data-kind="line"]')]; return { heights: [...new Set(drawn.map((one) => Math.round(one.getBoundingClientRect().height)))], sideways: el.scrollWidth > el.clientWidth + 50 }; }, lines);
  await page.click(`${log} .mg-log-tools button[aria-pressed]`);
  await frames();
  said(rows.heights.join() === '18' && rows.sideways, `lines kept to one row each (${rows.heights.join(', ')} px) and the view scrolled sideways for the long ones; wrapped again`);

  await page.evaluate((lines) => { const el = document.querySelector(lines); el.scrollTop = el.scrollHeight; }, lines);
  await frames();
  await page.evaluate(() => document.activeElement?.blur());
  await page.mouse.move(700, 845);
  await frames();
  await pictures.look(page, 'log-view', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });

  const left = await unreachable(page);
  said(left.length === 0, `every command has keys (${left.join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}

process.exit(end('logs'));
