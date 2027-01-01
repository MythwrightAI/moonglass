// The Named colours (moonglass-450, decision 0236): an app's own colours listed with their names and how often each is
// used. On the demo's view, by the pointer and by the keys alone: one changed with every shape of it following as the hand
// moves, one step of Undo however its picker is closed, none after Esc; renamed with nothing losing its colour, an empty
// name and a taken one refused with the words kept; added in the chosen one's colour; put in order by its grip and by Alt
// and the arrows; pressed to paint what is chosen; taken away at once where nothing uses it, asked about where something
// does. On lists of the check's own: every refusal at once and late, uses not known, no handler, 200 colours scrolled by
// one dragged to an end out of sight, a long name; and what Esc and a refusal put back while an answer is still out. The
// picker that offers them: a field tied to one by a press and the keys, following it, let go by hand; a swatch and a pair
// telling each choice one way and Esc putting back a tie by its name; two of one colour, an id that is gone, 200 in a short
// window. Then by a finger, at flat, dark and light. The shot `named-colours`.
//
//   node test/namedcolours.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';

const address = await ownPage();
const { said, end } = reporter();
const pictures = baselines('namedcolours', said);
const browser = await launch();
const view = '.mg-view:not([hidden]) .demo-named';
const picker = '.mg-swatch-picker:not([data-presence="leaving"])';
const anyPicker = '.mg-colourpicker:not([data-presence="leaving"])';
const dialog = '.mg-instead:not([data-presence="leaving"])';
const mine = '#check-list';
const errors = [];

