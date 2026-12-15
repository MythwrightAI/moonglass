// An icon picker and a page's icon over its title, as Mythwright's client draws them (gap 112), on the demo's Icons in
// its grid iron look: the Handbook's icon a 64 px square over its title, drawn at 52 in its tint; pressed, the picker
// under it, 320 by 432 px, 10 px in, its tabs 28 px tall, the tints a row of 18 px round swatches 6 px apart, cells 32
// px tall 2 px apart filling the row, a box 32 px tall and a foot 26 px tall; a tint and an icon chosen by presses, an
// icon found by its words and chosen by Enter, an emoji of the app's own at 22 px under Custom chosen by the keys, Remove;
// the Notes' Add icon shown as its head is pointed at, Esc giving the keyboard back to it; a column's picker of icons
// alone, 366 px tall with Remove in its foot and Tab going round; under a finger, 40 px cells. Its shot `icon-picker`.
//
//   node test/icons.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('icons', said);
const browser = await launch();
const view = '.mg-view:not([hidden]) .demo-icons';
const pick = '.mg-iconpick:not([data-presence="leaving"])';
const settled = '.mg-iconpick[data-presence="shown"]';

const near = (a, b, by = 0.5) => Math.abs(a - b) <= by;
const measurer = (page) => (selector, ...names) =>
  page.evaluate(([selector, names]) => {
    const one = document.querySelector(selector);
    if (!one) return null;
    const box = one.getBoundingClientRect();
    const said = getComputedStyle(one);
    return { x: box.x, y: box.y, width: box.width, height: box.height, right: box.right, bottom: box.bottom, ...Object.fromEntries(names.map((name) => [name, said.getPropertyValue(name)])) };
  }, [selector, names]);

async function opened(page, options) {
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
  if (options?.look !== false) {
    await palette('Look: grid-iron');
    await page.waitForFunction(() => document.documentElement.dataset.theme === 'grid-iron');
  }
  await palette('Open view: Icons');
  await viewOpened(page);
  await page.waitForSelector(`${view} [data-page="handbook"] .mg-page-iconbig`);
  return errors;
}

