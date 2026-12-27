// The palette's recently used commands and the search of everything (decision 0043), on the demo: a command run
// from the palette comes first next time, under Recently used, and first among equal fits; Ctrl+Shift+F searches the
// orders and the parts, a filter offered as its key is typed and its values after the colon, taken with Tab and shown
// as a chip, a filter that cannot be said in a sentence, what is found grouped by searcher and opened with Enter. Its
// shot is held to a baseline. A view opened by a command never takes the keyboard from a palette opened before its
// frame came (decision 0056).
//
//   node test/search.mjs [address] [--shots] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('search', said);
const browser = await launch();

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  const options = () => page.evaluate(() => [...document.querySelectorAll('.mg-palette:not([data-presence="leaving"]) .mg-palette-list li')].map((one) => (one.getAttribute('role') === 'presentation' ? `[${one.textContent}]` : one.querySelector('span')?.textContent)));
  const toast = () => page.evaluate(() => [...document.querySelectorAll('.mg-toast-text')].map((one) => one.textContent).at(-1) ?? null);

  // The same words can name two different actions.
  await page.evaluate(() => {
    const button = document.createElement('button');
    button.id = 'origin';
    document.body.append(button);
    button.focus();
    for (const id of ['sample.one', 'sample.two']) {
      window.moonglassDemo.app.commands.add({ id, name: 'Draw', run: () => { button.textContent = id; } });
    }
  });
  await page.keyboard.press('Control+k');
  await page.waitForSelector('.mg-palette-field:focus');
  const zoom = page.locator('[id="cmd-nav.zoom-out"]');
  const heard = await zoom.ariaSnapshot();
  said(await zoom.locator('.mg-keycap').count() === 3 && /Ctrl - or -/.test(heard), `alternative shortcuts are seen and heard separately (${heard.split('\n')[0]})`);
  said((await page.locator('.mg-overlay-foot').allTextContents()).join('') === 'Find by name or ID↵runEscclose', 'the palette explains how to find, run and close');
  await page.keyboard.press('Escape');
  await page.waitForSelector('.mg-palette', { state: 'detached' });
  said(await page.locator('#origin:focus').count() === 1, 'Escape returns focus to the opener');
  await page.keyboard.press('Control+k');
  await page.waitForSelector('.mg-palette-field:focus');
  await page.keyboard.type('sample.two');
  const selected = await page.locator('.mg-palette-list [aria-selected=true] .mg-palette-id').allTextContents();
  said((await options()).join() === 'Draw' && selected.join() === 'sample.two', 'a command is found by its ID alone');
  const composing = await page.locator('.mg-palette-field').evaluate((input) => ['ArrowDown', 'Escape', 'Enter'].every((key) => input.dispatchEvent(new KeyboardEvent('keydown', { key, isComposing: true, bubbles: true, cancelable: true }))));
  said(composing && await page.locator('.mg-palette-field:focus').count() === 1, 'Enter, Esc and the arrows while composing leave the palette as it is');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.getElementById('origin').textContent === 'sample.two', null, { timeout: 3000 });
  said(await page.locator('#origin:focus').count() === 1, 'Enter runs the matching command and returns focus');
  await page.reload();
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());

  // A command run from the palette comes first next time, and first among equal fits.
  await page.keyboard.press('Control+k');
  await page.waitForSelector('.mg-palette-field');
  const first = (await options())[0];
  await page.keyboard.type('view: board');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Control+k');
  await page.waitForSelector('.mg-palette-field');
  const next = await options();
  await page.keyboard.type('open view');
  await page.waitForTimeout(100);
  const fitted = await options();
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  said(!String(first).startsWith('[') && next[0] === '[Recently used]' && next[1] === 'Open view: Board' && next[2] === '[Every command]' && fitted[0] === 'Open view: Board', `a command run from the palette comes first next time (${next.slice(0, 3).join(' ')}), and first among equal fits`);

  // The search of everything: a filter offered as its key is typed, and its values; taken with Tab, shown as a chip.
  await page.keyboard.press('Control+Shift+f');
  await page.waitForSelector('.mg-search-all .mg-palette-field');
  await page.keyboard.type('ki');
  const keyOffer = await page.locator('.mg-search-offers li').allTextContents();
  await page.keyboard.press('Tab');
  await page.keyboard.type('p');
  const valueOffer = await page.locator('.mg-search-offers li').allTextContents();
  await page.keyboard.press('Tab');
  await page.keyboard.type('gear');
  await page.waitForTimeout(200);
  const chip = await page.locator('.mg-search-chip').allTextContents();
  const typed = await page.locator('.mg-search-all .mg-palette-field').inputValue();
  const found = await options();
  said(keyOffer.join(',') === 'kind: Kind' && valueOffer.join(',') === 'part' && typed === 'kind:part gear' && chip.join(',') === 'Kind: part' && found[0] === '[Parts · 1]' && found[1] === 'Gearbox', `a filter offered and taken with Tab (${typed}), a chip for it, the parts found (${found.join(' ')})`);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  said(/^Gearbox: \d+ held$/.test((await toast()) ?? ''), `Enter opens what was found (${await toast()})`);

  // The orders, by a state and a word; a filter that cannot be is said.
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Control+Shift+f');
  await page.waitForSelector('.mg-search-all .mg-palette-field');
  await page.keyboard.type('state:shipped lyon after:monday');
  await page.waitForTimeout(250);
  const orders = await page.evaluate(() => [...document.querySelectorAll('.mg-search-all .mg-search-said')].map((one) => one.textContent));
  const problem = await page.locator('.mg-search-problem').textContent();
  const heading = (await options())[0];
  await pictures.look(page, 'search-found', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });
  said(/^\[Orders · \d+\]$/.test(heading) && orders.length > 0 && orders.every((one) => /^Shipped, due .*, Lyon$/.test(one)) && /Due after: "monday" is not a date/.test(problem ?? ''), `orders found by a state and a word (${heading}); a filter that cannot be is said (${problem})`);
  await page.keyboard.press('Escape');
  const closed = await page.waitForSelector('.mg-search-all', { state: 'detached', timeout: 3000 }).then(() => true, () => false);
  said(closed, 'Esc closes the search');

  // A view opened by a command is given the keyboard in its next frame, but not once a palette has opened meanwhile
  // (decision 0056): on a page drawing slowly, that frame came after the palette did, and the keys typed went to the view.
  const kept = await page.evaluate(async () => {
    const app = window.moonglassDemo.app;
    document.activeElement?.blur();
    app.openView('board');
    app.run('palette.open');
    for (let i = 0; i < 4; i += 1) await new Promise((done) => requestAnimationFrame(done));
    return document.activeElement?.className ?? 'nothing';
  });
  await page.keyboard.press('Escape');
  await page.waitForSelector('.mg-palette:not([data-presence="leaving"])', { state: 'detached', timeout: 3000 }).catch(() => {});
  said(kept === 'mg-palette-field', `a view opened just before the palette leaves the keyboard in the palette (${kept})`);

  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  await page.goto(`${address}/starter/`);
  await page.waitForSelector('.mg-topbar');
  await page.keyboard.press('Control+k');
  await page.waitForSelector('.mg-palette-field:focus');
  const plain = await page.locator('.mg-palette-list li > kbd').allTextContents();
  said(plain.includes('Alt+1') && await page.locator('.mg-palette-id, .mg-overlay-foot, .mg-palette .mg-keychoices').count() === 0, 'the starter keeps plain shortcuts and the original list');
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} finally {
  await browser.close();
}
process.exit(end('search'));