/** The demo with the Named colours open. */
async function opened(options = {}, address_ = '?still&tier=full') {
  const context = await browser.newContext({ viewport: { width: 1700, height: 1000 }, colorScheme: 'dark', ...options });
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/${address_}`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => window.moonglassDemo.app.openView('namedcolours'));
  await page.waitForSelector(`${view} .mg-option`);
  await viewOpened(page, { letGo: true });
  return page;
}

/** What is seen and held: the lines, the shapes' fills, the step, what has the keyboard. */
const seen = (page, root = view) =>
  page.evaluate((root) => {
    const at = document.activeElement;
    const line = at?.closest('[data-option]');
    return {
      names: [...document.querySelectorAll(`${root} .mg-option`)].map((one) => one.querySelector('.mg-swatchlist-name')?.textContent ?? ''),
      values: [...document.querySelectorAll(`${root} .mg-option .mg-swatch`)].map((one) => one.getAttribute('aria-label').split(': ').at(-1)),
      uses: [...document.querySelectorAll(`${root} .mg-swatchlist-uses`)].map((one) => one.textContent),
      fills: Object.fromEntries([...document.querySelectorAll(`${root} [data-shape]`)].map((one) => [one.dataset.shape, one.getAttribute('fill')])),
      step: document.querySelector(`${root} [data-said="step"]`)?.textContent,
      refused: document.querySelector(`${root} .mg-options-refused`)?.textContent ?? null,
      keys: line ? `${line.querySelector('.mg-swatch').getAttribute('aria-label').split(': ')[0]}: ${[...at.classList].find((one) => /^mg-(option-(?!act)|swatch)/.test(one))}` : (at?.getAttribute('aria-label') ?? at?.tagName),
      told: root === '#check-list' ? window.checkList.told : undefined,
    };
  }, root);

/** Waits until what is seen passes `test`, and hands back what was seen last. */
async function until(page, test, root = view, ms = 3000) {
  let now = await seen(page, root);
  for (const ending = Date.now() + ms; Date.now() < ending && !test(now); now = await seen(page, root)) await page.waitForTimeout(25);
  return now;
}

const swatch = (name, root = view) => `${root} .mg-swatch[aria-label^="${name}: "]`;
const act = (name, does, root = view) => `${root} [aria-label="${does} ${name}"]`;
const gone = (page, selector) => page.waitForSelector(selector, { state: 'detached' }).catch(() => {});
/** The picker of the swatch that was pressed, its square with the keyboard. */
const held = async (page) => {
  await page.waitForSelector(`${anyPicker} .mg-colour-square`);
  await page.waitForFunction(() => document.activeElement?.classList.contains('mg-colour-square'));
};
const undo = (page) => page.click(`${view} .demo-named-steps button:has-text("Undo")`);

/**
 * A list of the check's own over the page: `given.colours`, the handlers named in `given.does` (all where not said), each
 * told one kept in `told`, answered after `late` ms, and refused with the sentence `refuse` has for it.
 */
const mount = (page, given) =>
  page.evaluate((given) => {
    const { preact, kit } = window.moonglassParts;
    const old = document.getElementById('check-list');
    if (old) (preact.render(null, old), old.remove());
    const holder = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'check-list' }));
    holder.style.cssText = 'position:fixed;left:40px;top:60px;width:300px;padding:10px;z-index:50;background:var(--mg-panel-solid)';
    const state = (window.checkList = { colours: given.colours, chosen: given.chosen ?? null, late: given.late ?? 0, refuse: given.refuse ?? {}, told: [] });
    const answered = (what, args, done) => {
      state.told.push([what, ...args]);
      const why = state.refuse[what];
      const ends = () => (why ? why : (done(), state.draw(), undefined));
      return state.late ? new Promise((answer) => setTimeout(() => answer(ends()), state.late)) : ends();
    };
    const all = {
      onShow: (id, value) => (state.told.push(['onShow', id, value]), (state.colours = kit.colourChanged(state.colours, id, value)), state.draw()),
      onChange: (id, value) => answered('onChange', [id, value], () => ((state.holds = value), (state.colours = kit.colourChanged(state.colours, id, value)))),
      onRename: (id, name) => answered('onRename', [id, name], () => (state.colours = kit.colourRenamed(state.colours, id, name))),
      onAdd: (name, value) => answered('onAdd', [name, value], () => (state.colours = kit.colourAdded(state.colours, { id: `n${state.colours.length}`, name, value, uses: 0 }))),
      onOrder: (ids) => answered('onOrder', [ids.join()], () => (state.colours = kit.coloursOrdered(state.colours, ids))),
      onRemove: (id, instead) => answered('onRemove', [id, instead], () => (state.colours = kit.colourRemoved(state.colours, id))),
      onPress: (id) => (state.told.push(['onPress', id]), (state.chosen = id), state.draw()),
    };
    const does = Object.fromEntries(Object.entries(all).filter(([name]) => (given.does ?? Object.keys(all)).includes(name)));
    state.draw = () => preact.render(preact.h(kit.SwatchList, { label: 'Checked', colours: state.colours, chosen: state.chosen, ...does }), holder);
    state.draw();
  }, given);

/** A `kind` of swatch of the check's own over the page, tied as its app keeps it: what it is told is in `told`. */
const mountSwatch = (page, given) =>
  page.evaluate((given) => {
    const { preact, kit } = window.moonglassParts;
    const old = document.getElementById('check-list');
    if (old) (preact.render(null, old), old.remove());
    const holder = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'check-list' }));
    holder.style.cssText = 'position:fixed;left:40px;top:60px;width:260px;padding:10px;z-index:50;background:var(--mg-panel-solid)';
    const state = (window.checkTie = { value: given.value, named: given.named ?? null, told: [] });
    const tell = (...what) => (state.told.push(what), draw());
    const draw = () => {
      const does = {
        onChange: (value) => ((state.value = value), (state.named = null), tell('onChange', value)),
        ...(given.names === false ? {} : { onNamed: (id, value) => ((state.value = value), (state.named = id), tell('onNamed', id, value)) }),
      };
      const pair = { front: state.value, back: '#ffffff', labels: { front: 'Front', back: 'Back' }, named: { front: state.named }, onChange: (which, value) => does.onChange(value), onNamed: (which, id, value) => does.onNamed(id, value) };
      const one = { label: 'Front', value: state.value, named: state.named, onClosed: (...what) => tell('onClosed', ...what), ...does };
      preact.render(preact.h(kit[given.kind ?? 'Swatch'], { swatches: given.swatches, ...(given.kind === 'SwatchPair' ? pair : given.kind === 'ColourField' ? { ...one, onClosed: undefined } : one) }), holder);
    };
    draw();
  }, given);
/** What is offered by name in the picker open now, and what is marked. */
const offers = (page) =>
  page.evaluate((picker) => {
    const all = [...document.querySelectorAll(`${picker} .mg-colour-named [role="option"]`)];
    return {
      names: all.map((one) => one.textContent),
      tips: all.map((one) => one.dataset.tip),
      marked: all.filter((one) => one.getAttribute('aria-selected') === 'true').map((one) => one.dataset.named),
      bare: [...document.querySelectorAll(`${picker} .mg-colour-swatches button`)].map((one) => `${one.getAttribute('aria-label')}${one.getAttribute('aria-pressed') === 'true' ? '*' : ''}`),
      first: Boolean(document.querySelector(`${picker} .mg-colour-named`)?.compareDocumentPosition(document.querySelector(`${picker} .mg-colour-swatches`) ?? document.body) & Node.DOCUMENT_POSITION_FOLLOWING),
    };
  }, anyPicker);

const FEW = [
  { id: 'a', name: 'Amber', value: '#d9a441', uses: 3 },
  { id: 'b', name: 'Brick', value: '#a5483a', uses: null },
  { id: 'c', name: 'Cloud', value: '#c9d3dd', uses: 0 },
  { id: 'd', name: 'Dusk', value: '#5a4a78' },
];
const kept = (now) => now.told.filter(([what]) => what === 'onChange');

try {
  const page = await opened();

  // The list as it stands.
  const first = await seen(page);
  said(first.names.join() === 'Sky,Sail,Hull' && first.uses.join() === '2,3,1', `each colour with its name and how often it is used (${first.names.map((one, i) => `${one} ${first.uses[i]}`).join(', ')})`);
  await page.mouse.move(1270, 850);
  await pictures.look(page, 'named-colours', { clip: await page.locator(view).evaluate((one) => {
    const [a, b] = [...one.children].map((each) => each.getBoundingClientRect());
    return { x: Math.floor(a.left - 12), y: Math.floor(a.top - 8), width: Math.ceil(b.right - a.left + 24), height: Math.ceil(Math.max(a.bottom, b.bottom) - a.top + 16) };
  }) });

  // Changed by the pointer: every shape of it follows as the hand moves, no step until the picker is closed, and then one.
  await page.click(swatch('Sky'));
  await held(page);
  const square = await page.locator(`${picker} .mg-colour-square`).boundingBox();
  await page.mouse.move(square.x + square.width * 0.9, square.y + square.height * 0.1);
  await page.mouse.down();
  const moving = [];
  for (const x of [0.7, 0.5, 0.3]) {
    await page.mouse.move(square.x + square.width * x, square.y + square.height * 0.4);
    const now = await until(page, (one) => one.fills.Sea !== (moving.at(-1) ?? first.fills.Sea));
    moving.push(now.fills.Sea);
    said(now.fills.Sea === now.fills.Cloud && now.values[0] === now.fills.Sea && now.step === 'Open', `as the hand moves every shape of it follows, and nothing is kept yet (${now.fills.Sea})`);
  }
  await page.mouse.up();
  await page.mouse.click(1200, 820);
  const changed = await until(page, (one) => one.step === 'Change Sky');
  await undo(page);
  const undone = await until(page, (one) => one.step === 'Open');
  said(changed.step === 'Change Sky' && changed.fills.Sea === moving.at(-1) && undone.fills.Sea === first.fills.Sea && undone.fills.Cloud === first.fills.Sea, `closed by a press outside it is kept as one step, and one Undo takes all of it back (${changed.fills.Sea}, then ${undone.fills.Sea})`);

  // Changed by the keys alone, put back by Esc with no step.
  await page.focus(swatch('Sail'));
  await page.keyboard.press('Enter');
  await held(page);
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Shift+ArrowDown');
  const live = await until(page, (one) => one.fills.Flag !== first.fills.Flag);
  await page.keyboard.press('Escape');
  await gone(page, picker);
  const back = await until(page, (one) => one.keys === 'Sail: mg-swatch');
  said(live.fills.Flag !== first.fills.Flag && live.fills.Flag === live.fills['Main sail'] && back.fills.Flag === first.fills.Flag && back.step === 'Open' && back.keys === 'Sail: mg-swatch', `Esc puts the old colour back in every shape and leaves no step, the keyboard on its swatch (${live.fills.Flag}, then ${back.fills.Flag}; ${back.step}; ${back.keys})`);
  await page.keyboard.press(' ');
  await held(page);
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Enter');
  const byKeys = await until(page, (one) => one.step === 'Change Sail');
  said(byKeys.step === 'Change Sail' && byKeys.fills.Flag !== first.fills.Flag, `by the keys alone, Enter keeping it (${byKeys.fills.Flag})`);

  // Renamed: the shapes hold the id. Empty and taken names are refused, the words kept.
  await page.focus(act('Hull', 'Rename'));
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${view} .mg-option-word:focus`);
  await page.keyboard.press('Backspace');
  await page.keyboard.press('Enter');
  const empty = await until(page, (one) => one.refused !== null);
  await page.keyboard.type(' sKY ');
  await page.keyboard.press('Enter');
  const taken = await until(page, (one) => /already/.test(one.refused ?? ''));
  const words = await page.inputValue(`${view} .mg-option-word`);
  await page.keyboard.press('Control+a');
  await page.keyboard.type(' Planks ');
  await page.keyboard.press('Enter');
  const renamed = await until(page, (one) => one.keys === 'Planks: mg-option-rename');
  said(/needs a name/.test(empty.refused ?? '') && /“sKY” already/.test(taken.refused ?? '') && words === ' sKY ', `an empty name and a taken one are refused in a sentence with the words kept (${empty.refused} ${taken.refused})`);
  said(renamed.names.join() === 'Sky,Sail,Planks' && renamed.fills.Boat === first.fills.Boat && renamed.refused === null && renamed.step === 'Rename Hull' && renamed.keys === 'Planks: mg-option-rename', `renamed, what uses it keeps its colour, and the keyboard is on its line (${renamed.names.join(', ')}; ${renamed.keys})`);
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${view} .mg-option-word:focus`);
  await page.keyboard.type('Nope');
  await page.keyboard.press('Escape');
  const letBe = await until(page, (one) => one.keys === 'Planks: mg-option-rename');
  said(letBe.names[2] === 'Planks' && letBe.step === 'Rename Hull' && letBe.keys === 'Planks: mg-option-rename', `Esc lets a name be, and is no step (${letBe.names[2]}; ${letBe.keys})`);

  // Added, in the colour of the one chosen (the Boat's); pressed, it paints what is chosen.
  await page.focus(`${view} .mg-options-add`);
  await page.keyboard.type('planks');
  await page.keyboard.press('Enter');
  const twice = await until(page, (one) => one.refused !== null);
  const keptWords = await page.inputValue(`${view} .mg-options-add`);
  await page.keyboard.press('Control+a');
  await page.keyboard.type('  Rope ');
  await page.keyboard.press('Enter');
  const added = await until(page, (one) => one.names.length === 4);
  said(/already/.test(twice.refused ?? '') && keptWords === 'planks' && added.names[3] === 'Rope' && added.uses[3] === '0' && added.values[3] === added.fills.Boat && added.refused === null, `added from the foot in the colour of the one chosen, used 0 times, a taken name refused with its words kept (${added.names.join(', ')}; ${added.values[3]})`);
  await page.click(`${view} .demo-named-shapes button:has-text("Flag")`);
  await page.focus(`${view} .mg-option[data-option="new-1"] .mg-swatchlist-name`);
  await page.keyboard.press('Enter');
  const painted = await until(page, (one) => one.uses[3] === '1');
  const marked = await page.getAttribute(`${view} .mg-option[data-option="new-1"] .mg-swatchlist-name`, 'aria-pressed');
  said(painted.fills.Flag === painted.values[3] && painted.uses.join() === '2,2,1,1' && marked === 'true' && painted.keys === 'Rope: mg-swatchlist-name', `its name pressed, the app paints what is chosen with it, and it is marked as the one in use (${painted.uses.join(', ')})`);

  // Put in order by Alt and the arrows, and by a drag; each one step.
  await page.focus(act('Rope', 'Move'));
  await page.keyboard.press('Alt+ArrowUp');
  await until(page, (one) => one.names[2] === 'Rope');
  await page.keyboard.press('Alt+ArrowUp');
  const ordered = await until(page, (one) => one.names[1] === 'Rope' && one.keys === 'Rope: mg-option-grip');
  const grip = await page.locator(act('Sky', 'Move')).boundingBox();
  const last = await page.locator(`${view} .mg-option`).last().boundingBox();
  await page.mouse.move(grip.x + 8, grip.y + 8);
  await page.mouse.down();
  await page.mouse.move(grip.x + 8, last.y + 12, { steps: 8 });
  const carried = await seen(page);  await page.mouse.up();
  const dragged = await until(page, (one) => one.names[3] === 'Sky');
  await undo(page);
  const before = await until(page, (one) => one.names[0] === 'Sky');
  said(ordered.names.join() === 'Sky,Rope,Sail,Planks' && ordered.keys === 'Rope: mg-option-grip', `moved by Alt and an arrow, twice, the keyboard on its grip (${ordered.names.join(', ')}; ${ordered.keys})`);
  said(carried.names.join() === 'Rope,Sail,Planks,Sky' && dragged.names.join() === carried.names.join() && before.names.join() === ordered.names.join(), `dragged by its grip to the foot, as one step (${dragged.names.join(', ')}; undone ${before.names.join(', ')})`);

  // Taken away: one that is used asks. Esc and Cancel do nothing; another in its place, by the keys; the bare colour.
  await page.focus(act('Sail', 'Remove'));
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${dialog} [role="radio"]:focus`);
  const asks = await page.evaluate((dialog) => ({ words: document.querySelector(`${dialog} .mg-asked-says`).textContent, lines: [...document.querySelectorAll(`${dialog} [role="radio"]`)].map((one) => one.textContent), checked: document.querySelector(`${dialog} [aria-checked="true"]`).textContent, chips: document.querySelectorAll(`${dialog} .mg-swatch-chip`).length }), dialog);
  await page.keyboard.press('Escape');
  await gone(page, dialog);
  const called = await until(page, (one) => one.keys === 'Sail: mg-option-remove');
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${dialog} [role="radio"]:focus`);
  await page.click(`${dialog} button:has-text("Cancel")`);
  await gone(page, dialog);
  const cancelled = await until(page, (one) => one.keys === 'Sail: mg-option-remove');
  said(/used 2 times/.test(asks.words) && asks.lines.length === 4 && asks.lines.slice(1).join() === 'Sky,Rope,Planks' && /^Keep the bare colour/.test(asks.checked) && asks.chips === 4, `one that is used asks what is to stand there: the bare colour or another, each by colour and name (${asks.words} ${asks.lines.join(', ')})`);
  said(called.names.includes('Sail') && cancelled.names.includes('Sail') && cancelled.step === before.step && cancelled.keys === 'Sail: mg-option-remove', `Esc and Cancel do nothing, the keyboard back on its Remove (${cancelled.names.join(', ')}; ${cancelled.keys})`);
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${dialog} [role="radio"]:focus`);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('p');
  const typedTo = await page.evaluate(() => document.activeElement?.textContent);
  await page.keyboard.press('Home');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  const replaced = await until(page, (one) => !one.names.includes('Sail') && one.keys === 'Planks: mg-option-remove');
  said(typedTo === 'Planks' && replaced.fills['Main sail'] === replaced.values[0] && replaced.fills['Fore sail'] === replaced.values[0] && replaced.uses[0] === '4' && replaced.keys === 'Planks: mg-option-remove', `another put in its place by the keys alone, everything that used it now that one's, the keyboard on the next line's Remove (${replaced.names.join(', ')}; ${replaced.uses.join(', ')}; ${replaced.keys})`);
  const boat = replaced.fills.Boat;
  await page.click(act('Planks', 'Remove'));
  await page.waitForSelector(`${dialog} [role="radio"]:focus`);
  await page.click(`${dialog} button.danger`);
  const bare = await until(page, (one) => !one.names.includes('Planks') && one.keys === 'Rope: mg-option-remove');
  const holds = await page.getAttribute(`${view} [data-shape="Boat"]`, 'data-held');
  said(bare.fills.Boat === boat && holds === '' && bare.step === 'Remove Planks' && bare.keys === 'Rope: mg-option-remove', `or the bare colour kept there, held by no name; the last line gone, the keyboard is on the one before (${bare.fills.Boat}; ${bare.keys})`);
  await undo(page);
  await undo(page);
  const all = await until(page, (one) => one.names.length === 4);
  said(all.names.join() === 'Sky,Rope,Sail,Planks' && all.fills.Flag === painted.fills.Flag && all.fills['Main sail'] === byKeys.fills['Main sail'], `each was one step of Undo (${all.names.join(', ')})`);

  // The picker that offers named colours. The chosen shape's own field: the named ones first, by name, and the shape tied
  // to the one chosen.
  {
  const field = `${view} .mg-colourfield`;
  const tie = () => page.evaluate(([view, field]) => ({ name: document.querySelector(`${field} .mg-colourfield-tie`)?.textContent ?? null, value: document.querySelector(`${field} .mg-input`).value, says: document.querySelector(`${field} .mg-colour-swatch`).getAttribute('aria-label'), holds: document.querySelector(`${view} [data-shape="Flag"]`).dataset.held, step: document.querySelector(`${view} [data-said="step"]`).textContent }), [view, field]);
  /** Undone until the picture is as it was first, and a shape chosen. */
  const undoes = `${view} .demo-named-steps button:has-text("Undo")`;
  while (await page.isEnabled(undoes)) await page.click(undoes);
  await page.click(`${view} .demo-named-shapes button:has-text("Flag")`);
  const begins = await tie();
  await page.click(`${field} .mg-colour-swatch`);
  await held(page);
  const offered = await offers(page);
  said(begins.name === 'Sail' && /Sail/.test(begins.says) && offered.first && offered.names.join() === 'Sky,Sail,Hull' && offered.marked.join() === 'sail' && offered.tips[0] === 'Sky: #4aa3df' && offered.bare.length === 3, `a field says the name its colour is tied to, and its picker offers the named ones first, each by its name and with it in its tip, that one marked (${begins.name}; ${offered.names.join(', ')}; then ${offered.bare.join(', ')})`);
  await page.click(`${anyPicker} [data-named="sky"]`);
  await gone(page, anyPicker);
  const pressed = await tie();
  const swatchHas = await page.evaluate(() => document.activeElement?.classList.contains('mg-colour-swatch'));
  said(pressed.name === 'Sky' && pressed.holds === 'sky' && pressed.value === '#4aa3df' && pressed.step === 'Paint Flag' && swatchHas, `one chosen by a press ties the shape to it, with the keyboard back on the field's swatch (${pressed.name}, ${pressed.value}; ${pressed.step})`);
  await page.keyboard.press('Enter');
  await held(page);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  const stopAt = await page.evaluate(() => document.activeElement?.dataset.named);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await gone(page, anyPicker);
  const keyed = await tie();
  said(stopAt === 'sky' && keyed.name === 'Hull' && keyed.holds === 'hull', `and by the keys: Tab to the one it is tied to, the arrows along them and Enter (${stopAt}, then ${keyed.holds})`);

  // Changed in the list, it is followed by the field and by every shape at once, while the hand is still moving.
  await page.focus(swatch('Hull'));
  await page.keyboard.press('Enter');
  await held(page);
  await page.keyboard.press('Shift+ArrowUp');
  const moved = await until(page, (one) => one.fills.Flag !== '#8a4b3c');
  const followed = await tie();
  said(moved.fills.Flag !== '#8a4b3c' && moved.fills.Flag === moved.fills.Boat && followed.value === moved.fills.Flag && followed.name === 'Hull', `its colour changed in the list is followed by the field and the shapes at once (${followed.value}; ${followed.name})`);
  await page.keyboard.press('Escape');
  await gone(page, anyPicker);

  // Changed by hand it lets go of the name; Esc in a field closes its picker and tells nothing, a tie or none.
  const handStep = (await tie()).step;
  await page.click(`${field} .mg-colour-swatch`);
  await held(page);
  await page.keyboard.press('Escape');
  await gone(page, anyPicker);
  const kept_ = await tie();
  await page.click(`${field} .mg-colour-swatch`);
  await held(page);
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Escape');
  await gone(page, anyPicker);
  const loose = await tie();
  await undo(page);
  const tiedAgain = await tie();
  said(kept_.name === 'Hull' && kept_.step === handStep, `Esc with nothing touched leaves the field tied (${kept_.name})`);
  said(loose.name === null && loose.holds === '' && loose.value !== '#8a4b3c' && tiedAgain.name === 'Hull' && tiedAgain.value === '#8a4b3c', `moved by hand it is let go and stays so after Esc, and one Undo ties it again (${loose.value}; then ${tiedAgain.name})`);
  await page.click(`${field} .mg-input`);
  await page.fill(`${field} .mg-input`, '#123456');
  const written = await tie();
  said(written.name === null && written.value === '#123456', `written by hand it is let go too (${written.value})`);

  // A swatch with names, on the check's own: one choice is told one way, and Esc puts back a tie by its name alone.
  const SAME = [{ id: 'x', name: 'Ink', value: '#202020' }, { id: 'y', name: 'Night', value: '#202020' }, { id: 'z', name: 'Rust', value: '#a5483a' }];
  const SOME = [...SAME, '#202020', '#ffffff'];
  const told = () => page.evaluate(() => window.checkTie.told);
  const plays = {
    hand: () => page.keyboard.press('Shift+ArrowUp'),
    rust: async () => (await page.click(`${picker} [data-named="z"]`), await page.focus(`${picker} .mg-colour-square`)),
    white: async () => (await page.click(`${picker} [aria-label="#ffffff"]`), await page.focus(`${picker} .mg-colour-square`)),
  };
  const tries = [
    // What it is tied to, what is done, how it is closed, what of it is told (the live ones as the last of each run).
    ['none', ['rust'], 'Enter', 'onNamed z'],
    ['none', ['rust', 'hand'], 'Enter', 'onNamed z,onChange,onClosed'],
    ['none', ['hand', 'rust'], 'Enter', 'onChange,onNamed z'],
    ['none', ['hand'], 'Enter', 'onChange,onClosed'],
    ['none', ['rust'], 'Escape', 'onNamed z,onChange #202020,onClosed #202020 #202020'],
    ['x', ['hand'], 'Escape', 'onChange,onNamed x'],
    ['x', ['white'], 'Escape', 'onChange,onNamed x'],
    ['x', ['rust'], 'Escape', 'onNamed z,onNamed x'],
    ['x', ['hand'], 'Enter', 'onChange,onClosed'],
    ['x', [], 'Escape', 'onClosed #202020 #202020'],
    ['none', [], 'Escape', 'onClosed #202020 #202020'],
    ['gone', ['hand'], 'Escape', 'onChange,onChange #202020,onClosed #202020 #202020'],
  ];
  for (const kind of ['Swatch', 'SwatchPair']) {
    for (const [from, does, by, wanted] of tries) {
      await mountSwatch(page, { kind, value: '#202020', named: from === 'none' ? null : from, swatches: SOME });
      await page.focus(`${mine} .mg-swatch[aria-label^="Front"]`);
      await page.keyboard.press('Enter');
      await held(page);
      for (const one of does) await plays[one]();
      await page.keyboard.press(by);
      await gone(page, picker);
      const all = (await told()).map(([what, ...rest]) => `${what} ${rest.join(' ')}`);
      const want = (kind === 'SwatchPair' ? wanted.split(',').filter((one) => !one.startsWith('onClosed')) : wanted.split(',')).filter(Boolean);
      const wantsIt = want.length === all.length && want.every((one, i) => (/^onNamed (\w)$/.test(one) ? all[i].startsWith(`${one} `) : one.includes(' ') ? all[i] === one : all[i].startsWith(`${one} `)));
      said(wantsIt, `${kind}, tied to ${from}, ${does.join(' then ') || 'nothing touched'}, ${by}: ${all.join(', ') || 'nothing told'}`);
    }
  }

  // Two of one colour are two, only the one it is tied to marked; with no tie none is, and a bare one as ever.
  const marks = async (given) => {
    await mountSwatch(page, { value: '#202020', swatches: SOME, ...given });
    await page.focus(`${mine} .mg-swatch`);
    await page.keyboard.press('Enter');
    await held(page);
    const now = { ...(await offers(page)), says: await page.getAttribute(`${mine} .mg-swatch`, 'aria-label') };
    return now;
  };
  const twins = await marks({ named: 'y' });
  const noTie = await marks({});
  const lost = await marks({ named: 'gone' });
  said(twins.names.join() === 'Ink,Night,Rust' && twins.marked.join() === 'y' && twins.says === 'Front: Night, #202020', `two named colours of one value are two, and only the one it is tied to is marked (${twins.marked.join()}; ${twins.says})`);
  said(noTie.marked.length === 0 && noTie.bare.join() === '#202020*,#ffffff' && noTie.says === 'Front: #202020', `with no tie no named one is marked for having the same value, and a bare one is as ever (${noTie.bare.join(', ')})`);
  said(lost.marked.length === 0 && lost.says === 'Front: #202020', `an id that is not there any more is the bare value, with no name (${lost.says})`);
  await marks({ names: false });
  await plays.rust();
  const nobody = await told();
  said(JSON.stringify(nobody) === '[["onChange","#a5483a"]]', `with nobody to tell a name to, its colour is told as ever (${JSON.stringify(nobody)})`);
  await page.keyboard.press('Escape');
  await gone(page, picker);

  // 200 named ones: the picker stays inside the window, a short one too, and every one can be reached.
  const lots = Array.from({ length: 200 }, (_, i) => ({ id: `m${i}`, name: `Colour ${i + 1}`, value: '#4aa3df' }));
  for (const height of [1000, 380]) {
    await page.setViewportSize({ width: 1700, height });
    for (const kind of ['Swatch', 'ColourField']) {
      await mountSwatch(page, { kind, value: '#4aa3df', named: 'm150', swatches: lots });
      await page.click(`${mine} ${kind === 'Swatch' ? '.mg-swatch' : '.mg-colour-swatch'}`, { clickCount: kind === 'Swatch' ? 2 : 1 });
      if (!(await page.locator(anyPicker).count())) (await page.focus(`${mine} .mg-swatch`), await page.keyboard.press('Enter'));
      await held(page);
      const place = await page.evaluate((picker) => {
        const [pane, list] = [document.querySelector(picker).getBoundingClientRect(), document.querySelector(`${picker} .mg-colour-named`)];
        const [tied, within] = [list.querySelector('[aria-selected="true"]').getBoundingClientRect(), list.getBoundingClientRect()];
        return { inside: pane.top >= 0 && pane.bottom <= innerHeight && pane.left >= 0, scrolls: list.scrollHeight > list.clientHeight, tied: tied.top >= within.top - 1 && tied.bottom <= within.bottom + 1 };
      }, anyPicker);
      await page.focus(`${anyPicker} [aria-selected="true"]`);
      await page.keyboard.press('End');
      const end_ = await page.evaluate(() => {
        const box = document.activeElement.getBoundingClientRect();
        return `${document.activeElement.dataset.named} ${document.elementFromPoint(box.left + 30, box.top + box.height / 2)?.closest('[data-named]') === document.activeElement}`;
      });
      said(place.inside && place.scrolls && place.tied && end_ === 'm199 true', `${kind}, 200 named ones in a window ${height} px tall: inside it, the tied one in sight, the last reached by End (${JSON.stringify(place)}, ${end_})`);
      await page.keyboard.press('Escape');
      await gone(page, anyPicker);
    }
  }
  await page.setViewportSize({ width: 1700, height: 1000 });
  }

  // On lists of the check's own. Each way of closing keeps a change once, whether the app shows it meanwhile or the list does.
  for (const does of [undefined, ['onChange']]) {
    for (const way of ['Enter', 'outside', 'Tab', 'Shift+Tab', 'second press', 'nothing moved', 'Escape', 'taken off the page']) {
      await mount(page, { colours: FEW, does });
      await page.click(swatch('Amber', mine));
      await held(page);
      if (way !== 'nothing moved') await page.keyboard.press('Shift+ArrowDown');
      const shown = (await until(page, (one) => one.values[0] !== '#d9a441' || way === 'nothing moved', mine)).values[0];
      const early = kept(await seen(page, mine)).length;
      if (way === 'outside') await page.mouse.click(1200, 820);
      else if (way === 'second press') await page.click(swatch('Amber', mine));
      else if (way === 'taken off the page') await page.evaluate(() => window.moonglassParts.preact.render(null, document.getElementById('check-list')));
      else if (way === 'Tab' || way === 'Shift+Tab') {
        await page.evaluate(([picker, last]) => [...document.querySelectorAll(`${picker} :is(input, button, [tabindex="0"])`)].at(last ? -1 : 0).focus(), [picker, way === 'Tab']);
        await page.keyboard.press(way);
      } else await page.keyboard.press(way === 'nothing moved' ? 'Enter' : way);
      await gone(page, picker);
      await viewOpened(page);
      const now = await seen(page, mine);
      const keeps = way !== 'nothing moved' && way !== 'Escape';
      const shows = way === 'taken off the page' || now.values[0] === (keeps ? shown : '#d9a441');
      said(early === 0 && kept(now).length === (keeps ? 1 : 0) && (!keeps || kept(now)[0][2] === shown) && shows, `${does ? 'with the list alone showing it' : 'with the app showing it'}, closed by ${way}: told ${keeps ? 'once' : 'nothing'} (${JSON.stringify(kept(now))}; ${now.values[0] ?? 'gone'})`);
    }
  }

  // Refused, at once and late: said, and the list as the app has it.
  for (const late of [0, 300]) {
    const when = late ? 'late' : 'at once';
    const refuse = { onChange: 'Amber is the company’s: it stays.', onRename: 'Names are kept this week.', onAdd: 'Twelve is all there may be.', onOrder: 'The order is the printer’s.', onRemove: 'Cloud is asked for by others.' };
    await mount(page, { colours: FEW, refuse, late });
    await page.click(swatch('Amber', mine));
    await held(page);
    await page.keyboard.press('Shift+ArrowDown');
    await page.keyboard.press('Enter');
    const colour = await until(page, (one) => one.refused === refuse.onChange && one.values[0] === '#d9a441', mine);
    await page.focus(act('Amber', 'Rename', mine));
    await page.keyboard.press('Enter');
    await page.keyboard.type('Honey');
    await page.keyboard.press('Enter');
    const name = await until(page, (one) => one.refused === refuse.onRename && one.keys === 'Amber: mg-option-rename', mine);
    await page.focus(act('Amber', 'Move', mine));
    await page.keyboard.press('Alt+ArrowDown');
    const order = await until(page, (one) => one.refused === refuse.onOrder && one.names[0] === 'Amber' && one.keys === 'Amber: mg-option-grip', mine);
    await page.focus(act('Cloud', 'Remove', mine));
    await page.keyboard.press('Enter');
    const stays = await until(page, (one) => one.refused === refuse.onRemove, mine);
    await page.focus(`${mine} .mg-options-add`);
    await page.keyboard.type('Ember');
    await page.keyboard.press('Enter');
    const more = await until(page, (one) => one.refused === refuse.onAdd, mine);
    const wordsBack = await page.waitForFunction(() => document.querySelector('#check-list .mg-options-add').value === 'Ember').then(() => true, () => false);
    said(colour.refused === refuse.onChange && colour.values[0] === '#d9a441', `a colour refused ${when}: said, and the old one back (${colour.values[0]})`);
    said(name.refused === refuse.onRename && name.names[0] === 'Amber' && name.keys === 'Amber: mg-option-rename', `a name refused ${when} (${name.names[0]}; ${name.keys})`);
    said(order.refused === refuse.onOrder && order.names.join() === 'Amber,Brick,Cloud,Dusk' && order.keys === 'Amber: mg-option-grip', `an order refused ${when} (${order.names.join(', ')}; ${order.keys})`);
    said(stays.refused === refuse.onRemove && stays.names.length === 4 && stays.keys === 'Cloud: mg-option-remove', `a removal refused ${when}, the line and the keyboard where they were (${stays.keys})`);
    said(more.refused === refuse.onAdd && more.names.length === 4 && wordsBack, `one more refused ${when}, its name back in the box`);
  }

  // Opened again while the app has not answered yet: what Esc and a refusal put back is what the app holds, in the end.
  for (const does of [undefined, ['onChange']]) {
    const how = does ? 'with the list alone showing it' : 'with the app showing it';
    /** Amber moved and kept by Enter, `no` or taken as the answer comes. */
    const choose = async (no, key = 'Shift+ArrowDown') => {
      await page.evaluate((no) => void (window.checkList.refuse = no ? { onChange: 'Not that one.' } : {}), no);
      await page.focus(swatch('Amber', mine));
      await page.keyboard.press('Enter');
      await held(page);
      await page.keyboard.press(key);
      await page.keyboard.press('Enter');
      await gone(page, picker);
    };
    /** Its picker opened again, moved (or not) and left by Esc. */
    const again = async (moves = true) => {
      await page.focus(swatch('Amber', mine));
      await page.keyboard.press('Enter');
      await held(page);
      if (moves) await page.keyboard.press('Shift+ArrowLeft');
    };
    const esc = async () => (await page.keyboard.press('Escape'), await gone(page, picker));
    const answers = () => page.waitForTimeout(800);
    const cases = {
      'opened again, moved and Esc before a refusal': async () => (await choose(true), await again(), await esc(), await answers()),
      'opened again, not moved and Esc before a refusal': async () => (await choose(true), await again(false), await esc(), await answers()),
      'opened again, moved and Esc after a refusal': async () => (await choose(true), await again(), await answers(), await esc()),
      'opened again, not moved and Esc after a refusal': async () => (await choose(true), await again(false), await answers(), await esc()),
      'a second one refused too': async () => (await choose(true), await choose(true, 'Shift+ArrowLeft'), await answers()),
      'a second one taken after the first was refused': async () => (await choose(true), await choose(false, 'Shift+ArrowLeft'), await answers()),
      'a second one refused after the first was taken': async () => (await choose(false), await choose(true, 'Shift+ArrowLeft'), await answers()),
      'taken, opened again, moved and Esc before the answer': async () => (await choose(false), await again(), await esc(), await answers()),
    };
    for (const [name, plays] of Object.entries(cases)) {
      await mount(page, { colours: FEW, does, late: 600 });
      await plays();
      const now = await seen(page, mine);
      const holds = await page.evaluate(() => window.checkList.holds ?? '#d9a441');
      said(now.values[0] === holds, `${how}, ${name}: the colour seen is the one the app holds (${now.values[0]}, ${holds})`);
    }
    await mount(page, { colours: FEW, does, late: 600 });
    await choose(true);
    const pending = (await seen(page, mine)).values[0];
    await again(false);
    await esc();
    const still = (await seen(page, mine)).values[0];
    said(pending !== '#d9a441' && still === pending, `${how}, left as it opened while the answer is out, the colour stays until it comes (${still})`);
    await answers();
  }

  // An app that draws what it is told a frame later: a key and Esc in the same instant leave the old colour.
  await page.evaluate(() => {
    const { preact, kit } = window.moonglassParts;
    const old = document.getElementById('check-list');
    preact.render(null, old);
    const state = (window.checkSwatch = { value: '#d9a441' });
    const draw = () => preact.render(preact.h(kit.Swatch, { label: 'Late', value: state.value, onChange: (value) => ((state.value = value), requestAnimationFrame(draw)) }), old);
    draw();
  });
  await page.focus(`${mine} .mg-swatch`);
  await page.keyboard.press('Enter');
  await held(page);
  await page.evaluate(() => {
    for (const key of ['ArrowDown', 'Escape']) document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key, shiftKey: key !== 'Escape', bubbles: true, cancelable: true }));
  });
  await viewOpened(page);
  const late = await page.evaluate(() => window.checkSwatch.value);
  said(late === '#d9a441', `a swatch whose app draws a frame later: a key and Esc in the same instant leave the old colour (${late})`);

  // Answered late and taken: two moves in a row are two, and the keyboard goes to the next line once the line has gone.
  await mount(page, { colours: FEW, late: 250 });
  await page.focus(act('Amber', 'Move', mine));
  await page.keyboard.press('Alt+ArrowDown');
  await viewOpened(page);
  await page.keyboard.press('Alt+ArrowDown');
  await until(page, (one) => one.told.length === 2, mine);
  await page.waitForTimeout(400);
  const two = await seen(page, mine);
  await page.focus(act('Cloud', 'Remove', mine));
  await page.keyboard.press('Enter');
  const next = await until(page, (one) => one.names.length === 3 && /remove/.test(one.keys), mine);
  said(two.names.join() === 'Brick,Cloud,Amber,Dusk' && two.keys === 'Amber: mg-option-grip', `two moves in a row, answered late, are two (${two.names.join(', ')}; ${two.keys})`);
  said(next.names.join() === 'Brick,Amber,Dusk' && next.keys === 'Amber: mg-option-remove' && next.told.at(-1).join() === 'onRemove,c,', `one used 0 times goes at once, with nothing in its place, and the keyboard is on the next (${next.keys})`);

  // Uses not known: a dash that says so, never a 0, and it asks. With no other left, only the bare colour.
  await mount(page, { colours: FEW });
  const unknown = await page.evaluate(() => [...document.querySelectorAll('#check-list .mg-swatchlist-uses')].map((one) => `${one.textContent} ${one.getAttribute('aria-label')} ${one.dataset.tip}`));
  said(unknown.join('|') === '3 Used 3 times Used 3 times|– Not known Not known|0 Not used Not used|– Not known Not known', `uses not known are a dash, said in its tip and read out (${unknown.join(', ')})`);
  await page.hover(`${mine} [data-option="b"] .mg-swatchlist-uses`);
  const tip = await page.waitForSelector('.mg-tip').then((one) => one.textContent(), () => '');
  await page.click(act('Brick', 'Remove', mine));
  await page.waitForSelector(`${dialog} [role="radio"]:focus`);
  const unsure = await page.textContent(`${dialog} .mg-asked-says`);
  await page.click(`${dialog} [data-instead="c"]`);
  await page.click(`${dialog} button.danger`);
  const instead = await until(page, (one) => one.names.length === 3, mine);
  await mount(page, { colours: [FEW[1]] });
  await page.click(act('Brick', 'Remove', mine));
  await page.waitForSelector(`${dialog} button.danger:focus`);
  const only = { radios: await page.locator(`${dialog} [role="radio"]`).count(), words: await page.textContent(`${dialog} .mg-asked-says`) };
  await page.keyboard.press('Enter');
  const none = await until(page, (one) => one.names.length === 0, mine);
  said(tip === 'Not known' && /not known/.test(unsure) && JSON.stringify(instead.told.at(-1)) === '["onRemove","b",{"id":"c"}]', `one whose uses are not known asks too (${unsure}; ${JSON.stringify(instead.told.at(-1))})`);
  said(only.radios === 0 && /bare colour, #a5483a/.test(only.words) && JSON.stringify(none.told.at(-1)) === '["onRemove","b",{"value":"#a5483a"}]' && none.keys === 'Add to Checked', `with no other left, only the bare colour is offered; then the box to add one has the keyboard (${only.words}; ${none.keys})`);
  await page.keyboard.type('Plain');
  await page.keyboard.press('Enter');
  const grey = await until(page, (one) => one.names.length === 1, mine);
  said(grey.values[0] === '#808080', `with none chosen a new one begins as a middle grey (${grey.values[0]})`);

  // What the app gives no handler for is not offered.
  await mount(page, { colours: FEW, does: [] });
  const shownOnly = await page.evaluate(() => [...document.querySelectorAll('#check-list :is(button, input)')].filter((one) => !one.matches('.mg-swatch:not([aria-haspopup])')).length);
  said(shownOnly === 0, `with no handlers the list only shows (${shownOnly} controls)`);

  // 200 of them in a box that scrolls: one dragged to the end that is out of sight, and back to the top.
  const many = Array.from({ length: 200 }, (_, i) => ({ id: `m${i}`, name: `Colour ${i + 1}`, value: `#${(i * 65793 + 0x202020).toString(16).padStart(6, '0').slice(-6)}`, uses: i }));
  await mount(page, { colours: many });
  // The last question's scrim has faded: a press would be its own.
  await gone(page, '.mg-dialog-scrim');
  const box = await page.locator(`${mine} .mg-options-list`).boundingBox();
  const carry = async (name, edge) => {
    const from = await page.locator(act(name, 'Move', mine)).boundingBox();
    await page.mouse.move(from.x + 8, from.y + 10);
    await page.mouse.down();
    await page.mouse.move(from.x + 8, edge, { steps: 6 });
    await page.waitForFunction((foot) => {
      const list = document.querySelector('#check-list .mg-options-list');
      return foot ? list.scrollTop + list.clientHeight >= list.scrollHeight - 1 : list.scrollTop === 0;
    }, edge > box.y + 50, { timeout: 15000 });
    await viewOpened(page);
    const underHand = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('[data-option]')?.dataset.carried ?? null, [from.x + 40, Math.max(box.y + 6, Math.min(box.y + box.height - 6, edge))]);
    await page.mouse.up();
    return underHand;
  };
  const down = await carry('Colour 3', box.y + box.height + 40);
  const atFoot = await until(page, (one) => one.names.at(-1) === 'Colour 3', mine);
  const up = await carry('Colour 3', box.y - 40);
  const atTop = await until(page, (one) => one.names[0] === 'Colour 3', mine);
  const orders = atTop.told.filter(([what]) => what === 'onOrder').length;
  said(atFoot.names.at(-1) === 'Colour 3' && atTop.names[0] === 'Colour 3' && down === 'true' && up === 'true' && orders === 2, `of 200, one dragged to the foot out of sight and back to the top, under the hand all the way, each told once (${atFoot.names.at(-1)} last, ${atTop.names[0]} first, ${orders} told)`);
  await page.focus(act('Colour 9', 'Move', mine));
  for (let i = 0; i < 3; i += 1) {
    await page.keyboard.press('Alt+ArrowDown');
    await viewOpened(page);
  }
  const insight = await page.evaluate(() => {
    const [a, b] = [document.activeElement.getBoundingClientRect(), document.querySelector('#check-list .mg-options-list').getBoundingClientRect()];
    return a.top >= b.top - 1 && a.bottom <= b.bottom + 1;
  });
  await page.focus(`${mine} .mg-options-add`);
  await page.keyboard.type('The last');
  await page.keyboard.press('Enter');
  await until(page, (one) => one.names.length === 201, mine);
  const lastSeen = await page.evaluate(() => {
    const [a, b] = [document.querySelector('#check-list .mg-option:last-child').getBoundingClientRect(), document.querySelector('#check-list .mg-options-list').getBoundingClientRect()];
    return a.bottom <= b.bottom + 1 && a.top >= b.top;
  });
  said(insight && lastSeen, `one moved by the keys stays in sight (${insight}), and one added at the foot is brought into it (${lastSeen})`);

  // A long name is cut short, and said whole in its tip; a short one has none.
  const long = 'The blue of the evening sky over the harbour, as it was printed in spring';
  await mount(page, { colours: [{ ...FEW[0], name: long }, FEW[1]] });
  const cut = await page.evaluate(() => {
    const [name, list] = [document.querySelector('#check-list .mg-swatchlist-name'), document.querySelector('#check-list .mg-options-list')];
    return { cut: name.scrollWidth > name.clientWidth, dots: getComputedStyle(name).textOverflow, wide: list.scrollWidth <= list.clientWidth };
  });
  await page.focus(`${mine} [data-option="a"] .mg-swatch`);
  await page.keyboard.press('Tab');
  const whole = await page.waitForFunction((long) => document.querySelector('.mg-tip')?.textContent === long, long).then(() => true, () => false);
  await page.mouse.move(1200, 820);
  await page.hover(`${mine} [data-option="b"] .mg-swatchlist-name`);
  const shortTip = await page.getAttribute(`${mine} [data-option="b"] .mg-swatchlist-name`, 'data-tip');
  said(cut.cut && cut.dots === 'ellipsis' && cut.wide && whole && shortTip === null, `a long name is cut short in three dots and said whole in its tip by the keys too, a short one has none (${JSON.stringify(cut)}, ${whole}, ${shortTip})`);
  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  await page.context().close();

  // By a finger: what is pressed a finger tall, a colour changed, a line carried.
  const hand = await opened({ hasTouch: true });
  const touch = await hand.context().newCDPSession(hand);
  const finger = (type, x, y) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: x === undefined ? [] : [{ x, y }] });
  const sizes = await hand.evaluate((view) => [...document.querySelectorAll(`${view} .mg-option:first-child :is(.mg-option-grip, .mg-option-act)`)].map((one) => Math.round(one.getBoundingClientRect().height)), view);
  await hand.tap(swatch('Sky'));
  await held(hand);
  const field = await hand.locator(`${picker} .mg-colour-square`).boundingBox();
  await finger('touchStart', field.x + 20, field.y + 20);
  await finger('touchMove', field.x + 60, field.y + 50);
  const touched = await until(hand, (one) => one.fills.Sea !== first.fills.Sea);
  await finger('touchEnd');
  await hand.touchscreen.tap(1200, 820);
  const tapped = await until(hand, (one) => one.step === 'Change Sky');
  const start = await hand.locator(act('Sky', 'Move')).boundingBox();
  const foot = await hand.locator(`${view} .mg-option`).last().boundingBox();
  await finger('touchStart', start.x + 10, start.y + 15);
  for (let i = 1; i <= 8; i += 1) await finger('touchMove', start.x + 10, start.y + 15 + ((foot.y + 20 - start.y - 15) * i) / 8);
  await finger('touchEnd');
  const moved = await until(hand, (one) => one.names[2] === 'Sky');
  said(touched.fills.Sea === touched.fills.Cloud && tapped.step === 'Change Sky' && moved.names.join() === 'Sail,Hull,Sky', `by a finger: a colour changed with its shapes following, kept as one step, and a line carried to the foot (${moved.names.join(', ')})`);
  const coarse = await hand.evaluate(() => matchMedia('(pointer: coarse)').matches);
  said(!coarse || sizes.every((one) => one >= 44), `what is pressed is a finger tall where the pointer is one (${sizes.join(', ')}; ${coarse ? 'a finger' : 'a mouse'})`);
  await mountSwatch(hand, { kind: 'ColourField', value: '#ffffff', swatches: Array.from({ length: 200 }, (_, i) => ({ id: `m${i}`, name: `Colour ${i + 1}`, value: '#4aa3df' })) });
  await hand.focus(`${mine} .mg-colour-swatch`);
  await hand.keyboard.press('Enter');
  await held(hand);
  // At rest: placed from its whole size, after it has grown in.
  await hand.waitForSelector(`${anyPicker}[data-presence="shown"]`);
  const names = await hand.locator(`${anyPicker} .mg-colour-named`).boundingBox();
  await finger('touchStart', names.x + 60, names.y + names.height - 15);
  for (let i = 1; i <= 8; i += 1) await finger('touchMove', names.x + 60, names.y + names.height - 15 - i * 15);
  await finger('touchEnd');
  const swiped = await hand.waitForFunction((picker) => document.querySelector(`${picker} .mg-colour-named`).scrollTop > 40, anyPicker).then(() => true, () => false);
  const quiet = await hand.evaluate(() => window.checkTie.told.length);
  const tall = await hand.evaluate((picker) => document.querySelector(`${picker} [data-named]`).getBoundingClientRect().height, anyPicker);
  await hand.waitForTimeout(600);
  await hand.touchscreen.tap(names.x + 60, names.y + 60);
  const chose = await hand.waitForFunction(() => window.checkTie.told[0]?.[0] === 'onNamed').then(() => true, () => false);
  said(swiped && quiet === 0 && tall >= 40 && chose, `the named ones scrolled by a finger with none chosen, each ${tall} px tall, and one chosen by a tap`);
  await hand.context().close();

  // Alike at the flat tier, and in a light look: the same lines, whatever they are drawn in.
  const laid = async (tier, isLight = false) => {
    const one = await opened({}, `?still&tier=${tier}`);
    if (isLight) {
      await one.evaluate(() => window.moonglassDemo.app.run('look.appearance.light'));
      await one.waitForFunction(() => document.documentElement.hasAttribute('data-light'));
    }
    const lines = await one.evaluate((view) => [...document.querySelectorAll(`${view} .mg-option > *, ${view} .mg-options-add`)].map((each) => {
      const { left, top, width, height } = each.getBoundingClientRect();
      const list = document.querySelector(`${view} .mg-options`).getBoundingClientRect();
      return [left - list.left, top - list.top, width, height].map(Math.round).join(' ');
    }).join('|'), view);
    const ink = await one.evaluate((view) => getComputedStyle(document.querySelector(`${view} .mg-swatchlist-name`)).color, view);
    await one.click(swatch('Hull'));
    await held(one);
    await one.keyboard.press('Shift+ArrowUp');
    await one.keyboard.press('Enter');
    const now = await until(one, (each) => each.step === 'Change Hull');
    await one.context().close();
    return { lines, ink, works: now.step === 'Change Hull' && now.fills.Boat !== first.fills.Boat };
  };
  const [dark, flat, light] = [await laid('full'), await laid('flat'), await laid('full', true)];
  said([dark, flat, light].every((one) => one.works && one.lines === dark.lines) && light.ink !== dark.ink, `alike at flat and in the light, the ink the look's (${dark.ink}, ${flat.ink}, ${light.ink})`);

  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.stack.split('\n').slice(0, 6).join(' '));
} finally {
  await browser.close();
}
process.exit(end('namedcolours'));
