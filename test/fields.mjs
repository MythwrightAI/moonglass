// Fields and pickers (decision 0028), on the demo's New order (Alt+O): a select that looks like a field, by the arrows
// and letters; a colour typed and moved in its picker by the arrows; a date that cannot be read said under its field,
// then chosen in a calendar by the keys; a tag box by offers, a comma and Backspace; a group of fields turned off; and
// the order refused field by field, as a server would, then placed. Then, with the parts alone, what a box opens beside a
// refusal and as the keyboard leaves it (moonglass-393). Its shots are held to their baselines.
//
//   node test/fields.mjs [address] [--shots] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { toneOf } from '../src/core/tone.ts';
import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, viewOpened, waitForBadge } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';

const address = await ownPage();
const { said, end } = reporter();
const pictures = baselines('fields', said);
const browser = await launch();

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full&today=2026-12-13`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Alt+o');
  await page.waitForTimeout(400);
  said((await page.locator('.mg-dialog[aria-label="New order"]').count()) === 1, 'Alt+O opens New order');

  // The select: ↓ opens its list on the choice made, a letter goes to what starts with it, Enter chooses.
  await page.focus('.mg-dialog .mg-select');
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(200);
  const listed = await page.locator('.mg-listbox [role="option"]').count();
  await page.keyboard.press('r');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  const model = await page.evaluate(() => ({ value: document.querySelector('.mg-dialog .mg-select-value')?.textContent, open: document.querySelectorAll('.mg-listbox').length, focused: document.activeElement?.classList.contains('mg-select') }));
  said(listed === 5 && model.value === 'Roadster' && model.open === 0 && model.focused, `the select lists its choices by ↓, a letter goes to one, Enter chooses it and the keyboard stays (${model.value})`);

  // The colour: typed as hex; in the picker the arrows move its point, Esc gives the keyboard back.
  await page.fill('.mg-colourfield .mg-input', '#000');
  await page.waitForTimeout(100);
  const black = await page.evaluate(() => getComputedStyle(document.querySelector('.mg-colour-swatch')).backgroundColor);
  await page.click('.mg-colour-swatch');
  await page.waitForTimeout(250);
  const inSquare = await page.evaluate(() => document.activeElement?.classList.contains('mg-colour-square'));
  for (let i = 0; i < 5; i += 1) await page.keyboard.press('Shift+ArrowUp');
  await page.waitForTimeout(100);
  const lifted = await page.inputValue('.mg-colourfield .mg-input');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);
  said(black === 'rgb(0, 0, 0)' && inSquare && lifted !== '#000000' && (await page.locator('.mg-colourpicker').count()) === 0, `a colour is typed as hex, moved in its picker by the arrows (${lifted}), and Esc closes the picker`);
  await page.fill('.mg-colourfield .mg-input', '#000000');

  // The date: what cannot be read is said under the field; in the calendar the keys choose one.
  await page.fill('.mg-datefield .mg-input', 'next week');
  await page.keyboard.press('Tab');
  await page.waitForTimeout(150);
  const problem = await page.evaluate(() => {
    const field = document.querySelector('.mg-datefield .mg-input');
    const said = document.getElementById(field.getAttribute('aria-describedby') ?? '');
    return { text: said?.textContent, role: said?.getAttribute('role'), invalid: field.getAttribute('aria-invalid') };
  });
  said(/is not a date: write it as/.test(problem.text ?? '') && problem.role === 'alert' && problem.invalid === 'true', `a date that cannot be read is said under its field (${problem.text})`);
  await page.focus('.mg-datefield .mg-input');
  await page.keyboard.press('Alt+ArrowDown');
  await page.waitForTimeout(300);
  const today = await page.evaluate(() => document.activeElement?.getAttribute('aria-label'));
  await pictures.look(page, 'fields-calendar', { mask: ['.mg-topbar .mg-spark'] });
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('PageDown');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(250);
  const due = await page.evaluate(() => ({ value: document.querySelector('.mg-datefield .mg-input').value, said: document.querySelector('.mg-datefield .mg-input').getAttribute('aria-invalid'), open: document.querySelectorAll('.mg-calendar').length }));
  said(today === '2026-12-13' && due.value === '2027-01-14' && due.said === null && due.open === 0, `Alt+↓ opens the calendar on today; → a day, PageDown a month, Enter chooses it (${due.value})`);

  // The tags: offered as words are typed, ↓ and Enter take one; a comma adds what was typed; Backspace the last.
  await page.click('.mg-tagbox-input');
  await page.keyboard.type('ro');
  await page.waitForTimeout(150);
  const offers = await page.locator('.mg-listbox [role="option"]').allTextContents();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Custom paint,');
  const tones = await page.locator('.mg-tag').evaluateAll((tags) => tags.map((tag) => ({
    name: tag.textContent, tone: Number(tag.dataset.tone), ink: getComputedStyle(tag).getPropertyValue('--mg-tag'),
  })));
  said(tones.length === 3 && tones.every(({ name, tone, ink }) => tone === toneOf(name) && ink.trim()), 'each word tag takes the kit’s tone for its name');
  const tags = await page.locator('.mg-tag').allTextContents();
  await page.keyboard.press('Backspace');
  const after = await page.locator('.mg-tag').allTextContents();
  said(offers[0] === 'Roof rails' && tags.join() === 'Tow bar,Roof rails,Custom paint' && after.join() === 'Tow bar,Roof rails', `a tag box offers as one types, takes an offer by ↓ Enter and words by a comma, and Backspace the last (${tags.join(', ')})`);
  await page.keyboard.press('Escape');
  said(await page.evaluate(() => document.querySelector('.mg-fieldset input').closest('fieldset').disabled), 'a group of fields can be turned off together');

  // Gap 76: a choice of cards, each with its sentence: labelled by its field, the arrows choosing along, a press choosing.
  const choices = '.mg-dialog .mg-choices';
  const group = await page.evaluate((choices) => { const one = document.querySelector(choices); return { label: document.getElementById(one.getAttribute('aria-labelledby'))?.textContent.trim(), says: [...one.querySelectorAll('.mg-choice-says')].map((each) => each.textContent), chosen: one.querySelector('[aria-checked="true"]')?.dataset.choice }; }, choices);
  await page.focus(`${choices} [role="radio"][tabindex="0"]`);
  await page.keyboard.press('ArrowRight');
  const byKey = await page.evaluate((choices) => ({ chosen: document.querySelector(`${choices} [aria-checked="true"]`)?.dataset.choice, focused: document.activeElement?.dataset.choice }), choices);
  await page.keyboard.press('End');
  const last = await page.evaluate((choices) => document.querySelector(`${choices} [aria-checked="true"]`)?.dataset.choice, choices);
  await page.click(`${choices} [data-choice="truck"]`);
  const pressed = await page.evaluate((choices) => document.querySelector(`${choices} [aria-checked="true"]`)?.dataset.choice, choices);
  said(group.label === 'Delivery' && group.chosen === 'truck' && group.says.length === 3 && byKey.chosen === 'rail' && byKey.focused === 'rail' && last === 'gate' && pressed === 'truck', `a choice of cards labelled by its field (${group.label}), each with its sentence; → chooses ${byKey.chosen}, End ${last}, a press ${pressed}`);

  // Refused field by field, as a server would; then placed.
  await page.click('.demo-order-send');
  await page.waitForTimeout(250);
  const refused = await page.evaluate(() => [...document.querySelectorAll('.mg-field-problem')].map((one) => one.textContent));
  await pictures.look(page, 'fields-refused', { mask: ['.mg-topbar .mg-spark'] });
  said(refused.length === 1 && /no pure black/.test(refused[0]), `a refusal is said under the field it is about (${refused.join(' | ')})`);
  await page.click('.mg-colour-swatch');
  await page.waitForTimeout(250);
  await page.click('.mg-colour-swatches button[aria-label="#2f6fd6"]');
  await page.waitForTimeout(150);
  await page.click('.demo-order-send');
  await page.waitForTimeout(500);
  const placed = await page.evaluate(() => ({ open: document.querySelectorAll('.mg-dialog').length, toast: document.querySelector('.mg-toast-text')?.textContent }));
  said(placed.open === 0 && placed.toast === 'Order for a Roadster, due 2027-01-14', `the order is placed once nothing is refused (${placed.toast})`);
  said(errors.length === 0, `the page threw nothing${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  await page.close();
} finally {
  await browser.close();
}

