// The leaving question in the app's words (gap 136), on the demo's Dealers in its grid iron look with the app's words
// turned on from the palette: asked as Mythwright asks, in a plain dialog 420 px wide with no bar, "SO-… has changes
// that are not saved" over "Leaving it without saving loses them." in the muted ink, Stay, Discard them and Save and go
// (the last the primary, with the keyboard); closing the tab asks "Closing it without saving loses them." with Keep it
// open and Save and close; each answered as before. Turned off, the kit's own words again. Its shot `leaving-plain`.
//
//   node test/leaving.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('leaving', said);
const browser = await launch();
const near = (a, b, by = 0.5) => Math.abs(a - b) <= by;
const shown = '.mg-leaving[data-presence="shown"], .mg-leaving:not([data-presence])';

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
  await palette("Leaving: ask in the app's words");
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Alt+r');
  await page.waitForSelector('.demo-places-line');
  await page.click('.demo-places-line:has-text("Oslo Motors")');
  await page.waitForSelector('.mg-crumbs');
  const line = page.locator('.mg-view:not([hidden]) .demo-places-line').nth(2);
  const order = (await line.locator('span').first().textContent()).trim();
  await line.click();
  await page.waitForSelector('.demo-places-notes');
  await page.fill('.demo-places-notes', 'Ring the dealer before it ships.');
  await page.click('.mg-crumb:has-text("Oslo Motors")');
  await page.waitForSelector(shown);

  const read = () =>
    page.evaluate(() => {
      const box = (one) => {
        if (!one) return null;
        const b = one.getBoundingClientRect();
        const s = getComputedStyle(one);
        return { width: b.width, height: b.height, colour: s.color, text: one.textContent.trim() };
      };
      const ink = (value) => {
        const probe = document.createElement('span');
        probe.style.color = value;
        document.body.append(probe);
        const said = getComputedStyle(probe).color;
        probe.remove();
        return said;
      };
      const dialog = document.querySelector('.mg-leaving');
      return {
        dim: ink('var(--mg-dim)'),
        dialog: box(dialog),
        bar: Boolean(dialog.querySelector('.mg-dialog-head')),
        title: box(dialog.querySelector('.mg-dialog-title')),
        said: box(dialog.querySelector('.mg-leaving-said')),
        buttons: [...dialog.querySelectorAll('[data-answer]')].map((one) => one.textContent.trim()),
        primary: dialog.querySelector('[data-answer="save"]')?.classList.contains('primary'),
        focus: document.activeElement?.dataset.answer ?? null,
      };
    });
  let at = await read();
  said(near(at.dialog.width, 420) && !at.bar, `asked in a plain dialog ${at.dialog.width} px wide with no bar`);
  said(at.title.text === `${order} has changes that are not saved` && at.said.text === 'Leaving it without saving loses them.' && at.said.colour === at.dim, `in the app's words: "${at.title.text}" over "${at.said.text}" in the muted ink`);
  said(at.buttons.join(', ') === 'Stay, Discard them, Save and go' && at.primary && at.focus === 'save', `its answers ${at.buttons.join(', ')}, Save the primary with the keyboard`);
  await page.mouse.move(1590, 990);
  await pictures.look(page, 'leaving-plain', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });
  await page.click('.mg-leaving [data-answer="stay"]');
  await page.waitForSelector('.mg-leaving', { state: 'detached', timeout: 5000 });
  said((await page.locator('.demo-places-notes').inputValue()) === 'Ring the dealer before it ships.', 'Stay stays with the notes as written');

  // Closing the tab asks in the words for closing.
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Alt+w');
  await page.waitForSelector(shown);
  at = await read();
  said(at.said.text === 'Closing it without saving loses them.' && at.buttons.join(', ') === 'Keep it open, Discard them, Save and close', `closing the tab asks "${at.said.text}" (${at.buttons.join(', ')})`);
  await page.keyboard.press('Escape');
  await page.waitForSelector('.mg-leaving', { state: 'detached', timeout: 5000 });
  said(await page.locator('.demo-places-notes').isVisible(), 'Esc keeps it open');

  // Turned off, the kit's own words.
  await palette("Leaving: ask in the app's words");
  await page.evaluate(() => document.activeElement?.blur());
  await page.click('.mg-crumb:has-text("Oslo Motors")');
  await page.waitForSelector(shown);
  at = await read();
  said(at.bar && at.title.text === 'Unsaved changes' && at.buttons.join(', ') === 'Stay, Discard them, Save and go', `turned off, the kit's own question (${at.title.text})`);
  await page.click('.mg-leaving [data-answer="discard"]');
  await page.waitForSelector('.mg-leaving', { state: 'detached', timeout: 5000 });
  said(true, 'Discard them goes on');
  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('leaving'));
