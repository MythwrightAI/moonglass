// The inbox and Saved as Mythwright's side panel draws them (gaps 154 and 174), on the demo's Side inbox in its grid iron
// look: the panel's name at 14 px and 700, what waits said at 12 px with Mark all as read 26 px tall; a line 7 px over
// and under and 16 px in, its sender at 12.5 px on 18.125 (700 unread, 500 read) and when at 11.5 px faint on its first
// row, its words at 12.5 px on 1.35 on two lines at most under them, the unread dot at its left; Saved under its way
// back, each line where it was said under its words; Mark all as read, the keys along the lines and Enter, the way
// back pressed; a line pointed at, and by the keys, with its bookmark and × and nothing of when left under them, short or
// long, all it says in a tip beside it, its bookmark filled once pressed (moonglass-211). Its shots `inbox-side` and
// `inbox-pointed`.
//
//   node test/inboxside.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('inboxside', said);
const browser = await launch();
const inbox = '.mg-view:not([hidden]) [data-demo-inbox]';
const saved = '.mg-view:not([hidden]) [data-demo-saved]';
const near = (a, b, by = 0.5) => Math.abs(a - b) <= by;

try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, colorScheme: 'dark' });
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
  await palette('Open view: Side inbox');
  await viewOpened(page);
  await page.waitForSelector(`${saved} .mg-inbox-line`);

  const read = (root) =>
    page.evaluate((root) => {
      const box = (one) => {
        if (!one) return null;
        const b = one.getBoundingClientRect();
        const s = getComputedStyle(one);
        return { top: b.top, bottom: b.bottom, left: b.left, right: b.right, width: b.width, height: b.height, size: s.fontSize, line: s.lineHeight, weight: s.fontWeight, colour: s.color, background: s.backgroundColor, radius: s.borderTopLeftRadius, padding: s.padding, text: one.textContent, disabled: one.disabled };
      };
      const ink = (name) => {
        const probe = document.createElement('span');
        probe.style.color = `var(${name})`;
        document.body.append(probe);
        const said = getComputedStyle(probe).color;
        probe.remove();
        return said;
      };
      const el = document.querySelector(root);
      const lines = [...el.querySelectorAll('.mg-inbox-line')];
      return {
        faint: ink('--mg-faint'),
        text: ink('--mg-text'),
        list: box(el.querySelector('.mg-inbox-lines')),
        name: box(el.querySelector('.mg-inbox-top')),
        back: box(el.querySelector('.mg-inbox-back')),
        said: box(el.querySelector('.mg-inbox-head-said')),
        all: box(el.querySelector('.mg-inbox-all')),
        lines: lines.map((one) => ({
          box: box(one),
          title: box(one.querySelector('.mg-inbox-title')),
          words: box(one.querySelector('.mg-inbox-said')),
          when: box(one.querySelector('.mg-inbox-meta > span:last-child')),
          where: box(one.querySelector('.mg-inbox-where')),
          dot: box(one.querySelector('.mg-inbox-dot')),
        })),
      };
    }, root);

  const switched = await page.evaluate(() => {
    const { preact, jsx, kit } = window.moonglassParts;
    const box = document.createElement('div');
    document.body.append(box);
    const draw = (shows) => {
      const source = { lines: () => [{ id: shows, title: shows, said: 'A line' }], listen: () => () => {} };
      preact.render(jsx.jsx(kit.InboxLines, { shows, source, label: 'Lists', dwell: 0 }), box);
    };
    draw('First');
    box.querySelector('.mg-inbox').dispatchEvent(new PointerEvent('pointerenter'));
    return Promise.resolve().then(() => {
      draw('Second');
      const ok = box.querySelector('[data-holding] .mg-inbox-line')?.textContent.includes('Second') && !box.querySelector('.mg-inbox-waiting');
      preact.render(null, box);
      box.remove();
      return ok;
    });
  });
  said(switched, 'the app can switch lists under the pointer without a tab press or a count of new lines');

  const steady = await page.evaluate(async () => {
    const { preact, jsx, kit } = window.moonglassParts;
    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;top:0;width:249px;height:340px;z-index:99999;background:var(--mg-panel-solid)';
    document.body.append(box);
    const rows = (title, more) => (more ? ['New ' + title, title] : [title]).map(id => ({ id, title: id, said: 'Delivered.' }));
    const draw = (more) => {
      const source = { lines: () => rows('Main', more), listen: () => () => {} };
      const after = { lines: rows('Foot', more), label: 'Earlier', open: true, onOpen() {} };
      preact.render(jsx.jsx(kit.InboxLines, { after, source, title: 'Inbox', back: { label: 'Back', onPress() {} }, said: 'All read',
        all: { label: 'Read all', disabled: true, why: 'Paused', onPress() { box.dataset.pressed = 'yes'; } },
        label: 'Both lists', dwell: 0, look: 'side' }), box);
    };
    draw(false);
    const positions = () => [...box.querySelectorAll('[data-line]')].map(el => el.getBoundingClientRect().top);
    box.querySelector('.mg-inbox').dispatchEvent(new PointerEvent('pointerenter'));
    await Promise.resolve();
    const before = positions();
    draw(true);
    await Promise.resolve();
    const held = positions();
    const waiting = box.querySelector('.mg-inbox-waiting');
    const count = waiting?.textContent;
    box.id = 'arrival-check';
    const top = box.querySelector('.mg-inbox-lines').getBoundingClientRect().top;
    while (waiting.dataset.presence === "entering") await new Promise(requestAnimationFrame);
    const offset = waiting.getBoundingClientRect().top - top;
    const plain = !box.querySelector('.mg-inbox-fold .mg-icon');
    const all = box.querySelector('.mg-inbox-all');
    all.click();
    const reason = all.getAttribute('aria-label')?.includes('Paused') && !box.dataset.pressed;
    return { offset, plain, reason, count, held, before };
  });
  said(steady.offset >= 0 && steady.offset <= 8, 'the count overlays only the head of the lines');
  said(steady.plain && steady.reason, 'the group can have no icon and the disabled button names the app reason');
  if (process.argv.includes('--shots')) {
    await page.waitForTimeout(350);
    await page.locator('#arrival-check').screenshot({ path: 'test/out/arrivals-310.png' });
  }
  const stayed = await page.evaluate(async ({ count, held, before }) => {
    const { preact } = window.moonglassParts;
    const box = document.querySelector('#arrival-check');
    box.querySelector('.mg-inbox-waiting').click();
    await Promise.resolve();
    const released = box.querySelectorAll('[data-line]').length;
    preact.render(null, box);
    box.remove();
    return count === '2 new lines' && released === 4 && held.length === 2 && held.every((top, i) => top === before[i]);
  }, steady);
  said(stayed, 'both lists stay at the same pixels while pointed at and release both arrivals on request');
  const filters = page.locator('[data-demo-sought] .mg-inbox-tabs [role="tab"]');
  const results = page.locator('[data-demo-sought] .mg-inbox-line');
  const total = await results.count();
  await filters.last().click();
  await page.waitForFunction(() => document.querySelectorAll('[data-demo-sought] .mg-inbox-line').length === 2, null, { timeout: 3000 }).catch(() => {});
  said(await results.count() === 2 && total > 2, `Alerts shows just the two alerts (${await results.count()} of ${total})`);
  await filters.first().click();
  await page.waitForFunction((total) => document.querySelectorAll('[data-demo-sought] .mg-inbox-line').length === total, total, { timeout: 3000 });
  said(await results.count() === total, 'Messages restores the full list');
  let at = await read(inbox);
  const [long, , short] = at.lines;
  said(at.name.size === '14px' && at.name.weight === '700' && /Inbox/.test(at.name.text) && at.said.size === '12px' && at.said.text === '2 unread' && near(at.all.height, 26) && at.all.size === '12px', `the panel's name at ${at.name.size} and ${at.name.weight}, what waits said at ${at.said.size} (${at.said.text}) with ${at.all.text} ${at.all.height} px tall`);
  said(long.title.size === '12.5px' && long.title.line === '18.125px' && long.title.weight === '700' && short.title.weight === '500', `a line's sender at ${long.title.size} on ${long.title.line}, ${long.title.weight} unread and ${short.title.weight} read`);
  said(long.words.size === '12.5px' && long.words.line === '16.875px' && near(long.words.height, 33.75, 0.2) && near(long.box.height, 66.875, 0.2), `its words at ${long.words.size} on ${long.words.line}, two lines at most, the line ${long.box.height.toFixed(2)} px tall`);
  said(long.when.size === '11.5px' && long.when.line === '16.675px' && long.when.colour === at.faint && near(long.when.right, long.box.right - 4, 0.5), `when at ${long.when.size} on ${long.when.line} in the faint ink at the row's end`);
  said(long.box.padding === "7px 4px 7px 16px" && near(long.box.left - at.list.left, 6) && near(long.dot.left - long.box.left, 6) && near(long.dot.top - long.box.top, 13) && long.dot.radius === '50%' && long.dot.background === at.text && near(short.box.height, 50, 0.2), `a line is ${long.box.padding} in, 6 px in from the list, its unread dot 6 by 13 px in`);

  at = await read(saved);
  const one = at.lines[0];
  said(at.back && /Saved/.test(at.name.text) && at.name.size === '14px', `Saved stands under its way back (${at.back?.text.trim()}) at ${at.name.size}`);
  said(one.where.size === '11.5px' && one.where.line === '16.675px' && one.where.colour === at.faint && near(at.lines[1].box.height, 67.675, 0.2), `a saved line says where it was said at ${one.where.size} on ${one.where.line}, faint; the line ${at.lines[1].box.height.toFixed(2)} px tall`);

  await page.mouse.move(1590, 990);
  await page.evaluate(() => document.activeElement?.blur());
  await pictures.look(page, 'inbox-side', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });

  // Pointed at (moonglass-211): a bookmark and an ×, nothing of when under them, all the line says beside it.
  const pointed = (root, id) =>
    page.evaluate(([root, id]) => {
      const line = document.querySelector(`${root} [data-line="${id}"]`);
      const box = (one) => one.getBoundingClientRect();
      const strip = line.querySelector('.mg-inbox-buttons');
      const buttons = [...strip.querySelectorAll('button')];
      const probe = line.appendChild(document.createElement('span'));
      probe.style.background = 'var(--mg-inbox-ground)';
      const ground = getComputedStyle(probe).backgroundColor;
      probe.remove();
      return {
        names: buttons.map((one) => one.getAttribute('aria-label')),
        drawn: buttons.every((one) => one.querySelector('svg.mg-icon path') && !one.textContent.trim()),
        sizes: buttons.map((one) => [box(one).width, box(one).height]),
        apart: box(buttons[1]).left - box(buttons[0]).left,
        end: box(line).right - box(buttons.at(-1)).right,
        strip: getComputedStyle(strip).opacity,
        when: getComputedStyle(line.querySelector('.mg-inbox-meta')).opacity,
        ground: getComputedStyle(line).backgroundColor === ground,
        tip: document.querySelector('.mg-tip:not([data-presence="leaving"])')?.textContent ?? null,
        beside: (document.querySelector('.mg-tip') ? box(document.querySelector('.mg-tip')).left : 0) >= box(line).right,
        focused: document.activeElement === line,
      };
    }, [root, id]);
  const rested = async (root, id, words) => {
    await page.waitForFunction(([root, id, words]) => {
      const line = document.querySelector(`${root} [data-line="${id}"]`);
      return line && getComputedStyle(line.querySelector('.mg-inbox-meta')).opacity === '0' && document.querySelector('.mg-tip:not([data-presence="leaving"])')?.textContent === words;
    }, [root, id, words], { timeout: 5000 }).catch(() => {});
    return pointed(root, id);
  };
  const FIRST = 'Line: The paint shop is behind by two cars: station 4 waits on base coat, and the line slows at Body until it comes.';
  await page.locator(`${inbox} [data-line="i1"]`).hover({ position: { x: 60, y: 40 } });
  const over = await rested(inbox, 'i1', FIRST);
  said(over.names.join(', ') === 'Save, Put away' && over.drawn && over.sizes.flat().every((one) => near(one, 20, 0.1)) && near(over.apart, 20, 0.1) && near(over.end, 4, 0.1), `a line pointed at has a bookmark and an × (${over.names.join(', ')}), ${over.sizes[0]} px, ${over.end} px from its end`);
  said(over.strip === '1' && over.when === '0' && over.ground, `nothing of when is left under them (${over.when}), on the line's own ground`);
  said(over.tip === FIRST && over.beside, `all the line says stands beside it (${over.tip})`);
  await pictures.look(page, 'inbox-pointed', { clip: await page.evaluate((inbox) => { const b = document.querySelector(inbox).getBoundingClientRect(); return { x: b.left, y: b.top, width: b.width + 340, height: 220 }; }, inbox) });

  // A long when goes as a short one does: the line's is written longer than the buttons are wide.
  await page.mouse.move(1590, 990);
  await page.evaluate((inbox) => (document.querySelector(`${inbox} [data-line="i3"] .mg-inbox-meta > span:last-child`).firstChild.data = 'Yesterday, 11:25 PM'), inbox);
  await page.locator(`${inbox} [data-line="i3"]`).hover({ position: { x: 60, y: 40 } });
  const longer = await rested(inbox, 'i3', 'Orders: VF-01042 moved to Friday.');
  said(longer.when === '0' && longer.strip === '1', 'a long one goes as wholly');
  await page.evaluate((inbox) => (document.querySelector(`${inbox} [data-line="i3"] .mg-inbox-meta > span:last-child`).firstChild.data = '1h'), inbox);

  // Pressed: saved, its bookmark filled, and taken off again. The × and its Undo are pressed in inbox.mjs.
  await page.click(`${inbox} [data-line="i3"] [data-change="save"]`);
  await page.waitForSelector(`${inbox} [data-line="i3"] [data-change="unsave"]`);
  await page.mouse.move(1590, 990);
  await page.locator(`${inbox} [data-line="i3"]`).hover({ position: { x: 60, y: 40 } });
  const filled = await page.evaluate((inbox) => getComputedStyle(document.querySelector(`${inbox} [data-line="i3"] [data-change="unsave"] path`)).fill, inbox);
  said(filled !== 'none', `saved, its bookmark is filled (${filled})`);
  await page.click(`${inbox} [data-line="i3"] [data-change="unsave"]`);
  await page.waitForSelector(`${inbox} [data-line="i3"] [data-change="save"]`);
  await page.mouse.move(1590, 990);
  await page.evaluate(() => document.activeElement?.blur());

  // By the keyboard: the same buttons and the same words, where it was said among them.
  // Down and back: focus given by the check after a press is the pointer's still, and Home on the first line would go nowhere.
  await page.focus(`${saved} .mg-inbox-line[tabindex="0"]`);
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction((saved) => document.activeElement?.matches(`${saved} [data-line="s2"]`), saved, { timeout: 5000 });
  await page.keyboard.press('Home');
  const keyed = await rested(saved, 's1', 'Ana in #spec: Can the coupe take the wider rim, or does the arch need another 4 mm?');
  said(keyed.focused && keyed.strip === '1' && keyed.when === '0' && /^Ana in #spec: /.test(keyed.tip ?? ''), `reached by the keys it has them too (${keyed.tip})`);
  await page.evaluate(() => document.activeElement?.blur());

  await page.click(`${inbox} .mg-inbox-all`);
  await page.waitForFunction((inbox) => document.querySelector(`${inbox} .mg-inbox-head-said`)?.textContent === 'All read', inbox, { timeout: 5000 });
  at = await read(inbox);
  const readAll = page.locator(inbox + ' .mg-inbox-all');
  said(await readAll.getAttribute('aria-disabled') === 'true' && at.lines.every(one => one.title.weight === '500'), 'read all stays reachable while disabled');
  const tipShows = words => page.locator('.mg-tip:not([data-presence="leaving"])').filter({ hasText: words })
    .waitFor({ timeout: 1800 }).then(() => true, () => false);
  await page.mouse.move(0, 0);
  await readAll.hover();
  said(await tipShows('Everything has been read.'), 'the pointer gets the reason');
  await page.mouse.move(0, 0);
  await page.focus(inbox + ' .mg-inbox-line[tabindex="0"]');
  await page.keyboard.press('Shift+Tab');
  said(await readAll.evaluate(el => el === document.activeElement) && await tipShows('Everything has been read.'), 'Tab reaches the reason too');
  await page.focus(`${inbox} .mg-inbox-line[tabindex="0"]`);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.mg-toast:has-text("Ana: opened")');
  said(true, '↓ and Enter open the next line');
  await page.click(`${saved} .mg-inbox-back`);
  await page.waitForSelector('.mg-toast:has-text("Back to the inbox")');
  said(true, "Saved's way back is pressed");
  // Gap 199: the search and Saved between the panel's name and its lines.
  const sought = '.mg-view:not([hidden]) [data-demo-sought]';
  const tabs = page.locator(`${sought} .mg-inbox-tabs`);
  said(await tabs.count() === 1 && await tabs.evaluate((el) => {
    const box = el.getBoundingClientRect();
    return el.querySelectorAll('[role="tab"]').length === 2 && el.previousElementSibling.getBoundingClientRect().bottom <= box.top && box.bottom <= el.nextElementSibling.getBoundingClientRect().top;
  }), 'two tabs between the inbox heading and search');
  const row = await page.evaluate((sought) => {
    const panel = document.querySelector(`${sought} .mg-inbox`).getBoundingClientRect();
    const box = document.querySelector(`${sought} .mg-inbox-seek input`);
    const b = box.getBoundingClientRect();
    const entry = document.querySelector(`${sought} .mg-inbox-entry`);
    const e = getComputedStyle(entry);
    const top = document.querySelector(`${sought} .mg-inbox-top`).getBoundingClientRect();
    const first = document.querySelector(`${sought} .mg-inbox-line`)?.getBoundingClientRect();
    return { height: b.height, size: getComputedStyle(box).fontSize, left: b.left - panel.left, keys: document.querySelector(`${sought} .mg-inbox-seek-keys`)?.textContent, entry: [e.padding, entry.textContent], order: top.bottom <= b.top && b.bottom <= entry.getBoundingClientRect().top && entry.getBoundingClientRect().bottom <= (first?.top ?? 0) };
  }, sought);
  said(Math.abs(row.height - 28) < 0.1 && row.size === '12.5px' && Math.round(row.left) === 10 && row.keys === 'Alt /', `the search ${row.height} px at ${row.size}, ${Math.round(row.left)} px in, its keys inside (${row.keys})`);
  said(row.entry[0] === '4px 6px' && row.entry[1] === 'Saved2' && row.order, `Saved under it, 4 by 6 px in with its count (${row.entry[1]}), the name over both and the lines under`);
  await page.click(`${sought} .mg-inbox-seek input`);
  await page.keyboard.type('wider');
  await page.waitForFunction((sought) => document.querySelectorAll(`${sought} .mg-inbox-line`).length === 1, sought, { timeout: 3000 }).catch(() => {});
  const narrowed = await page.evaluate((sought) => ({ lines: document.querySelectorAll(`${sought} .mg-inbox-line`).length, keys: document.querySelectorAll(`${sought} .mg-inbox-seek-keys`).length }), sought);
  said(narrowed.lines === 1 && narrowed.keys === 0, `what is typed narrows the lines the app gives (${narrowed.lines}), the keys gone from the box`);
  await page.click(`${sought} .mg-inbox-entry`);
  await page.waitForFunction(() => [...document.querySelectorAll('.mg-toast')].some((one) => one.textContent.includes('Saved opened')), null, { timeout: 3000 }).catch(() => {});
  said(await page.evaluate(() => [...document.querySelectorAll('.mg-toast')].some((one) => one.textContent.includes('Saved opened'))), 'Saved pressed, the app opens it');
  const panel = page.locator(sought);
  const field = panel.locator('input');
  const fold = panel.locator('.mg-inbox-fold');
  const link = panel.locator('.mg-inbox-elsewhere');
  const empty = panel.locator('.mg-inbox-empty');
  said(await panel.locator('.mg-inbox-entry').count() === 3, 'three app entries lead the inbox');
  await field.fill('primer');
  said(await fold.getAttribute('aria-expanded', { timeout: 1500 }) === 'true' && !await empty.count(), 'a result at the foot opens the fold and replaces the empty sentence');
  await fold.hover();
  said(await tipShows('Search'), 'the fold explains why search keeps it open');
  await page.mouse.move(0, 0);
  for (const [width, head, rowHeight, entryHeight, otherHeight] of [[1280, 27, 50, 28, 28], [390, 40, 60, 36, 34]]) {
    await page.setViewportSize({ width, height: 1000 });
    await field.fill('primer');
    await panel.locator(".mg-inbox-foot ul:not([data-presence=entering]):not([data-presence=leaving])").waitFor({ state: "attached", timeout: 2000 });
    await panel.locator(".mg-inbox-foot ul").evaluate(el => Promise.all(el.getAnimations().map(a => a.finished)));
    const measures = await panel.evaluate(el => {
      const rect = selector => el.querySelector(selector).getBoundingClientRect();
      const head = rect('.mg-inbox-fold');
      const line = rect('[data-line="primer"]');
      return [head.height, line.height, rect('.mg-inbox-entry').height, line.top - head.bottom, head.top - rect('.mg-inbox-foot').top];
    });
    await field.fill('dispatch');
    const other = await link.evaluate(el => el.getBoundingClientRect().height);
    said([head, rowHeight, entryHeight, 0, 5, otherHeight].every((n, i) => near(n, [...measures, other][i])), width + ' px heading, row, shortcut, gaps and other tab match the reference (' + [...measures, other].join(', ') + ')');
  }
  await page.setViewportSize({ width: 1600, height: 1000 });
  await field.fill('zzzzz');
  said(await empty.textContent() === 'No matching orders or messages.', 'the app supplies the search sentence');
  await field.fill('dispatch');
  said(!await empty.count() && near((await link.boundingBox()).height, 28), 'another tab has the result, with a 28 px way there instead of an empty sentence');
  await link.press('Enter');
  await page.waitForFunction(() => document.activeElement?.dataset.line === 'dispatch', null, { timeout: 1500 }).catch(() => {});
  said(await results.first().evaluate(el => el === document.activeElement), 'the other tab gives its first result the keyboard');
  said(await results.count() === 1, 'Enter switches tabs with the query intact');
  await filters.first().click();
  await field.fill('');
  said(await fold.getAttribute('aria-expanded') === 'false' && near((await fold.boundingBox()).height, 27), 'the 27 px heading returns to its previous fold');
  await panel.locator('.mg-inbox-entry').first().focus();
  const press = (key) => page.keyboard.press(key);
  for (let i = 0; i < 3 + await results.count(); i++) await press('ArrowDown');
  said(await fold.evaluate(el => el === document.activeElement), 'Down crosses all entries and lines to the fold');
  await press('Enter');
  await press('ArrowDown');
  said(await panel.locator('[data-line="primer"]:focus').count() === 1, 'Down enters the open group');
  await press('b');
  await page.mouse.move(0, 0);
  await field.fill('primer');
  said(!await fold.count() && await results.count() === 1, 'Take back moves the result into the main list');
  const paint = panel.locator('[data-line="primer"]');
  await paint.hover();
  await paint.locator('[data-change="away"]').click();
  said(await paint.getAttribute('data-gone') === 'true' && !await paint.locator('button').count() && !await panel.locator('.mg-inbox-waiting').count(), 'a press puts the line away faint in place without counting it');
  await page.mouse.move(0, 0);
  said(await panel.locator('.mg-inbox-foot [data-line="primer"]').count() === 1, 'the line moves to the foot when the pointer leaves');
  await field.fill('Friday');
  await results.first().press('e');
  await page.waitForFunction(() => document.activeElement?.classList.contains('mg-inbox-fold'), null, { timeout: 1500 }).catch(() => {});
  said(await fold.evaluate(el => el === document.activeElement), 'putting away the last result gives the fold the keyboard');
  const fallback = await page.evaluate(async () => {
    const { preact, jsx, kit } = window.moonglassParts;
    const box = document.createElement('div');
    document.body.append(box);
    const draw = id => {
      const source = { lines: () => id ? [{ id, title: id, read: true }] : [], listen: () => () => {}, change() { draw(''); return true; } };
      const elsewhere = id === 'a' ? { label: 'Next', onPress: () => draw('b') } : undefined;
      preact.render(jsx.jsx(kit.InboxLines, { source, label: 'Lists', entry: { label: 'Saved', onPress() {} }, elsewhere, dwell: 0 }), box);
    };
    draw('a');
    box.querySelector('.mg-inbox').dispatchEvent(new PointerEvent('pointerenter'));
    await Promise.resolve();
    box.querySelector('.mg-inbox-elsewhere').click();
    await new Promise(requestAnimationFrame);
    const switched = !!box.querySelector('[data-line="b"]');
    box.querySelector('.mg-inbox').dispatchEvent(new PointerEvent('pointerleave'));
    await Promise.resolve();
    const line = box.querySelector('[data-line]');
    line.focus();
    line.dispatchEvent(new KeyboardEvent('keydown', { key: 'e', bubbles: true }));
    await new Promise(requestAnimationFrame);
    const focused = box.querySelector('.mg-inbox-entry') === document.activeElement;
    preact.render(null, box);
    box.remove();
    return switched && focused;
  });
  said(fallback, 'without shows a press replaces held lines and without a group the entry gets focus');
  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('inboxside'));