// moonglass-393, with the parts alone: what a box opens never stands on the sentence that says why it refused, and a list
// closes as the keyboard leaves its box. Its own browser, which keeps its scroll bars, one being pulled.
const barred = await launch({ scrollbars: true });
const WHY = 'Nobody may add Secret here, since it is kept for the people who run the yard and no one else.';
const open = '.mg-popup[data-presence="shown"]';

/** A page with boxes of the parts alone, in a column at the window's top left. */
async function boxes(options) {
  const context = await barred.newContext({ viewport: { width: 1440, height: 860 }, colorScheme: 'dark', ...options });
  const page = await context.newPage();
  page.errors = [];
  page.on('pageerror', (error) => page.errors.push(error.message));
  await page.goto(`${address}/?still&tier=full&today=2026-12-13`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate((WHY) => {
    const { preact, hooks, jsx, kit } = window.moonglassParts;
    const { jsx: h, jsxs } = jsx;
    document.activeElement?.blur();
    const holder = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'check-lists' }));
    holder.style.cssText = 'position:fixed;left:20px;top:20px;width:330px;z-index:100;box-sizing:border-box;padding:12px;background:var(--mg-panel-solid)';
    document.head.appendChild(Object.assign(document.createElement('style'), { textContent: '#check-lists .mg-listbox { max-height: 130px; }' }));
    const names = ['Secret', 'Secret door', 'Secret hatch', 'Secret lamp', 'Secret shelf', 'Secret seat', 'Secret roof', 'Secret step'];
    const Tags = ({ label }) => {
      const [tags, setTags] = hooks.useState([]);
      const [problem, setProblem] = hooks.useState(null);
      const change = (next) => {
        const no = next.includes('Secret') ? WHY : null;
        setProblem(no);
        if (!no) setTags(next);
        return no;
      };
      return h(kit.Field, { label, problem, children: h(kit.TagBox, { label, tags, all: names, onChange: change }) });
    };
    const models = ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight'];
    const one = {
      select: (said) => h(kit.Field, { label: 'Model', ...said, children: h(kit.Select, { label: 'Model', value: 'One', options: models, onChange: () => {} }) }),
      date: (said) => h(kit.Field, { label: 'Due', ...said, children: h(kit.DateField, { label: 'Due', value: '2026-12-13', onChange: () => {} }) }),
      colour: (said) => h(kit.Field, { label: 'Paint', ...said, children: h(kit.ColourField, { label: 'Paint', value: '#2f6fd6', swatches: ['#2f6fd6'], onChange: () => {} }) }),
      tags: () => h(Tags, { label: 'First' }),
    };
    // Twenty to choose from, the seventeenth chosen (moonglass-395).
    const trees = ['Alder', 'Ash', 'Aspen', 'Beech', 'Birch', 'Cedar', 'Cherry', 'Chestnut', 'Elm', 'Fir', 'Hazel', 'Holly', 'Larch', 'Lime', 'Maple', 'Oak', 'Pine', 'Poplar', 'Rowan', 'Willow'];
    one.long = () => h(kit.Field, { label: 'Tree', children: h(kit.Select, { label: 'Tree', value: 'Pine', options: trees, onChange: () => {} }) });
    one.tagged = () => h(kit.Field, { label: 'Tree', children: h(kit.TagSelect, { label: 'Tree', value: 'Pine', options: trees.map((value) => ({ value })), onPick: () => {} }) });
    one.grouped = () => h(kit.Field, { label: 'Tree', children: h(kit.Select, { label: 'Tree', value: 'Alder', options: trees.map((value, i) => ({ value, label: value, group: i < 10 ? 'First ten' : 'Second ten' })), onChange: () => {} }) });
    one.pills = () => h(kit.PillBox, { label: 'Trees', chosen: [], options: trees, onChange: () => {} });
    const tall = () => h('div', { style: { height: '600px' } });
    one.dialog = () => h(kit.Dialog, { open: true, onClose: () => {}, label: 'Planting', children: jsxs(preact.Fragment, { children: [tall(), one.long(), tall()] }) });
    const after = () => h('button', { type: 'button', class: 'mg-button', id: 'after', children: 'After' });
    let drawn = 0;
    window.scene = (kind, said = { problem: WHY }) => {
      drawn += 1;
      holder.style.top = '20px';
      const children =
        kind === 'pair'
          ? jsxs(preact.Fragment, { children: [h(Tags, { label: 'First' }), h(Tags, { label: 'Second' }), after()] })
          : kind === 'last'
            ? jsxs(preact.Fragment, { children: [one[said.of](said), after()] })
            : one[kind](said);
      preact.render(h(preact.Fragment, { children }, drawn), holder);
    };
  }, WHY);
  return page;
}

