// Prose (decision 0062), on the demo's Readme (Alt+D): Markdown drawn in the kit's type: headings with anchors, a
// link in the page followed without the address changing, a link that would run kept as words, HTML kept as text,
// a picture the app resolves and one it does not (nothing fetched off the page), the plain highlighter's marks, Copy
// by the keys, a task ticked by Space and written back, a table's alignment, a footnote and its way back by the keys.
// Its shots `prose-readme` and `prose-code` are held to baselines. Lowered and raised letters (moonglass-412) are checked
// on a page of their own: no line moved by them in any look, their place and size, copying, the narrow box, and the
// shots `prose-letters` and `prose-letters-light`.
//
//   node test/prose.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { build } from 'esbuild';
import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';

const address = await ownPage();
const { said, end } = reporter();
const pictures = baselines('prose', said);
const browser = await launch();

/**
 * Lowered and raised letters (moonglass-412), mounted by themselves (`test/proseletterscase.tsx`) on a page with the
 * kit's sheets alone, as an app comes, apart from the demo's Readme.
 */
async function letters(context) {
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/built.json`);
  await page.setContent('<!doctype html><html data-theme="grid-iron"><body style="margin:0;background:var(--mg-bg);color:var(--mg-text);font-family:var(--mg-font)"><div id="root"></div></body></html>');
  await page.addStyleTag({ path: 'dist/demo.css' });
  const fixture = await build({ entryPoints: ['test/proseletterscase.tsx'], bundle: true, write: false, jsx: 'automatic', jsxImportSource: 'preact' });
  await page.addScriptTag({ content: fixture.outputFiles[0].text });
  const settle = () => page.evaluate(() => document.fonts.ready.then(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))));
  const worn = async (size, light) => {
    await page.emulateMedia({ colorScheme: light ? 'light' : 'dark' });
    await page.evaluate(([size, light]) => {
      document.documentElement.style.setProperty('--mg-size', String(size));
      if (light) document.documentElement.dataset.light = 'true';
      else delete document.documentElement.dataset.light;
    }, [size, light]);
  };

  /** Where every block, line and message stands, up and down. */
  const places = () =>
    page.evaluate(() => {
      const at = (box) => `${box.top.toFixed(2)} ${box.height.toFixed(2)}`;
      const blocks = [...document.querySelectorAll('#root .mg-prose, #root .mg-prose :is(p, h2, ul, li, table, tr, th, td), #root .mg-message')].map((one) => `${one.tagName} ${at(one.getBoundingClientRect())}`);
      const walker = document.createTreeWalker(document.getElementById('root'), NodeFilter.SHOW_TEXT);
      const lines = [];
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        for (const word of node.data.matchAll(/\b(L\d|H1|I\d|T\d|C\d|E1|M1)\b/g)) {
          const range = document.createRange();
          range.setStart(node, word.index);
          range.setEnd(node, word.index + 2);
          lines.push(`${word[0]} ${at(range.getBoundingClientRect())}`);
        }
      }
      return [...blocks, ...lines];
    });

  /** Each lowered or raised letter beside the words before it: how far off their baseline, its size and its letters. */
  const measured = () =>
    page.evaluate(() => {
      const paint = document.createElement('canvas').getContext('2d');
      const baseline = (node, from, style) => {
        paint.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
        const range = document.createRange();
        range.setStart(node, from);
        range.setEnd(node, from + 1);
        return range.getBoundingClientRect().top + paint.measureText('x').fontBoundingBoxAscent;
      };
      return [...document.querySelectorAll('#root :is(sub.mg-prose-sub, sup.mg-prose-sup)')].map((one) => {
        const wrap = one.parentElement;
        const words = wrap.previousSibling;
        const own = getComputedStyle(one);
        const round = getComputedStyle(wrap.parentElement);
        const around = parseFloat(round.fontSize);
        return {
          tag: one.localName,
          off: (baseline(one.firstChild, 0, own) - baseline(words, words.length - 1, round)) / around,
          size: parseFloat(own.fontSize),
          around,
          same: own.fontFamily === round.fontFamily && own.color === round.color && own.fontWeight === round.fontWeight,
        };
      });
    });

  for (const size of [1, 1.4]) {
    for (const light of [false, true]) {
      await worn(size, light);
      const theme = `size ${size}, ${light ? 'light' : 'dark'}`;
      for (const look of ['kit', 'page', 'article', 'compact', 'plain', 'message']) {
        const draw = async (marks) => {
          await page.evaluate(([look, marks]) => (look === 'message' ? window.showMessages(marks) : window.showWords(look, marks)), [look, marks]);
          await settle();
          return places();
        };
        const before = await draw(false);
        const now = await draw(true);
        const moved = now.filter((one, at) => one !== before[at]);
        const all = await measured();
        const beside = all.length >= 16 && all.every((one) => (one.tag === 'sub' ? one.off > 0.1 && one.off < 0.3 : one.off < -0.25 && one.off > -0.45) && one.same && one.size >= 12 && Math.abs(one.size - Math.max(12, one.around * 0.75)) < 0.1);
        said(before.length > 10 && now.length === before.length && !moved.length, `${look}, ${theme}: every line where it stands without them (${now.length} places, ${moved.length} elsewhere${moved.length ? `: ${moved.slice(0, 3).join('; ')}` : ''})`);
        said(beside, `${look}, ${theme}: ${all.length} letters lower or higher than the words beside them, in their font and ink (${[...new Set(all.map((one) => `${one.tag} ${one.off.toFixed(2)} at ${one.size.toFixed(1)} by ${one.around.toFixed(1)} px`))].join(', ')})`);
      }
    }
  }
  await worn(1, false);

  // In a message's line (13 px on 1.45) a raised letter and one lowered in the line over it leave room between them.
  await page.evaluate(() => window.showMessages(true));
  await settle();
  const room = await page.evaluate(() => {
    const paint = document.createElement('canvas').getContext('2d');
    const sup = document.querySelector('.mg-message sup.mg-prose-sup');
    const words = getComputedStyle(sup.closest('p'));
    const small = getComputedStyle(sup);
    const ink = (style, said) => {
      paint.font = `${style.fontSize} ${style.fontFamily}`;
      return paint.measureText(said);
    };
    const raise = -parseFloat(getComputedStyle(sup.parentElement).top);
    const drop = parseFloat(getComputedStyle(document.querySelector('.mg-message sub.mg-prose-sub').parentElement).top);
    const top = raise + ink(small, 'd2').actualBoundingBoxAscent;
    const foot = drop + ink(small, 'p').actualBoundingBoxDescent;
    const line = parseFloat(words.lineHeight);
    return { line, top, foot, both: line - top - foot, over: line - top - ink(words, 'p').actualBoundingBoxDescent, under: line - foot - ink(words, 'l').actualBoundingBoxAscent };
  });
  // A lowered p exactly over a raised d of the next line is the one pair with less room than that: see prose.css.
  said(room.over > 0 && room.under > 0 && room.both > -1.5, `in a message's line of ${room.line.toFixed(2)} px no raised or lowered letter touches the words of the line over or under it (${room.over.toFixed(1)} px under a p, ${room.under.toFixed(1)} px over an l; a lowered p straight over a raised d: ${room.both.toFixed(1)} px)`);

  // A narrow box: x and its ² stay in one line wherever both fit in one.
  const narrow = await page.evaluate(() => {
    const parted = [];
    const tops = new Set();
    for (let width = 60; width <= 260; width += 1) {
      window.showNarrow(width);
      const sup = document.querySelector('#root sup');
      const words = sup.parentElement.previousSibling;
      const range = document.createRange();
      range.setStart(words, words.length - 1);
      range.setEnd(words, words.length);
      const x = range.getBoundingClientRect();
      const two = sup.getBoundingClientRect();
      tops.add(Math.round(x.top));
      if (Math.abs(two.top - x.top) > 12 || two.left < x.right - 0.5) parted.push(width);
    }
    return { parted, lines: tops.size };
  });
  said(narrow.parted.length === 0 && narrow.lines > 1, `from 60 to 260 px wide x is never parted from its ² (${narrow.parted.join(', ') || 'none'}; x stood in ${narrow.lines} places)`);

  // Copied: plain words are the letters alone, and what another text is given has them lower and higher.
  await page.evaluate(() => window.showWords('kit', true));
  await page.evaluate(() => getSelection().selectAllChildren(document.querySelector('#root p')));
  await page.keyboard.press('Control+c');
  const copied = await page.evaluate(async () => {
    const [item] = await navigator.clipboard.read();
    const read = async (type) => (item.types.includes(type) ? (await item.getType(type)).text() : '');
    const other = new DOMParser().parseFromString(await read('text/html'), 'text/html');
    return { plain: await read('text/plain'), sup: other.querySelector('sup')?.outerHTML.replace(/ (class|style)="[^"]*"/g, ''), sub: other.querySelector('sub')?.textContent };
  });
  said(copied.plain.startsWith('L1 vn and x2 gjpqy') && copied.sup === '<sup>2</sup>' && copied.sub === 'n', `copied as words it is vn and x2, and another text is given ${copied.sup} and a lowered ${copied.sub}`);

  await page.evaluate(() => window.showMarked());
  await settle();
  const marks = await page.evaluate(() => ({
    mention: document.querySelector('sub.mg-prose-sub .case-mention')?.textContent,
    link: document.querySelector('.case-link a sub.mg-prose-sub')?.textContent,
    raised: document.querySelector('.mg-message sup.mg-prose-sup')?.textContent,
  }));
  said(marks.mention === '@ben' && marks.link === 'n' && marks.raised === '2', `in a message list the app's mark stands in a lowered letter's place and its link holds one (${marks.mention}, ${marks.link}, ${marks.raised})`);

  await page.evaluate(() => window.showEditor());
  await settle();
  const editor = await page.evaluate(() => ({
    written: document.querySelector('#root textarea')?.value,
    read: [...document.querySelectorAll('#root .mg-prose :is(sub, sup)')].map((one) => `${one.localName} ${one.textContent}`).join(', '),
  }));
  said(editor.written === 'Water is <sup>2</sup>H<sub>2</sub>O.' && editor.read === 'sup 2, sub 2', `MarkdownEditor keeps the marks as written and reads them beside (${editor.read})`);

  await page.evaluate(() => window.showCommented());
  await page.waitForFunction(() => CSS.highlights.get('mg-commented')?.size === 1).catch(() => {});
  const commented = await page.evaluate(() => [...(CSS.highlights.get('mg-commented') ?? [])].map((range) => range.toString()).join('|'));
  said(commented === 'vn', `a comment on “vn” finds its words (${commented || 'not found'})`);

  for (const light of [false, true]) {
    await worn(1, light);
    await page.evaluate(() => window.showSheet());
    await settle();
    await pictures.look(page, `prose-letters${light ? '-light' : ''}`, { clip: await page.locator('#root > div').boundingBox() });
  }
  said(errors.length === 0, `no errors on the letters' page (${errors.join('; ') || 'none'})`);
  await page.close();
}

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

  await letters(context);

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
