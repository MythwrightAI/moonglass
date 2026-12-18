// The emoji picker grouped as Mythwright's (decision 0136, gap 156), on the demo's Small parts in its grid iron look: 320
// px wide, 10 px in, its box 298 by 32, cells 35.5 by 32 eight to a row; the app's own under Custom with Add emoji at its
// right, "None yet: add the first." where there are none, the rest under Emoji; the count at the foot. ↓ into the grid,
// → along the app's own, ↓ across into Emoji's first row in the same column, Enter choosing it; Add emoji pressed; the
// picker turned into the app's form and back, the one added found, who added it and Remove at the foot (gap 230). Its
// shot `emoji-groups`, the picker alone.
//
//   node test/emojigroups.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('emojigroups', said);
const browser = await launch();
const part = '.mg-view:not([hidden]) [data-part="emoji"]';
const picker = '.mg-emoji-picker[data-look="grouped"]';
const near = (a, b, by = 0.5) => Math.abs(a - b) <= by;

try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1600 }, colorScheme: 'dark' });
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
  await palette('Open view: Small parts');
  await viewOpened(page);
  await page.waitForSelector(`${part} .mg-reaction-add`);
  await page.locator(part).scrollIntoViewIfNeeded();
  const opened = async (which) => {
    await page.click(`${part} [data-reacted="${which}"] .mg-reaction-add`);
    await page.waitForSelector(`.mg-emoji-pop[data-presence="shown"] ${picker} .mg-emoji-one`);
    await page.waitForFunction((picker) => document.activeElement?.closest(picker) !== null, picker, { timeout: 3000 }).catch(() => {});
  };

  // None of the app's own yet.
  await opened('first');
  const first = await page.evaluate((picker) => {
    const box = document.querySelector(picker);
    const b = box.closest('.mg-emoji-pop').getBoundingClientRect();
    const find = box.querySelector('.mg-emoji-find').getBoundingClientRect();
    const cells = [...box.querySelectorAll('.mg-emoji-one')].slice(0, 9).map((one) => one.getBoundingClientRect());
    const heads = [...box.querySelectorAll('.mg-emoji-head')].map((one) => one.textContent);
    const head = getComputedStyle(box.querySelector('.mg-emoji-head'));
    return { width: b.width, pad: getComputedStyle(box).padding, find: [find.width, find.height], cell: [cells[0].width, cells[0].height], inRow: cells.filter((one) => one.top === cells[0].top).length, heads, headSize: head.fontSize, headWeight: head.fontWeight, none: box.querySelector('.mg-emoji-none.is-few')?.textContent, count: box.querySelector('.mg-emoji-count')?.textContent };
  }, picker);
  said(near(first.width, 320) && first.pad === '10px', `the picker ${first.width} px wide with its line, ${first.pad} in`);
  said(near(first.find[0], 298) && near(first.find[1], 32), `its box ${first.find[0]} by ${first.find[1]} px`);
  said(near(first.cell[0], 35.5) && near(first.cell[1], 32) && first.inRow === 8, `cells ${first.cell[0]} by ${first.cell[1]} px, ${first.inRow} to a row`);
  said(first.heads.join(' | ') === 'CustomAdd emoji | Emoji' && first.headSize === '11.5px' && first.headWeight === '600', `the groups' heads (${first.heads.join(' | ')}) at ${first.headSize} and ${first.headWeight}`);
  said(first.none === 'None yet: add the first.', `"${first.none}" under Custom`);
  said(first.count === '322 emoji', `the count at the foot (${first.count})`);
  const offered = await page.evaluate((picker) => { const all = [...document.querySelectorAll(`${picker} .mg-emoji-one`)]; const on = all.filter((one) => one.getAttribute('aria-selected') === 'true'); return { on: on.map((one) => one.dataset.emoji).join(), first: all[0].dataset.emoji, ground: getComputedStyle(on[0] ?? all[0]).backgroundColor, rest: getComputedStyle(all[1]).backgroundColor, foot: document.querySelector(`${picker} .mg-emoji-named`)?.textContent.trim() }; }, picker);
  said(offered.on === '📄' && offered.first === '📄' && offered.ground !== offered.rest && offered.foot === 'Page :page:', `the first is marked as the one Enter takes (${offered.on}), what it is called and typed by at the foot (${offered.foot})`);
  // Gap 230: Add emoji as Mythwright's, 24 px tall at 12 px and 500.
  const add = await page.evaluate((part) => {
    const one = document.querySelector(`${part} .mg-emoji-add`) ?? document.querySelector('.mg-emoji-add');
    const s = getComputedStyle(one);
    return { height: one.getBoundingClientRect().height, size: s.fontSize, weight: s.fontWeight };
  }, part);
  said(add.height === 24 && add.size === '12px' && add.weight === '500', `Add emoji ${add.height} px tall at ${add.size} and ${add.weight}`);
  const b = await page.locator(picker).boundingBox();
  await page.mouse.move(1590, 1590);
  await pictures.look(page, 'emoji-groups', { clip: { x: Math.floor(b.x) - 4, y: Math.floor(b.y) - 4, width: Math.ceil(b.width) + 8, height: Math.ceil(b.height) + 8 } });
  const toasts = await page.evaluate(() => document.querySelectorAll('.mg-toast').length);
  await page.click(`${picker} .mg-emoji-add`);
  await page.waitForSelector(picker, { state: 'detached', timeout: 3000 }).catch(() => {});
  said((await page.evaluate(() => document.querySelectorAll('.mg-toast').length)) > toasts && (await page.locator(picker).count()) === 0, 'Add emoji pressed: the app adds one, the picker put away');

  // Two of the app's own: along them by the keys and down across into Emoji.
  await opened('second');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowRight');
  const along = await page.evaluate((picker) => document.querySelector(`${picker} .mg-emoji-one[aria-selected="true"]`)?.getAttribute('aria-label'), picker);
  await page.keyboard.press('ArrowDown');
  const across = await page.evaluate((picker) => {
    const all = [...document.querySelectorAll(`${picker} .mg-emoji-one`)];
    const at = all.findIndex((one) => one.getAttribute('aria-selected') === 'true');
    return { at, emoji: all[at]?.dataset.emoji, under: document.querySelectorAll(`${picker} .mg-emoji-head`)[1]?.getBoundingClientRect().bottom <= all[at]?.getBoundingClientRect().top, column: Math.round(all[at]?.getBoundingClientRect().left) === Math.round(all[1]?.getBoundingClientRect().left) };
  }, picker);
  said(along === 'shift', `→ along the app's own to the second (${along})`);
  said(across.at === 3 && across.under && across.column, `↓ across into Emoji's first row in the same column (${across.at})`);
  await page.keyboard.press('Enter');
  await page.waitForSelector(picker, { state: 'detached', timeout: 3000 }).catch(() => {});
  const chips = await page.evaluate((part) => [...document.querySelectorAll(`${part} [data-reacted="second"] .mg-reaction`)].length, part);
  said(chips === 2, `Enter chooses it, a reaction added (${chips} chips)`);
  // Gap 230's rest: Add emoji turns the picker into the app's form, Esc back; a name added comes back found, the foot
  // saying who added it with Remove, which the app answers.
  await opened('adding');
  const size = async () => page.evaluate(() => { const b = document.querySelector('.mg-emoji-pop[data-presence="shown"] .mg-emoji-picker').getBoundingClientRect(); return [b.width, b.height]; });
  const was = await size();
  await page.click(`${picker} .mg-emoji-add`);
  await page.waitForSelector(`${picker}[data-adding] .demo-new-emoji input`, { timeout: 3000 });
  await page.waitForFunction(() => document.activeElement?.matches('.demo-new-emoji input'), null, { timeout: 3000 }).catch(() => {});
  const formed = { size: await size(), find: await page.locator(`${picker} .mg-emoji-find`).count() };
  said(formed.find === 0 && near(formed.size[0], was[0]) && near(formed.size[1], was[1]), `Add emoji turns the picker into the app's form in its place (${formed.size.join(' by ')} px, as ${was.join(' by ')})`);
  await page.keyboard.press('Escape');
  await page.waitForSelector(`${picker}:not([data-adding]) .mg-emoji-find`, { timeout: 3000 });
  await page.waitForFunction((picker) => document.activeElement?.matches(`${picker} .mg-emoji-find`), picker, { timeout: 3000 }).catch(() => {});
  said(await page.evaluate((picker) => document.activeElement?.matches(`${picker} .mg-emoji-find`), picker), 'Esc in the form brings the emoji back, the keyboard in its box');
  await page.click(`${picker} .mg-emoji-add`);
  await page.waitForFunction(() => document.activeElement?.matches('.demo-new-emoji input'), null, { timeout: 3000 });
  await page.keyboard.type('gear');
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${picker}:not([data-adding]) .mg-emoji-find`, { timeout: 3000 });
  const found = await page.evaluate((picker) => {
    const box = document.querySelector(picker);
    const remove = box.querySelector('.mg-emoji-remove');
    return { typed: box.querySelector('.mg-emoji-find').value, first: box.querySelector('.mg-emoji-one')?.dataset.emoji, foot: box.querySelector('.mg-emoji-named')?.textContent.trim(), remove: remove ? remove.getBoundingClientRect().height : null, count: box.querySelector('.mg-emoji-count')?.textContent ?? null };
  }, picker);
  said(found.typed === 'gear' && found.first === ':gear:', `the one added comes back found (${found.typed}, first ${found.first})`);
  said(found.foot === ':gear: added by you' && found.remove === 24 && found.count === null, `the foot says who added it (${found.foot}) with Remove ${found.remove} px tall in the count's place`);
  const toasted = await page.evaluate(() => document.querySelectorAll('.mg-toast').length);
  await page.click(`${picker} .mg-emoji-remove`);
  await page.waitForFunction((picker) => !document.querySelector(`${picker} [data-emoji=":gear:"]`), picker, { timeout: 3000 }).catch(() => {});
  const gone = await page.evaluate(({ picker, toasted }) => ({ left: Boolean(document.querySelector(`${picker} [data-emoji=":gear:"]`)), toast: document.querySelectorAll('.mg-toast').length > toasted }), { picker, toasted });
  said(!gone.left && gone.toast, 'Remove pressed: the app removes it and says so');
  await page.keyboard.press('Backspace');
  await page.keyboard.press('Control+a');
  await page.keyboard.type('torque');
  const others = await page.evaluate((picker) => ({ foot: document.querySelector(`${picker} .mg-emoji-named`)?.textContent.trim(), remove: document.querySelectorAll(`${picker} .mg-emoji-remove`).length }), picker);
  said(others.foot === ':torque: added by Ana Moreno' && others.remove === 0, `one the app may not remove says who added it (${others.foot}) and offers no Remove`);
  await page.keyboard.press('Escape');

  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('emojigroups'));
