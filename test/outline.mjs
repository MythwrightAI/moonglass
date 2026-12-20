// A side panel's outline and a folded panel (decision 0044), on the demo's Pages (Alt+S): Expand all and Collapse all;
// Pinned and Recents opening and showing their things; a page moved by Alt and the arrows, one move refused and said;
// a page dragged into another with a line where it lands; a column ticked by x and a mark turned by a click; a line's
// buttons fading in; Ctrl+\ folding the side panel to a strip with a slide, and a mark on the strip unfolding it.
// Its shot is held to a baseline.
//
//   node test/outline.mjs [address] [--shots] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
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

  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} finally {
  await browser.close();
}
process.exit(end('outline'));
