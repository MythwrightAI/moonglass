// A value raw or as a tree and two values' differences (decision 0086), on the demo's Values (Alt+Shift+V): raw first,
// its JSON drawn a row at a time; Tree by the switch, two levels open, a branch folded and opened by the keys and by a
// press; a search opening the branches over what it finds, Enter between them; Copy; and a difference with what was
// added, removed and changed marked, a changed value saying what it was, what is the same folded. Its shot
// `value-views` is held to a baseline.
//
//   node test/values.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('values', said);
const browser = await launch();

try {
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
  await page.keyboard.press('Alt+Shift+V');
  const gave = '.mg-view:not([hidden]) .demo-values > .mg-value:not(.mg-value-diff)';
  const diff = '.mg-view:not([hidden]) .demo-values > .mg-value-diff';
  await page.waitForSelector(`${gave} .mg-value-raw`);
  const frames = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));

  // Raw first, its JSON a row at a time.
  const raw = await page.evaluate((gave) => ({ drawn: document.querySelectorAll(`${gave} .mg-value-raw`).length, first: document.querySelector(`${gave} .mg-value-raw`)?.textContent, tall: document.querySelector(`${gave} .mg-value-space`).getBoundingClientRect().height, font: getComputedStyle(document.querySelector(`${gave} .mg-value-raw`)).fontFamily }), gave);
  said(raw.first === '{' && raw.drawn < 60 && raw.tall > 20_000 && /mono/i.test(raw.font), `raw first: its JSON in monospace, ${raw.drawn} rows drawn of ${Math.round(raw.tall / 26).toLocaleString('en-GB')}`);

  // Tree by the switch: two levels open, each branch its count.
  await page.click(`${gave} .mg-value-bar [role="radio"]:has-text("Tree"), ${gave} .mg-value-bar button:has-text("Tree")`);
  await page.waitForSelector(`${gave} .mg-value-line`);
  const tree = await page.evaluate((gave) => [...document.querySelectorAll(`${gave} .mg-value-line`)].slice(0, 8).map((one) => one.textContent), gave);
  const shut = await page.evaluate((gave) => document.querySelector(`${gave} .mg-value-line[data-path="/stations/frame"]`)?.getAttribute('aria-expanded'), gave);
  said(tree[0] === 'line: "Body line"' && tree[1] === 'shift{3}' && tree[2] === 'started: "2026-12-13T06:00:00"' && shut === 'true', `Tree: two levels open, each branch with its count (${tree.slice(0, 3).join(' | ')})`);

  // The keys: along, ← folds and goes up, → opens and goes in, Enter turns; a press turns a branch.
  await page.focus(`${gave} .mg-value-rows`);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  const cursor = () => page.evaluate((gave) => document.querySelector(`${gave} .mg-value-line.is-cursor`)?.dataset.path ?? null, gave);
  const second = await cursor();
  await page.keyboard.press('ArrowLeft');
  const up = await cursor();
  await page.keyboard.press('ArrowLeft');
  await frames();
  const folded = await page.evaluate((gave) => document.querySelector(`${gave} .mg-value-line[data-path="/shift"]`)?.getAttribute('aria-expanded'), gave);
  await page.keyboard.press('Enter');
  await frames();
  const again = await page.evaluate((gave) => document.querySelector(`${gave} .mg-value-line[data-path="/shift"]`)?.getAttribute('aria-expanded'), gave);
  await page.keyboard.press('ArrowRight');
  const inside = await cursor();
  await page.click(`${gave} .mg-value-line[data-path="/stations"]`);
  await frames();
  const pressed = await page.evaluate((gave) => document.querySelector(`${gave} .mg-value-line[data-path="/stations"]`)?.getAttribute('aria-expanded'), gave);
  said(second === '/shift' && up === '/shift' && folded === 'false' && again === 'true' && inside === '/shift/started' && pressed === 'false', `↓ ↓ to ${second}, ← folds it, Enter opens it, → goes in (${inside}); a press folds a branch`);

  // A search opens the branches over what it finds; Enter goes between them.
  await page.fill(`${gave} .mg-value-find-field`, 'VF-03399');
  await page.waitForFunction((gave) => /line/.test(document.querySelector(`${gave} .mg-value-found`)?.textContent ?? ''), gave, { timeout: 3000 }).catch(() => {});
  const count = await page.evaluate((gave) => document.querySelector(`${gave} .mg-value-found`)?.textContent, gave);
  await page.press(`${gave} .mg-value-find-field`, 'Enter');
  await page.waitForSelector(`${gave} .mg-value-line.is-found mark`, { timeout: 3000 }).catch(() => {});
  const found = await page.evaluate((gave) => { const one = document.querySelector(`${gave} .mg-value-line.is-found`); const room = document.querySelector(`${gave} .mg-value-rows`).getBoundingClientRect(); const box = one?.getBoundingClientRect(); return { path: one?.dataset.path, said: document.querySelector(`${gave} .mg-value-found`)?.textContent, inSight: Boolean(box) && box.top >= room.top && box.bottom <= room.bottom + 1 }; }, gave);
  said(count === '1 line' && found.path === '/cars/2399/vin' && found.said === '1 of 1' && found.inSight, `a search finds ${count} 2,400 cars down, opening the branches over it, Enter bringing it into sight marked (${found.path})`);

  // Copy gives the JSON.
  await page.click(`${gave} .mg-value-copy`);
  await page.waitForFunction((gave) => document.querySelector(`${gave} .mg-value-copy`)?.textContent === 'Copied', gave, { timeout: 3000 }).catch(() => {});
  const copied = JSON.parse(await page.evaluate(() => navigator.clipboard.readText()));
  said(copied.cars.length === 2400 && copied.line === 'Body line', `Copy puts the value's JSON on the clipboard, whichever way it is shown (${copied.cars.length} cars)`);

  // The difference: added, removed and changed marked, what it was beside what it is, the same folded.
  const marks = await page.evaluate((diff) => ({
    counts: document.querySelector(`${diff} .mg-value-counts`)?.textContent,
    lines: Object.fromEntries([...document.querySelectorAll(`${diff} .mg-value-line`)].map((one) => [one.dataset.path, one.dataset.change ?? 'same'])),
    crew: document.querySelector(`${diff} .mg-value-line[data-path="/crew"]`)?.textContent,
    limits: document.querySelector(`${diff} .mg-value-line[data-path="/limits"]`)?.getAttribute('aria-expanded'),
    owner: document.querySelector(`${diff} .mg-value-line[data-path="/owner"]`)?.dataset.change ?? 'same',
  }), diff);
  said(marks.lines['/speed'] === 'added' && marks.lines['/lamp'] === 'removed' && marks.lines['/cells/2'] === 'added' && marks.crew === '~crew: 4 → 5' && marks.limits === 'true' && marks.owner === 'same' && /added/.test(marks.counts), `a difference: ${marks.counts}; crew says what it was (${marks.crew}), what is the same unmarked`);

  await page.fill(`${gave} .mg-value-find-field`, '');
  await page.evaluate(() => document.activeElement?.blur());
  await page.mouse.move(700, 845);
  await frames();
  await pictures.look(page, 'value-views', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });

  const left = await unreachable(page);
  said(left.length === 0, `every command has keys (${left.join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}

process.exit(end('values'));
