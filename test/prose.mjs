// Prose (decision 0062), on the demo's Readme (Alt+D): Markdown drawn in the kit's type: headings with anchors, a
// link in the page followed without the address changing, a link that would run kept as words, HTML kept as text,
// a picture the app resolves and one it does not (nothing fetched off the page), the plain highlighter's marks, Copy
// by the keys, a task ticked by Space and written back, a table's alignment, a footnote and its way back by the keys.
// Its shots `prose-readme` and `prose-code` are held to baselines.
//
//   node test/prose.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('prose', said);
const browser = await launch();

try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 860 }, colorScheme: 'dark' });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: address });
  const page = await context.newPage();
  const errors = [];
  const fetched = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('dialog', (dialog) => (errors.push(`a dialog opened: ${dialog.message()}`), dialog.dismiss()));
  await page.goto(`${address}/?still&tier=full`);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  page.on('request', (request) => {
    if (!request.url().startsWith(address) && !request.url().startsWith('data:')) fetched.push(request.url());
  });
  await page.keyboard.press('Alt+d');
  const prose = '.mg-view:not([hidden]) .mg-prose';
  await page.waitForSelector(`${prose} h1`);

  const read = await page.evaluate((prose) => {
    const box = document.querySelector(prose);
    return {
      headings: [...box.querySelectorAll('h1, h2, h3')].map((one) => `${one.tagName.toLowerCase()}#${one.id}`),
      links: [...box.querySelectorAll('a:not(.mg-prose-back):not(.mg-prose-footref a)')].map((one) => one.getAttribute('href')),
      words: box.textContent.includes('a link that would run'),
      html: box.querySelector('.mg-prose-html')?.textContent ?? null,
      injected: box.querySelectorAll('div[onclick], script').length,
      images: [...box.querySelectorAll('img')].map((one) => one.getAttribute('src').slice(0, 18)),
      missing: [...box.querySelectorAll('.mg-prose-image-missing')].map((one) => one.getAttribute('aria-label')),
      marks: [...new Set([...box.querySelectorAll('.mg-prose-code [class^="mg-tok-"]')].map((one) => one.className))].sort().join(' '),
      aligned: [...box.querySelectorAll('thead th')].map((one) => one.style.textAlign || '-').join(' '),
      tasks: [...box.querySelectorAll('.mg-prose-task')].map((one) => one.dataset.done).join(' '),
    };
  }, prose);
  said(read.headings.join(' ') === 'h1#readme-the-body-line h2#readme-stations h3#readme-today h2#readme-throughput h2#readme-code', `headings drawn with their anchors (${read.headings.join(', ')})`);
  said(!read.links.some((one) => /javascript/i.test(one ?? '')) && read.words && read.links.includes('#readme-stations') && read.links.includes('mailto:line@example.org'), `links lead only where a page may follow; the one that would run is its words (${read.links.join(', ')})`);
  said(read.injected === 0 && read.html === '<div onclick="alert(1)">Written as HTML, kept as text.</div>', 'HTML written in the text is drawn as text, never as markup');
  said(read.images.length === 1 && read.images[0] === 'data:image/svg+xml' && read.missing.join('|') === 'A plan nobody resolved', `the picture the app resolves is drawn, the other stands as its words (${read.missing.join(', ')})`);
  said(read.marks === 'mg-tok-attr mg-tok-comment mg-tok-keyword mg-tok-number mg-tok-punct mg-tok-string mg-tok-type', `the plain highlighter marks the code (${read.marks})`);
  said(read.aligned === 'left right center' && read.tasks === 'true false false', `the table's columns aligned as written (${read.aligned}), the tasks as written (${read.tasks})`);

  // A link in the page: followed to its heading, the keyboard there, the address as it was.
  const before = await page.evaluate(() => location.hash);
  await page.click(`${prose} a[href="#readme-stations"]`);
  await page.waitForFunction(() => document.activeElement?.id === 'readme-stations', null, { timeout: 3000 }).catch(() => {});
  const followed = await page.evaluate(() => ({ on: document.activeElement?.id, hash: location.hash }));
  said(followed.on === 'readme-stations' && followed.hash === before, `a link in the page takes the keyboard to its heading, the address kept (${followed.on}, ${followed.hash})`);

  // A task ticked by Space, written back into the text and drawn again done.
  await page.focus(`${prose} .mg-prose-task:nth-child(2) input`);
  await page.keyboard.press('Space');
  await page.waitForFunction((prose) => document.querySelector(`${prose} .mg-prose-task:nth-child(2)`)?.dataset.done === 'true', prose, { timeout: 3000 }).catch(() => {});
  const ticked = await page.evaluate((prose) => [...document.querySelectorAll(`${prose} .mg-prose-task`)].map((one) => one.dataset.done).join(' '), prose);
  said(ticked === 'true true false', `Space ticks a task, written back and drawn done (${ticked})`);

  // Copy by the keys: Tab from the code's head to its button, Enter, the clipboard holds the code.
  await page.focus(`${prose} .mg-prose-code[data-lang="python"] .mg-prose-copy`);
  await page.keyboard.press('Enter');
  await page.waitForFunction((prose) => document.querySelector(`${prose} .mg-prose-code[data-lang="python"] .mg-prose-copy`)?.textContent === 'Copied', prose, { timeout: 3000 }).catch(() => {});
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  const button = await page.locator(`${prose} .mg-prose-code[data-lang="python"] .mg-prose-copy`).textContent();
  said(button === 'Copied' && copied.startsWith('def rate(stations):') && copied.endsWith('else None'), `Enter on Copy puts the code on the clipboard and says so (${button})`);

  // A footnote: its reference to the note and back, by the keys.
  await page.focus(`${prose} .mg-prose-footref a`);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.activeElement?.id === 'readme-fn-1', null, { timeout: 3000 }).catch(() => {});
  const note = await page.evaluate(() => ({ on: document.activeElement?.id, says: document.activeElement?.textContent?.trim() }));
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.activeElement?.id === 'readme-fnref-1', null, { timeout: 3000 }).catch(() => {});
  const back = await page.evaluate(() => document.activeElement?.id);
  said(note.on === 'readme-fn-1' && note.says?.startsWith('Each crew works one shift') && back === 'readme-fnref-1', `Enter on a note's number goes to the note (${note.on}), and its ↩ back (${back})`);

  // The pictures once Copy has gone back to saying Copy, a moment after it was pressed.
  await page.waitForFunction((prose) => [...document.querySelectorAll(`${prose} .mg-prose-copy`)].every((one) => one.textContent === 'Copy'), prose, { timeout: 5000 }).catch(() => {});
  await page.evaluate((prose) => document.querySelector(prose).closest('.demo-readme').scrollTo(0, 0), prose);
  await page.evaluate(() => document.activeElement?.blur());
  await page.mouse.move(700, 840);
  await pictures.look(page, 'prose-readme', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });
  // Further down: the table, the quote and the code, each highlighted.
  await page.evaluate(() => document.getElementById('readme-throughput').scrollIntoView({ block: 'start' }));
  await pictures.look(page, 'prose-code', { clip: await page.locator('.mg-view:not([hidden]) .demo-readme').boundingBox() });

  // The contents beside the page: numbered headings, one followed by the keys, Hide and Show.
  const contents = '.mg-view:not([hidden]) .demo-readme-contents .mg-contents';
  const listed = await page.evaluate((contents) => [...document.querySelectorAll(`${contents} li`)].map((one) => one.textContent.trim()), contents);
  await page.focus(`${contents} a[href="#readme-throughput"]`);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.activeElement?.id === 'readme-throughput', null, { timeout: 3000 }).catch(() => {});
  const went = await page.evaluate(() => ({ on: document.activeElement?.id, hash: location.hash }));
  await page.click(`${contents} .mg-contents-hide`);
  await page.waitForFunction((contents) => !document.querySelector(`${contents} .mg-contents-list`), contents, { timeout: 3000 }).catch(() => {});
  const hid = await page.evaluate((contents) => ({ list: Boolean(document.querySelector(`${contents} .mg-contents-list`)), button: document.querySelector(`${contents} .mg-contents-hide`).textContent }), contents);
  await page.click(`${contents} .mg-contents-hide`);
  await page.waitForSelector(`${contents} .mg-contents-list`, { timeout: 3000 }).catch(() => {});
  said(listed.slice(0, 4).join('|') === '1 The body line|1.1 Stations|1.1.1 Today|1.2 Throughput' && went.on === 'readme-throughput' && went.hash === '#/readme' && !hid.list && hid.button === 'Show', `the contents beside the page, numbered (${listed.slice(0, 4).join(', ')}), one followed by the keys, Hide and Show`);
  await page.evaluate(() => document.activeElement?.blur());

  // Contents an app folds (moonglass-222): said from outside, told of a press, and none of its own where only the app may.
  await page.evaluate(() => {
    const { preact, jsx, hooks, kit } = window.moonglassParts;
    const box = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'check-contents' }));
    box.style.cssText = 'position:fixed;left:200px;top:100px;width:400px;height:420px;z-index:900;background:var(--mg-panel-solid)';
    window.contentsTold = [];
    const Kept = () => {
      const [folded, fold] = hooks.useState(true);
      const [at, go] = hooks.useState(1);
      window.contentsFold = fold;
      window.contentsGo = go;
      const source = `# Page ${at}\n\n## One\n\n## Two`;
      return jsx.jsxs('div', { children: [
        jsx.jsx('div', { id: 'contents-kept', children: jsx.jsx(kit.Contents, { source, folded, onFolded: (next) => (window.contentsTold.push(next), fold(next)) }, at) }),
        jsx.jsx('div', { id: 'contents-only', children: jsx.jsx(kit.Contents, { source, folded }) }),
      ] });
    };
    preact.render(jsx.jsx(Kept, {}), box);
  });
  const lists = async (want) => {
    const now = () => page.evaluate(() => ['#contents-kept', '#contents-only'].map((one) => document.querySelectorAll(`${one} .mg-contents-list`).length).join());
    await page.waitForFunction((want) => ['#contents-kept', '#contents-only'].map((one) => document.querySelectorAll(`${one} .mg-contents-list`).length).join() === want, want, { timeout: 3000 }).catch(() => {});
    return (await now()) === want;
  };
  const kept = '#contents-kept .mg-contents-hide';
  const begun = (await lists('0,0')) && (await page.locator(kept).textContent()) === 'Show' && (await page.locator('#contents-only .mg-contents-hide').count()) === 0;
  await page.click(kept);
  const shown = await lists('1,1');
  await page.click(kept);
  const away = await lists('0,0');
  await page.evaluate(() => window.contentsGo(2));
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  const next = await lists('0,0');
  const heard = await page.evaluate(() => JSON.stringify(window.contentsTold));
  said(begun && shown && away && next && heard === '[false,true]', `contents an app folds begin as it says, tell it each press, and are as they were left on the next page (${heard})`);
  await page.evaluate(() => window.contentsFold(false));
  const unfolded = await lists('1,1');
  await page.focus('#contents-kept a');
  await page.evaluate(() => window.contentsFold(true));
  const folds = await lists('0,0');
  const on = await page.evaluate(() => document.activeElement?.textContent);
  // With no motion the list goes at once.
  const motion = await page.evaluate(() => document.documentElement.dataset.motion ?? null);
  await page.evaluate(() => (document.documentElement.dataset.motion = 'calm'));
  await page.evaluate(() => window.contentsFold(false));
  await lists('1,1');
  await page.focus('#contents-kept a');
  await page.evaluate(() => window.contentsFold(true));
  await lists('0,0');
  const still = await page.evaluate(() => document.activeElement?.textContent);
  await page.evaluate((motion) => (motion === null ? delete document.documentElement.dataset.motion : (document.documentElement.dataset.motion = motion)), motion);
  said(unfolded && folds && on === 'Show' && still === 'Show', `folded from outside with the keyboard on a line, it goes to Show (${on}; with no motion ${still})`);
  await page.evaluate(() => (window.moonglassParts.preact.render(null, document.querySelector('#check-contents')), document.querySelector('#check-contents').remove()));

  // A message, compact, with the app's marks (decision 0071): no rule under its heading, the full width; a mention
  // and a card drawn by the app as elements, a card's link by the keys; HTML still words.
  const message = await page.evaluate(() => {
    const box = document.querySelector('.mg-view:not([hidden]) .demo-message .mg-prose');
    const heading = box.querySelector('h3');
    return {
      compact: box.classList.contains('mg-prose-compact'),
      rule: getComputedStyle(heading).borderBottomStyle,
      width: getComputedStyle(box).maxWidth,
      marks: [...box.querySelectorAll('.mg-prose-mark')].map((one) => `${one.dataset.mark}:${one.textContent}`),
      bold: box.querySelectorAll('b').length,
      said: box.textContent.includes('<b>not bold</b>'),
    };
  });
  await page.focus('.mg-view:not([hidden]) .demo-message .demo-card-link');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => [...document.querySelectorAll('.mg-toast-text')].some((one) => one.textContent === 'shop-12: opened'), null, { timeout: 3000 }).catch(() => {});
  const opened = await page.evaluate(() => [...document.querySelectorAll('.mg-toast-text')].some((one) => one.textContent === 'shop-12: opened'));
  said(message.compact && message.rule === 'none' && message.width === 'none' && message.marks.join(' ') === 'mention:@ben card:shop-12 mention:@ana card:shop-7' && message.bold === 0 && message.said && opened, `a compact message with the app's marks (${message.marks.join(', ')}), a card's link by the keys, HTML still words`);
  await page.evaluate(() => document.activeElement?.blur());
  await page.evaluate(() => document.querySelector('.mg-view:not([hidden]) .demo-message').scrollIntoView({ block: 'center' }));
  await pictures.look(page, 'prose-message', { clip: await page.locator('.mg-view:not([hidden]) .demo-message').boundingBox() });

  // A page's type as a look sets it by tokens (decision 0072): Mythwright's pages, the words at 15 px on 1.68.
  const typeOf = () =>
    page.evaluate(() => {
      const box = document.querySelector('.mg-view:not([hidden]) .demo-readme .mg-prose');
      const style = (one) => getComputedStyle(one);
      const h2 = style(box.querySelector('#readme-stations'));
      const h3 = style(box.querySelector('#readme-today'));
      const items = box.querySelectorAll('li + li');
      const link = box.querySelector('a[href="mailto:line@example.org"]');
      const table = box.querySelector('table');
      return {
        words: style(box).fontSize,
        h2: `${h2.fontSize} ${h2.fontWeight} ${h2.borderBottomWidth}`,
        h3: `${h3.fontSize} ${h3.color === style(box).color ? 'text' : h3.color} ${h3.textTransform}`,
        gap: style(box.querySelector('p')).marginBottom,
        item: items.length ? style(items[0]).marginTop : '',
        code: style(box.querySelector('.mg-prose-code pre')).fontSize,
        head: style(box.querySelector('.mg-prose-code-head')).display,
        table: `${Math.round(table.getBoundingClientRect().width) === Math.round(box.getBoundingClientRect().width) ? 'full' : 'fit'} ${style(table).fontSize} ${style(box.querySelector('td')).borderLeftWidth}`,
        link: style(link).color === style(box).color ? 'text' : 'accent',
        title: style(document.querySelector('.mg-view:not([hidden]) .mg-contents-title')).fontSize,
        message: style(document.querySelector('.mg-view:not([hidden]) .demo-message h3')).textTransform,
        // Gap 58: the room above a second heading, a quote, a code block's ground, a table's rules, a link's mark.
        above: h2.marginTop,
        quote: (() => { const one = style(box.querySelector('blockquote')); return `${one.borderTopWidth} ${one.borderLeftWidth} ${one.paddingTop}`; })(),
        ground: (() => { const one = style(box.querySelector('.mg-prose-code')); return `${one.borderTopWidth} ${one.backgroundColor === style(document.querySelector('.mg-view:not([hidden]) .demo-readme')).backgroundColor ? 'same' : 'own'}`; })(),
        rules: style(box.querySelector('td')).borderTopColor === style(box.querySelector('td')).color ? 'text' : 'line',
        away: getComputedStyle(box.querySelector('a[target="_blank"]'), '::before').content,
      };
    });
  const kitType = await typeOf();
  await page.evaluate(() =>
    window.moonglassDemo.app.tokens.apply({
      'prose-size': 15, 'prose-line': 1.68, 'prose-gap': 10.5, 'prose-item-gap': 3, 'prose-h2-size': 21.75, 'prose-h2-weight': 700, 'prose-h2-rule': 'none',
      'prose-h3-size': 17.7, 'prose-h3-ink': 'faint', 'prose-h3-case': 'capitals', 'prose-code-size': 15, 'prose-code-head': 'none', 'prose-code-copy': 'none',
      'prose-table-width': 'full', 'prose-table-size': 14.1, 'prose-table-lines': 'rows', 'prose-link-ink': 'text', 'contents-title-size': 11.5,
      'prose-h2-above': 30, 'prose-quote': 'box', 'prose-code-ground': 'grey', 'prose-table-ink': 'text', 'prose-away-mark': 'circle',
    }),
  );
  const paged = await typeOf();
  // The contents folded for the picture: the demo floats them beside the words, over a table the full width.
  await page.click(`${contents} .mg-contents-hide`);
  await page.waitForFunction((contents) => !document.querySelector(`${contents} .mg-contents-list`), contents, { timeout: 3000 }).catch(() => {});
  await page.evaluate(() => document.getElementById('readme-throughput').scrollIntoView({ block: 'start' }));
  await page.evaluate(() => document.activeElement?.blur());
  await pictures.look(page, 'prose-page', { clip: await page.locator('.mg-view:not([hidden]) .demo-readme').boundingBox() });
  await page.click(`${contents} .mg-contents-hide`);
  await page.waitForSelector(`${contents} .mg-contents-list`, { timeout: 3000 }).catch(() => {});
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'least-words': 0 }, { whole: true }));
  const after = await typeOf();
  const wanted = { words: '15px', h2: '21.75px 700 0px', h3: '17.7px', gap: '10.5px', item: '3px', code: '15px', head: 'none', table: 'full 14.1px 0px', link: 'text', title: '11.5px', message: 'none', above: '30px', quote: '1px 1px 10px', ground: '0px own', rules: 'text', away: '"•"' };
  const fits = Object.entries(wanted).every(([key, value]) => (key === 'h3' ? paged.h3.startsWith(value) && paged.h3.endsWith('uppercase') && !paged.h3.includes('text') : paged[key] === value));
  said(fits, `a page's type set by tokens alone: h2 ${paged.h2}, h3 ${paged.h3}, ${paged.gap} after a paragraph, code ${paged.code} with its head ${paged.head}, a table ${paged.table}, links in the words' ink, the contents' title ${paged.title}; a message's heading as written; ${paged.above} above a second heading, a quote boxed (${paged.quote}), code on a ground of its own with no box (${paged.ground}), a table's rules in the words' ink, a link that leaves marked ${paged.away} (gap 58)`);
  said(JSON.stringify(kitType) === JSON.stringify(after) && kitType.h2 === '20px 650 1px' && kitType.head === 'flex' && kitType.table.startsWith('fit') && kitType.link === 'accent' && kitType.above === '22px' && kitType.quote === '0px 3px 0px' && kitType.ground.startsWith('1px') && kitType.rules === 'line' && kitType.away === 'none', `taken off, the type is the kit's own again (h2 ${after.h2}, code head ${after.head}, a table ${after.table})`);

  said(fetched.length === 0, `nothing fetched off the page (${fetched.join(', ') || 'none'})`);
  const left = await unreachable(page);
  said(left.length === 0, `every command has keys (${left.join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}
process.exit(end('prose'));
