// A gallery of the app's pictures as Mythwright draws its mockups (gap 139), on the demo's Sketches in its grid iron look,
// under the table's views. Each card 322 px wide and 228 tall with no box of its own: the picture 202 px tall boxed by the
// line's edge on a white ground, dashed where it is a variant, 6 px over a line 20 px tall of its title at 13 px on 18.85,
// "variant" in the faint ink and how far it has got at its end; the cards 4 px under the top of their room and 20 from
// its side, 14 apart. A press on a picture opens it, so do Enter and a double press; the arrows go card to card. Its shot
// `cover-cards`.
//
//   node test/sketches.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('sketches', said);
const browser = await launch();
const body = '.mg-view:not([hidden]) .demo-sketches';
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
  await palette('Open view: Sketches');
  await viewOpened(page);
  await page.waitForSelector(`${body} .mg-card-cover .demo-sketch-page`);

  const read = await page.evaluate((body) => {
    const root = document.querySelector(body);
    const probe = document.createElement('span');
    document.body.append(probe);
    const ink = (name) => ((probe.style.color = `var(${name})`), getComputedStyle(probe).color);
    const inks = { line: ink('--mg-line'), faint: ink('--mg-faint') };
    probe.remove();
    const room = root.querySelector('.mg-cards').getBoundingClientRect();
    const cards = [...root.querySelectorAll('.mg-card')];
    const boxes = cards.map((one) => one.getBoundingClientRect());
    const covers = cards.map((one) => one.querySelector('.mg-card-cover'));
    const c = getComputedStyle(covers[0]);
    const line = cards[0].querySelector('.mg-card-line');
    const title = getComputedStyle(line.querySelector('.demo-sketch-title'));
    const s = getComputedStyle(cards[0]);
    return {
      inks,
      card: [boxes[0].width, boxes[0].height, s.borderTopWidth, s.backgroundColor],
      cover: [covers[0].getBoundingClientRect().height, c.borderTopColor, c.borderTopWidth, c.borderTopStyle, c.backgroundColor, getComputedStyle(covers[1]).borderTopStyle],
      line: [line.getBoundingClientRect().height, line.getBoundingClientRect().top - covers[0].getBoundingClientRect().bottom, title.fontSize, title.lineHeight],
      faint: [cards[1].querySelector('.demo-sketch-faint')?.textContent, getComputedStyle(cards[1].querySelector('.demo-sketch-faint')).color],
      badge: line.querySelector('.mg-badge').getBoundingClientRect().right - boxes[0].right,
      place: [boxes[0].left - room.left, boxes[0].top - room.top, boxes[1].left - boxes[0].right],
    };
  }, body);
  const { inks } = read;
  said(near(read.card[0], 322) && near(read.card[1], 228) && read.card[2] === '0px' && read.card[3] === 'rgba(0, 0, 0, 0)', `a card ${read.card[0]} by ${read.card[1]} px with no box of its own`);
  said(near(read.cover[0], 202) && read.cover[1] === inks.line && read.cover[2] === '1px' && read.cover[3] === 'solid' && read.cover[4] === 'rgb(255, 255, 255)', `its picture ${read.cover[0]} px tall, boxed by the line's edge on a white ground`);
  said(read.cover[5] === 'dashed', `a variant's picture edged ${read.cover[5]}`);
  said(near(read.line[0], 20) && near(read.line[1], 6) && read.line[2] === '13px' && read.line[3] === '18.85px', `a line ${read.line[0]} px tall ${read.line[1]} px under it, its title at ${read.line[2]} on ${read.line[3]}`);
  said(read.faint[0] === 'variant' && read.faint[1] === inks.faint, `"variant" in the faint ink`);
  said(near(read.badge, 0, 1), `how far it has got at the line's end`);
  said(near(read.place[0], 20) && near(read.place[1], 4) && near(read.place[2], 14), `the cards ${read.place[0]} px from the side, ${read.place[1]} under the top and ${read.place[2]} apart`);

  const box = await page.locator(`${body} .mg-cards`).boundingBox();
  await page.mouse.move(10, 990);
  await pictures.look(page, 'cover-cards', { clip: { x: Math.floor(box.x), y: Math.floor(box.y), width: Math.min(1060, Math.ceil(box.width)), height: 260 } });

  const toasts = () => page.evaluate(() => [...document.querySelectorAll('.mg-toast')].map((one) => one.textContent));
  await page.click(`${body} .mg-card:nth-child(2) .mg-card-cover`);
  await page.waitForFunction(() => [...document.querySelectorAll('.mg-toast')].some((one) => one.textContent.includes('Order page, bold: opened')), null, { timeout: 3000 }).catch(() => {});
  said((await toasts()).some((one) => one.includes('Order page, bold: opened')), 'a press on a picture opens it');
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction((body) => document.activeElement?.closest('.mg-card') === document.querySelectorAll(`${body} .mg-card`)[2], body, { timeout: 3000 }).catch(() => {});
  said(await page.evaluate((body) => document.activeElement?.closest('.mg-card') === document.querySelectorAll(`${body} .mg-card`)[2], body), '→ goes to the next card');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => [...document.querySelectorAll('.mg-toast')].some((one) => one.textContent.includes('Dealer map: opened')), null, { timeout: 3000 }).catch(() => {});
  said((await toasts()).some((one) => one.includes('Dealer map: opened')), 'Enter opens the card the keyboard is on');
  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('sketches'));
