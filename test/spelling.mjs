// No red lines under words (moonglass-220): in every view of the demo, the starter and every template, nothing that takes words
// asks the browser to check its spelling, and a box opened in them (a cell begun, a search, the palette) neither; so a part
// added later is in it by itself. An app that asks has it: a composer, a reply's box, a field and the writer each with
// `spellcheck`. What is read is what the browser would go by, the element's own `spellcheck`.
//
//   node test/spelling.mjs [address]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { launch, reporter, viewOpened } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';

const address = await ownPage();
const { said, end } = reporter();
const browser = await launch();

/** Every box on the page that takes words, and those the browser would check. */
const boxes = (page, within = 'body') =>
  page.evaluate((within) => {
    const words = new Set(['text', 'search', 'email', 'url', 'tel', 'password']);
    const all = [...document.querySelectorAll(`${within} :is(input, textarea, [contenteditable])`)].filter((one) => (one instanceof HTMLInputElement ? words.has(one.type) : one instanceof HTMLTextAreaElement || one.isContentEditable));
    return { count: all.length, checked: all.filter((one) => one.spellcheck).map((one) => `${one.localName}.${one.className} "${one.getAttribute('aria-label') ?? one.getAttribute('placeholder') ?? ''}"`) };
  }, within);

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const found = new Map();
  let seen = 0;
  const look = async (where) => {
    const { count, checked } = await boxes(page);
    seen += count;
    for (const one of checked) if (!found.has(one)) found.set(one, where);
  };
  await page.goto(`${address}/?still&tier=full`);
  await page.waitForFunction(() => window.moonglassDemo?.app);
  const views = await page.evaluate(() => window.moonglassDemo.app.views.list().map((one) => one.id));
  for (const id of views) {
    await page.evaluate((id) => window.moonglassDemo.app.openView(id), id);
    await viewOpened(page);
    await look(id);
  }
  // What opens over a page: the palette, and a cell begun.
  await page.keyboard.press('Control+k');
  await page.waitForSelector('.mg-palette-field');
  await look('the palette');
  await page.keyboard.press('Escape');
  await page.waitForSelector('.mg-palette:not([data-presence="leaving"])', { state: 'detached' });
  await page.evaluate(() => window.moonglassDemo.app.openView('inspections'));
  await page.waitForSelector('.mg-view:not([hidden]) .mg-table[data-look="grid"] .mg-row');
  await viewOpened(page);
  await page.locator('.mg-view:not([hidden]) .mg-table[data-look="grid"] .mg-row [role="gridcell"]').first().dblclick();
  await page.waitForSelector('.mg-cell-input');
  await look('a cell begun');
  for (const path of ['/starter/', '/templates/', ...['video-editor', 'image-editor', 'spreadsheet', 'content-editor', 'simulation', 'messaging', 'messaging&options=%7B%22first%22%3Afalse%2C%22pace%22%3A0%7D'].map((id) => `/templates/?t=${id}&keep=0`)]) {
    await page.goto(`${address}${path}`);
    await page.waitForFunction(() => document.body.innerText.trim().length > 10);
    await viewOpened(page);
    await look(path);
  }
  said(views.length > 100 && seen > 100 && found.size === 0, `in ${views.length} views, the starter and the templates, ${seen} boxes take words and the browser checks the spelling of none${found.size ? `: but of ${[...found].map(([one, where]) => `${where}: ${one}`).join('; ')}` : ''}`);

  // An app that asks for it has it, and only where it asks.
  await page.goto(`${address}/?still&tier=full`);
  await page.waitForFunction(() => window.moonglassParts && window.moonglassDemo?.app);
  const asked = await page.evaluate(async () => {
    const { preact, jsx, kit } = window.moonglassParts;
    const h = jsx.jsx;
    const box = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'check-spelling' }));
    const draw = (spellcheck) =>
      preact.render(
        h('div', {
          children: [
            h(kit.Composer, { onSend: () => {}, spellcheck }),
            h(kit.Replies, { replies: [], onReply: () => {}, spellcheck }),
            h(kit.TextBox, { value: '', onInput: () => {}, spellcheck }),
            h(kit.TitleField, { value: 'A title', label: 'Title', onDone: () => {}, spellcheck }),
            h(kit.MarkdownEditor, { label: 'Notes', value: '', onChange: () => {}, spellcheck }),
            h(kit.Field, { label: 'Own', children: h('input', { class: 'mg-input', ...(spellcheck === undefined ? {} : { spellcheck }) }) }),
          ],
        }),
        box,
      );
    // Those that take words: a composer's hidden box for files says the browser's own, and takes none.
    const read = () => [...box.querySelectorAll('input:not([type="file"]), textarea')].map((one) => one.spellcheck);
    const out = {};
    for (const [name, say] of [['unsaid', undefined], ['on', true], ['off', false]]) {
      draw(say);
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      out[name] = read();
    }
    preact.render(null, box);
    box.remove();
    return out;
  });
  said(asked.unsaid.length === 6 && asked.unsaid.every((one) => !one) && asked.on.every(Boolean) && asked.off.every((one) => !one), `a composer, a reply's box, a field, a title, the writer and an app's own box in a field: unsaid ${asked.unsaid.join(', ')}; asked for ${asked.on.join(', ')}`);
  said(errors.length === 0, `no errors on the pages${errors.length ? `: ${errors.join('; ')}` : ''}`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}
process.exit(end('spelling'));
