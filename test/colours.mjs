// Colours by a rule as the classic client has them (moonglass-218), on the demo's Coloured orders in its grid iron look, dark and
// light: one cell on 15% of the rule's colour with a bar 2 px wide at its left, a whole row on the same from end to end with no
// bar, a cell in a coloured row its own colour alone; the same on a card's and a list's fields and a month's days; the app's own
// answers in the table under it, with no rule to make or take away there; and a rule made from a view's menu for a cell, its
// chip saying so, taken away again. Its shot `cell-colours`.
//
//   node test/colours.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('colours', said);
const browser = await launch();
const rules = '.mg-view:not([hidden]) [data-part="rules"]';
const own = '.mg-view:not([hidden]) [data-part="app"]';

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  // On the page's ground, as the classic's tables stand and as its colours were measured.
  await page.goto(`${address}/?still&tier=full&ground=page`);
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
  await palette('Open view: Coloured orders');
  await viewOpened(page, { letGo: true });
  await page.waitForSelector(`${rules} .mg-row [data-colour]`);
  await page.mouse.move(1430, 890);

  /** Which cells and rows are coloured, `Order 1002: stage green`. */
  const coloured = (root) =>
    page.evaluate((root) => [...document.querySelectorAll(`${root} .mg-row`)].flatMap((row) => {
      const cells = [...row.querySelectorAll(':scope > [role="gridcell"]')];
      const name = cells[0]?.textContent.trim();
      const heads = ['title', 'stage', 'due', 'total'];
      return [...(row.dataset.colour ? [`${name}: ${row.dataset.colour}`] : []), ...cells.flatMap((cell, at) => (cell.dataset.colour ? [`${name}: ${heads[at]} ${cell.dataset.colour}`] : []))];
    }), root);
  const byRules = await coloured(rules);
  said(byRules.join('; ') === 'Order 1002: stage green; Order 1003: total green; Order 1004: red; Order 1004: total green; Order 1005: stage green', `a rule colours one cell or a whole row (${byRules.join('; ')})`);
  const byApp = await coloured(own);
  said(byApp.join('; ') === 'Order 1001: blue; Order 1002: total yellow; Order 1006: total yellow', `the app's own answers colour a row and a cell (${byApp.join('; ')})`);

  // Read off the screen, where what is drawn over what has been settled.
  const pixelAt = async (x, y) => {
    const shot = await page.screenshot({ clip: { x, y, width: 1, height: 1 } });
    return page.evaluate(async (data) => {
      const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
      const canvas = Object.assign(document.createElement('canvas'), { width: 1, height: 1 });
      const pen = canvas.getContext('2d');
      pen.drawImage(image, 0, 0);
      return [...pen.getImageData(0, 0, 1, 1).data].slice(0, 3);
    }, shot.toString('base64'));
  };
  const near = (a, b, by = 3) => a.every((one, at) => Math.abs(one - b[at]) <= by);
  const hex = (of) => `#${of.map((one) => one.toString(16).padStart(2, '0')).join('')}`;
  const boxOf = (order, cell) => page.evaluate(([rules, order, cell]) => {
    const row = [...document.querySelectorAll(`${rules} .mg-row`)].find((one) => one.textContent.includes(order));
    const b = (cell === null ? row : row.querySelectorAll(':scope > [role="gridcell"]')[cell]).getBoundingClientRect();
    return { left: b.left, right: b.right, top: b.top, bottom: b.bottom };
  }, [rules, order, cell]);
  for (const look of ['dark', 'light']) {
    if (look === 'light') {
      await page.evaluate(() => document.documentElement.setAttribute('data-light', ''));
      await page.waitForFunction(() => getComputedStyle(document.documentElement).getPropertyValue('--mg-bg').trim() === '#f1f1f1');
    }
    const paid = await boxOf('Order 1002', 1);
    const row = await boxOf('Order 1004', null);
    const both = await boxOf('Order 1004', 3);
    const y = paid.top + 4;
    // The last column passes the panel's edge, where it fades: read clear of that.
    const drawn = { bar: await pixelAt(Math.ceil(paid.left) + 0.5, y), past: await pixelAt(Math.ceil(paid.left) + 4, y), ground: await pixelAt(paid.right - 6, y), start: await pixelAt(row.left + 3, row.top + 5), over: await pixelAt(both.left + 50, both.top + 5) };
    if (look === 'dark') said(near(drawn.bar, [0x3a, 0x7a, 0x5a]) && near(drawn.ground, [0x17, 0x27, 0x1f]) && near(drawn.start, [0x2e, 0x17, 0x18]), `in the classic's colours: a cell's bar ${hex(drawn.bar)} and ground ${hex(drawn.ground)}, a row's ${hex(drawn.start)} from its very start`);
    said(near(drawn.past, drawn.ground) && near(drawn.over, drawn.ground), `${look}: the bar is thin, and a cell in a coloured row has its own colour alone (${hex(drawn.over)})`);
    if (look === 'light') await page.evaluate(() => document.documentElement.removeAttribute('data-light'));
  }
  const b = await page.locator(rules).boundingBox();
  await pictures.look(page, 'cell-colours', { clip: { x: b.x, y: b.y, width: Math.min(b.width, 900), height: Math.min(b.height, 330) } });

  // The other layouts.
  const layout = async (name) => {
    await page.click(`${rules} .mg-viewtab:has-text("${name}")`);
    await page.waitForFunction(([rules, name]) => document.querySelector(`${rules} .mg-viewtab[aria-selected="true"]`)?.textContent.trim() === name, [rules, name]);
  };
  for (const name of ['Cards', 'List']) {
    await layout(name);
    await page.waitForSelector(`${rules} .mg-card`);
    const cards = await page.evaluate((rules) => [...document.querySelectorAll(`${rules} .mg-card`)].flatMap((card) => [...(card.dataset.colour ? [`${card.querySelector('.mg-card-title').textContent}: ${card.dataset.colour}`] : []), ...[...card.querySelectorAll('dd[data-colour]')].map((one) => `${card.querySelector('.mg-card-title').textContent}: ${one.textContent} ${one.dataset.colour}`)]), rules);
    said(cards.join('; ') === 'Order 1002: paid green; Order 1003: 240 green; Order 1004: red; Order 1004: 120 green; Order 1005: paid green', `${name}: a row's colour and a cell's show there too (${cards.join('; ')})`);
  }
  await layout('Month');
  await page.waitForSelector(`${rules} .mg-month-chip`);
  const days = await page.evaluate((rules) => [...document.querySelectorAll(`${rules} .mg-month-chip[data-colour]`)].map((one) => `${one.textContent.trim()}: ${one.dataset.colour}`), rules);
  said(days.length === 1 && /Order 1004.*: red/.test(days[0]), `Month: a row's colour shows on its day (${days.join('; ')})`);
  await layout('Table');

  // A rule made for a cell, from the view's menu; none to make where the app answers.
  const lines = async (root) => {
    await page.locator(`${root} .mg-viewtab[aria-selected="true"]`).click({ button: 'right' });
    await page.waitForSelector('.mg-menu:not([data-presence="leaving"]) [role^="menuitem"]');
    return page.evaluate(() => [...document.querySelectorAll('.mg-menu:not([data-presence="leaving"]) [role^="menuitem"]')].map((one) => one.textContent.trim()));
  };
  const gone = () => page.waitForFunction(() => !document.querySelector('.mg-menu:not([data-presence="leaving"])'), null, { timeout: 3000 }).catch(() => {});
  const app = await lines(own);
  await page.keyboard.press('Escape');
  await gone();
  said(!app.some((one) => /Colour by a rule/.test(one)) && (await page.locator(`${own} .mg-views-colour`).count()) === 0, 'where the app answers, there is no rule to make or to take away');
  const before = await page.locator(`${rules} .mg-views-colour`).count();
  await lines(rules);
  await page.click('.mg-menu:not([data-presence="leaving"]) [role^="menuitem"]:has-text("Colour by a rule")');
  await page.waitForSelector('.mg-views-rule-form');
  await page.fill('.mg-views-rule-form input[aria-label="Value"]', 'Order 1006');
  await page.click('.mg-views-rule-form [aria-label^="On"]');
  await page.click('[role="option"]:has-text("Only its cell")');
  await page.click('.mg-views-rule-form button[type="submit"]');
  await page.waitForFunction(([rules, before]) => document.querySelectorAll(`${rules} .mg-views-colour`).length === before + 1, [rules, before], { timeout: 3000 }).catch(() => {});
  const made = (await coloured(rules)).filter((one) => one.startsWith('Order 1006'));
  const chip = await page.locator(`${rules} .mg-views-colour`).last().textContent();
  said(made.join() === 'Order 1006: title green' && /Title is Order 1006\s*its cell/.test(chip ?? ''), `a rule made for a cell colours that cell alone (${made.join()}), its chip saying so (${chip?.trim()})`);
  await page.locator(`${rules} .mg-views-colour`).last().locator('button').click();
  await page.waitForFunction(([rules, before]) => document.querySelectorAll(`${rules} .mg-views-colour`).length === before, [rules, before], { timeout: 3000 }).catch(() => {});
  said(!(await coloured(rules)).some((one) => one.startsWith('Order 1006')), 'taken away, its colour goes');

  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('colours'));
