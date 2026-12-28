// A side panel's outline and a folded panel (decision 0044), on the demo's Pages (Alt+S): Expand all and Collapse all;
// Pinned and Recents opening and showing their things; a page moved by Alt and the arrows, one move refused and said;
// a page dragged into another with a line where it lands; a column ticked by x and a mark turned by a click; a line's
// buttons fading in; Ctrl+\ folding the side panel to a strip with a slide, and a mark on the strip unfolding it.
// Its shot is held to a baseline.
//
//   node test/outline.mjs [address] [--shots] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';

const address = await ownPage();
const { said, end } = reporter();
const pictures = baselines('outline', said);
const browser = await launch();

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Alt+s');
  await page.waitForSelector('.mg-outline-line');
  await page.waitForTimeout(300);
  const lines = () => page.evaluate(() => [...document.querySelectorAll('.mg-outline-line')].map((one) => `${'  '.repeat(Number(one.getAttribute('aria-level')) - 1)}${one.querySelector('.mg-outline-name').textContent}`));
  const line = (name) => page.locator(`.mg-outline-line:has(.mg-outline-name:text-is("${name}"))`);
  const toast = () => page.evaluate(() => [...document.querySelectorAll('.mg-toast-text')].map((one) => one.textContent).at(-1) ?? null);

  // Expand all, Collapse all.
  const shut = (await lines()).length;
  await page.click('.mg-outline-tool:has-text("Expand all")');
  const all = (await lines()).length;
  await page.click('.mg-outline-tool:has-text("Collapse all")');
  said(shut === 4 && all === 13 && (await lines()).length === 4, `Expand all opens every page (${all} lines), Collapse all shuts them (${shut})`);

  // Pinned opens and shows its page; it is then among the Recents.
  await page.click('.mg-outline-section[aria-label="Pinned"] .mg-outline-quick:has-text("Safety")');
  await page.waitForTimeout(200);
  const shown = (await lines()).includes('  Safety');
  const recents = await page.locator('.mg-outline-section[aria-label="Recents"] .mg-outline-quick').allTextContents();
  said(shown && /^Safety opened$/.test((await toast()) ?? '') && recents.join(',') === 'Safety', `a pinned page opens and shows its line (${await toast()}), and is among the Recents`);

  // A line's room at its left is the stylesheet's (moonglass-20): by its level and the tokens, or a rule of the app's own.
  const room = await page.evaluate(() => {
    const line = [...document.querySelectorAll('.mg-outline-line')].find((one) => Number(one.getAttribute('aria-level')) > 1);
    if (!line) return null;
    const level = Number(line.getAttribute('aria-level')) - 1;
    const usual = getComputedStyle(line).paddingLeft;
    const outline = line.closest('.mg-outline');
    outline.style.setProperty('--mg-outline-step', '24px');
    const stepped = getComputedStyle(line).paddingLeft;
    outline.style.removeProperty('--mg-outline-step');
    const own = Object.assign(document.createElement('style'), { textContent: '.mg-outline .mg-outline-line { padding-left: 30px; }' });
    document.head.append(own);
    const ruled = getComputedStyle(line).paddingLeft;
    own.remove();
    return { inline: line.style.paddingLeft, usual, stepped, ruled, level };
  });
  said(room && room.inline === '' && room.usual === `${6 + room.level * 16}px` && room.stepped === `${6 + room.level * 24}px` && room.ruled === '30px', `a line's room at its left is the stylesheet's: ${room?.usual} on a line of level ${(room?.level ?? 0) + 1}, ${room?.stepped} with a step of 24 px, and an app's own rule wins with no !important`);

  // Alt and the arrows move a page; a move the source refuses is said.
  await page.click('.mg-outline-tool:has-text("Expand all")');
  await line('Wheels').click();
  await page.keyboard.press('Alt+ArrowUp');
  await page.waitForTimeout(150);
  const up = await lines();
  await page.keyboard.press('Alt+ArrowLeft');
  await page.waitForTimeout(150);
  const out = await lines();
  await page.keyboard.press('Alt+ArrowRight');
  await page.waitForTimeout(150);
  const back = await lines();
  const inStations = back.indexOf('  Wheels') === back.indexOf('  Paint') + 1 && back.indexOf('Suppliers') === back.indexOf('  Wheels') + 1;
  said(up.indexOf('  Wheels') === up.indexOf('  Paint') - 1 && out.indexOf('Wheels') === out.indexOf('Suppliers') - 1 && inStations, 'Alt and the arrows move a page up, out beside its parent, and back into the page above as its last');
  await line('Stations').click();
  await page.keyboard.press('Alt+ArrowUp');
  await page.waitForTimeout(300);
  said(/^The Handbook stays first/.test((await toast()) ?? '') && (await lines())[0] === 'Handbook', `a move the source refuses is said (${await toast()})`);

  // The sentence has a room of its own over the tree, so as it goes the lines move up: it stays while pointed at.
  const refusal = page.locator('.mg-outline-said');
  const shows = () => refusal.isVisible();
  const gone = (ms) => refusal.waitFor({ state: 'hidden', timeout: ms }).then(() => true, () => false);
  const tune = (ms) => page.evaluate((ms) => window.moonglassDemo.app.tokens.apply({ 'outline-refusal-ms': ms }), ms);
  const refuse = async () => {
    await page.keyboard.press('Alt+ArrowUp');
    await refusal.waitFor({ timeout: 3000 });
  };
  await refusal.waitFor();
  await tune(500);
  await refuse();
  said(!(await gone(900)), 'with the pointer at rest on a line, the refusal is still there after its time');
  const withIt = (await line('Stations').boundingBox()).y;
  await page.mouse.move(2, 2);
  said(await gone(2000), 'the pointer taken away, the refusal goes after its time');
  const without = (await line('Stations').boundingBox()).y;
  said(withIt > without, `the sentence had a room over the tree: the lines move up as it goes (${Math.round(withIt)}, then ${Math.round(without)})`);
  await refuse();
  await refusal.hover({ timeout: 3000 }).catch(() => {});
  said(!(await gone(900)), 'with the pointer on the sentence, it is still there after its time');
  await page.mouse.move(2, 2);
  said(await gone(2000), 'taken off the sentence, it goes');

  // The default by its number: a reset would put the demo's other tokens back too, and change the picture below.
  await tune(5000);
  await refuse();
  const early = await gone(3500);
  said(!early && (await gone(3000)), 'with no time set, a refusal left alone goes after about five seconds');
  await refuse();
  await line('Stations').click();
  said(!(await shows()), 'the next press in the tree clears the refusal');
  await page.mouse.move(2, 2);
  await refuse();
  await page.keyboard.down('Control');
  const held = await shows();
  await page.keyboard.up('Control');
  said(held, 'Ctrl, Shift or Alt alone, held for a press or a chord, is not that key');
  await page.keyboard.press('ArrowDown');
  said(!(await shows()), 'a navigation key clears the refusal');
  await line('Stations').focus();

  // Zero keeps it. It also keeps the sentence in the picture below however long the capture takes.
  await tune(0);
  await refuse();
  said(!(await gone(900)), 'set to 0, the refusal is kept with the pointer away');

  // A page dragged into another, a line showing where it lands.
  const from = await line('Changes this week').boundingBox();
  const into = await line('Suppliers').boundingBox();
  await page.mouse.move(from.x + 40, from.y + 14);
  await page.mouse.down();
  await page.mouse.move(into.x + 60, into.y + 14, { steps: 8 });
  await page.waitForTimeout(120);
  const drop = await line('Suppliers').getAttribute('data-drop');
  await pictures.look(page, 'outline-drag', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });
  await page.mouse.up();
  await page.waitForTimeout(200);
  said(drop === 'inside' && (await lines()).includes('  Changes this week'), `a page dragged onto another lands inside it (${drop})`);

  // A column ticked by x, a mark turned by a click; a line's buttons fade in.
  await line('Paint').click();
  await page.keyboard.press('x');
  await page.waitForTimeout(100);
  const ticked = await line('Paint').locator('.mg-outline-toggle').getAttribute('data-on');
  await line('Paint').locator('.mg-outline-mark').click();
  const mark = await line('Paint').locator('.mg-outline-mark').textContent();
  await line('Frame').hover();
  await page.waitForTimeout(300);
  const faded = await page.evaluate(() => ({ hovered: getComputedStyle(document.querySelector('[data-line="frame"] .mg-outline-buttons')).opacity, other: getComputedStyle(document.querySelector('[data-line="kestrel"] .mg-outline-buttons')).opacity }));
  said(ticked === 'true' && mark === '!' && faded.hovered === '1' && faded.other === '0', `x ticks a column, a click turns a mark (${mark}); a line's buttons fade in as it is pointed at`);

  // Ctrl+\ folds the side panel to a strip, sliding; a mark on the strip unfolds it.
  await line('Frame').focus();
  const wide = (await page.locator('[data-group="side"]').boundingBox()).width;
  await page.keyboard.press('Control+\\');
  await page.waitForTimeout(120);
  const midway = (await page.locator('.mg-part:has(> [data-group="side"])').boundingBox()).width;
  await page.waitForTimeout(600);
  const strip = (await page.locator('.mg-part:has(> [data-group="side"])').boundingBox()).width;
  const folded = await page.locator('[data-group="side"].mg-group-folded').count();
  await page.click('.mg-fold-tab[aria-label="Unfold to Pages"]');
  await page.waitForTimeout(700);
  const again = (await page.locator('[data-group="side"]').boundingBox()).width;
  said(folded === 1 && strip < 40 && midway < wide - 5 && midway > strip + 5 && Math.abs(again - wide) < 2 && (await page.locator('.mg-outline').count()) === 1, `Ctrl+\\ folds the panel to a strip (${Math.round(wide)} px, ${Math.round(midway)} on the way, ${Math.round(strip)}); its mark unfolds it to Pages (${Math.round(again)})`);

  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  // A line pressed and let go of outside the tree, where the tree does not hear it: what moves over it after carries nothing.
  const tree = page.locator('.mg-view:not([hidden]) .mg-outline-tree').first();
  const [lineAt, treeAt] = [await tree.locator('.mg-outline-line').first().boundingBox(), await tree.boundingBox()];
  await page.mouse.move(lineAt.x + lineAt.width / 2, lineAt.y + lineAt.height / 2);
  await page.mouse.down();
  await page.mouse.move(treeAt.x + treeAt.width + 260, lineAt.y + 4);
  await page.mouse.up();
  await page.mouse.move(lineAt.x + lineAt.width / 2, lineAt.y + lineAt.height * 2.5, { steps: 4 });
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  const carried = await page.locator('.mg-outline-ghost').count();
  said(carried === 0, `a line let go of outside the tree is not carried (${carried || 'none'})`);

  // The browser sends a click to the tree after it releases pointer capture. It belongs to the drop.
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.keyboard.press('Alt+s');
  await line('Handbook').waitFor();
  await viewOpened(page);
  const refusedDrag = async () => {
    const book = await line('Handbook').boundingBox();
    const stations = await line('Stations').boundingBox();
    await page.mouse.move(book.x + 40, book.y + book.height / 2);
    await page.mouse.down();
    await page.mouse.move(stations.x + 60, stations.y + stations.height / 2, { steps: 8 });
    await page.locator('.mg-outline-line[data-drop="inside"]:has-text("Stations")').waitFor({ timeout: 3000 });
    await page.mouse.up();
    await page.locator('.mg-toast-text:has-text("The Handbook stays first")').first().waitFor({ timeout: 3000 });
  };
  await tune(500);
  await refusedDrag();
  const stayed = !(await gone(900));
  said(stayed && (await shows()) && (await refusal.innerText()).startsWith('The Handbook stays first') && (await lines())[0] === 'Handbook', 'a refused drag ends with the pointer on the tree: its sentence stays past its time');
  await line('Stations').click();
  said(!(await shows()), 'the next press clears the drag refusal');

  await page.goto(`${address}/?still&tier=full&toastOnly`);
  await waitForBadge(page, '.line-badge');
  await page.keyboard.press('Alt+s');
  await line('Stations').click();
  await page.keyboard.press('Alt+ArrowUp');
  await page.locator('.mg-toast-text:has-text("The Handbook stays first")').waitFor({ timeout: 3000 });
  said(!(await shows()), 'an app can show just its own notice for a refusal');

  // A finger lifted is a pointer gone: a tap leaves nothing that would hold the sentence.
  const touch = await browser.newPage({ viewport: { width: 1440, height: 860 }, hasTouch: true });
  touch.on('pageerror', (error) => errors.push(error.message));
  await touch.goto(`${address}/?still&tier=full`);
  await waitForBadge(touch, '.line-badge');
  await touch.keyboard.press('Alt+s');
  const tapped = touch.locator('.mg-outline-line:has(.mg-outline-name:text-is("Stations"))');
  await tapped.waitFor();
  await viewOpened(touch);
  await touch.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'outline-refusal-ms': 500 }));
  await tapped.tap();
  await touch.keyboard.press('Alt+ArrowUp');
  const lifted = touch.locator('.mg-outline-said');
  await lifted.waitFor({ timeout: 3000 });
  said(await lifted.waitFor({ state: 'hidden', timeout: 2000 }).then(() => true, () => false), 'on a touch screen, a finger lifted counts as gone and the refusal goes');
  await touch.close();

  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} finally {
  await browser.close();
}
process.exit(end('outline'));
