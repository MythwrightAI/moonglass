// A tools panel beside a channel as Mythwright's client draws it (gaps 125 to 127), on the demo's Tools in its grid iron
// look: the row of tabs 14 px under the panel's top and 10 px in, the tabs as tall as the row, the one shown in the
// text's ink over the accent's line, a × drawn on the tab shown and one pointed at, a tab taken away by its × and by
// Delete, + adding one, the wheel turning a row too narrow, » folding the panel away; Docs' groups headed as
// Mythwright's, a boxed fold 26 px tall with the name in 11 px capitals on 15.95 and the count after it, Add a document
// 26 px tall at the head's right, groups 10 px apart and lines 4, a document's line 38.5 px (13 on 16.9 over 12 on
// 15.6); a pinned page's kind before its name and the pin after it, Pinned counted after its name (gap 149). Its shot
// `tools-docs`.
//
//   node test/tools.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('tools', said);
const browser = await launch();
const view = '.mg-view:not([hidden]) .demo-tools';
const panel = `${view} .demo-tools-panel`;
const TABS = { Thread: 'thread', Docs: 'docs', Channel: 'channel', Board: 'board', Pinned: 'pins', Spec: 'pinned', 'Pinned 6': 'own-6' };
const tab = (name) => `${panel} .mg-viewtab[data-tab="${TABS[name]}"]`;
const line = (id) => `${panel} .mg-outline-line[data-line="${id}"]`;

const near = (a, b, by = 0.5) => Math.abs(a - b) <= by;
const measurer = (page) => (selector, ...names) =>
  page.evaluate(([selector, names]) => {
    const one = document.querySelector(selector);
    if (!one) return null;
    const box = one.getBoundingClientRect();
    const said = getComputedStyle(one);
    return { x: box.x, y: box.y, width: box.width, height: box.height, right: box.right, bottom: box.bottom, ...Object.fromEntries(names.map((name) => [name, said.getPropertyValue(name)])) };
  }, [selector, names]);

