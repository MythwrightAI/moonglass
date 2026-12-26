// The List states in grid iron, dark and light (moonglass-214): a side panel, a table, a gallery, a board, messages, an inbox,
// a log and a menu, each held back, filled, emptied and refused. Held back none says it is empty and each shows faint lines,
// read out once; filled, what comes stands where its lines stood, within a pixel; filled at once, no loading look is ever
// shown; empty words only of a list known to hold nothing; refused, the sentence and Try again, by a press and by Enter with
// the keyboard going on to the list. The shots `lists-held`, `lists-here`, `lists-empty` and `lists-refused`, and each
// `-light`.
//
//   node test/liststates.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('liststates', said);
const browser = await launch();
const view = '.mg-view:not([hidden]) .demo-liststates';
const PARTS = ['outline', 'table', 'gallery', 'board', 'messages', 'inbox', 'log'];
// The first thing of each list as it has come, beside the first of its faint lines; a channel's newest, beside the last.
const FIRST = { outline: '.mg-outline-line', table: '.mg-table-rows .mg-row', gallery: '.mg-card', board: '.mg-board-card', messages: '.mg-message:last-child', inbox: '.mg-inbox-line' };

try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, colorScheme: 'dark' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=flat`);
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
  const stand = (name) => page.click(`${view} .demo-liststates-head [role="radio"]:has-text("${name}"), ${view} .demo-liststates-head button:has-text("${name}")`);
  const late = () => page.waitForFunction((view) => [...document.querySelectorAll(`${view} .mg-list-stands.is-reading`)].every((one) => one.hasAttribute('data-late')), view, { timeout: 5000 });
  const texts = () => page.evaluate(([view, parts]) => Object.fromEntries(parts.map((part) => [part, document.querySelector(`${view} [data-part="${part}"]`).innerText])), [view, PARTS]);
  const shot = async (name) => {
    await page.mouse.move(2, 2);
    await page.evaluate(() => document.activeElement?.blur());
    await viewOpened(page);
    const b = await page.locator(view).boundingBox();
    await pictures.look(page, name, { clip: { x: b.x, y: b.y, width: Math.min(b.width, 1100), height: Math.min(b.height, 760) } });
  };
  const EMPTY = /No parts|No places|No messages|Nothing/;

  await palette('Look: grid-iron');
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'grid-iron');
  await palette('Open view: List states');
  await viewOpened(page, { letGo: true });
  await page.waitForSelector(`${view} .mg-list-stands.is-reading`);

  // Held back: none says it is empty, each shows its faint lines, and each is read out once.
  await late();
  const held = await texts();
  const looks = await page.evaluate(([view, parts]) => parts.map((part) => ({ part, lines: document.querySelectorAll(`${view} [data-part="${part}"] .mg-list-reading > i`).length, voices: [...document.querySelectorAll(`${view} [data-part="${part}"] .mg-list-voice`)].filter((one) => one.textContent).length })), [view, PARTS]);
  said(Object.values(held).every((one) => !EMPTY.test(one)), 'held back, no list says it is empty');
  // A card is so tall that two of them, one over the other, fill the gallery's room.
  said(looks.every((one) => one.lines >= (one.part === 'gallery' ? 2 : 3)), `each shows faint lines (${looks.map((one) => `${one.part} ${one.lines}`).join(', ')})`);
  said(looks.every((one) => one.voices === 1), `each is read out as loading once (${looks.map((one) => `${one.part} ${one.voices}`).join(', ')})`);
  said(!/\b0\b/.test(held.board + held.gallery), 'nor does a board or a view count none');
  const places = (selector) =>
    page.evaluate(
      ([view, first, faint]) =>
        Object.fromEntries(
          Object.entries(first).map(([part, real]) => {
            const root = document.querySelector(`${view} [data-part="${part}"]`);
            const all = root.querySelectorAll(faint ? '.mg-list-reading > i' : real);
            const one = part === 'messages' ? all[all.length - 1] : all[0];
            const box = one?.getBoundingClientRect();
            return [part, box ? (part === 'messages' ? box.bottom : box.top) : null];
          }),
        ),
      [view, FIRST, selector === 'faint'],
    );
  const before = await places('faint');
  // Each in its own box: none lies over the page's head, whose buttons are pressed next.
  const outside = await page.evaluate(([view, parts]) => parts.filter((part) => { const room = document.querySelector(`${view} [data-part="${part}"]`); const box = room.getBoundingClientRect(); return [...room.querySelectorAll('*')].some((one) => { const at = one.getBoundingClientRect(); return at.width > 0 && at.height > 0 && at.top < box.top - 1; }); }), [view, PARTS]);
  said(outside.length === 0, `each stands in its own box (${outside.join(', ') || 'none over the rest'})`);
  await shot('lists-held');

  // Filled: what comes stands where its lines stood.
  await stand('Filled');
  await page.waitForSelector(`${view} [data-part="inbox"] .mg-inbox-line`);
  await viewOpened(page);
  const after = await places('real');
  const by = Object.keys(FIRST).map((part) => [part, after[part] === null || before[part] === null ? NaN : after[part] - before[part]]);
  said(by.every(([, px]) => Math.abs(px) <= 1), `what comes stands where its lines stood (${by.map(([part, px]) => `${part} ${px.toFixed(1)}`).join(', ')} px)`);
  await shot('lists-here');

  // Filled at once: no loading look, not for a frame.
  await stand('Emptied');
  const flashed = await page.evaluate(async (view) => {
    const root = document.querySelector(view);
    let seen = 0;
    const watch = new MutationObserver(() => (seen += root.querySelectorAll('.mg-list-stands[data-late]').length));
    watch.observe(root, { subtree: true, childList: true, attributes: true });
    const press = (name) => [...root.querySelectorAll('.demo-liststates-head button, .demo-liststates-head [role="radio"]')].find((one) => one.textContent.includes(name)).click();
    press('Held back');
    await new Promise((done) => setTimeout(done, 60));
    press('Filled');
    await new Promise((done) => setTimeout(done, 700));
    watch.disconnect();
    return seen;
  }, view);
  said(flashed === 0, `lists filled at once never show their loading look (${flashed})`);

  // Emptied: now each says so.
  await stand('Emptied');
  await viewOpened(page);
  const empty = await texts();
  const words = ['outline', 'table', 'gallery', 'messages', 'inbox', 'log'];
  said(words.every((part) => EMPTY.test(empty[part])) && (await page.locator(`${view} .mg-list-stands`).count()) === 0, `known to hold nothing, each says so (${words.filter((part) => EMPTY.test(empty[part])).join(', ')})`);
  await shot('lists-empty');

  // Refused: the sentence once in each, and Try again by a press, then by Enter with the keyboard going on to the list.
  await stand('Refused');
  await viewOpened(page);
  const refused = await page.evaluate(([view, parts]) => parts.map((part) => [...document.querySelectorAll(`${view} [data-part="${part}"] .mg-list-failed`)].map((one) => ({ words: one.querySelector('span').textContent, button: Boolean(one.querySelector('button')), ink: getComputedStyle(one).color }))), [view, PARTS]);
  said(refused.every((one) => one.length === 1 && one[0].words === 'The line’s server does not answer.' && one[0].button && one[0].ink === refused[0][0].ink), `refused, each says why once, with Try again (${refused.map((one) => one.length).join(', ')})`);
  said(!Object.values(await texts()).some((one) => EMPTY.test(one)), 'and none of them says it is empty');
  await shot('lists-refused');
  await page.click(`${view} [data-part="table"] .mg-list-failed button`);
  await page.waitForSelector(`${view} [data-part="table"] .mg-table-rows .mg-row`, { timeout: 5000 });
  said(true, 'Try again pressed, they are read and come');
  await stand('Refused');
  await page.focus(`${view} [data-part="table"] .mg-list-failed button`);
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${view} [data-part="table"] .mg-table-rows .mg-row`, { timeout: 5000 });
  const on = await page.waitForFunction((view) => document.activeElement?.matches(`${view} [data-part="table"] .mg-table`), view, { timeout: 3000 }).then(() => true, () => false);
  said(on, 'by Enter too, and the keyboard is on the table as its rows come');

  // A menu opened before its lines have come.
  await stand('Held back');
  await page.click(`${view} [data-menu="demo.places"]`);
  await page.waitForSelector('.mg-menu .mg-list-stands.is-reading[data-late]', { timeout: 5000 });
  const corner = () => page.evaluate(() => { const box = document.querySelector('.mg-menu').getBoundingClientRect(); return `${box.left.toFixed(1)} ${box.top.toFixed(1)}`; });
  const opened = await corner();
  await page.evaluate((view) => [...document.querySelectorAll(`${view} .demo-liststates-head button, ${view} .demo-liststates-head [role="radio"]`)].find((one) => one.textContent.includes('Filled')).click(), view);
  await page.waitForSelector('.mg-menu .mg-menu-item', { timeout: 5000 });
  said((await page.locator('.mg-menu .mg-menu-item').count()) === 5 && (await corner()) === opened, 'a menu opened before its lines have come shows them where it stands');
  await page.keyboard.press('Escape');

  // The same four in the light look.
  await palette('Theme: light');
  await page.waitForFunction(() => document.documentElement.hasAttribute('data-light'));
  for (const [name, at] of [['Held back', 'held'], ['Filled', 'here'], ['Emptied', 'empty'], ['Refused', 'refused']]) {
    await stand(name);
    if (at === 'held') await late();
    await shot(`lists-${at}-light`);
  }
  said((await unreachable(page)).length === 0, 'every command of the demo has a key or the palette');
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('liststates'));
