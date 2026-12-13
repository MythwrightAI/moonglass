// The composer's field as tall as its words, never a fraction short: at a device ratio
// of 1.25, with lines of a fractional height (17 px at 1.5 is 25.5; 15.3 px at 1.45 is 22.185), one line, two and
// three each fit without scrolling: the field's scrollHeight is its clientHeight, and it cannot be scrolled. Then the
// glass look as drawn: one line's box 38 px at ratios 1, 1.25 and 1.5, no scrollbar until it is full, 14 px corners.
//
//   node test/composer.mjs [address]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { launch, reporter } from '../src/check/browser.mjs';

const address = (process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791') + '/bubbles/';
const { said, end } = reporter();
const browser = await launch();
try {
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
} finally {
  await browser.close();
}
process.exit(end('composer'));
