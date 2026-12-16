// Files with a comment, and a thread opened by its id (moonglass-148). On the demo's Spec with a bar, whose source takes
// files: a picture pasted into a reply is drawn with it and then in the thread, and a comment may be a file alone; a press
// in the app's own list opens a thread on the page, its words lit, it and they in view, the keyboard in its reply, though
// it is resolved; an id there is none of answers false. On the plain Spec, whose source takes none: no file is offered,
// and one pasted or dropped is refused in a sentence with the words kept.
//
//   node test/commentfiles.mjs [address]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { launch, reporter, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const browser = await launch();
const bar = '.demo-spec-bar';
const until = async (page, check, ms = 5000) => {
  for (const ending = Date.now() + ms; Date.now() < ending; await page.waitForTimeout(40)) if (await check()) return true;
  return check();
};
/** A file put in what has the keyboard, by a paste or a drop. */
const give = (page, how, name, type) =>
  page.evaluate(
    async ([how, name, type]) => {
      const canvas = Object.assign(document.createElement('canvas'), { width: 40, height: 30 });
      canvas.getContext('2d').fillRect(0, 0, 40, 30);
      const bytes = type === 'image/png' ? await new Promise((done) => canvas.toBlob(done)) : new Blob(['a,b']);
      const data = new DataTransfer();
      data.items.add(new File([bytes], name, { type }));
      const at = document.activeElement;
      at.dispatchEvent(how === 'paste' ? new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }) : new DragEvent('drop', { dataTransfer: data, bubbles: true, cancelable: true }));
    },
    [how, name, type],
  );

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 620 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => window.moonglassDemo.app.openView('specbar'));
  await page.waitForSelector(`${bar} [data-thread="p1"]`);
  await viewOpened(page, { letGo: true });

  const look = (id) =>
    page.evaluate(
      ([bar, id]) => {
        const card = document.querySelector(`${bar} [data-thread-id="${id}"]`);
        const field = card?.querySelector('textarea');
        const view = document.querySelector(bar).closest('.mg-view').getBoundingClientRect();
        const box = card?.getBoundingClientRect();
        return { open: card?.classList.contains('mg-thread-chosen') ?? false, focus: Boolean(field) && document.activeElement === field, seen: Boolean(box) && box.top < view.bottom && box.bottom > view.top, lit: [...(CSS.highlights.get('mg-commented-open') ?? [])].map(String).join() };
      },
      [bar, id],
    );
  await page.click(`${bar} [data-opens="p3"]`);
  // It glides into view.
  await until(page, async () => { const now = await look('p3'); return now.focus && now.seen; });
  const opened = await look('p3');
  said(opened.open && opened.focus && opened.seen && opened.lit === 'sends a car back to the paint line', `a press in the app's list opens the thread: its words lit, it in view, the keyboard in its reply (${JSON.stringify(opened)})`);

  await page.keyboard.type('It looks like this');
  await give(page, 'paste', 'panel.png', 'image/png');
  const chip = await until(page, async () => (await page.locator(`${bar} [data-thread="p3"] .mg-thread-reply`).innerText()).includes('panel.png') || (await page.locator(`${bar} [data-thread="p3"] .mg-thread-reply img`).count()) > 0);
  await page.keyboard.press('Enter');
  const drawn = await until(page, async () => (await page.locator(`${bar} [data-thread="p3"] .mg-said`).last().innerText()).includes('It looks like this') && (await page.locator(`${bar} [data-thread="p3"] .mg-said img`).count()) === 1 && (await page.locator(`${bar} [data-thread="p3"] .mg-sending`).count()) === 0);
  said(chip && drawn, 'a picture pasted into a reply goes with it, and is drawn in the thread as itself');
  await page.focus(`${bar} [data-thread="p3"] textarea`);
  await give(page, 'drop', 'counts.csv', 'text/csv');
  await page.keyboard.press('Enter');
  said(await until(page, async () => (await page.locator(`${bar} [data-thread="p3"] .mg-said`).last().innerText()).includes('counts.csv')), 'a file dropped is a comment by itself');

  await page.click(`${bar} [data-thread="p3"] .mg-thread-reply > .mg-thread-quiet`);
  await until(page, async () => (await page.locator(`${bar} [data-thread-id="p3"]`).count()) === 0);
  await page.click(`${bar} [data-opens="p3"]`);
  said(await until(page, async () => (await look('p3')).open), 'a resolved thread is shown again as it is opened');
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);

  // The plain Spec takes no files.
  await page.evaluate(() => window.moonglassDemo.app.openView('spec'));
  await page.waitForSelector('.mg-commented-mark');
  await viewOpened(page, { letGo: true });
  await page.locator('.mg-view:not([hidden]) .mg-commented-mark').first().click();
  const reply = '.mg-view:not([hidden]) .mg-thread-chosen .mg-thread-reply';
  await page.waitForSelector(`${reply} textarea`);
  await page.focus(`${reply} textarea`);
  await page.keyboard.type('See this');
  const offered = await page.locator(`${reply} button[aria-label="Attach"]`).count();
  for (const how of ['paste', 'drop']) {
    await give(page, how, 'panel.png', 'image/png');
    const refused = await until(page, async () => (await page.locator(reply).innerText()).includes('words only'));
    const kept = await page.locator(`${reply} textarea`).inputValue();
    said(offered === 0 && refused && kept === 'See this', `where the source takes none, none is offered and a ${how === 'paste' ? 'pasted' : 'dropped'} one is refused in a sentence, the words kept ("${kept}")`);
    await page.keyboard.press('End');
    await page.keyboard.type(' ');
    await page.keyboard.press('Backspace');
  }
  await page.close();
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}
process.exit(end('commentfiles'));
