// Down on a line, up outside its list. Only the next key may act.
import { launch, reporter, viewOpened, waitForBadge } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';

const address = await ownPage();
const { said, end } = reporter();
const browser = await launch();
try {
  // Closing a batch of views frees its canvases before the next batch opens.
  async function openDemo() {
    const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, reducedMotion: 'reduce' });
    page.setDefaultTimeout(3000);
    page.on('pageerror', error => said(false, error.message));
    await page.goto(address + '/?still&tier=full');
    await waitForBadge(page, '.line-badge');
    return page;
  }
  let page = await openDemo();
  const key = name => page.keyboard.press(name);
  const lines = selector => page.locator(selector + ':visible');
  async function slip(line, across) {
    await line.scrollIntoViewIfNeeded();
    const box = await line.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    if (across) {
      const other = await across.boundingBox();
      await page.mouse.move(other.x + 8, other.y + other.height / 2);
    }
    await page.mouse.move(1, 1);
    await page.mouse.up();
    await viewOpened(page);
  }
  async function show(shortcut) {
    await page.evaluate(() => document.activeElement?.blur());
    if (shortcut.includes('+')) await key(shortcut);
    else {
      await key('Control+k');
      await page.keyboard.type('Open view: ' + shortcut);
      await key('Enter');
    }
    await viewOpened(page);
  }

  await page.click('[role="tab"]:has-text("Parts")');
  await viewOpened(page);
  const cell = i => lines('[data-view="parts"] .mg-row').nth(i).locator('[role="gridcell"]').first();
  for (const action of ['z', 'Enter', 'ArrowDown']) {
    await cell(0).click();
    await slip(cell(2));
    const quiet = await cell(0).getAttribute('aria-selected') === 'true';
    await key(action);
    if (action === 'ArrowDown') await key('Enter');
    const row = await page.evaluate(() => document.activeElement.closest('[aria-rowindex]')?.ariaRowIndex);
    said(quiet && Number(row) === (action === 'ArrowDown' ? 5 : 4), 'Parts table, ' + action + ' edits grid row ' + row);
    await key('Escape');
    await viewOpened(page);
  }

  const tree = lines('.mg-tree li');
  await slip(tree.nth(4));
  const quiet = await tree.nth(4).getAttribute('aria-selected') === 'false';
  await key('Enter');
  said(quiet && await lines(".mg-tree [data-line=st-drivetrain][aria-selected=true]").count() === 1, 'Resources tree chose ' + await lines('.mg-tree [aria-selected=true]').allInnerTexts());

  await show('Alt+s');
  const names = lines('.mg-outline-line .mg-outline-name');
  const target = await names.nth(2).innerText();
  await slip(names.nth(2));
  const before = await lines('.mg-toast-text').count();
  await key('Enter');
  await viewOpened(page);
  const opened = (await lines('.mg-toast-text').allTextContents()).slice(before);
  said(opened.join() === target + ' opened', 'Pages expected ' + target + ', opened ' + opened);

  await show('Sessions');
  const sessions = lines('.mg-session-results [role=option]');
  const title = await sessions.nth(1).locator('strong').innerText();
  await slip(sessions.nth(1));
  const unlit = await sessions.nth(1).getAttribute('data-at') === null;
  await key('Enter');
  await viewOpened(page);
  const chat = await lines('.mg-session-chat .mg-session-line').first().innerText();
  said(unlit && chat.includes(title), 'Sessions expected ' + title + ', opened ' + chat);

  await show('Alt+k');
  const quote = lines('.mg-thread:not(.mg-thread-chosen) .mg-thread-quote').nth(1);
  const words = await quote.innerText();
  await slip(quote);
  const chosen = () => lines('.mg-thread-chosen .mg-thread-quote').allTextContents();
  const early = await chosen();
  await key('Enter');
  await viewOpened(page);
  said(!early.includes(words) && (await chosen()).includes(words), 'Comments before Enter [' + early + '], after [' + await chosen() + ']');

  async function check(name, view, test) {
    try {
      await key('Escape');
      if (view.includes('+')) await show(view);
      else {
        await page.evaluate(id => window.moonglassDemo.app.openView(id), view);
        await viewOpened(page);
      }
      await test();
    } catch (error) {
      said(false, name + ' ' + error.message.slice(0, 200));
    }
  }
  async function enter(line, across) {
    await slip(line, across);
    await key('Enter');
    await viewOpened(page);
  }
  async function toast(name, line, expected) {
    const latest = () => lines('.mg-toast-text').allTextContents().then(all => all.at(-1) ?? '');
    await slip(line);
    const early = await latest();
    await key('Enter');
    await viewOpened(page);
    const got = await latest();
    said(!!expected && !early.includes(expected) && got.includes(expected), name + " expected " + expected + ", before " + early + ", opened " + got);
  }
  await check('Design layers', 'design', async () => {
    const layer = lines('.mg-layer[data-layer=picture]');
    await layer.waitFor();
    await viewOpened(page);
    const id = await layer.getAttribute('data-layer');
    await enter(layer);

    said(await layer.getAttribute('aria-pressed') === 'true', 'Layers chose ' + id);
  });

  await page.close();
  page = await openDemo();
  await check('Inbox', 'Alt+q', async () => {
    const line = lines('.mg-inbox-line').nth(2);
    await toast('Inbox', line, await line.locator('.mg-inbox-title').textContent());
  });
  await check('Board', 'Alt+b', async () => {
    const card = lines('.mg-board-card').nth(2);
    await toast('Board', card, await card.getAttribute('data-card'));
  });
  await check('Gallery', 'orders', async () => {
    await page.click('.mg-views-tab:has-text("Cards")');
    const card = lines('.mg-card').nth(2);
    await toast('Gallery', card, (await card.innerText()).match(/SO-\d+/)?.[0]);
    await page.click('.mg-views-tab:has-text("Due")');
    const day = lines('[data-date="2027-01-04"]');
    await enter(day.locator('.mg-month-more'));
    await page.waitForSelector('.mg-month-list .mg-month-chip');
    const chip = lines('.mg-month-list .mg-month-chip').nth(1);
    said(await chip.isVisible(), 'Calendar opened January 4');
    await toast('Day list', chip, await chip.textContent());
  });
  await check('Week', 'Alt+v', async () => {
    const row = lines('.mg-week-timed').nth(1);
    await toast('Week', row, await row.locator('.mg-week-name').textContent());
  });
  await check('Messages', 'Alt+Shift+M', async () => {
    const list = lines('.demo-channel > .mg-messages > .mg-messages-list');
    await list.locator('.mg-message').first().waitFor();
    await viewOpened(page);
    const id = await list.evaluate(box => {
      const room = box.getBoundingClientRect();
      return [...box.querySelectorAll('.mg-message')].find(line => {
        const rect = line.getBoundingClientRect();
        return rect.top > room.top + 40 && rect.bottom < room.bottom - 40;
      })?.dataset.key;
    });
    await enter(list.locator(`[data-key="${id}"] .mg-message-words`));
    const got = await lines('.mg-messages-thread .mg-message').first().getAttribute('data-key');
    said(got === id, 'Messages expected ' + id + ', opened ' + got);
  });
  await check('Replies', 'discussion', async () => {
    await enter(lines('[data-reply="2"] > .mg-reply-body'));
    const got = await page.evaluate(() => document.activeElement.closest('[data-reply]')?.dataset.reply);
    said(got === '2', 'Reply box under ' + got);
  });
  await check('Values', 'Alt+Shift+V', async () => {
    await page.click('.mg-value-bar button:has-text("Tree")');
    const branch = lines('.mg-value-line[data-path="/shift"]').first();
    await slip(branch);
    said(!await branch.evaluate(el => el.classList.contains("is-cursor")), "Values left shift unlit");
    const before = await branch.getAttribute('aria-expanded');
    await key('Enter');
    said(before === 'true' && await branch.getAttribute('aria-expanded') === 'false', 'Values folded shift');
  });
  for (const [name, marked, other] of [['Value tree', '/shift', '/stations'], ['Value difference', '/limits', '/crew']]) {
    const row = path => lines(`.mg-value-line[data-path="${path}"]`).first();
    await row(other).click({ button: 'right' });
    said(await row(other).evaluate(el => el.classList.contains('is-cursor')), name + ' right press marks ' + other);
    const branch = row(marked);
    await branch.click();
    const before = await branch.getAttribute('aria-expanded');
    await slip(row(other));
    await key('Shift+Tab');
    await key('Tab');
    await key('Enter');
    await viewOpened(page);
    said(before !== await branch.getAttribute('aria-expanded') && await branch.evaluate(el => el.classList.contains('is-cursor')),
      name + ' after slipping on ' + other + ', Tab away and back, Enter turns ' + marked);
  }
  const focusedLine = () => page.evaluate(() => document.activeElement.closest('.mg-outline-line')?.dataset.line);
  await check('Side lines', 'side-lines', async () => {
    const more = lines('[data-line="shop-orders"] .mg-more');
    await more.hover();
    await more.click();
    await page.waitForSelector('.mg-menu-item');
    await key('Escape');
    await page.waitForFunction(() => document.activeElement.matches('[data-line="shop-orders"] .mg-more'));
    await key('ArrowDown');
    await viewOpened(page);
    const id = await focusedLine();
    said(id === 'shop-notes', 'Outline ⋯, Esc, Down from Orders reached ' + id);
  });
  await page.close();
  page = await openDemo();
  await check('Amounts', 'storage', async () => {
    await page.click('.mg-storage button:has-text("Count")');
    const branch = lines('.mg-breakdown-line[aria-expanded]').nth(1);
    const label = await branch.innerText();
    const before = await branch.getAttribute('aria-expanded');
    await enter(branch);
    said(before !== await branch.getAttribute('aria-expanded'), 'Amounts turned ' + label);
  });
  await check('Steps', 'Alt+Shift+R', async () => {
    const step = lines('.mg-step-press').nth(2);
    const id = await step.getAttribute('data-step');
    await enter(step);
    said(await step.evaluate(el => el.classList.contains('is-chosen')), 'Step row chose ' + id);
  });
  await check('Path', 'reading', async () => {
    await enter(lines('.mg-path-step[data-step=ready]').first());
    said(await lines('.mg-path-opened').count() === 1, 'Path opened ready');
  });
  await check('Frame map', 'build-plan', async () => {
    const frame = lines('.mg-framemap-box[data-thing=final]');
    const id = await frame.getAttribute('data-thing');
    await enter(frame);
    const got = await lines('.mg-framemap-box.is-frame').evaluateAll(boxes => boxes.map(el => el.dataset.thing).join());
    said(got === id, 'Frame map opened ' + got);
  });
  await check('Settings', 'Alt+Shift+O', async () => {
    await lines('.demo-workshops .mg-row').nth(1).locator('.mg-cell').first().dblclick();
    const shift = lines('button.mg-line[data-line=shift]');
    await enter(shift);
    said(await lines('button.mg-line[data-line=Night]').count() === 1, 'Settings opened Shift');
  });
  await check('Previews', 'previews', async () => {
    const option = lines('.mg-preview-option').nth(1);
    await enter(option);
    said(await option.getAttribute('aria-checked') === 'true', 'Previews chose ' + await option.getAttribute('data-option'));
  });
  await page.evaluate(() => {
    window.openedLines = [];
    window.moonglassDemo.app.searches.add({
      id: 'pressed', name: 'Lines',
      find: () => ['Alpha', 'Beta', 'Gamma'].map(id => ({ id, title: id, open: () => window.openedLines.push(id) })),
    });
  });
  for (const overlay of [false, true]) {
    const name = overlay ? 'Search everything' : 'Page search';
    await check(name, 'Alt+Shift+H', async () => {
      await page.evaluate(() => window.openedLines = []);
      if (overlay) await key('Control+Shift+f');
      await lines(overlay ? '.mg-search-all input' : '.mg-search-page-box').first().fill('pressed');
      const hits = lines(overlay ? '.mg-search-all [role=option]' : '.mg-search-page-hit');
      await enter(hits.filter({ hasText: 'Beta' }), hits.filter({ hasText: 'Alpha' }));
      const got = await page.evaluate(() => window.openedLines.join());
      said(got === 'Beta', name + ' opened ' + got);
    });
  }
  await check('Command palette', 'orders', async () => {
    await page.evaluate(() => {
      window.openedLines = [];
      for (const id of ['alpha', 'beta']) window.moonglassDemo.app.commands.add({
        id: 'press.' + id, name: 'Beside ' + id, run: () => window.openedLines.push(id),
      });
    });
    await key('Control+k');
    await page.keyboard.type('Beside ');
    const hits = lines('.mg-palette-list [role=option]');
    await enter(hits.filter({ hasText: 'Beside beta' }), hits.filter({ hasText: 'Beside alpha' }));
    const got = await page.evaluate(() => window.openedLines.join());
    said(got === 'beta', 'Command palette ran ' + got);
  });
  await check('Menu', 'orders', async () => {
    await page.evaluate(() => {
      window.openedLines = [];
      const { menus } = window.moonglassDemo.app;
      menus.add({ id: 'lines', title: 'Lines', items: () => ['Alpha', 'Beta'].map(id => ({ id, label: id, run: () => window.openedLines.push(id) })) });
      menus.show('lines', { x: 420, y: 300 }, null, false);
    });
    await enter(lines('.mg-menu-item').nth(1), lines('.mg-menu-item').first());
    const got = await page.evaluate(() => window.openedLines.join());
    said(got === 'Beta', 'Menu ran ' + got);
  });
  // Count callbacks directly, including when the choice is already lit, and
  // replace a keyed line underneath the keyboard before Enter.
  await page.evaluate(() => {
    const { preact, jsx, kit } = window.moonglassParts;
    const box = document.createElement('div');
    box.id = 'beside';
    box.style.cssText = 'position:fixed;left:300px;top:120px;width:640px;height:520px;z-index:9998;background:#222';
    const start = Object.assign(document.createElement('button'), { textContent: 'Before list' });
    document.body.append(start, box, document.createElement('button'));
    window.drawLines = (part, ids) => {
      const rows = ids.map(id => ({ id, name: id }));
      const open = row => window.calls.push('open ' + row.id);
      const table = {
        label: 'Press', rowKey: row => row.id, onOpen: open, onChoose: i => window.calls.push('choose ' + ids[i]),
        source: { fields: [{ id: 'name', name: 'Name' }], count: () => rows.length, read: (a, b) => rows.slice(a, b) },
      };
      const outline = {
        label: 'Press', show: { tools: false, recents: false }, onOpen: open, several: true,
        source: { nodes: () => rows, columns: [{ id: 'done', kind: 'toggle', name: 'Done' }], set: () => ({ ok: true }) },
        onCursor: id => window.calls.push('cursor ' + id), onChosen: choice => window.calls.push('choice ' + choice),
      };
      window.calls = [];
      preact.render(part === 'Table' ? jsx.jsx(kit.TableView, table) : jsx.jsx(kit.Outline, outline), box);
    };
  });
  for (const part of ['Table', 'Outline']) {
    const draw = async ids => {
      await page.evaluate(([part, ids]) => window.drawLines(part, ids), [part, ids]);
      await viewOpened(page);
    };
    await draw(['A', 'B', 'C', 'D']);
    const line = id => lines('#beside ' + (part === 'Table' ? '.mg-row [role=gridcell]' : '.mg-outline-name')).filter({ hasText: new RegExp('^' + id + '$') });
    const calls = () => page.evaluate(() => window.calls.splice(0));
    await calls();
    if (part === 'Outline') {
      await slip(line('A'));
      await key('Shift+Tab');
      await key('Tab');
      const returned = await calls();
      await key('Enter');
      const opened = await calls();
      said(returned.includes('cursor A') && opened.includes('open A'), 'Outline Tab back after slip [' + returned + '], Enter [' + opened + ']');
      await lines('#beside [data-line=B] .mg-outline-toggle').click();
      await key('ArrowDown');
      await viewOpened(page);
      const id = await focusedLine();
      said(id === 'C', 'Outline tick B then Down reached ' + id);
      await calls();
    }
    await line('A').click();
    await viewOpened(page);
    const whole = await calls();
    said(whole.filter(s => s === (part === 'Table' ? 'choose A' : 'open A')).length === 1, part + ' whole click ' + whole);
    await key('ArrowDown');
    await viewOpened(page);
    await calls();
    for (const mod of ['Shift', 'Control']) {
      await page.keyboard.down(mod);
      await slip(line('C'));
      await page.keyboard.up(mod);
      const early = await calls();
      said(!early.length, part + ' slipped ' + mod + ' press, callbacks [' + early + ']');
    }
    await key('ArrowDown');
    await viewOpened(page);
    await key('Enter');
    await viewOpened(page);
    const next = await calls();
    said(next.filter(s => s.startsWith('open')).join() === 'open D', part + ' after arrows ' + next);
    if (part === 'Outline') {
      const box = await line('B').boundingBox();
      await page.mouse.move(box.x + 5, box.y + 5);
      await page.mouse.down();
      await page.mouse.move(box.x + 20, box.y + 5);
      await key('Escape');
      await page.mouse.move(1, 1);
      await page.mouse.up();
      const early = await calls();
      await key('Enter');
      await viewOpened(page);
      const result = await calls();
      said(!early.length && result.filter(s => s.startsWith('open')).join() === 'open B', 'Outline cancelled drag ' + result);
    }
    await slip(line('C'));
    // Some browsers remove a focused line without sending focusout to the list.
    if (part === 'Outline') await page.evaluate(() => document.activeElement.addEventListener('focusout', event => event.stopPropagation(), { once: true }));
    await draw(['A', 'B', 'E', 'D']);
    await key('Enter');
    const gone = await calls();
    said(!gone.some(s => s.startsWith('open')), part + ' after removal [' + gone + ']');
    if (part === 'Outline') {
      const stops = await lines('#beside .mg-outline-line[tabindex="0"]').count();
      await page.getByRole('button', { name: 'Before list' }).focus();
      await key('Tab');
      const id = await focusedLine();
      said(stops === 1 && id === 'B', 'Outline after removal has ' + stops + ' Tab stops, Tab reached ' + id);
    }
  }
  const { build } = await import('esbuild');
  await page.goto('about:blank');
  await page.addStyleTag({ path: 'dist/demo.css' });
  const fixture = await build({ entryPoints: ['test/foldcase.tsx'], bundle: true, write: false });
  await page.addScriptTag({ content: fixture.outputFiles[0].text });
  const group = lines('.mg-band-fold').nth(1);
  await enter(group);
  said(await group.getAttribute('aria-expanded') === 'false', 'Table folded ' + await group.innerText());
} finally {
  await browser.close();
}
process.exit(end('pressedbeside'));
