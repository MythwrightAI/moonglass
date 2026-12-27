// Fields and pickers (decision 0028), on the demo's New order (Alt+O): a select that looks like a field, by the arrows
// and letters; a colour typed and moved in its picker by the arrows; a date that cannot be read said under its field,
// then chosen in a calendar by the keys; a tag box by offers, a comma and Backspace; a group of fields turned off; and
// the order refused field by field, as a server would, then placed. Its shots are held to their baselines.
//
//   node test/fields.mjs [address] [--shots] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { toneOf } from '../src/core/tone.ts';
import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('fields', said);
const browser = await launch();

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full&today=2026-12-13`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Alt+o');
  await page.waitForTimeout(400);
  said((await page.locator('.mg-dialog[aria-label="New order"]').count()) === 1, 'Alt+O opens New order');

  // The select: ↓ opens its list on the choice made, a letter goes to what starts with it, Enter chooses.
  await page.focus('.mg-dialog .mg-select');
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(200);
  const listed = await page.locator('.mg-listbox [role="option"]').count();
  await page.keyboard.press('r');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  const model = await page.evaluate(() => ({ value: document.querySelector('.mg-dialog .mg-select-value')?.textContent, open: document.querySelectorAll('.mg-listbox').length, focused: document.activeElement?.classList.contains('mg-select') }));
  said(listed === 5 && model.value === 'Roadster' && model.open === 0 && model.focused, `the select lists its choices by ↓, a letter goes to one, Enter chooses it and the keyboard stays (${model.value})`);

  // The colour: typed as hex; in the picker the arrows move its point, Esc gives the keyboard back.
  await page.fill('.mg-colourfield .mg-input', '#000');
  await page.waitForTimeout(100);
  const black = await page.evaluate(() => getComputedStyle(document.querySelector('.mg-colour-swatch')).backgroundColor);
  await page.click('.mg-colour-swatch');
  await page.waitForTimeout(250);
  const inSquare = await page.evaluate(() => document.activeElement?.classList.contains('mg-colour-square'));
  for (let i = 0; i < 5; i += 1) await page.keyboard.press('Shift+ArrowUp');
  await page.waitForTimeout(100);
  const lifted = await page.inputValue('.mg-colourfield .mg-input');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);
  said(black === 'rgb(0, 0, 0)' && inSquare && lifted !== '#000000' && (await page.locator('.mg-colourpicker').count()) === 0, `a colour is typed as hex, moved in its picker by the arrows (${lifted}), and Esc closes the picker`);
  await page.fill('.mg-colourfield .mg-input', '#000000');

  // The date: what cannot be read is said under the field; in the calendar the keys choose one.
  await page.fill('.mg-datefield .mg-input', 'next week');
  await page.keyboard.press('Tab');
  await page.waitForTimeout(150);
  const problem = await page.evaluate(() => {
    const field = document.querySelector('.mg-datefield .mg-input');
    const said = document.getElementById(field.getAttribute('aria-describedby') ?? '');
    return { text: said?.textContent, role: said?.getAttribute('role'), invalid: field.getAttribute('aria-invalid') };
  });
  said(/is not a date: write it as/.test(problem.text ?? '') && problem.role === 'alert' && problem.invalid === 'true', `a date that cannot be read is said under its field (${problem.text})`);
  await page.focus('.mg-datefield .mg-input');
  await page.keyboard.press('Alt+ArrowDown');
  await page.waitForTimeout(300);
  const today = await page.evaluate(() => document.activeElement?.getAttribute('aria-label'));
  await pictures.look(page, 'fields-calendar', { mask: ['.mg-topbar .mg-spark'] });
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('PageDown');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(250);
  const due = await page.evaluate(() => ({ value: document.querySelector('.mg-datefield .mg-input').value, said: document.querySelector('.mg-datefield .mg-input').getAttribute('aria-invalid'), open: document.querySelectorAll('.mg-calendar').length }));
  said(today === '2026-12-13' && due.value === '2027-01-14' && due.said === null && due.open === 0, `Alt+↓ opens the calendar on today; → a day, PageDown a month, Enter chooses it (${due.value})`);

  // The tags: offered as words are typed, ↓ and Enter take one; a comma adds what was typed; Backspace the last.
  await page.click('.mg-tagbox-input');
  await page.keyboard.type('ro');
  await page.waitForTimeout(150);
  const offers = await page.locator('.mg-listbox [role="option"]').allTextContents();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Custom paint,');
  const tones = await page.locator('.mg-tag').evaluateAll((tags) => tags.map((tag) => ({
    name: tag.textContent, tone: Number(tag.dataset.tone), ink: getComputedStyle(tag).getPropertyValue('--mg-tag'),
  })));
  said(tones.length === 3 && tones.every(({ name, tone, ink }) => tone === toneOf(name) && ink.trim()), 'each word tag takes the kit’s tone for its name');
  const tags = await page.locator('.mg-tag').allTextContents();
  await page.keyboard.press('Backspace');
  const after = await page.locator('.mg-tag').allTextContents();
  said(offers[0] === 'Roof rails' && tags.join() === 'Tow bar,Roof rails,Custom paint' && after.join() === 'Tow bar,Roof rails', `a tag box offers as one types, takes an offer by ↓ Enter and words by a comma, and Backspace the last (${tags.join(', ')})`);
  await page.keyboard.press('Escape');
  said(await page.evaluate(() => document.querySelector('.mg-fieldset input').closest('fieldset').disabled), 'a group of fields can be turned off together');

  // Gap 76: a choice of cards, each with its sentence: labelled by its field, the arrows choosing along, a press choosing.
  const choices = '.mg-dialog .mg-choices';
  const group = await page.evaluate((choices) => { const one = document.querySelector(choices); return { label: document.getElementById(one.getAttribute('aria-labelledby'))?.textContent.trim(), says: [...one.querySelectorAll('.mg-choice-says')].map((each) => each.textContent), chosen: one.querySelector('[aria-checked="true"]')?.dataset.choice }; }, choices);
  await page.focus(`${choices} [role="radio"][tabindex="0"]`);
  await page.keyboard.press('ArrowRight');
  const byKey = await page.evaluate((choices) => ({ chosen: document.querySelector(`${choices} [aria-checked="true"]`)?.dataset.choice, focused: document.activeElement?.dataset.choice }), choices);
  await page.keyboard.press('End');
  const last = await page.evaluate((choices) => document.querySelector(`${choices} [aria-checked="true"]`)?.dataset.choice, choices);
  await page.click(`${choices} [data-choice="truck"]`);
  const pressed = await page.evaluate((choices) => document.querySelector(`${choices} [aria-checked="true"]`)?.dataset.choice, choices);
  said(group.label === 'Delivery' && group.chosen === 'truck' && group.says.length === 3 && byKey.chosen === 'rail' && byKey.focused === 'rail' && last === 'gate' && pressed === 'truck', `a choice of cards labelled by its field (${group.label}), each with its sentence; → chooses ${byKey.chosen}, End ${last}, a press ${pressed}`);

  // Refused field by field, as a server would; then placed.
  await page.click('.demo-order-send');
  await page.waitForTimeout(250);
  const refused = await page.evaluate(() => [...document.querySelectorAll('.mg-field-problem')].map((one) => one.textContent));
  await pictures.look(page, 'fields-refused', { mask: ['.mg-topbar .mg-spark'] });
  said(refused.length === 1 && /no pure black/.test(refused[0]), `a refusal is said under the field it is about (${refused.join(' | ')})`);
  await page.click('.mg-colour-swatch');
  await page.waitForTimeout(250);
  await page.click('.mg-colour-swatches button[aria-label="#2f6fd6"]');
  await page.waitForTimeout(150);
  await page.click('.demo-order-send');
  await page.waitForTimeout(500);
  const placed = await page.evaluate(() => ({ open: document.querySelectorAll('.mg-dialog').length, toast: document.querySelector('.mg-toast-text')?.textContent }));
  said(placed.open === 0 && placed.toast === 'Order for a Roadster, due 2027-01-14', `the order is placed once nothing is refused (${placed.toast})`);
  said(errors.length === 0, `the page threw nothing${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  await page.close();
} finally {
  await browser.close();
}
process.exit(end('fields'));
