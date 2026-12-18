// A card's parent and its children as tags (moonglass-235), on the demo's Writing to in grid iron, measured on their drawing: a
// tag 23 px tall at 13 px, 8 px in, its number and its column in the faint ink and Done in the go ink, 8 px apart each way. One
// found by its number and one by its title, a title typed whole the card it names, one nobody has made; one parent at most, its
// line back once it is taken off; opened by a press and by Enter; and a long title cut with its number and column whole where the
// box is narrow. The shot `card-tags`.
//
//   node test/cardtags.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('cardtags', said);
const browser = await launch();
const part = '.mg-view:not([hidden]) [data-part="card-tags"]';
const box = (name) => `${part} .mg-tagbox[aria-label="${name}"]`;
const near = (a, b, by = 0.6) => Math.abs(a - b) <= by;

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
  await palette('Open view: Writing to');
  await viewOpened(page, { letGo: true });
  await page.waitForSelector(`${part} .mg-card-tag`);
  await page.mouse.move(1590, 990);

  const read = (name) => page.evaluate((at) => [...document.querySelectorAll(`${at} .mg-card-tag`)].map((one) => one.querySelector('.mg-card-tag-words').textContent), box(name));
  const tags = (name, count) => page.waitForFunction(([at, count]) => document.querySelectorAll(`${at} .mg-card-tag`).length === count, [box(name), count], { timeout: 5000 });
  const on = (selector) => page.waitForFunction((selector) => document.activeElement?.matches(selector), selector, { timeout: 5000 }).then(() => true, () => false);

  const laid = await page.evaluate((at) => {
    const root = document.querySelector(at);
    const ink = (name) => { const probe = root.appendChild(document.createElement('span')); probe.style.color = `var(${name})`; const said = getComputedStyle(probe).color; probe.remove(); return said; };
    const all = [...root.querySelectorAll('.mg-card-tag')];
    const b = (one) => one.getBoundingClientRect();
    const colour = (one, name) => getComputedStyle(one.querySelector(`.mg-card-tag-${name}`)).color;
    return { tall: b(all[0]).height, size: getComputedStyle(all[0]).fontSize, apart: b(all[1]).left - b(all[0]).right, inset: b(all[0].querySelector('.mg-card-tag-before')).left - b(all[0]).left, parts: [colour(all[0], 'before'), colour(all[0], 'title'), colour(all[0], 'after'), colour(all[2], 'after')].join(), want: [ink('--mg-faint'), ink('--mg-text'), ink('--mg-faint'), ink('--mg-go')].join(), hint: root.querySelector('input').placeholder };
  }, box('Children'));
  said(near(laid.tall, 23) && laid.size === '13px' && near(laid.apart, 8) && near(laid.inset, 9), `a tag ${laid.tall} px tall at ${laid.size}, ${laid.inset} px in, ${laid.apart} from the next`);
  said(laid.parts === laid.want, 'its number and its column are faint either side of its title, and Done is in the go ink');
  said(laid.hint === 'Add a card, or type a title to make one' && (await page.locator(`${box('Parent')} input`).count()) === 0, 'the line after the children says what may be typed, and a box that takes one and has it has no line');
  const b = await page.locator(part).boundingBox();
  await pictures.look(page, 'card-tags', { clip: { x: Math.floor(b.x), y: Math.floor(b.y), width: Math.min(640, Math.ceil(b.width)), height: Math.ceil(b.height) } });

  // Found by number, by title, typed whole, and made.
  await page.click(`${box('Children')} input`);
  await page.keyboard.type('131');
  await page.waitForFunction(() => document.querySelectorAll('.mg-tagbox-face').length === 1);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await tags('Children', 4);
  said((await read('Children')).at(-1).startsWith('131Say which station waits'), 'a card is found by its number');
  await page.keyboard.type('the LINE starts by itself');
  await page.keyboard.press('Enter');
  await tags('Children', 5);
  said((await read('Children')).at(-1) === 'line-99The line starts by itself', 'a title typed whole is the card it names, not another made');
  await page.keyboard.type('Oil the jig, then the press');
  await page.keyboard.press('Enter');
  await tags('Children', 6);
  said((await read('Children')).at(-1) === '132Oil the jig, then the pressBacklog', 'a title nobody has is handed over as it was typed, its comma too, and made');

  // One parent at most.
  await page.click(`${box('Parent')} .mg-card-tag-off`);
  said((await on(`${box('Parent')} input`)) && (await read('Parent')).length === 0, 'the parent taken off, its line is back with the keyboard in it');
  await page.keyboard.type('fresh');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await tags('Parent', 1);
  said((await on(`${box('Parent')} .mg-card-tag-off`)) && (await page.locator(`${box('Parent')} input`).count()) === 0, 'one chosen, the line is gone and the keyboard on what takes it off');

  // Opened.
  await page.focus(`${box('Children')} .mg-card-tag-words >> nth=0`);
  await page.keyboard.press('Enter');
  said(await page.waitForSelector('.mg-toast:has-text("A guard on the press: opened")', { timeout: 3000 }).then(() => true, () => false), 'Enter opens one');
  await page.click(`${box('Children')} .mg-card-tag-words >> nth=1`);
  said(await page.waitForSelector('.mg-toast:has-text("A fresh start: opened")', { timeout: 3000 }).then(() => true, () => false), 'and so does a press');

  // Narrow: the title gives way.
  const narrow = await page.evaluate((at) => {
    const root = document.querySelector(at);
    root.style.width = '260px';
    const one = [...root.querySelectorAll('.mg-card-tag')].find((each) => each.textContent.startsWith('131'));
    const title = one.querySelector('.mg-card-tag-title');
    const whole = (name) => { const each = one.querySelector(`.mg-card-tag-${name}`); return each.scrollWidth <= each.clientWidth + 1 && each.getBoundingClientRect().right <= one.getBoundingClientRect().right; };
    const out = { inside: one.getBoundingClientRect().right <= root.getBoundingClientRect().right, cut: title.scrollWidth > title.clientWidth, whole: whole('before') && whole('after'), tip: one.querySelector('.mg-card-tag-words').dataset.tip };
    root.style.removeProperty('width');
    return out;
  }, box('Children'));
  said(narrow.inside && narrow.cut && narrow.whole && narrow.tip === '131 Say which station waits, and for how long it has been waiting there, In progress', 'in a narrow box a long title is cut, its number and column whole, and its tip says it all');

  said((await unreachable(page)).length === 0, 'every command of the demo has a key or the palette');
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('cardtags'));
