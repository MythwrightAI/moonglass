// The search of everything placed in a page, a boxed panel, a status badge and tags in tones (decision 0078, gaps 27,
// 28, 29 and 51), on the demo's Start (Alt+Shift+H): the box 40 px tall at 15 px, what it finds listed under it as
// words are typed (how many, each with its kind, its title, where it is and its words with what was asked marked), the
// arrows and Enter opening one, Tab taking a filter offered, Esc emptying it; a panel's head and its lines divided by
// rules, each badge in its tone with its dot; tags from their names and in the tones chosen. Its shot `start-page` is
// held to a baseline.
//
//   node test/start.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { fileURLToPath } from 'node:url';
import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';

const { tagTone } = await import(fileURLToPath(new URL('../src/core/tone.ts', import.meta.url)));
const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('start', said);
const browser = await launch();

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Alt+Shift+H');
  const view = '.mg-view:not([hidden]) .demo-start';
  await page.waitForSelector(`${view} .mg-search-page-box`);

  // The panel, its badges and the tags, before anything is typed.
  const laid = await page.evaluate((view) => {
    const box = document.querySelector(view);
    const field = box.querySelector('.mg-search-page-box');
    const panel = box.querySelector('.mg-boxed');
    const title = panel.querySelector('.mg-boxed-title');
    const lines = [...panel.querySelectorAll('.mg-boxed-line')];
    const badges = lines.map((one) => one.querySelector('.mg-badge'));
    return {
      field: { height: field.getBoundingClientRect().height, size: getComputedStyle(field).fontSize },
      title: { size: getComputedStyle(title).fontSize, weight: getComputedStyle(title).fontWeight },
      rules: lines.map((one) => getComputedStyle(one).borderBottomWidth),
      lineTitle: getComputedStyle(lines[0].querySelector('.mg-boxed-line-title')).fontWeight,
      tones: badges.map((one) => one.dataset.tone),
      inks: badges.map((one) => getComputedStyle(one).color),
      dots: badges.map((one) => getComputedStyle(one, '::before').content !== 'none'),
      named: [...box.querySelectorAll('[aria-label="Tags from their names"] .mg-pill')].map((one) => ({ word: one.textContent, tone: Number(one.dataset.tone) })),
      chosen: [...box.querySelectorAll('[aria-label="Tags in the tones chosen"] .mg-pill')].map((one) => ({ size: getComputedStyle(one).fontSize, ground: getComputedStyle(one).backgroundColor })),
    };
  }, view);
  said(Math.abs(laid.field.height - 40) < 0.5 && laid.field.size === '15px', `the search placed in the page: a box ${laid.field.height} px tall at ${laid.field.size}`);
  said(laid.title.size === '15px' && laid.title.weight === '650' && laid.rules.slice(0, -1).every((one) => one === '1px') && laid.rules.at(-1) === '0px' && laid.lineTitle === '600', `a boxed panel: its head at ${laid.title.size} and ${laid.title.weight}, lines divided by rules, none under the last, each title bold`);
  said(laid.tones.join() === 'good,neutral,neutral,warn,error' && new Set([laid.inks[0], laid.inks[1], laid.inks[3], laid.inks[4]]).size === 4 && laid.dots.every(Boolean), `status badges in their tones (${laid.tones.join(', ')}), each its own ink, each with its dot`);
  said(laid.named.every((one) => one.tone === tagTone(one.word) && one.tone >= 1) && laid.chosen.length === 9 && new Set(laid.chosen.map((one) => one.ground)).size >= 8 && laid.chosen.every((one) => one.size === '11px'), `tags in tones from their names (${laid.named.map((one) => `${one.word} ${one.tone}`).join(', ')}) and in the nine chosen, at 11 px`);

  // Typed: how many, each found with its kind, title, where and its words marked; the arrows and Enter open one.
  await page.locator(`${view} .mg-search-page-box`).focus();
  await page.keyboard.type('coupe');
  await page.locator(view + ' .mg-search-page-title mark').filter({ hasText: /^Coupe$/ }).first().waitFor({ timeout: 3000 });
  const found = await page.evaluate((view) => {
    const hits = [...document.querySelectorAll(`${view} .mg-search-page-hit`)];
    const first = hits[0];
    return {
      count: document.querySelector(`${view} .mg-search-count`)?.textContent,
      hits: hits.length,
      kind: first?.querySelector('.mg-badge')?.textContent,
      dot: first ? getComputedStyle(first.querySelector('.mg-badge'), '::before').content : null,
      title: first?.querySelector('.mg-search-page-title')?.textContent,
      where: first?.querySelector('.mg-search-page-where')?.textContent,
      marks: [...(first?.querySelectorAll('mark') ?? [])].map((one) => one.textContent),
      chosen: first?.getAttribute('aria-selected'),
    };
  }, view);
  said(found.count === `${found.hits} found` && found.hits > 0 && found.kind === 'order' && found.dot === 'none' && /Coupe GT/.test(found.title ?? '') && found.where && found.marks.includes('Coupe') && found.chosen === 'true', `typed, what it finds under it (${found.count}): its kind with no dot (${found.kind}), its title (${found.title}), where it is (${found.where}), what was asked marked (${found.marks.join(', ')})`);
  await page.keyboard.press('ArrowDown');
  const second = await page.evaluate((view) => [...document.querySelectorAll(`${view} .mg-search-page-hit`)].findIndex((one) => one.getAttribute('aria-selected') === 'true'), view);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => [...document.querySelectorAll('.mg-toast')].some((one) => one.textContent.includes('Coupe GT')), null, { timeout: 3000 }).catch(() => {});
  const opened = await page.evaluate(() => [...document.querySelectorAll('.mg-toast')].map((one) => one.textContent).find((one) => one.includes('Coupe GT')));
  said(second === 1 && Boolean(opened), `↓ goes to the next, Enter opens it (${opened})`);

  // A filter offered and taken by Tab; Esc empties the box and what was found goes.
  await page.keyboard.press('Alt+Shift+H');
  await page.locator(`${view} .mg-search-page-box`).focus();
  await page.keyboard.press('Control+a');
  await page.keyboard.type('state:Pa');
  await page.waitForSelector(`${view} .mg-search-offers li`, { timeout: 3000 }).catch(() => {});
  const offered = await page.evaluate((view) => [...document.querySelectorAll(`${view} .mg-search-offers li`)].map((one) => one.textContent), view);
  await page.keyboard.press('Tab');
  const taken = await page.evaluate((view) => document.querySelector(`${view} .mg-search-page-box`).value, view);
  await page.keyboard.press('Escape');
  const emptied = await page.evaluate((view) => ({ value: document.querySelector(`${view} .mg-search-page-box`).value, list: document.querySelectorAll(`${view} .mg-search-page-found`).length }), view);
  said(offered.includes('Painting') && taken === 'state:Painting ' && emptied.value === '' && emptied.list === 0, `a filter offered as it is typed (${offered.join(', ')}) and taken by Tab (${taken.trim()}); Esc empties the box, the list gone`);

  await page.evaluate(() => document.activeElement?.blur());
  await page.locator(`${view} .mg-search-page-box`).focus();
  await page.keyboard.type('frame');
  await page.locator(view + ' .mg-search-page-hit mark').filter({ hasText: /^frame$/i }).first().waitFor({ timeout: 3000 });
  await page.mouse.move(700, 845);
  await page.waitForFunction(() => !document.querySelector('.mg-toast'), null, { timeout: 8000 }).catch(() => {});
  await pictures.look(page, 'start-page', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });

  const field = page.locator(view + ' .mg-search-page-box');
  said(await page.locator('.mg-search-page .mg-overlay-foot').evaluate(el => el.textContent.endsWith('clear')), 'Esc says clear in the page');
  said(await field.evaluate(el => ['ArrowDown', 'ArrowUp', 'Tab', 'Enter', 'Escape'].every(key => el.dispatchEvent(new KeyboardEvent('keydown', { key, isComposing: true, bubbles: true, cancelable: true })))) && await field.inputValue() === 'frame', 'the page leaves keys to the word being composed');
  await field.fill('kind:part state:"Painting" frame');
  await field.evaluate(el => el.setSelectionRange(5, 5));
  await page.getByRole('button', { name: 'Remove State: Painting' }).click();
  said(await field.inputValue() === 'kind:part frame' && await field.evaluate(el => el.selectionStart === 5 && el === document.activeElement), 'removing a quoted filter leaves the other chip and the caret');
  await page.locator(view + ' .mg-search-kinds button').first().click();
  said(await field.inputValue() === 'frame', 'All takes the typed kind out of the page search');
  await page.evaluate(() => {
    window.moonglassDemo.app.searches.add({
      id: 'later', name: 'Later',
      find(asked) {
        if (asked.words.includes('ge')) return new Promise(resolve => { window.answerSearch = resolve; });
        return asked.words.includes('g') ? [{ id: 'green', title: 'Green', open() {} }] : [];
      },
    });
  });
  await field.fill('g');
  await page.locator('.mg-search-page-title').filter({ hasText: /^Green$/ }).waitFor();
  const answer = () => page.locator('.mg-search-count,.mg-search-page-hit').allTextContents();
  const firstAnswer = await answer();
  await page.keyboard.type('e');
  await page.waitForFunction(() => window.answerSearch);
  said(firstAnswer.length > 1 && (await answer()).join() === firstAnswer.join() && !await page.locator('.mg-search-page .mg-palette-none').count(), 'the second letter leaves the first answer and count while a searcher is reading');
  await page.evaluate(() => window.answerSearch([]));
  await field.fill('zzzzmissing');
  said(await page.locator('.mg-search-page .mg-palette-none').waitFor({ timeout: 1500 }).then(() => true, () => false), 'the page says when nothing is found');
  const left = await unreachable(page);
  said(left.length === 0, `every command has keys (${left.join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}
process.exit(end('start'));
