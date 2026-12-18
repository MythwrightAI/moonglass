// Two outlines as two apps draw them (decision 0073), on the demo's Workspace (Alt+Shift+K) and Rail (Alt+Shift+Y):
//
// - the Workspace as a side panel: a head with its title and icon tools in place of the words, Collapse all and Expand
//   all by their icons, a search box brought the keyboard by its keys, narrowing the lines, ↓ into them and Esc clearing
//   it; boxed folds with a tree's lines, the app's icon on each line, the projects in bold; a tag as faint words, a
//   channel's members as lesser lines, the keyboard's line marked only while the panel has it, and the head's and lines'
//   measures as tokens (gap 43); the shot `outline-workspace`;
// - the Rail as a step rail: the keyboard landing on the step now and the app told where it is as it moves; ← and → on
//   a step left to the page and still opening and shutting a section; several states on one line, a note said and not
//   drawn, a tag; an action line run by Enter and by its keys, never opened; a section opened and shut by a click; the
//   shot `outline-rail`.
//
//   node test/outlines.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('outlines', said);
const browser = await launch();

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());

  // The Workspace: its head, not the tools' words.
  await page.keyboard.press('Alt+Shift+K');
  const ws = '.mg-view:not([hidden]) .mg-outline[data-label="Workspace"]';
  await page.waitForSelector(ws);
  const names = () => page.evaluate((ws) => [...document.querySelectorAll(`${ws} .mg-outline-line .mg-outline-name`)].map((one) => one.textContent), ws);
  const head = await page.evaluate((ws) => {
    const box = document.querySelector(ws);
    return {
      title: box.querySelector('.mg-outline-head-title')?.textContent,
      tools: [...box.querySelectorAll('.mg-outline-head-tool')].map((one) => `${one.getAttribute('aria-label')}:${one.querySelector('svg') ? 'icon' : 'words'}`),
      words: box.querySelectorAll('.mg-outline-tools').length,
      search: box.querySelector('.mg-outline-search input')?.placeholder,
      keys: box.querySelector('.mg-outline-search-keys')?.textContent,
    };
  }, ws);
  said(head.title === 'Workspace' && head.tools.join(',') === 'Collapse all:icon,Expand all:icon,New folder:icon,New page:icon,Fold the panel:icon' && head.words === 0 && head.search === 'Search the workspace' && head.keys === 'Alt+Shift+J', `a head of a title, icon tools (${head.tools.length}) and a search box with its keys, in place of the tools' words`);

  // Collapse all and Expand all by their icons.
  const all = (await names()).length;
  await page.click(`${ws} .mg-outline-head-tool[data-tool="collapse"]`);
  const collapsed = (await names()).join(',');
  await page.click(`${ws} .mg-outline-head-tool[data-tool="expand"]`);
  const expanded = (await names()).length;
  said(collapsed === 'Body line,Paint shop,Library' && expanded === all + 1, `Collapse all leaves the top (${collapsed}); Expand all opens every branch (${expanded} lines)`);

  // The lines as a side panel draws them: boxed folds, a tree's lines, the app's icons, the projects bold.
  const drawn = await page.evaluate((ws) => {
    const box = document.querySelector(ws);
    const line = (id) => box.querySelector(`.mg-outline-line[data-line="${id}"]`);
    return {
      boxes: box.querySelectorAll('.mg-outline-box').length,
      branches: box.querySelectorAll('.mg-outline-line[aria-expanded]').length,
      tees: box.querySelectorAll('.mg-outline-joint.is-tee').length,
      lasts: box.querySelectorAll('.mg-outline-joint.is-last').length,
      through: line('body-doors').querySelectorAll('.mg-outline-guide').length,
      icons: box.querySelectorAll('.mg-outline-icon svg').length,
      squares: box.querySelectorAll('.mg-kind').length,
      bold: getComputedStyle(line('body-line').querySelector('.mg-outline-name')).fontWeight,
      plain: getComputedStyle(line('body-board').querySelector('.mg-outline-name')).fontWeight,
      tag: line('body-notes').querySelector('.mg-outline-tag')?.textContent,
    };
  }, ws);
  said(drawn.boxes === drawn.branches && drawn.boxes === 5 && drawn.tees === 7 && drawn.lasts === 5 && drawn.through === 1, `boxed folds on each branch (${drawn.boxes}) and a tree's lines, ${drawn.tees} tees and ${drawn.lasts} ends, a line running past Doors under Body line`);
  said(drawn.icons === expanded && drawn.squares === 0 && drawn.bold === '600' && drawn.plain === '400' && drawn.tag === 'draft', `the app's icon on every line in place of the square (${drawn.icons}), a project bold (${drawn.bold}), a tag (${drawn.tag})`);
  await page.evaluate(() => document.activeElement?.blur());
  await page.mouse.move(700, 845);
  await pictures.look(page, 'outline-workspace', { clip: await page.locator('.mg-view:not([hidden]) .demo-outlines').boundingBox() });

  // Gap 43: a tag as faint words after its name, a channel's members as lesser lines, the keyboard's line marked only
  // while the outline has the keyboard, and the head's and lines' measures as tokens.
  const lesser = await page.evaluate((ws) => {
    const box = document.querySelector(ws);
    const line = (id) => box.querySelector(`.mg-outline-line[data-line="${id}"]`);
    const notes = line('body-notes');
    const name = notes.querySelector('.mg-outline-name').getBoundingClientRect();
    const tag = notes.querySelector('.mg-outline-tag');
    const member = line('paint-cleo');
    const cursor = box.querySelector('.mg-outline-line[tabindex="0"]');
    return {
      tagAfter: Math.round(tag.getBoundingClientRect().left - name.right),
      tagBorder: getComputedStyle(tag).borderTopWidth,
      tagInk: getComputedStyle(tag).color,
      faint: getComputedStyle(box).getPropertyValue('--mg-faint').trim(),
      member: { height: member.getBoundingClientRect().height, size: parseFloat(getComputedStyle(member).fontSize), tag: member.querySelector('.mg-outline-tag')?.textContent },
      thing: line('paint-colours').getBoundingClientRect().height,
      cursor: cursor?.dataset.line,
      cursorGround: cursor && getComputedStyle(cursor).backgroundColor,
    };
  }, ws);
  // Nothing is lit until somebody is there (moonglass-208): the first arrow lights the line the keyboard is on.
  await page.locator(`${ws} .mg-outline-line[tabindex="0"]`).focus();
  await page.keyboard.press('Home');
  await page.waitForSelector(`${ws} .mg-outline-line[aria-selected="true"]`);
  const marked = await page.evaluate((ws) => getComputedStyle(document.querySelector(`${ws} .mg-outline-line[aria-selected="true"]`)).backgroundColor, ws);
  await page.evaluate(() => document.activeElement?.blur());
  said(lesser.tagAfter >= 0 && lesser.tagAfter <= 8 && lesser.tagBorder === '0px' && lesser.member.height === 26 && lesser.member.size === 12.5 && lesser.member.tag === 'away' && lesser.thing === 28, `a tag as faint words just after its name (${lesser.tagAfter} px), a member's line ${lesser.member.height} px with ${lesser.member.size} px words beside a thing's ${lesser.thing} px`);
  said(Boolean(lesser.cursor) && lesser.cursorGround === 'rgba(0, 0, 0, 0)' && marked !== 'rgba(0, 0, 0, 0)', `the keyboard's line (${lesser.cursor}) not marked while the panel has no focus, marked once it has (${marked})`);
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'outline-title-size': 14, 'outline-title-weight': 700, 'outline-tool': 24, 'outline-tool-icon': 13, 'outline-tool-gap': 0, 'outline-height': 27, 'outline-small-height': 25, 'outline-small-size': 12, 'outline-keys-size': 11 }));
  const measured = await page.evaluate((ws) => {
    const box = document.querySelector(ws);
    const title = getComputedStyle(box.querySelector('.mg-outline-head-title'));
    return {
      title: `${title.fontSize} ${title.fontWeight}`,
      tool: box.querySelector('.mg-outline-head-tool').getBoundingClientRect().height,
      mark: box.querySelector('.mg-outline-head-tool .mg-icon').getBoundingClientRect().width,
      apart: [...box.querySelectorAll('.mg-outline-head-tool')].slice(0, 2).map((one) => one.getBoundingClientRect()).reduce((a, b) => b.left - a.right),
      line: box.querySelector('.mg-outline-line[data-line="paint-colours"]').getBoundingClientRect().height,
      member: box.querySelector('.mg-outline-line[data-line="paint-cleo"]').getBoundingClientRect().height,
      memberSize: getComputedStyle(box.querySelector('.mg-outline-line[data-line="paint-cleo"]')).fontSize,
      keys: getComputedStyle(box.querySelector('.mg-outline-search-keys')).fontSize,
    };
  }, ws);
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'outline-title-size': 13, 'outline-title-weight': 600, 'outline-tool': 22, 'outline-tool-icon': 15, 'outline-tool-gap': 2, 'outline-height': 28, 'outline-small-height': 26, 'outline-small-size': 12.5, 'outline-keys-size': 10.5 }));
  said(measured.title === '14px 700' && measured.tool === 24 && measured.mark === 13 && Math.abs(measured.apart) < 0.1 && measured.line === 27 && measured.member === 25 && measured.memberSize === '12px' && measured.keys === '11px', `the head's title (${measured.title}), its tools (${measured.tool} px, their marks ${measured.mark}, ${measured.apart} px apart), a line (${measured.line} px), a member's (${measured.member} px at ${measured.memberSize}) and the search's keys (${measured.keys}) by tokens`);

  // The search box: its keys bring the keyboard, the words narrow the lines, ↓ goes into them, Esc clears.
  await page.keyboard.press('Alt+Shift+J');
  await page.waitForFunction(() => document.activeElement?.closest('.mg-outline-search'), null, { timeout: 3000 }).catch(() => {});
  const inBox = await page.evaluate(() => Boolean(document.activeElement?.closest('.mg-outline-search')));
  await page.keyboard.type('door');
  const narrowed = (await names()).join(',');
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction(() => document.activeElement?.dataset.line, null, { timeout: 3000 }).catch(() => {});
  const down = await page.evaluate(() => document.activeElement?.dataset.line);
  await page.focus(`${ws} .mg-outline-search input`);
  await page.keyboard.press('Escape');
  const cleared = await page.evaluate((ws) => document.querySelector(`${ws} .mg-outline-search input`).value, ws);
  said(inBox && narrowed === 'Body line,Specs,Doors' && down === 'body-line' && cleared === '' && (await names()).length === expanded, `Alt+Shift+J puts the keyboard in the search box; "door" narrows the lines (${narrowed}), ↓ goes to the first (${down}), Esc clears it`);

  // Every word typed, in any order; nothing found said as Mythwright says it; the search of everything offered and
  // opened by Enter with the words written (gap 99).
  await page.focus(`${ws} .mg-outline-search input`);
  await page.keyboard.type('line body');
  const both = (await names()).join(',');
  const offered = await page.evaluate((ws) => {
    const line = document.querySelector(`${ws} .mg-outline-everywhere`);
    return line ? { says: line.querySelector('.mg-outline-everywhere-says').textContent, keys: line.querySelector('kbd')?.textContent, tall: Math.round(line.getBoundingClientRect().height) } : null;
  }, ws);
  await page.keyboard.press('Control+a');
  await page.keyboard.type('zzz never');
  const none = await page.locator(`${ws} .mg-outline-none`).textContent().catch(() => null);
  await page.keyboard.press('Control+a');
  await page.keyboard.type('paint');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.mg-search-all .mg-palette-field', { timeout: 3000 }).catch(() => {});
  const handed = await page.evaluate(() => document.querySelector('.mg-search-all .mg-palette-field')?.value ?? null);
  await page.keyboard.press('Escape');
  await page.focus(`${ws} .mg-outline-search input`);
  await page.keyboard.press('Escape');
  said(both.startsWith('Body line') && !both.includes('Paint shop') && offered?.says === 'Search everything for “line body”' && offered.keys === 'Ctrl+Shift+F' && offered.tall >= 27 && none === 'Nothing listed here says “zzz never”.' && handed === 'paint', `every word typed is found in any order (${both}); "${offered?.says}" offered with its keys; "${none}"; Enter hands "${handed}" to the search of everything`);

  // The Rail: the keyboard lands on the step now, and the app is told where it is.
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Alt+Shift+Y');
  const rail = '.mg-view:not([hidden]) .mg-outline[data-label="Rail"]';
  await page.waitForSelector(rail);
  await page.waitForFunction(() => document.activeElement?.dataset?.line === 'windows', null, { timeout: 3000 }).catch(() => {});
  const cursor = () => page.evaluate(() => document.querySelector('.mg-view:not([hidden]) .demo-rail-cursor')?.textContent);
  const landed = await page.evaluate(() => document.activeElement?.dataset?.line);
  const told = await cursor();
  await page.keyboard.press('ArrowDown');
  const followed = await cursor();
  said(landed === 'windows' && told === 'windows' && followed === 'look', `the keyboard lands on the step now (${landed}) and the app is told (${told}), then as it moves (${followed})`);

  // ← and → on a step are the page's: it moves its step in view; on a section they still open and shut it.
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  const sideways = await page.evaluate(() => ({ on: document.activeElement?.dataset?.line, moved: document.querySelector('.mg-view:not([hidden]) .demo-rail-moved')?.textContent }));
  const states = await page.evaluate((rail) => document.querySelector(`${rail} .mg-outline-line[data-line="look"]`)?.dataset.state, rail);
  await page.keyboard.press('Home');
  await page.keyboard.press('ArrowLeft');
  const shut = await page.evaluate((rail) => document.querySelector(`${rail} .mg-outline-line[data-line="setup"]`)?.getAttribute('aria-expanded'), rail);
  await page.keyboard.press('ArrowRight');
  said(sideways.on === 'look' && sideways.moved?.includes('→ look') && states === 'later in-view' && shut === 'false', `→ on a step moves the page's step (${sideways.moved?.trim()}), the keyboard staying (${sideways.on}); a line in two states (${states}); ← on a section shuts it`);

  // A note said and not drawn, and a tag drawn.
  const marks = await page.evaluate((rail) => {
    const stack = document.querySelector(`${rail} .mg-outline-line[data-line="stack"]`);
    const note = stack.querySelector('.mg-outline-note');
    return { said: stack.textContent.includes(', done'), wide: note?.getBoundingClientRect().width, tag: document.querySelector(`${rail} .mg-outline-line[data-line="graph"] .mg-outline-tag`)?.textContent };
  }, rail);
  said(marks.said && marks.wide <= 1 && marks.tag === 'new', `a note said to a screen reader and not drawn (${marks.wide} px), a tag drawn (${marks.tag})`);

  // An action line: quiet, its keys shown, run by Enter and by its keys, never opened.
  const toasts = () => page.evaluate(() => [...document.querySelectorAll('.mg-toast-text')].map((one) => one.textContent));
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.querySelector('.mg-view:not([hidden]) .mg-outline[data-label="Rail"] .mg-outline-line[data-line="look"]')?.classList.contains('is-now'), null, { timeout: 3000 }).catch(() => {});
  const ran = await page.evaluate((rail) => document.querySelector(`${rail} .mg-outline-line[data-line="look"]`)?.classList.contains('is-now'), rail);
  await page.keyboard.press('Alt+Shift+N');
  await page.waitForFunction(() => document.querySelector('.mg-view:not([hidden]) .mg-outline[data-label="Rail"] .mg-outline-line[data-line="board"]')?.classList.contains('is-now'), null, { timeout: 3000 }).catch(() => {});
  const keyed = await page.evaluate((rail) => document.querySelector(`${rail} .mg-outline-line[data-line="board"]`)?.classList.contains('is-now'), rail);
  const action = await page.evaluate((rail) => {
    const line = document.querySelector(`${rail} .mg-outline-line[data-line="add-step"]`);
    return { kind: line?.dataset.kind, keys: line?.querySelector('.mg-outline-keys')?.textContent, pin: Boolean(line?.querySelector('.mg-outline-buttons button')) };
  }, rail);
  const said2 = await toasts();
  said(ran && keyed && action.kind === 'action' && action.keys === 'Alt+Shift+N' && !said2.some((one) => one.includes('opened')), `an action line with its keys (${action.keys}) runs by Enter and by them, a step added each time, and is never opened`);

  // A section opened and shut by a click on its line.
  const section = `${rail} .mg-outline-line[data-line="build"]`;
  await page.click(`${section} .mg-outline-name`);
  const clickedShut = await page.getAttribute(section, 'aria-expanded');
  await page.click(`${section} .mg-outline-name`);
  const clickedOpen = await page.getAttribute(section, 'aria-expanded');
  said(clickedShut === 'false' && clickedOpen === 'true', 'a click on a section shuts it and opens it again');
  await page.evaluate(() => document.activeElement?.blur());
  await page.mouse.move(700, 845);
  await pictures.look(page, 'outline-rail', { clip: await page.locator('.mg-view:not([hidden]) .demo-rail').boundingBox(), mask: ['.mg-toasts'] });

  const left = await unreachable(page);
  said(left.length === 0, `every command has keys (${left.join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}
process.exit(end('outlines'));
