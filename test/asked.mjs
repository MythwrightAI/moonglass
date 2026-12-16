// What three fresh writers of an app missed (moonglass-171), on the demo's Recipe: the line being run is marked in its code
// and stays in sight; a name and "are you sure?" are asked in a line of the app's code, the keyboard in the question and
// given back; and a legend beside a drawing of the app's own says what its colours are, and puts one away.
//
//   node test/asked.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('asked', said);
const browser = await launch();
const VIEW = '[data-view="recipe"]';

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => window.moonglassDemo.app.openView('recipe'));
  await page.waitForSelector(`${VIEW} .mg-legend`);
  await viewOpened(page, { letGo: true });
  const button = (name) => page.locator(`${VIEW} .demo-recipe-does button`, { hasText: name });
  const held = () => page.evaluate(() => document.activeElement?.textContent.trim() || document.activeElement?.tagName);
  const gone = () => page.waitForFunction(() => !document.querySelector('.mg-asked'), null, { timeout: 5000 });

  // The line being run.
  const marked = () =>
    page.evaluate((view) => {
      const line = document.querySelector(`${view} .mg-code-line[data-marked]`);
      return line && { number: line.querySelector('.mg-code-num').textContent.trim(), tinted: getComputedStyle(line).backgroundColor !== 'rgba(0, 0, 0, 0)', says: document.querySelector(`${view} .mg-code-marks`)?.textContent };
    }, VIEW);
  await button('Next step').click();
  const first = await marked();
  await button('Next step').click();
  await button('Next step').click();
  const third = await marked();
  said(first?.number === '2' && first.tinted && first.says === 'Being run: line 2.' && third?.number === '5', `the line being run is marked, and told in words (${first?.says} then ${third?.number})`);
  await page.mouse.move(1400, 880);
  await pictures.look(page, 'line-marked', { clip: await page.locator(`${VIEW} .mg-code`).boundingBox() });

  // A name.
  await button('Rename').click();
  await page.waitForSelector('.mg-asked [role="dialog"] input:focus');
  const before = await page.evaluate(() => { const box = document.activeElement; return box.value.slice(box.selectionStart, box.selectionEnd); });
  await page.keyboard.press('Delete');
  await page.keyboard.press('Enter');
  const empty = await page.locator('.mg-asked [role="dialog"]').innerText();
  await page.keyboard.type('Harbour blue');
  const cleared = !(await page.locator('.mg-asked [role="dialog"]').innerText()).includes('Write something');
  await page.evaluate(() => Promise.all(document.querySelector('.mg-asked').getAnimations({ subtree: true }).map((one) => one.finished.catch(() => null))));
  await pictures.look(page, 'asked-words', { clip: await page.locator('.mg-asked [role="dialog"]').boundingBox() });
  await page.keyboard.press('Enter');
  await page.waitForFunction((view) => document.querySelector(`${view} .demo-run-head`).textContent === 'Harbour blue', VIEW, { timeout: 5000 });
  await gone();
  said(before === 'A paint recipe' && empty.includes('Write something, or Cancel.') && cleared && (await held()) === 'Rename', `a name is asked with the old one chosen, an empty one is not taken, and the keyboard goes back (${before}, ${await held()})`);
  await button('Rename').click();
  await page.waitForSelector('.mg-asked [role="dialog"] input:focus');
  await page.keyboard.type('Never');
  await page.keyboard.press('Escape');
  await gone();
  const kept = await page.locator(`${VIEW} .demo-run-head`).first().innerText();
  said(kept === 'Harbour blue', `called off by Esc, nothing is renamed (${kept})`);

  // Whether it is sure.
  const steps = () => page.locator(`${VIEW} .mg-code textarea`).inputValue();
  await button('Remove the steps').click();
  await page.waitForSelector('.mg-asked .mg-button.danger:focus');
  await page.evaluate(() => Promise.all(document.querySelector('.mg-asked').getAnimations({ subtree: true }).map((one) => one.finished.catch(() => null))));
  await pictures.look(page, 'asked-sure', { clip: await page.locator('.mg-asked [role="dialog"]').boundingBox() });
  await page.locator('.mg-asked button', { hasText: 'Cancel' }).click();
  await gone();
  const still = await steps();
  await button('Remove the steps').click();
  await page.waitForSelector('.mg-asked .mg-button.danger:focus');
  await page.keyboard.press('Enter');
  await gone();
  said(still.includes('heat 140') && (await steps()) === '', 'Cancel removes nothing, and Enter on the question does');

  // What the colours are.
  const strip = () => page.evaluate((view) => [...document.querySelectorAll(`${view} .demo-recipe-strip i`)].map((one) => getComputedStyle(one).backgroundColor), VIEW);
  const colours = await strip();
  const marks = await page.evaluate((view) => Object.fromEntries([...document.querySelectorAll(`${view} .mg-legend-item`)].map((one) => [one.querySelector('.mg-legend-name').textContent, getComputedStyle(one.querySelector('.mg-legend-mark')).backgroundColor])), VIEW);
  said(colours[0] === marks.Warming && colours[2] === marks['Too hot'] && new Set(Object.values(marks)).size === 4, `the legend's marks are the drawing's colours (${Object.keys(marks).join(', ')})`);
  await page.locator(`${VIEW} .mg-legend-item`, { hasText: 'Drying' }).click();
  const put = await strip();
  const pressed = await page.locator(`${VIEW} .mg-legend-item`, { hasText: 'Drying' }).getAttribute('aria-pressed');
  said(pressed === 'false' && put[1] === 'rgba(0, 0, 0, 0)' && put[3] === put[1] && put[0] === colours[0], 'a press on one puts its part of the drawing away, and no other');
  await page.mouse.move(1400, 880);
  await page.evaluate(() => document.activeElement.blur());
  await pictures.look(page, 'legend', { clip: await page.locator(`${VIEW} .mg-legend`).boundingBox() });
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}
process.exit(end('asked'));
