// The composer's field as tall as its words, never a fraction short: at a device ratio
// of 1.25, with lines of a fractional height (17 px at 1.5 is 25.5; 15.3 px at 1.45 is 22.185), one line, two and
// three each fit without scrolling: the field's scrollHeight is its clientHeight, and it cannot be scrolled. Then the
// glass look as drawn: one line's box 38 px at ratios 1, 1.25 and 1.5, no scrollbar until it is full, 14 px corners; its +
// and Send circles as wide as one line is tall, in the row's middle, hovered and focused round (moonglass-135), and by the
// keys (moonglass-136): Tab from the empty field is on Send, which sends nothing by Enter, Space or a press and gives the
// field the keyboard; with words, Tab and Enter send; Shift+Tab is on the +. The shot `composer-round`, + focused. Last, a composer 360 px wide
// with a hint too long for it (moonglass-385, composerhint.mjs).
//
//   node test/composer.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { checkFit } from './composerfit.mjs';
import { checkHint, checkHintWraps } from './composerhint.mjs';
import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, viewOpened, waitForBadge } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';

const address = (await ownPage()) + '/bubbles/';
const { said, end } = reporter();
const pictures = baselines('composer', said);
const browser = await launch();
try {
  for (const ratio of [1, 1.25]) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 860 }, deviceScaleFactor: ratio });
    await page.goto(address + '?tier=flat');
    await checkFit(page, '.mg-composer-field', said, 'glass ' + ratio);
    await page.goto(new URL(address).origin + '/?still&tier=flat');
    await waitForBadge(page, '.line-badge');
    await page.evaluate(() => document.activeElement?.blur());
    await page.keyboard.press('Alt+n');
    await checkFit(page, '.notes .mg-composer-field', said, 'plain ' + ratio);
    await page.close();
  }
  for (const [size, line] of [[17, 1.5], [15.3, 1.45], [13.7, 1.5]]) {
    const page = await browser.newPage({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: 1.25 });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.addInitScript((css) => document.addEventListener('DOMContentLoaded', () => document.head.append(Object.assign(document.createElement('style'), { textContent: css }))), `.glass .mg-composer-field { font-size: ${size}px !important; line-height: ${line} !important; min-height: 0 !important; margin-top: 0.37px !important; }`);
    await page.goto(`${address}?seed=5&tier=flat`);
    await page.waitForSelector('.mg-composer-field');
    await page.click('.mg-composer-field');
    const measured = [];
    for (const [i, words] of ['One line', 'and a second', 'and a third'].entries()) {
      if (i) await page.keyboard.press('Shift+Enter');
      await page.keyboard.type(words);
      await page.waitForTimeout(80);
      measured.push(await page.evaluate(() => {
        const area = document.querySelector('.mg-composer-field');
        area.scrollTop = 40;
        const one = { scroll: area.scrollHeight, client: area.clientHeight, top: area.scrollTop, line: getComputedStyle(area).lineHeight };
        area.scrollTop = 0;
        return one;
      }));
    }
    const fits = measured.every((one) => one.scroll === one.client && one.top === 0);
    said(fits, `at a ratio of 1.25, lines of ${measured[0].line}: one, two and three lines fit without scrolling (${measured.map((one) => `${one.scroll}/${one.client}`).join(', ')})`);
    said(errors.length === 0, `the page threw nothing${errors.length ? `: ${errors[0]}` : ''}`);
    await page.close();
  }
  // The glass look as it is drawn, with nothing put over it: one line's box is 38 px at any device ratio, it shows no
  // scrollbar until it is as tall as it grows, its corners are 14 px, and the letters' shift is whole pixels.
  for (const ratio of [1, 1.25, 1.5]) {
    const page = await browser.newPage({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: ratio });
    await page.goto(`${address}?seed=5&tier=flat`);
    await page.waitForSelector('.mg-composer[data-look="glass"] .mg-composer-field');
    const field = '.mg-composer[data-look="glass"] .mg-composer-field';
    await page.click(field);
    await page.keyboard.type('One line');
    await page.waitForTimeout(80);
    const one = await page.evaluate((field) => {
      const area = document.querySelector(field);
      const row = area.closest('.mg-composer-row');
      return { height: area.getBoundingClientRect().height, full: area.hasAttribute('data-full'), overflow: getComputedStyle(area).overflowY, corners: getComputedStyle(row).borderTopLeftRadius, shift: getComputedStyle(document.documentElement).getPropertyValue('--mg-field-shift').trim() };
    }, field);
    for (let i = 0; i < 12; i += 1) {
      await page.keyboard.press('Shift+Enter');
      await page.keyboard.type(`line ${i + 2}`);
    }
    await page.waitForTimeout(80);
    const many = await page.evaluate((field) => {
      const area = document.querySelector(field);
      return { full: area.hasAttribute('data-full'), overflow: getComputedStyle(area).overflowY };
    }, field);
    said(one.height === 38 && !one.full && one.overflow === 'hidden', `glass at a ratio of ${ratio}: one line's box is 38 px, with no scrollbar (${one.height} px, overflow ${one.overflow})`);
    said(many.full && many.overflow === 'auto', `glass at a ratio of ${ratio}: past the lines it grows to it is marked full and scrolls (${many.overflow})`);
    said(one.corners === '14px' && /^-?\d+px$/.test(one.shift), `glass: its corners are 14 px (${one.corners}), and the letters are moved by whole pixels (${one.shift})`);
    await page.close();
  }
  for (const tier of ['full', 'flat']) {
    const page = await browser.newPage({ viewport: { width: 1200, height: 800 }, colorScheme: 'dark' });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(`${address}?seed=5&tier=${tier}`);
    const glass = '.mg-composer[data-look="glass"]';
    await page.waitForSelector(`${glass} .mg-composer-field`);
    const on = () => page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.tagName);
    await page.click(`${glass} .mg-composer-field`);
    const drawn = (label) => page.evaluate(([glass, label]) => {
      const one = document.querySelector(`${glass} button[aria-label="${label}"]`);
      const row = one.closest('.mg-composer-row').getBoundingClientRect();
      const box = one.getBoundingClientRect();
      const style = getComputedStyle(one);
      return { width: box.width, height: box.height, corner: style.borderTopLeftRadius, off: box.top + box.height / 2 - (row.top + row.height / 2), ground: style.backgroundColor, glow: style.boxShadow, ring: style.outlineStyle, focus: one.matches(':focus-visible') };
    }, [glass, label]);
    const [plus, send] = [await drawn('Attach'), await drawn('Send')];
    const circle = (one) => one.width === one.height && (one.corner === '50%' || parseFloat(one.corner) >= one.width / 2);
    const round = (one) => one.width === 38 && circle(one) && Math.abs(one.off) < 0.6;
    said(round(plus) && round(send), `${tier}: the + and Send are circles as wide as a line is tall, in the row's middle (${plus.width} by ${plus.height}, ${send.width} by ${send.height}, corners ${plus.corner})`);

    await page.keyboard.press('Tab');
    const first = await on();
    const faint = await page.evaluate((glass) => { const one = document.querySelector(`${glass} .mg-composer-send`); return { held: one.getAttribute('aria-disabled'), disabled: one.disabled, tip: one.dataset.tip, icon: getComputedStyle(one.querySelector('svg')).opacity }; }, glass);
    const lit = await drawn('Send');
    said(first === 'Send' && faint.held === 'true' && !faint.disabled && faint.tip === 'Send · write something first' && faint.icon === '0.55' && lit.focus && (lit.glow !== 'none' || lit.ring !== 'none'), `${tier}: from the empty field Tab is on Send, faint, saying to write something first ("${faint.tip}"), its focus shown`);
    const back = [];
    await page.keyboard.press('Enter');
    back.push(await on());
    await page.keyboard.press('Tab');
    await page.keyboard.press('Space');
    back.push(await on());
    await page.evaluate(() => document.activeElement?.blur());
    // Pressed where it stands: the browser's own click waits for a button that is faint to be lit.
    const at = await page.locator(`${glass} .mg-composer-send`).boundingBox();
    await page.mouse.click(at.x + at.width / 2, at.y + at.height / 2);
    back.push(await on());
    const nothing = await page.inputValue(`${glass} .mg-composer-field`);
    said(back.every((one) => one === 'Describe it') && nothing === '', `${tier}: pressed with nothing written, by Enter, Space or the pointer, it sends nothing and gives the field the keyboard (${back.join(', ')})`);

    await page.keyboard.press('Shift+Tab');
    const before = await on();
    await page.mouse.move(2, 2);
    const held = await drawn('Attach');
    said(before === 'Attach' && held.focus && circle(held), `${tier}: Shift+Tab from the field is on the +, its focus round`);
    if (tier === 'flat') {
      const row = await page.locator(`${glass} .mg-composer-row`).boundingBox();
      await page.waitForFunction((glass) => document.querySelector(glass).getAnimations({ subtree: true }).length === 0 && !document.querySelector('.mg-tip[data-presence="entering"]'), glass, { timeout: 5000 });
      await pictures.look(page, 'composer-round', { clip: { x: row.x - 10, y: row.y - 10, width: row.width + 20, height: row.height + 20 }, mask: ['.mg-tip'] });
    }
    await page.hover(`${glass} button[aria-label="Attach"]`);
    await page.waitForFunction((glass) => getComputedStyle(document.querySelector(`${glass} button[aria-label="Attach"]`)).backgroundColor !== 'rgba(0, 0, 0, 0)', glass, { timeout: 5000 });
    const hovered = await drawn('Attach');
    said(circle(hovered), `${tier}: pointed at, its ground is round (${hovered.ground})`);

    await page.click(`${glass} .mg-composer-field`);
    await page.keyboard.type('A yellow car');
    const ready = await page.evaluate((glass) => ({ held: document.querySelector(`${glass} .mg-composer-send`).getAttribute('aria-disabled'), tip: document.querySelector(`${glass} .mg-composer-send`).dataset.tip }), glass);
    await page.keyboard.press('Tab');
    const there = await on();
    await page.keyboard.press('Enter');
    const sent = await page.waitForFunction((glass) => document.querySelector(`${glass} .mg-composer-field`).value === '', glass, { timeout: 5000 }).then(() => true, () => false);
    said(ready.held === null && ready.tip === 'Send' && there === 'Send' && sent && (await on()) === 'Describe it', `${tier}: with words written, Tab then Enter sends them and the field has the keyboard again`);
    said(errors.length === 0, `${tier}: the page threw nothing${errors.length ? `: ${errors[0]}` : ''}`);
    await page.close();
  }
  // A hint too long for an empty box, in the glass, plain and bar composers (moonglass-385).
  {
    const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(`${address}?seed=5&tier=flat`);
    const glass = '.mg-composer[data-look="glass"] .mg-composer-field';
    await page.waitForSelector(glass);
    await checkHint(page, glass, said, 'glass', (words) => page.evaluate((words) => window.moonglassBubbles.tokens.apply({ 'front-examples': [words] }), words));
    await page.goto(new URL(address).origin + '/?still&tier=flat');
    await waitForBadge(page, '.line-badge');
    await page.evaluate(() => document.activeElement?.blur());
    await page.keyboard.press('Alt+n');
    const plain = '.notes .mg-composer-field';
    await page.waitForSelector(plain);
    // Opening the Notes gives the keyboard to their +, whose tip would come some moments later: it is let go.
    await viewOpened(page, { letGo: true });
    // The notes' panel is narrower than 360 px: its part of the dock is given room for the whole composer.
    await page.locator(plain).evaluate((area) => (area.closest('.mg-split-row > .mg-part').style.flex = '0 0 420px'));
    await checkHint(page, plain, said, 'plain', (words) => page.locator(plain).evaluate((area, words) => (area.placeholder = words), words));
    await page.evaluate(() => document.activeElement?.blur());
    await page.keyboard.press('Alt+Shift+M');
    const bar = '.demo-channel-composer .mg-composer-field';
    await page.waitForSelector(bar);
    await checkHintWraps(page, bar, said, 'bar');
    said(errors.length === 0, `hints: the page threw nothing${errors.length ? `: ${errors[0]}` : ''}`);
    await page.close();
  }
} finally {
  await browser.close();
}
process.exit(end('composer'));