try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, colorScheme: 'dark' });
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
  await palette('Open view: Tools');
  await viewOpened(page);
  await page.waitForSelector(`${line('documents')}`);
  await page.mouse.move(1900, 1060);
  const measure = measurer(page);
  const toast = (words) => page.waitForSelector(`.mg-toast-text:text-is("${words}")`, { timeout: 5000 });

  // The row of tabs.
  const aside = await measure(panel);
  const row = await measure(`${panel} .mg-viewtabs-row`, 'padding-top', 'padding-left', 'padding-right', 'border-bottom-width');
  const list = await measure(`${panel} .mg-viewtabs`);
  const docs = await measure(tab('Docs'), 'color', 'font-weight', 'box-shadow');
  const channel = await measure(tab('Channel'), 'color');
  const fold = await measure(`${panel} .mg-viewtabs-start`);
  const drops = await page.evaluate((panel) => [...document.querySelectorAll(`${panel} .mg-viewtab`)].map((one) => [one.querySelector('.mg-viewtab-name').textContent, one.querySelector('.mg-viewtab-drop') ? getComputedStyle(one.querySelector('.mg-viewtab-drop')).opacity : '-']), panel);
  said(row['padding-top'] === '14px' && row['padding-left'] === '10px' && row['padding-right'] === '10px' && near(list.y, aside.y + 14) && near(docs.height, list.height) && docs.height >= 30 && near(fold.x, aside.x + 10.5, 1), `the row is ${row['padding-top']} under the panel's top and ${row['padding-left']} in, » first, the tabs ${docs.height} px tall down to its foot`);
  said(docs['font-weight'] === '600' && docs['box-shadow'].includes('-2px') || (await page.$(`${panel} .mg-viewtabs-mark`)) !== null, `the tab shown is at ${docs['font-weight']} with the accent's line under it, the others dimmer (${channel.color})`);
  said(drops.map((one) => one.join(':')).join(' ') === 'Thread:0 Docs:- Channel:- Board:- Pinned:- Spec:0', `a × only on the tabs that may be taken away, unseen until shown or pointed at (${drops.map((one) => one.join(':')).join(' ')})`);
  // A tab's marks (gap 149): the page pinned for everyone its kind's mark before its name and the pin after it, faint and
  // 12 px; the channel's pinned messages counted after the name in the faint ink.
  const marks = await page.evaluate((panel) => {
    const probe = document.createElement('span');
    probe.style.color = 'var(--mg-faint)';
    document.body.append(probe);
    const faint = getComputedStyle(probe).color;
    probe.remove();
    const spec = document.querySelector(`${panel} .mg-viewtab[data-tab="pinned"]`);
    const name = spec.querySelector('.mg-viewtab-name').getBoundingClientRect();
    const icon = spec.querySelector('.mg-viewtab-icon').getBoundingClientRect();
    const after = spec.querySelector('.mg-viewtab-after');
    const pin = after.querySelector('svg').getBoundingClientRect();
    const count = document.querySelector(`${panel} .mg-viewtab[data-tab="pins"] .mg-viewtab-count`);
    return { faint, before: icon.right <= name.left, after: pin.left >= name.right, pin: pin.width, ink: getComputedStyle(after).color, said: after.querySelector('[role="img"]')?.getAttribute('aria-label'), count: count?.textContent, countInk: count && getComputedStyle(count).color };
  }, panel);
  said(marks.before && marks.after && marks.pin === 12 && marks.ink === marks.faint && marks.said === 'Pinned for everyone', `a pinned page's kind before its name and the pin after it, ${marks.pin} px in the faint ink ("${marks.said}")`);
  said(marks.count === '2' && marks.countInk === marks.faint, `Pinned counted after its name in the faint ink (${marks.count})`);
  await page.hover(tab('Thread'));
  await page.waitForFunction((selector) => getComputedStyle(document.querySelector(`${selector} .mg-viewtab-drop`)).opacity === '1', tab('Thread'));
  const cross = await measure(`${tab('Thread')} .mg-viewtab-drop`);
  const hovered = await measure(tab('Thread'), 'color');
  const pill = await page.evaluate((selector) => getComputedStyle(document.querySelector(selector), '::before').backgroundColor, tab('Thread'));
  said(near(cross.width, 16) && near(cross.height, 16) && pill === 'rgba(0, 0, 0, 0)', `pointed at, a tab shows its ${cross.width} px × and keeps the panel's ground, told by its words (${hovered.color})`);

  // Taken away by its ×, and by Delete; + adds one; the wheel turns the row.
  await page.click(`${tab('Thread')} .mg-viewtab-drop`);
  await toast('Thread closed');
  await page.waitForSelector(tab('Thread'), { state: 'detached' });
  await page.click(tab('Spec'));
  await page.waitForSelector(`${tab('Spec')}[aria-selected="true"]`);
  await page.keyboard.press('Delete');
  await toast('Spec closed');
  await page.waitForSelector(`${tab('Pinned')}[aria-selected="true"]`);
  said(true, 'a tab is taken away by its ×, and by Delete on it, the one before it shown in its place');
  for (let n = 0; n < 6; n += 1) await page.click(`${panel} .mg-viewtabs-add`);
  await page.waitForSelector(tab('Pinned 6'));
  const before = await page.evaluate((panel) => document.querySelector(`${panel} .mg-viewtabs`).scrollLeft, panel);
  await page.mouse.move(list.x + 40, list.y + 10);
  await page.mouse.wheel(0, 120);
  await page.waitForFunction(([panel, before]) => document.querySelector(`${panel} .mg-viewtabs`).scrollLeft > before, [panel, before], { timeout: 5000 });
  said(true, '+ adds a tab, and a row too narrow for them is turned along with the wheel');
  await page.evaluate((panel) => (document.querySelector(`${panel} .mg-viewtabs`).scrollLeft = 0), panel);
  await page.click(tab('Docs'));
  await page.waitForSelector(line('documents'));

  // Docs' groups.
  const head = await measure(line('documents'), 'font-size', 'line-height', 'color');
  const name = await measure(`${line('documents')} > .mg-outline-name`, 'font-size', 'line-height', 'font-weight', 'text-transform', 'letter-spacing');
  const count = await measure(`${line('documents')} > .mg-outline-count`, 'font-weight', 'letter-spacing');
  const twist = await measure(`${line('documents')} > .mg-outline-twist`);
  const add = await measure(`${line('documents')} .demo-docs-add`, 'font-size');
  said(near(head.height, 26) && name['font-size'] === '11px' && name['line-height'] === '15.95px' && name['font-weight'] === '650' && name['text-transform'] === 'uppercase' && near(count.x - name.right, 6) && count['font-weight'] === '400' && count['letter-spacing'] === 'normal', `a group's head is ${head.height} px, its name ${name['font-size']} on ${name['line-height']} at ${name['font-weight']} in capitals, its count ${count.x - name.right} px after it at ${count['font-weight']}`);
  said(near(add.height, 26) && add['font-size'] === '13px' && near(add.right, head.right - 6, 1), `Add a document is ${add.height} px tall, its words at ${add['font-size']}, at the head's right (${(head.right - add.right).toFixed(1)} px in)`);
  const doc = await measure(line('doc:spec'));
  const docName = await measure(`${line('doc:spec')} .mg-outline-name`, 'font-size', 'line-height', 'font-weight');
  const where = await measure(`${line('doc:spec')} .mg-outline-quiet`, 'font-size', 'line-height');
  const next = await measure(line('doc:torque'));
  const media = await measure(line('media'));
  const lastDoc = await measure(line('doc:rota'));
  said(near(doc.height, 38.5) && docName['font-size'] === '13px' && docName['line-height'] === '16.9px' && docName['font-weight'] === '400' && where['font-size'] === '12px' && where['line-height'] === '15.6px', `a document's line is ${doc.height} px, its name ${docName['font-size']} on ${docName['line-height']} at ${docName['font-weight']} over where it is at ${where['font-size']} on ${where['line-height']}`);
  said(near(next.y - doc.bottom, 4) && near(media.y - lastDoc.bottom, 10) && near(docName.x - twist.x, 6) && near(doc.y - head.bottom, 4), `lines ${next.y - doc.bottom} px apart and groups ${media.y - lastDoc.bottom}, a line's words ${docName.x - twist.x} px in from the head's fold`);

  // A document taken out; a group folded.
  await page.click(`${line('doc:torque')} .demo-docs-remove`);
  await page.waitForSelector(line('doc:torque'), { state: 'detached' });
  const counted = await page.evaluate((selector) => document.querySelector(`${selector} > .mg-outline-count`).textContent, line('documents'));
  await page.click(`${line('media')} > .mg-outline-name`);
  await page.waitForSelector(line('media:1'), { state: 'detached' });
  const box = await page.evaluate((selector) => document.querySelector(`${selector} > .mg-outline-twist`).textContent === '' && Boolean(document.querySelector(`${selector} .mg-outline-box`)), line('media'));
  await page.keyboard.press('Enter');
  await page.waitForSelector(line('media:1'));
  await page.click(`${line('documents')} .demo-docs-add`);
  await toast('Add a document');
  const stillOpen = await page.$(line('doc:spec'));
  said(counted === '2' && box && stillOpen !== null, `a document taken out by its × leaves the count ${counted}; a group's head, a boxed fold, folds by a press anywhere on it and opens by Enter, and Add a document is its own`);

  await page.mouse.move(1900, 1060);
  await pictures.look(page, 'tools-docs', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });

  // » folds the panel away.
  await page.click(`${panel} .mg-viewtabs-start button`);
  await page.waitForSelector(panel, { state: 'detached' });
  said(true, '» folds the tools panel away');
  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('tools'));
