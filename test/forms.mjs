// A view the app draws and a field as a form draws it (decision 0077, gaps 38 and 39), on the demo's Inspections
// (Alt+Shift+I): the Ask view among the tabs with the form's icon, its body the app's, the rows' tools gone while it is
// shown and New kept; a form's title as words until it has the keyboard, kept by Enter, put back by Esc, refused in a
// sentence; each question's label in the words' ink at 600, a mark the kit draws where it is to be answered, its help
// between the label and the control, a box of two lines; a refusal under its question; a row sent. Its shot `form-view`
// is held to a baseline.
//
//   node test/forms.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('forms', said);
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
  await page.keyboard.press('Alt+Shift+I');
  const view = '.mg-view:not([hidden]) .mg-page-compact';
  await page.waitForSelector(`${view} .mg-viewtab`);

  // The Ask view: among the tabs with the form's icon, its body the app's, the rows' tools gone, New kept.
  await page.locator(`${view} .mg-viewtab`, { hasText: 'Ask' }).click();
  await page.waitForSelector(`${view} .mg-views-body form`, { timeout: 3000 }).catch(() => {});
  const ask = await page.evaluate((view) => {
    const box = document.querySelector(view);
    const tab = box.querySelector('.mg-viewtab[aria-selected="true"]');
    return {
      tab: tab?.textContent,
      icon: tab?.querySelector('path')?.getAttribute('d')?.startsWith('M5 4h14v16H5z'),
      body: box.querySelector('.mg-views-table')?.dataset.layout,
      tools: [...box.querySelectorAll('.mg-viewtools .mg-icon-button')].map((one) => one.getAttribute('aria-label')),
      table: box.querySelectorAll('.mg-table').length,
      add: box.querySelector('.mg-viewtools-new')?.textContent,
    };
  }, view);
  said(ask.tab === 'Ask' && ask.icon && ask.body === 'body' && ask.table === 0, `a view the app draws among the tabs (${ask.tab}, the form's icon), its body the app's (${ask.body})`);
  said(ask.tools.length === 0 && ask.add === 'New', `the rows' tools gone while it is shown (${ask.tools.join(', ') || 'none'}), New kept`);

  // The questions as a form draws them.
  const fields = await page.evaluate((view) => {
    const box = document.querySelector(view);
    const first = box.querySelector('.mg-field-form');
    const label = first.querySelector('.mg-field-label');
    const mark = first.querySelector('.mg-field-required');
    const help = first.querySelector('.mg-field-help');
    const control = first.querySelector('input');
    const textbox = box.querySelector('textarea.mg-textbox');
    const probe = document.createElement('span');
    probe.style.color = 'var(--mg-error)';
    box.append(probe);
    const error = getComputedStyle(probe).color;
    probe.remove();
    const text = getComputedStyle(document.documentElement).color;
    return {
      weight: getComputedStyle(label).fontWeight,
      ink: getComputedStyle(label).color,
      text,
      mark: mark?.textContent.trim(),
      markInk: mark && getComputedStyle(mark).color,
      error,
      required: control.getAttribute('aria-required'),
      helpAbove: help.getBoundingClientRect().bottom <= control.getBoundingClientRect().top,
      helpSize: parseFloat(getComputedStyle(help).fontSize),
      described: control.getAttribute('aria-describedby') === help.id,
      box: Math.round(textbox.getBoundingClientRect().height),
    };
  }, view);
  said(fields.weight === '600' && fields.mark === '*' && fields.markInk === fields.error && fields.required === 'true', `a question's label at ${fields.weight}, a mark the kit draws in the error ink where it is to be answered, the control told`);
  said(fields.helpAbove && fields.helpSize === 13 && fields.described && fields.box >= 64, `its help between the label and the control at ${fields.helpSize} px, said to the control; a box of two lines (${fields.box} px)`);

  // The label's size and line as tokens (gap 55), the usual 13 px until said.
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'form-label-size': 12, 'form-label-line': 17.4 }));
  const tokened = await page.evaluate((view) => { const label = document.querySelector(`${view} .mg-field-form .mg-field-label`); return { size: getComputedStyle(label).fontSize, line: getComputedStyle(label).lineHeight }; }, view);
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'form-label-size': 13, 'form-label-line': 0 }));
  said(tokened.size === '12px' && tokened.line === '17.4px', `a question's label's size and line as tokens (${tokened.size} on ${tokened.line})`);

  // A title as words until it has the keyboard; Enter keeps it, Esc puts it back, a long one refused.
  const title = `${view} .mg-titlefield-words`;
  const boxOf = () => page.evaluate((title) => getComputedStyle(document.querySelector(title)).borderTopColor, title);
  const plain = await boxOf();
  await page.locator(title).focus();
  const focused = await boxOf();
  await page.keyboard.press('Control+a');
  await page.keyboard.type('Ask for a check');
  await page.keyboard.press('Enter');
  const kept = await page.evaluate((title) => ({ value: document.querySelector(title).value, focus: document.activeElement === document.querySelector(title) }), title);
  await page.locator(title).focus();
  await page.keyboard.press('Control+a');
  await page.keyboard.type('Something else');
  await page.keyboard.press('Escape');
  const putBack = await page.evaluate((title) => document.querySelector(title).value, title);
  await page.locator(title).focus();
  await page.keyboard.press('Control+a');
  await page.keyboard.type('A'.repeat(70));
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${view} .mg-titlefield .mg-field-problem`, { timeout: 3000 }).catch(() => {});
  const refused = await page.evaluate((view) => ({ said: document.querySelector(`${view} .mg-titlefield .mg-field-problem`)?.textContent, value: document.querySelector(`${view} .mg-titlefield-words`).value }), view);
  said(plain === 'rgba(0, 0, 0, 0)' && focused !== plain && kept.value === 'Ask for a check' && !kept.focus && putBack === 'Ask for a check', `a title drawn as words with no box until it has the keyboard; Enter keeps it (${kept.value}), Esc puts it back`);
  said(/at most 60 letters/.test(refused.said ?? '') && refused.value === 'Ask for a check', `a title refused in a sentence, the one before kept (${refused.said})`);

  // Sent with nothing asked: the refusal under its question; then sent whole, a row added.
  await page.locator(`${view} .demo-ask button[type="submit"]`).click();
  await page.waitForSelector(`${view} .mg-field-form .mg-field-problem`, { timeout: 3000 }).catch(() => {});
  const problem = await page.evaluate((view) => document.querySelector(`${view} .mg-field-form .mg-field-problem`)?.textContent, view);
  await page.locator(`${view} .mg-field-form input`).first().fill('Mirrors set');
  await page.locator(`${view} textarea.mg-textbox`).fill('Both doors.');
  await page.evaluate(() => document.activeElement?.blur());
  await page.mouse.move(700, 845);
  await pictures.look(page, 'form-view', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });
  await page.locator(`${view} .demo-ask button[type="submit"]`).click();
  await page.waitForFunction(() => [...document.querySelectorAll('.mg-toast')].some((one) => one.textContent.includes('Sent')), null, { timeout: 3000 }).catch(() => {});
  await page.locator(`${view} .mg-viewtab`, { hasText: 'All' }).click();
  await page.waitForSelector(`${view} .mg-table .mg-row`);
  const rows = await page.evaluate((view) => [...document.querySelectorAll(`${view} .mg-table .mg-row`)].map((one) => one.querySelector('[role="gridcell"]')?.textContent), view);
  said(/needs a title/.test(problem ?? '') && rows.includes('Mirrors set'), `a refusal under its question (${problem}); sent whole, a row added (${rows.length} rows)`);

  const left = await unreachable(page);
  said(left.length === 0, `every command has keys (${left.join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}
process.exit(end('forms'));