const settled = (page) => page.evaluate(() => new Promise((done) => setTimeout(done, 350)));
/** Where the field's box, its sentence and what it has opened each stand. */
const stands = (page) =>
  page.evaluate((open) => {
    const at = (element) => element && element.getBoundingClientRect().toJSON();
    const field = document.querySelector('#check-lists .mg-field');
    const sentence = field.querySelector(':scope > .mg-field-problem, :scope > .mg-field-hint');
    return { box: at(field.querySelector(':scope > :is(.mg-tagbox, .mg-select, .mg-datefield, .mg-colourfield)')), sentence: at(sentence), line: sentence && parseFloat(getComputedStyle(sentence).fontSize), pane: at(document.querySelector(open)), height: innerHeight, width: innerWidth };
  }, open);
const clear = ({ box, sentence, pane, height, width }) => Boolean(pane && sentence) && (pane.top >= sentence.bottom - 0.5 || pane.bottom <= box.top + 0.5) && pane.top >= 0 && pane.bottom <= height && pane.left >= 0 && pane.right <= width;
const opening = {
  tags: async (page) => {
    await page.click('#check-lists .mg-tagbox-input');
    await page.keyboard.type('Secret');
    await page.waitForSelector(open);
    await page.keyboard.press('Enter');
    await page.waitForSelector('#check-lists .mg-field-problem');
  },
  select: async (page) => {
    await page.focus('#check-lists .mg-select');
    await page.keyboard.press('ArrowDown');
  },
  date: (page) => page.click('#check-lists .mg-datefield .mg-field-button'),
  colour: (page) => page.click('#check-lists .mg-colour-swatch'),
};
/** Puts the column at the window's top, or so that it ends 24 px over its foot. */
const put = (page, where) =>
  page.evaluate((where) => {
    const holder = document.getElementById('check-lists');
    holder.style.top = where === 'top' ? '20px' : `${innerHeight - holder.offsetHeight - 24}px`;
  }, where);

