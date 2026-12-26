// A document written in Markdown and kept (moonglass-165), on the demo's Shop notes: the words beside how they read, written and
// read anew with the app saying it keeps them; Bold by its keys and taken back by one undo; a list going on by Enter and ended on
// an empty item, a numbered one counting on; a heading from ¶; a task ticked where it is read ticked in the words; Write, Both
// and Read by a press and the arrows; one over the other in a narrow room.
//
//   node test/markdowneditor.mjs [address] [--accept] [--narrow-shot]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('markdowneditor', said);
const browser = await launch();
const VIEW = '[data-view="shop-notes"]';

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, colorScheme: 'dark' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => window.moonglassDemo.app.openView('shop-notes'));
  await page.waitForSelector(`${VIEW} .mg-mdedit textarea`);
  await viewOpened(page, { letGo: true });
  const editor = page.locator(`${VIEW} .mg-mdedit`);
  const words = editor.locator('textarea');
  const read = editor.locator('.mg-mdedit-read');
  const value = () => words.inputValue();
  const keeping = () => editor.locator('.mg-mdedit-said').innerText();
  const count = () => editor.locator('.mg-mdedit-count').innerText().then((one) => Number.parseInt(one, 10));
  /** Puts the caret at the end of the line that begins with `begins`. */
  const caretAfter = (begins) =>
    words.evaluate((box, begins) => {
      const from = box.value.indexOf(begins);
      const at = box.value.indexOf('\n', from);
      box.focus();
      box.setSelectionRange(at < 0 ? box.value.length : at, at < 0 ? box.value.length : at);
    }, begins);

  const [left, right] = [await words.boundingBox(), await read.boundingBox()];
  said(right.x >= left.x + left.width - 1 && Math.abs(right.y - left.y) < 2 && (await read.locator('h1').innerText()) === 'The paint shop', 'both: the words in Markdown, and beside them how they read');

  // As it comes, before anything is written.
  await pictures.look(page, 'markdown-editor', { clip: await editor.boundingBox() });

  // Written: read anew, kept, and counted.
  const before = await count();
  await words.click();
  await page.keyboard.press('Control+End');
  await page.keyboard.type('\n\nThe booth is clean tonight.');
  await page.waitForFunction((view) => document.querySelector(`${view} .mg-mdedit-said`)?.textContent === 'Saving…', VIEW);
  await page.waitForFunction((view) => document.querySelector(`${view} .mg-mdedit-said`)?.textContent === 'Saved', VIEW);
  const last = await read.locator('p').last().innerText();
  said(last === 'The booth is clean tonight.' && (await count()) === before + 5, `what is written reads at once beside it, the app keeping it and saying so (${await keeping()}), the words counted (${before} then ${await count()})`);

  // Bold by its keys, taken back by one undo.
  await words.evaluate((box) => {
    const at = box.value.indexOf('booth is');
    box.setSelectionRange(at, at + 5);
  });
  await page.keyboard.press('Control+b');
  const bold = await value();
  const strong = await read.locator('p').last().locator('strong').innerText().catch(() => '');
  await page.keyboard.press('Control+z');
  const undone = await value();
  said(bold.includes('The **booth** is clean') && strong === 'booth' && undone.endsWith('The booth is clean tonight.'), `Ctrl+B makes the words chosen bold where they read, and one undo takes it back (${strong})`);

  // A list goes on by Enter, ended on an empty item; a numbered one counts on.
  await caretAfter('- [ ] Mix the primer');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Stir it');
  const task = await value();
  await page.keyboard.press('Enter');
  const begun = await value();
  await page.keyboard.press('Enter');
  const ended = await value();
  const tasks = await read.locator('li:has(input[type="checkbox"])').allInnerTexts();
  said(task.includes('_two parts to one_\n- [ ] Stir it\n') && begun.includes('- [ ] Stir it\n- [ ] \n') && ended.includes('- [ ] Stir it\n\n') && tasks.some((one) => one.trim() === 'Stir it'), `Enter in a to-do list begins the next with an empty box, and on an empty one ends the list (${tasks.length} tasks read)`);
  await caretAfter('3. Bake for');
  await page.keyboard.press('Enter');
  const numbered = await value();
  await page.keyboard.press('Control+z');
  said(numbered.includes('3. Bake for `20 min`\n4. '), 'Enter in a numbered list counts on');

  // A heading from ¶, by the keys.
  await caretAfter('What the night shift');
  const kinds = editor.locator('[data-tool="lines"]');
  await kinds.focus();
  await page.keyboard.press('Enter');
  // The menu has the keyboard a frame after it opens.
  await page.waitForFunction(() => document.activeElement?.closest('[role="menu"]')?.getAttribute('aria-label') === 'Kind of line');
  for (let n = 0; n < 3; n += 1) await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  const heading = await value();
  const third = await read.locator('h3').first().innerText().catch(() => 'none');
  said(heading.includes('\n### What the night shift should know') && third.startsWith('What the night shift'), `a line made a heading from ¶ by the keys, read as one (${JSON.stringify(heading.slice(0, 60))}; ${third})`);
  await page.keyboard.press('Control+z');

  // A task ticked where it is read is ticked in the words.
  await read.locator('li:has-text("Warm the oven") input[type="checkbox"]').click();
  said((await value()).includes('- [x] Warm the oven'), 'a task ticked where it reads is ticked in the words');

  // Write, Both and Read.
  const show = editor.locator('.mg-segmented');
  await show.locator('button:has-text("Read")').click();
  const reading = { words: await editor.locator('textarea').count(), tools: await editor.locator('.mg-composer-tools').count(), read: await read.count() };
  await show.locator('button:has-text("Read")').focus();
  await page.keyboard.press('ArrowRight');
  const wrapped = await editor.getAttribute('data-view');
  await show.locator('button:has-text("Write")').focus();
  await page.keyboard.press('ArrowRight');
  const both = await editor.getAttribute('data-view');
  said(reading.words === 0 && reading.tools === 0 && reading.read === 1 && wrapped === 'write' && (await editor.locator('.mg-mdedit-read').count()) === 1 && both === 'both', `Read shows only how they read; the arrows go round Write, Both and Read (${wrapped}, ${both})`);


  // A narrow room: one over the other.
  const narrow = await page.locator(`${VIEW} .demo-shopnotes`).evaluate(async (one) => {
    const wait = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    one.style.width = '480px';
    await wait();
    const [box, reads] = [one.querySelector('textarea').getBoundingClientRect(), one.querySelector('.mg-mdedit-read').getBoundingClientRect()];
    one.style.width = '';
    return { under: reads.top >= box.bottom - 1, wide: Math.abs(reads.width - box.width) < 2 };
  });
  said(narrow.under && narrow.wide, 'in a narrow room how they read stands under the words');
  // Leave the demo window wide while the editor itself shrinks.
  const resize = (width) => editor.evaluate(async (box, width) => {
    box.style.width = width;
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  }, width);
  const more = editor.locator('.mg-composer-more');
  const counter = editor.locator('.mg-mdedit-count');
  await resize('600px');
  said(await counter.isHidden() && await more.isHidden(), 'the count goes before any formatting tools fold');
  await resize('300px');
  const fits = await editor.locator('.mg-mdedit-bar').evaluate((bar) => {
    const buttons = [...bar.querySelectorAll('.mg-composer-tool, .mg-mdedit-said, .mg-segmented')].map((one) => one.getBoundingClientRect());
    return buttons.at(-1).top < buttons[0].bottom && buttons.every((a, i) => a.right <= bar.getBoundingClientRect().right && buttons.slice(i + 1).every((b) => a.right <= b.left || a.bottom <= b.top || b.bottom <= a.top));
  });
  said(fits && await counter.isHidden() && await more.isVisible(), 'at 300 px the tools, save status and view switch fit without overlap');
  if (process.argv.includes('--narrow-shot')) await editor.screenshot({ path: 'dist/markdown-bar.png' });
  if (fits && await more.isVisible()) {
    await more.click();
    const menu = editor.locator('.mg-composer-more-menu');
    await menu.locator('[role="menuitem"]:focus').waitFor();
    if (process.argv.includes('--narrow-shot')) await editor.screenshot({ path: 'dist/markdown-narrow.png' });
    const panel = await editor.boundingBox();
    const popup = await menu.boundingBox();
    said(popup.x >= panel.x && popup.x + popup.width <= panel.x + panel.width, 'the folded tools open within the panel');
    await menu.getByText('Link', { exact: true }).click();
    said((await value()).includes('](https://)'), 'Link still works from More formatting');
  }
  await resize('');
  said(await counter.isVisible() && await more.isHidden(), 'widening the editor restores the count and tools');
  // Pass the option through the editor. Even when a comment disappears its source must stay as written.
  const checks = await page.evaluate(() => {
    const { preact, jsx, kit } = window.moonglassParts;
    const host = document.body.appendChild(document.createElement('div'));
    const results = [];
    let written;
    function draw(value, hideComments) {
      preact.render(jsx.jsx(kit.MarkdownEditor, { label: 'Lesson', value, view: 'both', prose: { hideComments }, onChange: (next) => { written = next; } }), host);
      return host.querySelector('.mg-mdedit-read');
    }
    for (const comment of ['<!-- one -->', '  <!-- one -->  <!-- two --> ', '<!-- a\nb -->', '<!-- a\n\nb -->']) {
      const value = comment + '\n# Next';
      const pane = draw(value, true);
      results.push([!pane.querySelector('pre') && pane.querySelector('h1')?.textContent === 'Next' && host.querySelector('textarea').value === value, 'only the heading is read after ' + JSON.stringify(comment)]);
    }
    for (const value of ['<!-- a --> words', '<!-- a --> words <!-- b -->', '<!-- a --> <!-- open', '<!-- open\nmore', '<b>words</b>']) {
      results.push([draw(value, true).querySelector('.mg-prose-html')?.textContent === value, 'kept as plain text ' + JSON.stringify(value)]);
    }
    const note = '<!-- draft -->';
    results.push([draw(note).querySelector('.mg-prose-html')?.textContent === note, 'comments stay visible by default']);
    for (const [prefix, tag] of [['- ', 'li'], ['> ', 'blockquote']]) {
      const pane = draw(prefix + note, true);
      results.push([pane.querySelector(tag)?.childNodes.length === 0, 'an empty ' + tag + ' remains']);
    }
    const fenced = draw('~~~\n' + note + '\n~~~\n\n' + note, true);
    results.push([fenced.querySelector('code')?.textContent.includes(note) && !fenced.querySelector('.mg-prose-html'), 'only the comment in the fence remains']);
    const source = '- [ ] First\n<!--\n\n- [ ] Draft\n-->\n- [ ] Last';
    const tasks = draw(source, true);
    results.push([tasks.querySelectorAll('input[type=checkbox]').length === 2 && !tasks.textContent.includes('Draft') && tasks.textContent.includes('Last'), 'only the tasks outside the comment are read']);
    const boxes = tasks.querySelectorAll('input[type=checkbox]');
    boxes[0]?.click();
    results.push([written === source.replace('[ ] First', '[x] First'), 'the first task changes in the source']);
    boxes[1]?.click();
    results.push([written === source.replace('[ ] Last', '[x] Last'), 'the second task changes after the comment and the draft is untouched']);
    preact.render(null, host);
    host.remove();
    return results;
  });
  for (const [ok, message] of checks) said(ok, message);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}
process.exit(end('markdowneditor'));
