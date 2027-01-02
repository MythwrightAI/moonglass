// Attachments and their viewer (decision 0038), on the demo's Attachments (Alt+U): chips that open the viewer; a
// picture fitted, at 100% and zoomed; Previous and Next by the arrows round the ends, and the strip; a CSV as a table;
// text as it is; a tone in the browser's player; a PDF in its viewer or a way to save it; a file that cannot be shown
// said so; Esc closes and the keyboard goes back to the chip; each file's progress as it is sent; and the composer's
// chip opening the same viewer before anything is sent. Its shot is held to a baseline.
//
//   node test/attached.mjs [address] [--shots] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';
import { tabRound } from './tabround.mjs';

const address = await ownPage();
const { said, end } = reporter();
const pictures = baselines('attached', said);
const browser = await launch();

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Alt+u');
  await page.waitForSelector('.mg-attachment');
  const name = () => page.locator('.mg-viewer-name').textContent();
  const viewer = () => page.locator('.mg-viewer:not([data-presence="leaving"])').count();

  // A chip opens the viewer; the picture fits its box.
  const chips = await page.locator('.mg-attachment').count();
  await page.locator('.mg-attachment-open').first().click();
  await page.waitForSelector('.mg-viewer-picture img');
  // Once it has come in whole: the scrim and the viewer done with their way in.
  await page.waitForFunction(() => document.querySelector('.mg-viewer-scrim')?.dataset.presence === 'shown', null, { timeout: 5000 });
  await page.waitForTimeout(200);
  const fit = await page.locator('.mg-viewer-zoom-said').textContent();
  const fits = await page.evaluate(() => {
    const img = document.querySelector('.mg-viewer-picture img').getBoundingClientRect();
    const box = document.querySelector('.mg-viewer-picture').getBoundingClientRect();
    return img.width <= box.width + 1 && img.height <= box.height + 1;
  });
  said(chips === 6 && /^Fit · \d+%$/.test(fit ?? '') && fits && (await name()) === 'coupe-side.svg', `a chip opens the viewer, the picture fitted whole (${fit})`);
  await pictures.look(page, 'attached-viewer', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });

  // 100%, and zoomed in by the keys.
  await page.locator('.mg-viewer-picture').focus();
  await page.keyboard.press('1');
  const whole = await page.locator('.mg-viewer-zoom-said').textContent();
  await page.keyboard.press('+');
  const closer = await page.locator('.mg-viewer-zoom-said').textContent();
  await page.keyboard.press('0');
  said(whole === '100%' && closer === '150%' && /^Fit/.test((await page.locator('.mg-viewer-zoom-said').textContent()) ?? ''), `1 shows it at 100%, + zooms in (${closer}), 0 fits it again`);

  // The zoom's buttons by the pointer: a press on + or − is the button's, never taken by the picture's drag.
  const said0 = await page.locator('.mg-viewer-zoom-said').textContent();
  await page.getByRole('button', { name: 'Zoom in' }).click();
  const pressedIn = await page.locator('.mg-viewer-zoom-said').textContent();
  await page.getByRole('button', { name: 'Zoom out' }).click();
  const pressedOut = await page.locator('.mg-viewer-zoom-said').textContent();
  said(/^Fit/.test(said0 ?? '') && !/^Fit/.test(pressedIn ?? '') && pressedOut !== pressedIn, `+ and − pressed zoom the picture (${said0} → ${pressedIn} → ${pressedOut})`);
  // Ctrl and the wheel zoom; zoomed past its box, the picture's top left can be scrolled to.
  await page.keyboard.press('0');
  const box = await page.locator('.mg-viewer-picture').boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.keyboard.down('Control');
  for (let i = 0; i < 6; i++) await page.mouse.wheel(0, -100);
  await page.keyboard.up('Control');
  const wheeled = await page.locator('.mg-viewer-zoom-said').textContent();
  const corner = await page.locator('.mg-viewer-picture').evaluate((element) => {
    element.scrollLeft = 0;
    element.scrollTop = 0;
    const picture = element.querySelector('img').getBoundingClientRect();
    const room = element.getBoundingClientRect();
    return { left: picture.left - room.left, top: picture.top - room.top, wider: picture.width > room.width };
  });
  said(!/^Fit/.test(wheeled ?? '') && corner.wider && Math.abs(corner.left) < 1 && Math.abs(corner.top) < 1, `Ctrl and the wheel zoom in (${wheeled}), and scrolled to its start the picture's corner is in sight (${JSON.stringify(corner)})`);
  await page.locator('.mg-viewer-picture').dblclick({ position: { x: 20, y: 20 } });
  said(/^Fit/.test((await page.locator('.mg-viewer-zoom-said').textContent()) ?? ''), 'a double press fits a zoomed picture again');
  await page.keyboard.press('0');

  // Next and Previous by the arrows, round the ends; a CSV as a table, text as it is.
  await page.locator('.mg-viewer').focus();
  await page.keyboard.press('ArrowRight');
  await page.waitForSelector('.mg-viewer-table .mg-row');
  const table = await page.evaluate(() => ({ heads: [...document.querySelectorAll('.mg-viewer-table [role="columnheader"]')].map((one) => one.textContent.trim()), rows: document.querySelectorAll('.mg-viewer-table .mg-row').length, cell: document.querySelector('.mg-viewer-table .mg-row:nth-child(3) [role="gridcell"]')?.textContent }));
  await page.locator('.mg-viewer').focus();
  await page.keyboard.press('ArrowRight');
  await page.waitForSelector('.mg-viewer-text');
  const text = await page.locator('.mg-viewer-text').textContent();
  said(table.heads.join(',') === '#,part,station,qty,supplier' && table.rows === 5 && /Night shift/i.test(text ?? '') && (await name()) === 'night-shift.txt', `the arrows go to the next: a CSV as a table (${table.rows} rows), a note as it is`);
  await page.keyboard.press('ArrowRight');
  await page.waitForSelector('.mg-viewer-audio');
  const audio = await page.evaluate(() => document.querySelector('.mg-viewer-audio')?.controls);
  await page.locator('.mg-viewer').focus();
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(200);
  const pdf = await page.locator('.mg-viewer-pdf').count();
  await page.locator('.mg-viewer').focus();
  await page.keyboard.press('ArrowRight');
  const other = await page.locator('.mg-viewer-other').textContent();
  await page.keyboard.press('ArrowRight');
  const round = await name();
  await page.keyboard.press('ArrowLeft');
  said(audio === true && pdf === 1 && /cannot be shown here/.test(other ?? '') && round === 'coupe-side.svg' && (await name()) === 'body.glb', `a tone in the browser's player, a PDF in its viewer, one that cannot be shown said so; round the ends both ways`);

  // The strip goes to any; Esc closes and the keyboard is back on the chip it was opened from.
  await page.locator('.mg-viewer-thumb').nth(1).click();
  const fromStrip = await name();
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  const back = await page.evaluate(() => document.activeElement?.getAttribute('aria-label'));
  said(fromStrip === 'parts.csv' && (await viewer()) === 0 && back === 'View coupe-side.svg', `the strip goes to any (${fromStrip}); Esc closes, the keyboard back on the chip (${back})`);

  // Tab and Shift+Tab go round inside the window, whatever file it shows; the first is begun from the window itself.
  await page.locator('.mg-attachment-open').first().click();
  await page.waitForSelector('.mg-viewer-picture img');
  for (let i = 0; i < chips; i++) {
    await page.locator('.mg-viewer').focus();
    const shown = await name();
    const round = await tabRound(page, '.mg-viewer');
    said(round.out.length === 0, `Tab and Shift+Tab go round inside the window with ${shown} (${round.left})`);
    await page.locator('.mg-viewer').focus();
    await page.keyboard.press('ArrowRight');
  }
  // An arrow pressed on the picture itself takes that element away: the keyboard stays in the window.
  await page.locator('.mg-viewer-picture').focus();
  await page.keyboard.press('ArrowRight');
  await page.waitForSelector('.mg-viewer-table .mg-row');
  const kept = await page.evaluate(() => Boolean(document.activeElement?.closest('.mg-viewer')));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  const after = await page.evaluate(() => document.activeElement?.getAttribute('aria-label'));
  said(kept && (await viewer()) === 0 && after === 'View coupe-side.svg', `→ on the picture goes to the next with the keyboard still in the window (${kept}), and Esc closes it, the keyboard back on the chip (${after})`);
  if (await viewer()) await page.getByRole('button', { name: 'Close', exact: true }).click();

  // Sending: each file's progress, then sent.
  await page.click('.demo-attached-send');
  await page.waitForTimeout(250);
  const going = await page.locator('.mg-attachment-progress[aria-label^="horn.wav"]').getAttribute('aria-label');
  await page.waitForFunction(() => [...document.querySelectorAll('.mg-attachment-progress')].every((one) => one.getAttribute('aria-label').endsWith(': Sent')), null, { timeout: 15000 });
  said(/of .*%$/.test(going ?? ''), `each file says how far it has been sent (${going}), then that it was`);

  // The composer: a file attached opens in the same viewer before it is sent.
  await page.setInputFiles('.demo-attached-composer input[type="file"]', { name: 'route.txt', mimeType: 'text/plain', buffer: Buffer.from('Frame, drivetrain, body, paint check, wheels.') });
  await page.waitForSelector('.demo-attached-composer .mg-composer-chip-open');
  const within = await page.evaluate(() => {
    const chip = document.querySelector('.demo-attached-composer .mg-composer-chip');
    const at = chip.getBoundingClientRect();
    return [...chip.querySelectorAll('img, .mg-composer-file, .mg-composer-chip-name, .mg-composer-chip-size, button')].every((one) => {
      const { left, top, right, bottom } = one.getBoundingClientRect();
      return left >= at.left && top >= at.top && right <= at.right && bottom <= at.bottom;
    });
  });
  said(within, 'a chip holds its picture, its name, its size and its ×, with none of them over the field');
  await page.click('.demo-attached-composer .mg-composer-chip-open');
  await page.waitForSelector('.mg-viewer-text');
  said((await name()) === 'route.txt' && /paint check/.test((await page.locator('.mg-viewer-text').textContent()) ?? ''), 'a file attached in the composer opens in the viewer before it is sent');
  await page.keyboard.press('Escape');

  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} finally {
  await browser.close();
}
process.exit(end('attached'));
