// The Pins (moonglass-129): comments pinned on a surface. A pin's thread opens by a press and by Enter and closes by Esc;
// an Esc pressed in the same instant as the press that opens a thread, or that places a draft in comment mode, closes it
// (it is heard from the moment the thread is asked to open, not once it is drawn); Show resolved brings a resolved pin back.
//
//   node test/pins.mjs [address]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { launch, reporter, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const browser = await launch();
const view = '.mg-view:not([hidden]) .demo-pins';
const dialog = `${view} .mg-pin-dialog`;
const frames = (page) => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));

for (const tier of ['full', 'flat']) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, colorScheme: 'dark' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  try {
    await page.goto(`${address}/?still&tier=${tier}`);
    await waitForBadge(page, '.line-badge');
    await page.keyboard.press('Control+k');
    await page.waitForSelector('.mg-palette-field');
    await page.keyboard.type('Open view: Pins');
    await page.waitForFunction(() => document.querySelector('.mg-palette:not([data-presence="leaving"]) .mg-palette-list [aria-selected="true"] span')?.textContent === 'Open view: Pins', null, { timeout: 5000 });
    await page.keyboard.press('Enter');
    await page.waitForSelector(`${view} .mg-pin[data-pin="p1"]`);

    // A press, then Esc.
    await page.click(`${view} .mg-pin[data-pin="p1"]`);
    const shown = await page.waitForSelector(`${dialog}:not([data-presence="leaving"]):has-text("paint booth")`, { timeout: 5000 }).then(() => true, () => false);
    await page.keyboard.press('Escape');
    const shut = await page.waitForSelector(dialog, { state: 'detached', timeout: 5000 }).then(() => true, () => false);
    said(shown && shut, `${tier}: a pin pressed opens its thread, and Esc closes it`);

    // The press and Esc in one instant: the thread is asked to open, and Esc comes before it is drawn.
    await page.evaluate((view) => {
      document.querySelector(`${view} .mg-pin[data-pin="p2"]`).click();
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    }, view);
    await frames(page);
    const stayedShut = await page.waitForSelector(dialog, { state: 'detached', timeout: 5000 }).then(() => true, () => false);
    await frames(page);
    said(stayedShut && !(await page.$(dialog)), `${tier}: an Esc in the same instant as the press that opens a thread closes it`);

    // In comment mode, a draft placed and Esc in the same instant: no draft is left.
    await page.click(`${view} > .mg-button`);
    await page.evaluate((view) => {
      const layer = document.querySelector(`${view} .mg-pins-layer`);
      const box = layer.getBoundingClientRect();
      layer.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: box.left + box.width * 0.4, clientY: box.top + box.height * 0.5 }));
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    }, view);
    await frames(page);
    const noDraft = await page.waitForSelector(`${view} .mg-pin.is-draft`, { state: 'detached', timeout: 5000 }).then(() => true, () => false);
    said(noDraft && (await page.waitForSelector(dialog, { state: 'detached', timeout: 5000 }).then(() => true, () => false)), `${tier}: a draft placed and Esc in the same instant leaves no draft`);
    await page.click(`${view} > .mg-button`);

    // By the keys: Enter on a pin opens its thread, Esc closes it.
    await page.focus(`${view} .mg-pin[data-pin="p1"]`);
    await page.keyboard.press('Enter');
    const byKey = await page.waitForSelector(`${dialog}:not([data-presence="leaving"])`, { timeout: 5000 }).then(() => true, () => false);
    await page.keyboard.press('Escape');
    said(byKey && (await page.waitForSelector(dialog, { state: 'detached', timeout: 5000 }).then(() => true, () => false)), `${tier}: Enter on a pin opens its thread and Esc closes it`);

    // A resolved pin is folded away until Show resolved.
    const before = await page.$$eval(`${view} .mg-pin:not(.is-draft)`, (all) => all.length);
    await page.click(`${view} .mg-pins-resolved`);
    const after = await page.$$eval(`${view} .mg-pin:not(.is-draft)`, (all) => all.length);
    said(before === 2 && after === 3, `${tier}: a resolved pin is folded away and Show resolved brings it back (${before} then ${after})`);
    said(errors.length === 0, `${tier}: no error${errors.length ? `: ${errors.join('; ')}` : ''}`);
  } catch (error) {
    said(false, `${tier}: the check ran to its end: ${error.stack ?? error}`);
  } finally {
    await page.close();
  }
}
await browser.close();
process.exit(end('pins'));
