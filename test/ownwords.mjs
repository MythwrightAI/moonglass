// Ctrl+A marks the words one is reading, and not the whole page behind them (moonglass-443), each case by the keys alone:
// what is marked and what the clipboard holds after Ctrl+C are the words that were there, and what was open still is. A
// menu's words (opened by Enter on a page and from a dialog), a block of code, a table and what a block of code printed, a
// text file opened large, a document with comments and one written beside how it reads, a dialog, an app's own pane,
// and in the messaging template the line at the top of a conversation and a document opened. A box, a table of rows, a
// list that chooses, the image template and nothing in particular are as before, and an app's own Ctrl+A comes after
// the part that has the keyboard.
//
//   node test/ownwords.mjs [address]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { launch, reporter, viewOpened, waitForBadge } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';

const address = await ownPage();
const { said, end } = reporter();
const browser = await launch();
const errors = [];
const NOTHING = 'nothing copied';

async function opened(path, viewport = { width: 1200, height: 800 }) {
  const context = await browser.newContext({ viewport, colorScheme: 'dark', reducedMotion: 'reduce' });
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const page = await context.newPage();
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}${path}`);
  return page;
}

const flat = (words) => words.replace(/\s+/g, ' ').trim();

/** Ctrl+A and Ctrl+C where the keyboard is: what is marked, what was copied, and whether the keyboard stayed. */
async function mark(page) {
  await page.evaluate(async (nothing) => {
    getSelection().removeAllRanges();
    await navigator.clipboard.writeText(nothing);
    window.hadKeys = document.activeElement;
  }, NOTHING);
  await page.keyboard.press('Control+a');
  const marked = await page.evaluate(() => getSelection().toString());
  await page.keyboard.press('Control+c');
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  const kept = await page.evaluate(() => document.activeElement === window.hadKeys);
  return { marked: flat(marked), copied: flat(copied), kept };
}

/** Says whether what Ctrl+A marked and Ctrl+C copied is `words` and no more, the keyboard where it was. */
async function marks(page, words, what) {
  const got = await mark(page);
  const want = flat(words);
  said(got.copied === want && got.kept, `${what} (copied ${JSON.stringify(got.copied.slice(0, 140))}${got.kept ? '' : ', and the keyboard moved'})`);
}

/** Says that the whole page was marked, as it is where nothing has words of its own. */
async function page_(page, what) {
  const got = await mark(page);
  said(got.marked.length > 200, `${what} (${got.marked.length} letters marked)`);
}

/** Tab until the keyboard is on `selector`. */
async function tabTo(page, selector) {
  for (let i = 0; i < 60; i++) {
    if (await page.evaluate((selector) => document.activeElement?.matches(selector), selector)) return true;
    await page.keyboard.press('Tab');
  }
  said(false, `Tab reaches ${selector}`);
  return false;
}

const settled = (page) => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
const there = async (page, selector) => (await page.locator(selector).count()) > 0;

const WHY = 'It was refused because the run is not yet over.';
const NOTE = 'A car is on the line: wait until it is through.';
const CODE = 'const total = 40;\nconsole.log(total);';
const TEXT = 'First line of the file.\nSecond line of the file.';

try {
  const page = await opened('/?still&tier=full');
  await waitForBadge(page, '.line-badge');
  await page.evaluate(
    ({ WHY, NOTE, CODE, TEXT }) => {
      const { preact, jsx, kit } = window.moonglassParts;
      const { app } = window.moonglassDemo;
      const cover = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'ownwords' }));
      cover.style.cssText = 'position:fixed;inset:0;z-index:60;overflow:auto;padding:24px;background:var(--mg-panel-solid);color:var(--mg-text)';
      const note = (label) => ({ id: 'why', kind: 'heading', note: true, label });
      app.menus.add({ id: 'check.words', title: 'Why', toRead: true, items: () => [note(WHY)] });
      app.menus.add({ id: 'check.lines', title: 'Line', items: () => [{ id: 'rename', label: 'Rename', run: () => {} }, { id: 'line', kind: 'separator' }, note(NOTE)] });
      app.menus.add({ id: 'check.bare', title: 'Bare', items: () => [{ id: 'rename', label: 'Rename', run: () => {} }] });
      window.ran = 0;
      const h = (type, props, ...children) => jsx.jsx(type, { ...props, children: children.length > 1 ? children : children[0] });
      const opens = (id, menu) => h('button', { type: 'button', id, class: 'mg-control mg-button', onClick: (event) => app.menus.show(menu, event.currentTarget.getBoundingClientRect(), undefined, true) }, id);
      const comments = { threads: () => [{ id: 't', anchor: { start: 0, end: 3, quote: 'The' }, said: [{ id: 's', who: 'Ivo', text: 'A comment beside it.' }], resolved: false }], start: () => ({ ok: true }), reply: () => ({ ok: true }), resolve: () => ({ ok: true }) };
      const file = { name: 'notes.txt', type: 'text/plain', file: new Blob([TEXT], { type: 'text/plain' }) };
      const picture = { name: 'square.svg', type: 'image/svg+xml', url: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="4" height="4"/>' };
      const people = [];
      const PARTS = {
        menus: () => [opens('words', 'check.words'), opens('lines', 'check.lines'), opens('bare', 'check.bare')],
        prose: () => h(kit.Prose, { source: `Before it.\n\n\`\`\`js\n${CODE}\n\`\`\`\n\n| Name | Plot |\n| --- | --- |\n| Ivo | 4 |\n\nAfter it.` }),
        run: () => h(kit.CodeRun, { onRun: () => ({ refused: 'no' }), last: { outcome: { exit: 1, ms: 4, output: 'Frame 4\nPaint 7', errors: 'No lights are wired.', walled: true } } }),
        page: () => h(kit.CommentedProse, { source: comments, label: 'Beds', me: 'Sol', people }, h(kit.Prose, { source: 'The kale is by the gate.\n\nThe net stays on.' })),
        under: () => h(kit.CommentedProse, { source: comments, label: 'Beds', me: 'Sol', people, layout: 'under' }, h(kit.Prose, { source: 'The kale is by the gate.\n\nThe net stays on.' })),
        text: () => h(kit.CommentedText, { source: comments, label: 'Note', me: 'Sol', people, text: 'The beans are along the fence.' }),
        written: () => h(kit.MarkdownEditor, { label: 'Plan', value: 'Water on **Tuesday**.', onChange: () => {}, view: 'both' }),
        own: () => h('div', { id: 'own', tabIndex: 0, onKeyDown: (event) => kit.markOwnWords(event, event.currentTarget) }, h('p', null, 'An app’s own pane.'), h('button', { type: 'button' }, 'Press')),
        box: () => h('textarea', { id: 'box', 'aria-label': 'Box', defaultValue: 'Words in a box.' }),
        dialog: () =>
          h(kit.Dialog, { open: true, onClose: () => {}, label: 'Remove the workshop', footer: h('button', { type: 'button', class: 'mg-control mg-button' }, 'Keep it') },
            h('p', null, 'It has two runs.'),
            h('label', null, h('input', { type: 'checkbox', id: 'tick' }), ' And its history.'),
            h('input', { id: 'named', 'aria-label': 'Name', value: 'Paint shop' }),
            opens('inside', 'check.words')),
        sheet: () => h(kit.Dialog, { open: true, onClose: () => {}, label: 'Why', look: 'plain' }, h('p', null, WHY)),
        layered: () => h(kit.Dialog, { open: true, onClose: () => {}, label: 'The page' }, h(kit.CommentedProse, { source: comments, label: 'Beds', me: 'Sol', people }, h(kit.Prose, { source: `Before it.\n\n\`\`\`js\n${CODE}\n\`\`\`` }))),
        file: () => h(kit.Viewer, { items: [file], at: 0, open: true, onAt: () => {}, onClose: () => {} }),
        picture: () => h(kit.Viewer, { items: [picture], at: 0, open: true, onAt: () => {}, onClose: () => {} }),
      };
      window.show = (name) => {
        app.menus.hide();
        preact.render(null, cover);
        if (!name) return;
        preact.render(h('div', { style: { display: 'grid', gap: '12px', width: '700px' } }, h('button', { type: 'button', id: 'start' }, 'Start'), ...[PARTS[name]()].flat()), cover);
      };
    },
    { WHY, NOTE, CODE, TEXT },
  );
  const show = async (name, wait) => {
    await page.evaluate((name) => window.show(name), name);
    await page.waitForSelector(wait);
    await settled(page);
    // A dialog or the viewer has taken the keyboard itself.
    if (!(await there(page, '[aria-modal="true"]'))) await page.locator('#start').focus();
  };
  const menu = '.mg-menu:not([data-presence="leaving"])';
  const choose = async (id) => {
    await tabTo(page, `#${id}`);
    await page.keyboard.press('Enter');
    await page.waitForSelector(menu);
    await settled(page);
  };

  // A menu.
  await show('menus', '#words');
  await choose('words');
  await marks(page, WHY, 'a menu that has words to read: those words');
  said(await there(page, menu), 'and the menu stays open');
  await page.keyboard.press('Escape');
  await choose('lines');
  await marks(page, NOTE, 'a menu with lines to choose and a note: the note');
  await page.keyboard.press('Escape');
  await choose('bare');
  const bare = await mark(page);
  said(bare.marked === '' && bare.copied === NOTHING && (await there(page, menu)), `a menu with nothing to mark: nothing is marked, the page neither, and it stays (${bare.marked.length} letters)`);
  await page.keyboard.press('Escape');

  // A text.
  await show('prose', '#ownwords pre');
  await tabTo(page, '#ownwords pre');
  await marks(page, CODE, 'a block of code in a text: that block');
  await tabTo(page, '.mg-prose-table');
  await marks(page, 'Name Plot Ivo 4', 'a table in a text: that table');
  await show('run', '.mg-code-run-output');
  await tabTo(page, '.mg-code-run-output');
  await marks(page, 'Frame 4 Paint 7', 'what a block of code printed');
  await tabTo(page, '.mg-code-run-errors');
  await marks(page, 'No lights are wired.', 'and its errors');

  // A document.
  await show('page', '.mg-commented-page');
  await tabTo(page, '.mg-commented-page');
  await marks(page, 'The kale is by the gate. The net stays on.', 'a document with comments: the document');
  await show('under', '.mg-commented-folded');
  await tabTo(page, '.mg-commented-page');
  await marks(page, 'The kale is by the gate. The net stays on.', 'a document with a comment folded under its words: the document alone');
  await tabTo(page, '.mg-commented-folded');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.mg-commented-opened .mg-thread-reply');
  await settled(page);
  await page.locator('#start').focus();
  await tabTo(page, '.mg-commented-page');
  await marks(page, 'The kale is by the gate. The net stays on.', 'and with that comment open: the document alone');
  await tabTo(page, '.mg-commented-opened .mg-thread-quiet');
  const comment = await mark(page);
  said(comment.copied.startsWith('Ivo A comment beside it.') && !/gate|net stays|Resolve/.test(comment.copied) && comment.kept, `the keyboard in the comment: that comment (${JSON.stringify(comment.copied)})`);
  // By the pointer its words are chosen as ever, though the document was marked before.
  await page.locator('#start').focus();
  await tabTo(page, '.mg-commented-page');
  await mark(page);
  await page.locator('.mg-commented-opened .mg-said-text').click({ clickCount: 3 });
  const byPointer = await page.evaluate(() => getSelection().toString());
  said(flat(byPointer) === 'A comment beside it.', `and after the document was marked, the pointer still chooses the comment’s words (${JSON.stringify(flat(byPointer))})`);
  await show('text', '.mg-commented-text');
  await tabTo(page, '.mg-commented-text');
  await marks(page, 'The beans are along the fence.', 'a text with comments: the text');
  await show('written', '.mg-mdedit-read');
  await tabTo(page, '.mg-mdedit-read');
  await marks(page, 'Water on Tuesday.', 'a document written beside how it reads: how it reads');
  await show('own', '#own');
  await tabTo(page, '#own');
  await marks(page, 'An app’s own pane.', 'a pane of an app’s own that hands the press on, its button’s word left out');

  // A dialog.
  await show('dialog', '.mg-dialog');
  await settled(page);
  // The title, the words, and what stands written in its box.
  const DIALOG = 'Remove the workshop It has two runs. And its history. Paint shop';
  await tabTo(page, '.mg-dialog-close');
  await marks(page, DIALOG, 'a button in a dialog: what the dialog says, and no button’s words');
  await tabTo(page, '#tick');
  await marks(page, DIALOG, 'a box to tick in a dialog: what the dialog says');
  await tabTo(page, '#named');
  const named = await mark(page);
  said(named.copied === 'Paint shop', `a box to write in, in a dialog: its own words (${JSON.stringify(named.copied)})`);
  await choose('inside');
  await marks(page, WHY, 'a menu opened from a dialog: the menu’s words');
  said((await there(page, menu)) && (await there(page, '.mg-dialog')), 'and both stay open');
  await page.keyboard.press('Escape');
  await show('sheet', '.mg-dialog');
  await page.waitForFunction(() => document.activeElement?.matches('.mg-dialog'));
  await marks(page, `Why ${WHY}`, 'the keyboard on a dialog’s sheet: what it says');
  await show('layered', '.mg-dialog pre');
  await tabTo(page, '.mg-dialog pre');
  await marks(page, CODE, 'a block of code in a document in a dialog: the code alone');
  await tabTo(page, '.mg-dialog .mg-commented-page');
  await marks(page, `Before it. ${CODE}`, 'and the document in the dialog: the document');

  // What is opened large.
  await show('file', '.mg-viewer-text');
  await page.waitForFunction(() => document.activeElement?.matches('.mg-viewer'));
  await marks(page, TEXT, 'a text file opened large: its text, as it opens');
  await tabTo(page, '.mg-viewer-text');
  await marks(page, TEXT, 'and with the keyboard on the text');
  await show('picture', '.mg-viewer');
  await page.waitForFunction(() => document.activeElement?.matches('.mg-viewer'));
  await marks(page, 'square.svg 1 of 1', 'a picture opened large: what is said of it, no button’s words');

  // A box, and nothing in particular.
  await show('box', '#box');
  await tabTo(page, '#box');
  const box = await mark(page);
  said(box.copied === 'Words in a box.', `a box to write in: its own words, as before (${JSON.stringify(box.copied)})`);
  await page.evaluate(() => (window.show(null), document.activeElement?.blur()));
  await page_(page, 'nothing in particular: the page, as before');

  // An app’s own Ctrl+A.
  await page.evaluate(() => {
    const { app } = window.moonglassDemo;
    app.commands.add({ id: 'check.all', name: 'Check: all', paletteOnly: true, run: () => void (window.ran += 1) });
    app.keymaps.add({ id: 'check.keys', bindings: [{ keys: 'mod+a', command: 'check.all', context: 'anywhere', layer: 'own' }] });
  });
  await show('prose', '#ownwords pre');
  await tabTo(page, '#ownwords pre');
  await marks(page, CODE, 'with an app’s own Ctrl+A everywhere, the block with the keyboard comes first');
  const beside = await page.evaluate(() => window.ran);
  await page.locator('#start').focus();
  await page.keyboard.press('Control+a');
  const after = await page.evaluate(() => window.ran);
  said(beside === 0 && after === 1, `and elsewhere the app’s is as before (${beside}, then ${after})`);

  // A table of rows, and a list that chooses several.
  const table = await opened('/?still&tier=full');
  await waitForBadge(table, '.line-badge');
  await table.click('[data-group="main"] .mg-tab[role="tab"]:has-text("Orders")');
  await table.waitForSelector('.mg-views-table .mg-row');
  await viewOpened(table);
  await table.locator('.mg-views-table .mg-table').focus();
  const rows = await mark(table);
  const chosen = await table.locator('.mg-bulk-said').textContent().catch(() => '');
  said(rows.marked === '' && chosen === '2,400 orders chosen', `a table of rows chooses every row, as before (${chosen})`);
  await table.evaluate(() => window.moonglassDemo.app.openView('lessons'));
  await table.waitForSelector('.mg-view:not([hidden]) .mg-outline-tree[aria-multiselectable="true"]');
  await viewOpened(table);
  await table.locator('.mg-view:not([hidden]) .mg-outline-tree [tabindex="0"]').first().focus();
  const lines = await mark(table);
  const count = await table.locator('.mg-view:not([hidden]) .mg-outline-line[aria-selected="true"]').count();
  said(lines.marked === '' && count === 10, `a list that chooses several chooses its lines, as before (${count})`);

  // The image template’s own Ctrl+A.
  const image = await opened('/templates/?keep=0&t=image-editor');
  await image.waitForSelector('.tpl');
  await settled(image);
  await image.evaluate(() => {
    const command = window.moonglassTemplate.app.commands.get('image.select.all');
    const run = command.run;
    window.all = 0;
    command.run = () => ((window.all += 1), run());
    document.activeElement?.blur();
  });
  const layers = await mark(image);
  const all = await image.evaluate(() => window.all);
  said(layers.marked === '' && all === 1, `the image template selects its whole image, as before (${all})`);

  // The messaging template: the line at the top of a conversation, and a document opened.
  const narrow = await opened('/examples/messaging/?now=2026-12-30%2010:00&about#/in/plots', { width: 900, height: 700 });
  await narrow.waitForSelector('.msg-room:not([hidden]) button.msg-about');
  await viewOpened(narrow);
  const line = '.msg-room:not([hidden]) button.msg-about';
  const words = await narrow.locator(line).textContent();
  await narrow.locator(line).focus();
  await page_(narrow, 'the line at the top of a conversation, closed: the page, as before');
  await narrow.keyboard.press('Enter');
  await narrow.waitForSelector('.msg-about-said');
  await settled(narrow);
  const name = await narrow.locator('.msg-about-name').textContent().catch(() => '');
  await marks(narrow, `${name} ${words}`, 'opened to be read whole: the whole of that line');
  said(await there(narrow, '.msg-about-whole'), 'and it stays open');

  const made = await opened('/examples/messaging/?now=2026-12-30%2010:00#/thing/beds');
  await made.waitForSelector('[data-made="document"] .msg-opened-body .mg-prose');
  await made.waitForFunction(() => document.activeElement?.matches('.msg-opened-body'));
  const document_ = await mark(made);
  said(document_.copied.startsWith('Beds Kale by the gate') && document_.copied.includes('The net stays on until April.') && !document_.copied.includes('Watering') && !document_.copied.includes('plots') && document_.kept, `a document opened beside a conversation: that document (${JSON.stringify(document_.copied.slice(0, 140))})`);

  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('ownwords'));
