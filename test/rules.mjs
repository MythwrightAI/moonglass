// A filter builder of rules joined by and or by or, in groups (gap 105), on the demo's Rules (from the palette):
// measured against Mythwright's (lines 6 px apart, Where and the join in a 64 px column at 12.5 px, the join's box 26 px,
// a 26 px button to remove a line, a group inside boxed by the line 8 px in), three boxes a rule (a field, how it is held,
// a value), the orders kept counted as the rules change, the join chosen by the keys, a rule added with the keys in its
// first box, a way that takes no value leaving its box out, a group added and none deeper than three, a typed value
// refused in a sentence, and a line removed with the keys on the line now in its place. Its shot `filter-builder` is
// held to a baseline.
//
//   node test/rules.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('rules', said);
const browser = await launch();
const view = '.mg-view:not([hidden]) .demo-rules';
const builder = `${view} .mg-filter-builder`;
const line = (place) => `${builder} [data-line="${place}"]`;

// The demo's orders, as `demo/rules.tsx` makes them, and which the first rules keep.
const STATIONS = ['Frame', 'Drivetrain', 'Body', 'Paint', 'Wheels'];
const SUPPLIERS = ['Northgate Metals', 'Kestrel Drives', 'Roundhouse Wheels'];
const AGO = [5, 12, 125, 4320, 40, 1500, 9, 300, 2900, 20, 61, 7000];
const ORDERS = Array.from({ length: 24 }, (_, at) => ({ station: STATIONS[at % 5], supplier: SUPPLIERS[at % 3], qty: 1 + ((at * 7) % 6), minutes: AGO[at % 12] + at }));
// How long ago, as Mythwright's tables say it (`since`).
const since = (minutes) => (minutes < 60 ? `${minutes}m ago` : minutes < 1440 ? `${Math.round(minutes / 60)}h ago` : `${Math.round(minutes / 1440)}d ago`);
const notPaint = (one) => one.station !== 'Paint';
const either = (one) => one.supplier === 'Kestrel Drives' || one.qty > 4;

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Control+k');
  await page.waitForSelector('.mg-palette-field');
  await page.keyboard.type('open view: rules');
  await page.keyboard.press('Enter');
  await page.waitForSelector(line('2.2'));
  const frame = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  const kept = () => page.evaluate((view) => Number(document.querySelector(`${view} .demo-rules-kept`).dataset.kept), view);
  const lines = () => page.evaluate((builder) => [...document.querySelectorAll(`${builder} [data-line]`)].map((one) => one.dataset.line), builder);

  // Laid out as Mythwright's.
  const laid = await page.evaluate((builder) => {
    const box = (element) => element.getBoundingClientRect();
    const first = document.querySelector(`${builder} [data-line="1"]`);
    const second = document.querySelector(`${builder} [data-line="2"]`);
    const inner = document.querySelector(`${builder} [data-group="2."]`);
    const style = getComputedStyle(inner);
    const join = first.querySelector('.mg-filter-join');
    return {
      apart: Math.round(box(second).top - box(first).bottom),
      column: Math.round(box(join).width),
      where: join.textContent,
      size: getComputedStyle(join).fontSize,
      joined: `${second.querySelector(':scope > .mg-filter-join .mg-select').textContent}:${Math.round(box(second.querySelector(':scope > .mg-filter-join .mg-select')).height)}`,
      out: `${Math.round(box(first.querySelector('.mg-filter-out')).width)}x${Math.round(box(first.querySelector('.mg-filter-out')).height)}`,
      group: `${style.paddingTop} ${style.borderTopWidth}`,
      innerJoin: inner.querySelector('[data-line="2.2"] > .mg-filter-join .mg-select')?.textContent,
      boxes: [...first.querySelectorAll('.mg-rule-boxes > *')].map((one) => one.getAttribute('aria-label')).join(' | '),
    };
  }, builder);
  const expected = ORDERS.filter((one) => notPaint(one) && either(one)).length;
  const first = await kept();
  said(laid.apart === 6 && laid.column === 64 && laid.where === 'Where' && laid.size === '12.5px' && laid.joined === 'And:26' && laid.out === '26x26' && laid.group === '8px 1px' && laid.innerJoin === 'Or' && laid.boxes === 'Field of rule 1 | How rule 1 holds | Value of rule 1' && first === expected, `laid out as Mythwright's: lines ${laid.apart} px apart, ${laid.where} in ${laid.column} px at ${laid.size}, the join ${laid.joined} px, remove ${laid.out}, a group boxed ${laid.group} joined ${laid.innerJoin}; three boxes a rule (${laid.boxes}); ${first} of 24 kept`);

  // The orders kept, newest first by Created, a column of times: how long ago in the dim ink, sorted by the moment.
  const times = await page.evaluate((view) => {
    const cells = [...document.querySelectorAll(`${view} .demo-rules-table .mg-cell-when`)];
    const probe = document.createElement('span');
    probe.style.color = 'var(--mg-dim)';
    document.body.append(probe);
    const dim = getComputedStyle(probe).color;
    probe.remove();
    return { words: cells.map((one) => one.textContent), dim: cells.every((one) => getComputedStyle(one).color === dim && getComputedStyle(one).whiteSpace === 'nowrap'), tip: cells[0]?.getAttribute('data-tip') ?? cells[0]?.getAttribute('aria-label') ?? cells[0]?.title ?? '', iso: cells[0]?.getAttribute('datetime') ?? '', head: !!document.querySelector(`${view} .demo-rules-table [role="columnheader"] .mg-glyph, ${view} .demo-rules-table .mg-head-cell svg`) };
  }, view);
  const newest = ORDERS.filter((one) => notPaint(one) && either(one)).sort((a, b) => a.minutes - b.minutes).map((one) => since(one.minutes));
  const byWords = [...newest].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  said(times.words.join() === newest.slice(0, times.words.length).join() && times.words.length >= 6 && times.words.join() !== byWords.slice(0, times.words.length).join() && times.dim && /^\d{1,2} [A-Z][a-z]{2} \d{4}, \d{1,2}:\d{2} [AP]M /.test(times.tip) && times.iso.endsWith('Z'), `a column of times as Mythwright's: how long ago (${times.words.join(', ')}), sorted by the moment and not by the words, in the dim ink on one line, exactly when on pointing (${times.tip})`);

  await page.evaluate(() => document.activeElement?.blur());
  await page.mouse.move(1300, 850);
  await page.waitForFunction(() => !document.querySelector('.mg-tip'), null, { timeout: 3000 }).catch(() => {});
  await frame();
  await page.evaluate(() => document.activeElement?.blur());
  await frame();
  await pictures.look(page, 'filter-builder', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });

  // The join chosen by the keys.
  await page.focus(`${line('2')} > .mg-filter-join .mg-select`);
  await page.keyboard.press('Enter');
  await page.waitForSelector('.mg-listbox');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${builder} [data-group="top"][data-join="any"]`, { timeout: 3000 });
  const byOr = await kept();
  said(byOr === ORDERS.filter((one) => notPaint(one) || either(one)).length, `the join chosen by the keys, And to Or: ${byOr} of 24 kept`);

  // A rule added: the keys in its first box; a way with no value leaves its box out.
  await page.click(`${builder} [data-group="top"] > .mg-filter-adds > .mg-filter-add:not(.mg-filter-add-group)`);
  await page.waitForSelector(line('3'));
  const inFirst = await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Field of rule 3', null, { timeout: 3000 }).then(() => true, () => false);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.mg-listbox');
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await page.waitForFunction((at) => document.querySelectorAll(`${at} .mg-rule-boxes > *`).length === 2, line('3'), { timeout: 3000 });
  const how = await page.textContent(`${line('3')} [aria-label="How rule 3 holds"]`);
  said(inFirst && how === 'is empty', `a rule added with the keys in its first box (${inFirst}); "${how}" takes no value, its box left out`);

  // A group added inside the group, and none deeper than three.
  await page.click(`${builder} [data-group="2."] > .mg-filter-adds > .mg-filter-add-group`);
  await page.waitForSelector(`${builder} [data-group="2.3."]`);
  await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Field of rule 2.3.1', null, { timeout: 3000 }).catch(() => {});
  const deepest = await page.evaluate((builder) => ({ depth: document.querySelector(`${builder} [data-group="2.3."]`).dataset.depth, join: document.querySelector(`${builder} [data-group="2.3."]`).dataset.join, more: !!document.querySelector(`${builder} [data-group="2.3."] > .mg-filter-adds > .mg-filter-add-group`), keys: document.activeElement?.getAttribute('aria-label') }), builder);
  said(deepest.depth === '3' && deepest.join === 'all' && !deepest.more && deepest.keys === 'Field of rule 2.3.1', `a group added inside the Or group, joined the other way (${deepest.join}) at depth ${deepest.depth}, none offered deeper, the keys in its rule (${deepest.keys})`);

  // A value refused in a sentence.
  await page.fill(`${line('2.2')} [aria-label="Value of rule 2.2"]`, 'many');
  const wrong = await page.waitForSelector(`${line('2.2')} .mg-rule-wrong`, { timeout: 3000 }).then((one) => one.textContent(), () => null);
  const ink = await page.evaluate((at) => {
    const probe = document.createElement('span');
    probe.style.color = 'var(--mg-error)';
    document.body.append(probe);
    const error = getComputedStyle(probe).color;
    probe.remove();
    return getComputedStyle(document.querySelector(`${at} .mg-rule-wrong`)).color === error;
  }, line('2.2'));
  said(wrong === 'Is more than takes a number: write one, as 4.' && ink, `a value refused in a sentence in the error ink (${wrong})`);

  // A line removed: the keys on the line now in its place.
  await page.focus(`${line('1')} > .mg-filter-out`);
  await page.keyboard.press('Enter');
  await page.waitForFunction((builder) => !document.querySelector(`${builder} [data-line="3"]`), builder, { timeout: 3000 });
  await page.waitForFunction(() => document.activeElement?.classList.contains('mg-filter-out'), null, { timeout: 3000 }).catch(() => {});
  const after = { lines: await lines(), keys: await page.evaluate(() => document.activeElement?.getAttribute('aria-label')), where: await page.textContent(`${line('1')} > .mg-filter-join`) };
  said(after.lines.join() === '1,1.1,1.2,1.3,1.3.1,2' && after.keys === 'Remove filter group 1' && after.where === 'Where', `a line removed, the rest renumbered (${after.lines.join(', ')}), the keys on the one in its place (${after.keys})`);

  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('rules'));
