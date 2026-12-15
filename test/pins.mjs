// The Pins (moonglass-129, 131): comments pinned on a surface. A pin's thread opens by a press and by Enter and closes by
// Esc; an Esc pressed in the same instant as the press that opens a thread, or that places a draft in comment mode, closes
// it (it is heard from the moment the thread is asked to open, not once it is drawn). A pin on an area is its box, faint,
// its marker at its corner, lighter as the marker is pointed at; in comment mode a drag draws an area and its draft, posted
// a pin on it, a click still a spot; by the keys the arrows, Enter and Enter draw one, Esc leaves it. Show resolved brings
// a resolved pin back.
//
//   node test/pins.mjs [address]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { launch, reporter, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const browser = await launch();
const view = '.mg-view:not([hidden]) .demo-pins';
const dialog = `${view} .mg-pin-dialog`;
/** Comment mode turned on or off by its button, as it says it is. */
const comment = async (page, on) => {
  const now = (await page.getAttribute(`${view} > .mg-button`, 'aria-pressed')) === 'true';
  if (now !== on) await page.click(`${view} > .mg-button`);
};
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
    await viewOpened(page);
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
    await comment(page, true);
    await page.evaluate((view) => {
      const layer = document.querySelector(`${view} .mg-pins-layer`);
      const box = layer.getBoundingClientRect();
      layer.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: box.left + box.width * 0.4, clientY: box.top + box.height * 0.5 }));
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    }, view);
    await frames(page);
    const noDraft = await page.waitForSelector(`${view} .mg-pin.is-draft`, { state: 'detached', timeout: 5000 }).then(() => true, () => false);
    said(noDraft && (await page.waitForSelector(dialog, { state: 'detached', timeout: 5000 }).then(() => true, () => false)), `${tier}: a draft placed and Esc in the same instant leaves no draft`);
    await comment(page, false);

    // By the keys: Enter on a pin opens its thread, Esc closes it.
    await page.focus(`${view} .mg-pin[data-pin="p1"]`);
    await page.keyboard.press('Enter');
    const byKey = await page.waitForSelector(`${dialog}:not([data-presence="leaving"])`, { timeout: 5000 }).then(() => true, () => false);
    await page.keyboard.press('Escape');
    said(byKey && (await page.waitForSelector(dialog, { state: 'detached', timeout: 5000 }).then(() => true, () => false)), `${tier}: Enter on a pin opens its thread and Esc closes it`);

    // A pin on an area: its box faint, its marker at its corner, lighter while the marker is pointed at.
    const area = (page, selector) => page.evaluate((selector) => {
      const one = document.querySelector(selector);
      if (!one) return null;
      const layer = one.closest('.mg-pins-layer').getBoundingClientRect();
      const box = one.getBoundingClientRect();
      return { x: (box.left - layer.left) / layer.width, y: (box.top - layer.top) / layer.height, w: box.width / layer.width, h: box.height / layer.height, lit: one.classList.contains('is-lit'), border: getComputedStyle(one).borderTopColor };
    }, selector);
    const bay = await area(page, `${view} .mg-pin-area[data-pin="p4"]`);
    const marker = await page.evaluate((view) => {
      const one = document.querySelector(`${view} .mg-pin[data-pin="p4"]`).getBoundingClientRect();
      const box = document.querySelector(`${view} .mg-pin-area[data-pin="p4"]`).getBoundingClientRect();
      return { left: one.left - box.left, bottom: one.bottom - box.top };
    }, view);
    await page.hover(`${view} .mg-pin[data-pin="p4"]`);
    const lit = await page.waitForSelector(`${view} .mg-pin-area.is-lit[data-pin="p4"]`, { timeout: 5000 }).then(() => true, () => false);
    await page.mouse.move(2, 2);
    const near = (a, b, by = 0.005) => Math.abs(a - b) <= by;
    said(bay && !bay.lit && near(bay.x, 0.4) && near(bay.y, 0.42) && near(bay.w, 0.18) && near(bay.h, 0.22) && Math.abs(marker.left + 2) < 1 && Math.abs(marker.bottom) < 1 && lit, `${tier}: a pin on an area is its box, faint, its marker at its corner, lit as the marker is pointed at`);

    // In comment mode a drag draws an area; let go, its draft opens at the corner, and posted it is a pin on that area.
    await comment(page, true);
    const layerBox = await page.locator(`${view} .mg-pins-layer`).boundingBox();
    const at = (fx, fy) => [layerBox.x + layerBox.width * fx, layerBox.y + layerBox.height * fy];
    await page.mouse.move(...at(0.06, 0.7));
    await page.mouse.down();
    for (let i = 1; i <= 6; i += 1) await page.mouse.move(...at(0.06 + i * 0.03, 0.7 + i * 0.03));
    const dashed = await page.$(`${view} .mg-pin-area.is-drawing`);
    await page.mouse.up();
    await page.waitForSelector(`${dialog}:not([data-presence="leaving"])`, { timeout: 5000 });
    const drafted = await area(page, `${view} .mg-pin-area.is-draft`);
    const typing = await page.waitForFunction((dialog) => Boolean(document.querySelector(dialog)?.contains(document.activeElement)), dialog, { timeout: 5000 }).then(() => true, () => false);
    await page.keyboard.type('Too narrow for the lift.');
    await page.keyboard.press('Enter');
    await page.waitForSelector(`${view} .mg-pin-area[data-pin="p5"]`, { timeout: 5000 }).catch(() => {});
    const posted = await area(page, `${view} .mg-pin-area[data-pin="p5"]`);
    said(Boolean(dashed) && drafted && typing && near(drafted.x, 0.06, 0.01) && near(drafted.w, 0.18, 0.01) && posted && near(posted.h, 0.18, 0.01), `${tier}: a drag draws a dashed area, its draft opens at the corner with the keyboard in its composer, and posted it is a pin on that area (${posted ? `${posted.w.toFixed(2)} by ${posted.h.toFixed(2)}` : 'none'})`);

    // A drag called off by Esc while the button is held: its box goes, and the release and its click place nothing; the
    // same for a press not yet a drag, and with the keyboard elsewhere than the surface.
    const calledOff = async (moves, away) => {
      await comment(page, true);
      await page.mouse.move(...at(0.3, 0.75));
      await page.mouse.down();
      for (let i = 1; i <= moves; i += 1) await page.mouse.move(...at(0.3 + i * 0.03, 0.75 + i * 0.02));
      const began = Boolean(await page.$(`${view} .mg-pin-area.is-drawing`));
      if (away) await page.focus(`${view} > .mg-button`);
      await page.keyboard.press('Escape');
      await frames(page);
      const boxGone = !(await page.$(`${view} .mg-pin-area.is-drawing`));
      await page.mouse.move(...at(0.5, 0.85));
      await page.mouse.up();
      await frames(page);
      const nothing = !(await page.$(dialog)) && !(await page.$(`${view} .mg-pin.is-draft`)) && !(await page.$(`${view} .mg-pin-area.is-draft`));
      return began === moves > 0 && boxGone && nothing;
    };
    said(await calledOff(5, false), `${tier}: an area drag called off by Esc places nothing on release, no area and no spot`);
    said((await calledOff(5, true)) && (await calledOff(0, false)), `${tier}: the same with the keyboard off the surface, and for a press not yet a drag`);

    // A click is still a spot, the next press after one called off included.
    await comment(page, true);
    await page.mouse.click(...at(0.85, 0.2));
    const spotDraft = await page.waitForSelector(`${dialog}:not([data-presence="leaving"])`, { timeout: 5000 }).then(() => true, () => false);
    const noArea = !(await page.$(`${view} .mg-pin-area.is-draft`));
    await page.keyboard.press('Escape');
    await page.waitForSelector(dialog, { state: 'detached', timeout: 5000 }).catch(() => {});
    said(spotDraft && noArea, `${tier}: in comment mode a click is still a spot, with no area`);

    // By the keys: the arrows, Enter, the arrows, Enter draw an area and open its draft; Esc while drawing leaves it.
    await comment(page, true);
    await page.focus(`${view} .mg-pins-layer`);
    for (let i = 0; i < 5; i += 1) await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    for (let i = 0; i < 5; i += 1) await page.keyboard.press('ArrowDown');
    for (let i = 0; i < 5; i += 1) await page.keyboard.press('ArrowRight');
    const keyedBox = await area(page, `${view} .mg-pin-area.is-drawing`);
    await page.keyboard.press('Enter');
    const keyedDraft = await page.waitForSelector(`${dialog}:not([data-presence="leaving"])`, { timeout: 5000 }).then(() => true, () => false);
    const keyedArea = await area(page, `${view} .mg-pin-area.is-draft`);
    await page.keyboard.press('Escape');
    await page.waitForSelector(dialog, { state: 'detached', timeout: 5000 }).catch(() => {});
    await comment(page, true);
    await page.focus(`${view} .mg-pins-layer`);
    await page.keyboard.press('Enter');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Escape');
    const left = !(await page.$(`${view} .mg-pin-area.is-drawing`)) && !(await page.$(dialog));
    await comment(page, false);
    said(keyedBox && keyedDraft && keyedArea && near(keyedArea.x, 0.6) && near(keyedArea.y, 0.5) && near(keyedArea.w, 0.1) && near(keyedArea.h, 0.1) && left, `${tier}: by the keys an area is drawn from the cursor and its draft opened (${keyedArea ? `${keyedArea.w.toFixed(2)} by ${keyedArea.h.toFixed(2)} at ${keyedArea.x.toFixed(2)}` : 'none'}), and Esc while drawing leaves it`);

    // A resolved pin is folded away until Show resolved.
    const before = await page.$$eval(`${view} .mg-pin:not(.is-draft)`, (all) => all.length);
    await page.click(`${view} .mg-pins-resolved`);
    const after = await page.$$eval(`${view} .mg-pin:not(.is-draft)`, (all) => all.length);
    said(before === 4 && after === 5, `${tier}: a resolved pin is folded away and Show resolved brings it back (${before} then ${after})`);
    said(errors.length === 0, `${tier}: no error${errors.length ? `: ${errors.join('; ')}` : ''}`);
  } catch (error) {
    said(false, `${tier}: the check ran to its end: ${error.stack ?? error}`);
  } finally {
    await page.close();
  }
}
await browser.close();
process.exit(end('pins'));