try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, colorScheme: 'dark' });
  const errors = await opened(page);
  const measure = measurer(page);
  const toast = (words) => page.waitForSelector(`.mg-toast-text:text-is("${words}")`, { timeout: 5000 });

  // A page's icon over its title.
  const head = await measure(`${view} [data-page="handbook"] .mg-page-iconhead`, 'padding-top', 'padding-left');
  const big = await measure(`${view} [data-page="handbook"] .mg-page-iconbig`);
  const face = await measure(`${view} [data-page="handbook"] .mg-page-iconbig .mg-icon-face`, 'color');
  const title = await measure(`${view} [data-page="handbook"] .demo-icons-title`);
  const blue = await page.evaluate(() => {
    const probe = document.createElement('span');
    probe.className = 'mg-pill';
    probe.dataset.tone = '4';
    document.body.append(probe);
    const colour = getComputedStyle(probe).getPropertyValue('--mg-tag').trim();
    probe.style.color = colour;
    const said = getComputedStyle(probe).color;
    probe.remove();
    return said;
  });
  said(near(big.width, 64) && near(big.height, 64) && near(big.x - head.x, 20 - 6) && head['padding-top'] === '12px' && near(face.width, 52) && near(face.height, 52) && near(title.y, big.bottom) && face.color === blue, `a page's icon is a ${big.width} by ${big.height} px square 12 px under the head's top and 6 px out to its left, drawn at ${face.width} px in its tint (${face.color}), its title right under it`);

  // The picker under it: Icons, with the tints, as the chosen icon is one.
  await page.click(`${view} [data-page="handbook"] .mg-page-iconbig`);
  await page.waitForSelector(`${settled}.is-shelved.is-tinting`);
  await page.waitForFunction(() => document.activeElement?.classList.contains('mg-iconpick-find'));
  const panel = await measure(pick, 'padding-top', 'padding-left');
  const shelves = await measure(`${pick} .mg-iconpick-shelves`);
  const tab = await measure(`${pick} .mg-iconpick-shelf[aria-selected="true"]`, 'font-size');
  const tabSaid = await page.evaluate((pick) => document.querySelector(`${pick} .mg-iconpick-shelf[aria-selected="true"]`).textContent, pick);
  const find = await measure(`${pick} .mg-iconpick-find`);
  const tints = await page.evaluate((pick) => [...document.querySelectorAll(`${pick} .mg-iconpick-tint`)].map((one) => {
    const box = one.getBoundingClientRect();
    return { x: box.x, width: box.width, height: box.height, round: getComputedStyle(one).borderTopLeftRadius, checked: one.getAttribute('aria-checked'), tint: one.dataset.tint };
  }), pick);
  const cells = await page.evaluate((pick) => [...document.querySelectorAll(`${pick} .mg-iconpick-one`)].slice(0, 10).map((one) => {
    const box = one.getBoundingClientRect();
    return { x: box.x, y: box.y, width: box.width, height: box.height };
  }), pick);
  const foot = await measure(`${pick} .mg-iconpick-foot`, 'font-size');
  const inRow = cells.filter((one) => one.y === cells[0].y);
  const grid = await measure(`${pick} .mg-iconpick-grid`);
  said(near(panel.width, 320) && near(panel.height, 432) && panel['padding-top'] === '10px' && panel['padding-left'] === '10px' && near(panel.y, big.bottom, 6) && near(shelves.height, 28) && tab['font-size'] === '13px' && tabSaid === 'Icons' && near(find.height, 32) && near(foot.height, 26) && foot['font-size'] === '12px', `the picker is ${panel.width} by ${panel.height} px under the icon, 10 px in, its tabs ${shelves.height} px tall with ${tabSaid} chosen, the box ${find.height} px, the foot ${foot.height} px at ${foot['font-size']}`);
  said(tints.length === 10 && tints.every((one) => near(one.width, 18) && near(one.height, 18) && one.round === '50%') && near(tints[1].x - tints[0].x, 24) && tints.find((one) => one.checked === 'true')?.tint === 'blue', `the tints are ${tints.length} round swatches of ${tints[0]?.width} px, ${tints[1].x - tints[0].x - 18} px apart, the page's blue checked`);
  said(cells.every((one) => near(one.height, 32)) && inRow.length === 8 && near(inRow[1].x - inRow[0].x, (grid.width - 14) / 8 + 2) && cells[0].width >= 32 && near(cells[8].y - cells[0].y, 34), `the icons are cells ${cells[0].height} px tall, ${inRow.length} to a row ${cells[0].width.toFixed(2)} px wide filling it, 2 px apart`);

  // As tall whatever height the look gives the kit's boxes (gap 122).
  await page.evaluate(() => document.documentElement.style.setProperty('--mg-input-height', '32.8px'));
  const tallBoxes = await measure(`${pick} .mg-iconpick-find`);
  await page.evaluate(() => document.documentElement.style.removeProperty('--mg-input-height'));
  said(near(tallBoxes.height, 32, 0.1), `the find box stays ${tallBoxes.height} px where the look's boxes are 32.8`);

  // A tint and an icon by presses.
  await page.click(`${pick} .mg-iconpick-tint[data-tint="green"]`);
  await page.waitForSelector(`${pick} .mg-iconpick-grid[data-tone="3"]`);
  const focusKept = await page.evaluate(() => document.activeElement?.classList.contains('mg-iconpick-find'));
  await page.click(`${pick} .mg-iconpick-one[data-icon="board"]`);
  await toast('Handbook: board:green');
  await page.waitForSelector(pick, { state: 'detached' });
  const backOn = await page.evaluate((view) => document.activeElement === document.querySelector(`${view} [data-page="handbook"] .mg-page-iconbig`), view);
  said(focusKept && backOn, 'a tint pressed draws the icons in it with the keyboard kept in the box; an icon pressed is chosen in it, the picker closing and the keyboard back on the icon');

  // Found by its words, chosen by Enter; the foot names it and counts.
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${pick} .mg-iconpick-find`);
  await page.waitForFunction(() => document.activeElement?.classList.contains('mg-iconpick-find'));
  await page.keyboard.type('sched');
  await page.waitForFunction((pick) => document.querySelectorAll(`${pick} .mg-iconpick-one`).length === 1, pick);
  const named = await page.evaluate((pick) => [document.querySelector(`${pick} .mg-iconpick-named`).textContent, document.querySelector(`${pick} .mg-iconpick-count`).textContent], pick);
  await page.keyboard.press('Enter');
  await toast('Handbook: calendar:green');
  said(named[0] === 'Calendar' && named[1] === '1 icon', `an icon found by a word it is found by (${named.join(', ')}) and chosen by Enter in the tint chosen`);
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${pick} .mg-iconpick-find`);
  await page.waitForFunction(() => document.activeElement?.classList.contains('mg-iconpick-find'));
  await page.keyboard.type('zzz');
  await page.waitForSelector(`${pick} .mg-iconpick-none:text-is("No icon is called that, or found by it.")`);
  said(true, 'nothing found is said in a sentence');

  // An emoji of the app's own, by the keys.
  await page.click(`${pick} .mg-iconpick-shelf:text-is("Emoji")`);
  await page.waitForSelector(`${pick} .mg-iconpick-head:text-is("Custom")`);
  await page.waitForFunction(() => document.activeElement?.classList.contains('mg-iconpick-find'));
  await page.fill(`${pick} .mg-iconpick-find`, '');
  await page.waitForSelector(`${pick} .mg-iconpick-own`);
  const own = await measure(`${pick} .mg-iconpick-own`);
  const emojiCell = await measure(`${pick} .mg-iconpick-one.is-emoji:not(.is-own)`, 'font-size');
  const heads = await page.evaluate((pick) => [...document.querySelectorAll(`${pick} .mg-iconpick-head`)].map((one) => [one.textContent, getComputedStyle(one).fontSize, getComputedStyle(one).fontWeight]), pick);
  said(near(own.width, 22) && near(own.height, 22) && emojiCell['font-size'] === '20px' && heads.length === 2 && heads[0][1] === '11.5px' && heads[0][2] === '600', `the app's own emoji at ${own.width} px under ${heads.map((one) => one[0]).join(' and ')} heads at ${heads[0][1]} and ${heads[0][2]}, the rest at ${emojiCell['font-size']}`);
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction((pick) => document.querySelector(`${pick} .mg-iconpick-one[aria-selected="true"]`)?.dataset.icon !== ':torque:', pick);
  await page.keyboard.press('ArrowUp');
  await page.waitForFunction((pick) => document.querySelector(`${pick} .mg-iconpick-one[aria-selected="true"]`)?.dataset.icon === ':torque:', pick);
  await page.keyboard.press('Enter');
  await toast('Handbook: :torque:');
  await page.waitForSelector(`${view} [data-page="handbook"] .mg-page-iconbig .mg-icon-face.is-own img`);
  said(true, '↓ goes from the Custom row to the emoji under it and ↑ back, and Enter chooses the app’s own, drawn as its picture');

  // Remove at the tabs' end.
  await page.click(`${view} [data-page="handbook"] .mg-page-iconbig`);
  await page.waitForSelector(settled);
  const remove = await measure(`${pick} .mg-iconpick-shelves .mg-iconpick-remove`);
  await page.click(`${pick} .mg-iconpick-shelves .mg-iconpick-remove`);
  await toast('Handbook: removed');
  await page.waitForSelector(`${view} [data-page="handbook"] .mg-page-iconadd`);
  said(near(remove.height, 24) && near(remove.right, shelves.right, 1), `Remove at the tabs' end, ${remove.height} px tall, leaves the page plain with Add icon in its place`);

  // The Notes' Add icon, shown as its head is pointed at; Esc gives the keyboard back.
  await page.mouse.move(1900, 1060);
  const hidden = await measure(`${view} [data-page="notes"] .mg-page-iconadd`, 'opacity');
  await page.hover(`${view} [data-page="notes"] .demo-icons-title`);
  await page.waitForFunction((view) => getComputedStyle(document.querySelector(`${view} [data-page="notes"] .mg-page-iconadd`)).opacity === '1', view);
  const add = await measure(`${view} [data-page="notes"] .mg-page-iconadd`, 'font-size');
  await page.click(`${view} [data-page="notes"] .mg-page-iconadd`);
  await page.waitForSelector(`${pick} .mg-iconpick-shelf[aria-selected="true"]:text-is("Emoji")`);
  const noRemove = await page.evaluate((pick) => document.querySelector(`${pick} .mg-iconpick-remove`) === null, pick);
  await page.waitForFunction(() => document.activeElement?.classList.contains('mg-iconpick-find'));
  await page.keyboard.press('Escape');
  await page.waitForSelector(pick, { state: 'detached' });
  const addHas = await page.evaluate((view) => document.activeElement === document.querySelector(`${view} [data-page="notes"] .mg-page-iconadd`), view);
  said(hidden.opacity === '0' && near(add.height, 28) && add['font-size'] === '13px' && noRemove && addHas, `Add icon (${add.height} px, ${add['font-size']}) shows as the title is pointed at; it opens on Emoji with no Remove, and Esc closes it, the keyboard back on it`);

  // A column's picker: icons alone, Remove in its foot, Tab round.
  await page.click(`${view} .demo-icons-colbutton`);
  await page.waitForSelector(`${settled}:not(.is-shelved)`);
  await page.waitForFunction(() => document.activeElement?.classList.contains('mg-iconpick-find'));
  const column = await measure(pick);
  const chosen = await page.evaluate((pick) => document.querySelector(`${pick} .mg-iconpick-one.is-chosen`)?.dataset.icon, pick);
  await page.keyboard.press('Tab');
  const onRemove = await page.evaluate(() => document.activeElement?.classList.contains('mg-iconpick-remove') && Math.abs(document.activeElement.getBoundingClientRect().height - 26) <= 0.5);
  await page.keyboard.press('Tab');
  const round = await page.evaluate(() => document.activeElement?.classList.contains('mg-iconpick-find'));
  said(near(column.width, 320) && near(column.height, 366) && chosen === 'table' && onRemove && round, `a column's picker is ${column.width} by ${column.height} px with no tabs or tints, its chosen one marked, Tab from the box to Remove in its foot and round again`);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  const marked = await page.evaluate((pick) => [...document.querySelectorAll(`${pick} .mg-iconpick-one`)].findIndex((one) => one.getAttribute('aria-selected') === 'true'), pick);
  said(marked === 10, `↓ moves the mark a row and, once it has, → along it (at ${marked})`);
  await page.keyboard.press('Escape');
  await page.waitForSelector(pick, { state: 'detached' });

  await page.mouse.move(1900, 1060);
  await page.click(`${view} [data-page="handbook"] .mg-page-iconadd`);
  await page.click(`${pick} .mg-iconpick-shelf:text-is("Icons")`);
  await page.waitForSelector(`${pick}.is-tinting`);
  await page.click(`${pick} .mg-iconpick-tint[data-tint="blue"]`);
  await page.waitForSelector(`${pick} .mg-iconpick-grid[data-tone="4"]`);
  await page.mouse.move(1900, 1060);
  await pictures.look(page, 'icon-picker', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });
  await page.keyboard.press('Escape');
  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);

  // Under a finger: 40 px cells, a 38 px box, 26 px swatches.
  const touch = await browser.newContext({ viewport: { width: 1280, height: 900 }, colorScheme: 'dark', hasTouch: true, isMobile: false });
  const finger = await touch.newPage();
  const fingerErrors = await opened(finger, { look: false });
  const coarse = await finger.evaluate(() => matchMedia('(pointer: coarse)').matches);
  if (coarse) {
    await finger.click(`${view} [data-page="handbook"] .mg-page-iconbig`);
    await finger.waitForSelector(`${settled}.is-tinting`);
    const measureFinger = measurer(finger);
    const cell = await measureFinger(`${pick} .mg-iconpick-one`);
    const findBox = await measureFinger(`${pick} .mg-iconpick-find`);
    const swatch = await measureFinger(`${pick} .mg-iconpick-tint`);
    const whole = await measureFinger(pick);
    said(near(cell.height, 40) && cell.width >= 40 && near(findBox.height, 38) && near(swatch.width, 26) && near(whole.height, 460), `under a finger the cells are ${cell.height} px, the box ${findBox.height}, a swatch ${swatch.width}, the picker ${whole.height} px tall`);
  } else said(false, 'a context with touch was not a coarse pointer');
  said(fingerErrors.length === 0, `no page errors under a finger (${fingerErrors.join('; ') || 'none'})`);
  await touch.close();
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('icons'));
