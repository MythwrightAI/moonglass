// A card's small parts as Mythwright draws them, on the demo's Card parts in its grid iron look: the card types as its
// settings list lines them (gap 133: its mark beside the words, a line 54 px tall, 8 px over and under it, its words at 12.5 on 18.125 and 1 px
// under the name); Times and a release's Cards under a small heading in capitals (gap 132: 13 px on 18.85 and the
// usual 11, at 650, the faint ink); a release's column its name over its cards, each a link a button tall (48.8 px for
// one card); a message's files with Add to project… beside each that is no project's file (gap 131), at 12 px and
// outside the chip, pressed and by the keys, and one that is a project's file saying where under its name and opened
// the app's way. Its shot `card-parts`.
//
//   node test/cardparts.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('cardparts', said);
const browser = await launch();
const body = '.mg-view:not([hidden]) .demo-cardparts';
const near = (a, b, by = 0.5) => Math.abs(a - b) <= by;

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
  await palette('Open view: Card parts');
  await viewOpened(page);
  await page.waitForSelector(`${body} [data-demo-types] .mg-boxed-line`);

  // Gap 133: a type's line as Mythwright's settings list.
  const lines = await page.evaluate((body) => [...document.querySelectorAll(`${body} [data-demo-types] .mg-boxed-line`)].map((line) => {
    const box = line.getBoundingClientRect();
    const name = line.querySelector('.mg-boxed-line-title').getBoundingClientRect();
    const says = line.querySelector('.mg-boxed-said');
    const at = getComputedStyle(says);
    return { height: box.height, top: name.y - box.y, name: name.height, left: line.querySelector('.mg-boxed-words').getBoundingClientRect().x - box.x, gap: says.getBoundingClientRect().y - name.bottom, size: at.fontSize, line: at.lineHeight, said: says.getBoundingClientRect().height };
  }), body);
  said(lines.length === 3 && lines.every((one) => near(one.height, 54, 0.1) && near(one.top, 8, 0.1) && near(one.gap, 1, 0.1) && near(one.name, 18.85, 0.05) && one.size === '12.5px' && near(one.said, 18.125, 0.1)), `each type's line is ${lines[0].height.toFixed(2)} px tall with the rule between them, its name ${lines[0].top} px down on ${lines[0].name.toFixed(2)} and what it is for ${lines[0].gap.toFixed(2)} px under it at ${lines[0].size} on ${lines[0].said.toFixed(3)}`);

  // Gap 132: the small headings.
  const heads = await page.evaluate((body) => ['[data-demo-times]', '[data-demo-release]'].map((part) => {
    const head = document.querySelector(`${body} ${part} .mg-small-heading`);
    const at = getComputedStyle(head);
    return { tag: head.tagName, size: at.fontSize, height: head.getBoundingClientRect().height, weight: at.fontWeight, caps: at.textTransform, spacing: at.letterSpacing, colour: at.color, faint: getComputedStyle(document.documentElement).getPropertyValue('--mg-faint').trim() };
  }), body);
  const faint = await page.evaluate(() => {
    const probe = document.createElement('span');
    probe.style.color = 'var(--mg-faint)';
    document.body.append(probe);
    const colour = getComputedStyle(probe).color;
    probe.remove();
    return colour;
  });
  said(heads[0].tag === 'H3' && heads[0].size === '13px' && near(heads[0].height, 18.85, 0.05) && heads[1].size === '11px' && heads.every((one) => one.weight === '650' && one.caps === 'uppercase' && one.colour === faint), `Times is headed in capitals at ${heads[0].size} on ${heads[0].height.toFixed(2)}, the release's Cards at ${heads[1].size}, both at ${heads[0].weight} in the faint ink (${heads[0].colour}), ${heads[0].spacing} between letters`);

  // A release's column: its name over its cards, each a link as tall as a button.
  const columns = await page.evaluate((body) => [...document.querySelectorAll(`${body} .demo-cardparts-column`)].map((column) => {
    const link = column.querySelector('.mg-button.link');
    const at = getComputedStyle(link);
    return { height: column.getBoundingClientRect().height, cards: column.querySelectorAll('li').length, link: link.getBoundingClientRect().height, underline: at.textDecorationLine, border: at.borderTopWidth, ground: at.backgroundColor };
  }), body);
  const one = columns.find((column) => column.cards === 1);
  said(one && near(one.height, 48.85, 0.2) && columns.every((column) => near(column.link, 28) && column.underline === 'underline' && column.border === '0px' && column.ground === 'rgba(0, 0, 0, 0)'), `a release's column of one card is ${one?.height.toFixed(2)} px tall, each card a link ${columns[0].link} px tall, underlined with no box`);
  await page.mouse.move(1590, 990);
  // What the pointer left fades back as it goes: the shot waits for every fade to end (a card type's line was taken mid-way).
  await page.waitForFunction(() => document.getAnimations().every((one) => !(one instanceof CSSTransition) || one.playState !== 'running'), null, { timeout: 3000 }).catch(() => {});
  await pictures.look(page, 'card-parts', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });
  await page.click(`${body} [data-card="line-19"]`);
  await page.waitForSelector('.mg-toast:has-text("line-19 opened on its board")');
  said(true, 'a card of the release pressed is opened');

  // Gap 131: Add to project… beside each file that is no project's file.
  const files = await page.evaluate((body) => [...document.querySelectorAll(`${body} [data-demo-files] .mg-attachments > li`)].map((li) => {
    const chip = li.classList.contains('mg-attachment') ? li : li.querySelector('.mg-attachment');
    const act = li.querySelector('.mg-attachment-act');
    return { name: li.querySelector('.mg-attachment-name').textContent, note: li.querySelector('.mg-attachment-note')?.textContent ?? null, act: act?.textContent ?? null, size: act ? getComputedStyle(act).fontSize : null, apart: act ? act.getBoundingClientRect().x - chip.getBoundingClientRect().right : null, outside: act ? !chip.contains(act) : null };
  }), body);
  said(files.length === 3 && files[0].note === 'body-line/logs/torque-log.csv' && files[0].act === null && files.slice(1).every((one) => one.act === 'Add to project…' && one.size === '12px' && near(one.apart, 6) && one.outside), `a project's file says where it is (${files[0].note}) with no act; each other has Add to project… at ${files[1].size}, ${files[1].apart} px from its chip and outside it`);
  await page.click(`${body} [data-demo-files] .mg-attachment-open[aria-label="View torque-log.csv"]`);
  await page.waitForSelector('.mg-toast:has-text("opened beside the channel")');
  const viewer = await page.evaluate(() => Boolean(document.querySelector('.mg-viewer')));
  said(!viewer, "a project's file pressed is opened the app's way, beside the channel, and the viewer stays shut");
  // Send Escape as soon as the viewer mounts, before the browser paints its first frame.
  const chip = page.locator(`${body} [data-demo-files] .mg-attachment-open[aria-label="View booth-notes.txt"]`);
  const immediate = await chip.evaluate(async (button) => {
    const panel = button.closest('.demo-cardparts');
    let escaped = false;
    const onKey = (event) => { if (event.key === 'Escape') escaped = true; };
    panel.addEventListener('keydown', onKey);
    button.focus();
    button.click();
    await Promise.resolve();
    const focused = Boolean(document.activeElement.closest('.mg-viewer'));
    document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    panel.removeEventListener('keydown', onKey);
    await Promise.resolve();
    return { focused, escaped, returned: document.activeElement === button && panel.isConnected };
  });
  said(immediate.focused && !immediate.escaped && immediate.returned, `Escape before paint closes the file and returns to the card without reaching it (${JSON.stringify(immediate)})`);
  await page.waitForSelector('.mg-viewer', { state: 'detached', timeout: 3000 });
  await page.click(`${body} [data-demo-files] li:has(.mg-attachment-name:text-is("seal-spec.md")) .mg-attachment-act`);
  await page.waitForFunction((body) => [...document.querySelectorAll(`${body} [data-demo-files] .mg-attachment-note`)].some((one) => one.textContent === 'body-line/files/seal-spec.md'), body);
  // By the keys: Tab from the chip to its act, Enter.
  await page.focus(`${body} [data-demo-files] .mg-attachment-open[aria-label="View booth-notes.txt"]`);
  await page.keyboard.press('Tab');
  const focused = await page.evaluate(() => document.activeElement?.textContent);
  await page.keyboard.press('Enter');
  await page.waitForFunction((body) => document.querySelectorAll(`${body} [data-demo-files] .mg-attachment-act`).length === 0, body);
  said(focused === 'Add to project…', `Add to project… pressed and by Tab and Enter (${focused}) adds the file, which then says where it is and has no act`);
  await page.click(`${body} [data-demo-files] .mg-attachment-open[aria-label="View booth-notes.txt"]`);
  await page.waitForSelector('.mg-toast:has-text("booth-notes.txt opened beside the channel")');

  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('cardparts'));