try {
  const page = await boxes();
  for (const kind of ['tags', 'select', 'date', 'colour']) {
    const wrong = [];
    let wrapped = false;
    for (const scheme of ['dark', 'light']) {
      for (const width of [1440, 400]) {
        for (const where of ['top', 'foot']) {
          await page.emulateMedia({ colorScheme: scheme });
          await page.setViewportSize({ width, height: 860 });
          await page.evaluate((kind) => window.scene(kind), kind);
          await settled(page);
          await put(page, where);
          await opening[kind](page);
          await settled(page);
          const found = await stands(page);
          wrapped ||= found.sentence.height > found.line * 1.8;
          if (!clear(found)) wrong.push(`${scheme} ${width} ${where}`);
          await page.keyboard.press('Escape');
        }
      }
    }
    said(wrong.length === 0 && wrapped, `${kind}: what is opened stands clear of a two-line refusal, under it or over the box, near the top and the foot, dark and light, wide and narrow${wrong.length ? ` (not at ${wrong.join(', ')})` : ''}`);
  }
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.setViewportSize({ width: 1440, height: 860 });

  // A hint is no refusal: the list stands 2 px under its box, as ever.
  await page.evaluate(() => window.scene('select', { hint: 'Any of them' }));
  await settled(page);
  await opening.select(page);
  await settled(page);
  const hinted = await stands(page);
  said(Math.abs(hinted.pane.top - hinted.box.bottom - 2) <= 1, `with a hint alone the list stands under its box as before (${Math.round(hinted.pane.top - hinted.box.bottom)} px)`);
  await page.keyboard.press('Escape');

  // Too low for it on either side: it is made shorter, and the line the keys light stays in sight.
  await page.setViewportSize({ width: 1440, height: 300 });
  // The list at the kit's own height here, so that it is the window that shortens it.
  const own = await page.addStyleTag({ content: '#check-lists .mg-listbox { max-height: 240px; }' });
  for (const kind of ['select', 'date', 'colour']) {
    await page.evaluate((kind) => window.scene(kind), kind);
    await settled(page);
    await page.evaluate(() => (document.getElementById('check-lists').style.top = '60px'));
    await opening[kind](page);
    await settled(page);
    if (kind === 'select') await page.keyboard.press('End');
    await settled(page);
    const found = await stands(page);
    const lit = kind !== 'select' || (await page.evaluate(() => {
      const line = document.querySelector('.mg-listbox [data-current]').getBoundingClientRect();
      const list = document.querySelector('.mg-listbox').getBoundingClientRect();
      return line.top >= list.top - 1 && line.bottom <= list.bottom + 1;
    }));
    said(clear(found) && lit, `${kind}: in a window too low for it on either side it is made shorter and stays off the sentence (${Math.round(found.pane.height)} px)`);
    await page.keyboard.press('Escape');
  }
  await page.setViewportSize({ width: 1440, height: 860 });
  await own.evaluate((style) => style.remove());

  /** What is open, and where the keyboard is. */
  const where = () =>
    page.evaluate((open) => ({
      lists: [...document.querySelectorAll(open)].map((one) => one.getAttribute('aria-label')).join(),
      at: document.activeElement?.id === 'after' ? 'After' : (document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.tagName),
      line: Boolean(document.activeElement?.matches('input')),
    }), open);
  const first = '.mg-tagbox-input[aria-label="First"]';
  await page.evaluate(() => window.scene('pair'));
  await settled(page);
  await page.click(first);
  await settled(page);
  const scrolls = await page.evaluate((open) => { const list = document.querySelector(`${open} .mg-listbox`); return list.scrollHeight > list.clientHeight; }, open);
  await page.keyboard.press('Tab');
  await settled(page);
  const on = await where();
  await page.keyboard.press('Shift+Tab');
  await settled(page);
  const back = await where();
  said(scrolls && on.lists === 'Second: offered' && on.at === 'Second' && on.line && back.lists === 'First: offered' && back.at === 'First' && back.line, `Tab from a box whose list scrolls goes to the next box with its list alone open, and Shift+Tab back (${on.at}: ${on.lists}; ${back.at}: ${back.lists})`);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await settled(page);
  const out = await where();
  said(out.at === 'After' && out.lists === '', `Tab from the last box to a button leaves no list open (${out.at}: ${out.lists || 'none'})`);

  // Shift+Tab to a tag's × in the same box: it is reached and pressed.
  await page.evaluate(() => window.scene('pair'));
  await settled(page);
  await page.click(first);
  await page.keyboard.type('Lamps,');
  await page.waitForSelector('#check-lists .mg-tag');
  await page.keyboard.press('Shift+Tab');
  const cross = await where();
  await page.keyboard.press('Enter');
  await settled(page);
  said(cross.at === 'Remove Lamps' && (await page.locator('#check-lists .mg-tag').count()) === 0, `Shift+Tab reaches a tag's × in the same box, and it is pressed (${cross.at})`);

  // The list's scroll bar pulled, its edge pressed, an offer pressed; what was typed stays as the box is left.
  await page.evaluate(() => window.scene('pair'));
  await settled(page);
  await page.click(first);
  await settled(page);
  const bar = await page.evaluate((open) => { const list = document.querySelector(`${open} .mg-listbox`); return { ...list.getBoundingClientRect().toJSON(), wide: list.offsetWidth - list.clientWidth }; }, open);
  await page.mouse.move(bar.right - bar.wide / 2, bar.top + 25);
  await page.mouse.down();
  await page.mouse.move(bar.right - bar.wide / 2, bar.top + 90, { steps: 5 });
  await page.mouse.up();
  await settled(page);
  // The edge is the pane's own, not a line of the list.
  const edge = await page.evaluate((open) => {
    const pane = document.querySelector(open);
    const { left, top } = pane.getBoundingClientRect();
    const point = { x: Math.ceil(left), y: Math.round(top) + 20 };
    return { ...point, own: document.elementFromPoint(point.x, point.y) === pane };
  }, open);
  await page.mouse.click(edge.x, edge.y);
  await settled(page);
  const pulled = await page.evaluate((open) => ({ top: document.querySelector(`${open} .mg-listbox`)?.scrollTop ?? -1, at: document.activeElement?.getAttribute('aria-label') }), open);
  said(bar.wide > 0 && edge.own && pulled.top > 0 && pulled.at === 'First',`the list's scroll bar is pulled and its edge pressed: the list stays, the keyboard in its box (${pulled.top} px, ${pulled.at})`);
  const offer = await page.locator(`${open} [role="option"]`).nth(4).textContent();
  await page.locator(`${open} [role="option"]`).nth(4).click();
  await page.waitForSelector('#check-lists .mg-tag');
  const taken = await page.locator('#check-lists .mg-tag').allTextContents();
  said(taken.join() === offer && (await where()).at === 'First', `an offer pressed with the mouse is taken (${taken.join()})`);
  await page.keyboard.type('half');
  await page.keyboard.press('Tab');
  await settled(page);
  said((await page.inputValue(first)) === 'half', 'what stands typed and is no tag stays as the box is left');

  // The boxes of other kinds: left by Tab, nothing of theirs stays open.
  for (const kind of ['select', 'colour']) {
    await page.evaluate((of) => window.scene('last', { of }), kind);
    await settled(page);
    await opening[kind](page);
    await settled(page);
    for (let i = 0; i < 60 && (await where()).at !== 'After'; i += 1) await page.keyboard.press('Tab');
    await settled(page);
    const at = await where();
    said(at.at === 'After' && at.lists === '', `${kind}: Tab past it leaves nothing of it open (${at.at}: ${at.lists || 'none'})`);
  }
  // A calendar holds Tab inside itself, so the keyboard does not leave it that way.
  await page.evaluate(() => window.scene('last', { of: 'date' }));
  await settled(page);
  await opening.date(page);
  await settled(page);
  for (let i = 0; i < 12; i += 1) await page.keyboard.press('Tab');
  said(await page.evaluate(() => Boolean(document.activeElement?.closest('.mg-calendar'))), 'a calendar keeps Tab inside itself, as before');
  said(page.errors.length === 0, `the boxes threw nothing${page.errors.length ? `: ${page.errors.join(' | ')}` : ''}`);
  await page.context().close();

  const touch = await boxes({ viewport: { width: 400, height: 800 }, hasTouch: true, isMobile: true });
  await touch.evaluate(() => window.scene('pair'));
  await settled(touch);
  await touch.tap('.mg-tagbox-input[aria-label="First"]');
  await settled(touch);
  const tapped = await touch.locator(`${open} [role="option"]`).nth(1).textContent();
  await touch.locator(`${open} [role="option"]`).nth(1).tap();
  await touch.waitForSelector('#check-lists .mg-tag', { timeout: 5000 });
  said((await touch.locator('#check-lists .mg-tag').allTextContents()).join() === tapped, `an offer pressed with a finger is taken (${tapped})`);
  await touch.context().close();

  // moonglass-395: in a long list the line the keys light stays in sight; the pointer never makes the list scroll.
  const long = await boxes();
  const list = `${open} .mg-listbox`;
  /** The lit line, whether it is whole inside its list, and how far the list is scrolled. */
  const seen = () =>
    long.evaluate((list) => {
      const box = document.querySelector(list);
      const lit = box.querySelector('[data-current]');
      const [outer, inner] = [box, lit].map((one) => one.getBoundingClientRect());
      const head = lit.previousElementSibling?.matches('.mg-listbox-head') ? lit.previousElementSibling.getBoundingClientRect() : null;
      return { lit: lit.textContent, whole: inner.top >= outer.top - 1 && inner.bottom <= outer.bottom + 1, headed: head && head.top >= outer.top - 1, top: box.scrollTop, scrolls: box.scrollHeight > box.clientHeight };
    }, list);
  const pressed = async (key, times = 1) => {
    for (let i = 0; i < times; i += 1) await long.keyboard.press(key);
    await settled(long);
    return seen();
  };
  for (const [kind, box] of [['long', '.mg-select'], ['tagged', '.mg-tagselect']]) {
    await long.evaluate((kind) => window.scene(kind), kind);
    await settled(long);
    await long.focus(`#check-lists ${box}`);
    const opened = await pressed('ArrowDown');
    await long.keyboard.press('Escape');
    const again = await pressed('ArrowDown');
    await long.keyboard.press('Escape');
    await settled(long);
    const anew = await pressed('ArrowDown');
    said(opened.scrolls && [opened, again, anew].every((one) => one.lit === 'Pine' && one.whole), `${kind}: opened, and opened again, the choice made is seen whole (${[opened, again, anew].map((one) => `${one.lit} ${one.whole}`).join(', ')})`);
    const walk = [await pressed('Home'), await pressed('End'), await pressed('Home'), await pressed('ArrowDown', 11), await pressed('ArrowUp', 11), await pressed('ArrowUp'), await pressed('w')];
    said(walk.every((one) => one.whole), `${kind}: Home, End, ↓ past the ninth, ↑ past the top and a letter typed each leave the lit line whole in the list (${walk.map((one) => `${one.lit} ${one.whole}`).join(', ')})`);

    // The pointer lights a line half out of sight and the list stays; the wheel scrolls it and it stays there.
    await pressed('End');
    const half = await long.evaluate((list) => {
      const box = document.querySelector(list);
      const lines = [...box.querySelectorAll('[role="option"]')];
      const line = lines[6];
      box.scrollTop += line.getBoundingClientRect().top + line.offsetHeight / 2 - box.getBoundingClientRect().top;
      const outer = box.getBoundingClientRect();
      return { x: outer.left + 40, y: outer.top + 3, name: line.textContent, top: box.scrollTop };
    }, list);
    await long.mouse.move(half.x, half.y);
    await settled(long);
    const under = await seen();
    said(under.lit === half.name && !under.whole && under.top === half.top, `${kind}: the mouse over a line half out of sight lights it, and the list has not moved (${under.lit}, ${under.top} of ${half.top})`);
    await long.mouse.wheel(0, -60);
    await settled(long);
    const wheeled = await seen();
    await long.mouse.move(half.x + 4, half.y + 40);
    await settled(long);
    const rested = await seen();
    said(wheeled.top < half.top && rested.top === wheeled.top, `${kind}: the wheel scrolls it, and it stays where it was scrolled to (${wheeled.top}, then ${rested.top})`);
    // The mouse left resting over the list takes nothing from the keys.
    const rest = await pressed('End');
    const home = await pressed('Home');
    said(rest.whole && home.whole && rest.lit === 'Willow', `${kind}: with the mouse resting over the list, End and Home still show their lines (${rest.lit}, ${home.lit})`);
    // Scrolled away by the wheel, the key that lights the same line again shows it.
    await long.mouse.wheel(0, 2000);
    await settled(long);
    const same = await pressed('Home');
    said(same.whole, `${kind}: Home on the first line, scrolled out of sight, shows it (${same.lit} ${same.whole})`);
    await long.mouse.move(1400, 800);
    await long.keyboard.press('Escape');
  }

  // A heading over the first line of a group is shown with it.
  await long.evaluate(() => window.scene('grouped'));
  await settled(long);
  await long.focus('#check-lists .mg-select');
  await pressed('ArrowDown');
  await pressed('End');
  const headed = await pressed('ArrowUp', 9);
  said(headed.lit === 'Hazel' && headed.whole && headed.headed, `the first line of a group, come to from below, is seen with its heading (${headed.lit}, heading ${headed.headed})`);
  await long.keyboard.press('Escape');

  // A box of pills marks its option its own way, and follows it as well.
  await long.evaluate(() => window.scene('pills'));
  await settled(long);
  await long.focus('#check-lists .mg-pillbox-input');
  await settled(long);
  const marked = async (key, times) => {
    for (let i = 0; i < times; i += 1) await long.keyboard.press(key);
    await settled(long);
    return long.evaluate(() => {
      const box = document.querySelector('.mg-pillbox-pop [role="listbox"]');
      const line = box.querySelector('.is-marked');
      const [outer, inner] = [box, line].map((one) => one.getBoundingClientRect());
      return { lit: line.getAttribute('aria-label'), whole: inner.top >= outer.top - 1 && inner.bottom <= outer.bottom + 1 };
    });
  };
  const pills = [await marked('ArrowDown', 14), await marked('ArrowDown', 6), await marked('ArrowDown', 1), await marked('ArrowUp', 1)];
  said(pills.every((one) => one.whole), `a box of pills keeps its marked option whole in its list (${pills.map((one) => `${one.lit} ${one.whole}`).join(', ')})`);
  await long.keyboard.press('Escape');

  // In a dialog that scrolls, the list alone moves.
  await long.evaluate(() => window.scene('dialog'));
  await long.waitForSelector('.mg-dialog[data-presence="shown"]');
  const body = () => long.evaluate(() => [document.querySelector('.mg-dialog-body').scrollTop, document.documentElement.scrollTop, scrollX, scrollY]);
  await long.evaluate(() => {
    const box = document.querySelector('.mg-dialog-body');
    const select = box.querySelector('.mg-select');
    box.scrollTop += select.getBoundingClientRect().top - box.getBoundingClientRect().top - 60;
    select.focus({ preventScroll: true });
  });
  await settled(long);
  const stood = await body();
  const inside = [await pressed('ArrowDown'), await pressed('End'), await pressed('Home')];
  const after = await body();
  said(stood[0] > 0 && inside.every((one) => one.whole) && after.join() === stood.join(), `in a dialog that scrolls the list moves and the dialog does not (${stood[0]} px, then ${after[0]})`);
  said(long.errors.length === 0, `the long lists threw nothing${long.errors.length ? `: ${long.errors.join(' | ')}` : ''}`);
  await long.context().close();

  // In a table's cell: the Order table's stage, its list made short.
  const table = await barred.newPage({ viewport: { width: 1200, height: 700 }, colorScheme: 'dark' });
  await table.goto(`${address}/?still&tier=full`);
  await waitForBadge(table, '.line-badge');
  await table.evaluate(() => document.activeElement?.blur());
  await table.keyboard.press('Control+k');
  await table.waitForSelector('.mg-palette-field');
  await table.keyboard.type('Open view: Order table');
  await table.waitForFunction(() => document.querySelector('.mg-palette:not([data-presence="leaving"]) .mg-palette-list [aria-selected="true"] span')?.textContent === 'Open view: Order table', null, { timeout: 5000 });
  await table.keyboard.press('Enter');
  await viewOpened(table, { letGo: true });
  await table.waitForSelector('.demo-ordertable .mg-row');
  await table.addStyleTag({ content: '.mg-tagselect-list { max-height: 60px }' });
  await table.dblclick('.mg-view:not([hidden]) .demo-ordertable .mg-table .mg-row[aria-rowindex="3"] [role="gridcell"]:nth-child(2)');
  await table.waitForSelector(`${list} [data-current]`);
  await settled(table);
  const scrolled = () => table.evaluate(() => [...document.querySelectorAll('.demo-ordertable, .demo-ordertable *')].map((one) => `${one.scrollTop},${one.scrollLeft}`).join(' ') + ` ${scrollX},${scrollY}`);
  const whole = () => table.evaluate((list) => { const box = document.querySelector(list).getBoundingClientRect(); const lit = document.querySelector(`${list} [data-current]`).getBoundingClientRect(); return lit.top >= box.top - 1 && lit.bottom <= box.bottom + 1; }, list);
  const kept = await scrolled();
  const cells = [await whole()];
  for (const key of ['End', 'Home', 'End']) {
    await table.keyboard.press(key);
    await settled(table);
    cells.push(await whole());
  }
  said(cells.every(Boolean) && (await scrolled()) === kept, `in a table's cell the list moves and the table does not (lit whole: ${cells.join(', ')})`);
  await table.close();
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await barred.close();
}
process.exit(end('fields'));
