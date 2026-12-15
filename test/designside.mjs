// A design canvas's frame, layers, Insert and inspector (road step 10, gap 111), on the demo's Design in Mythwright's
// grid iron look, measured against Mythwright's Design page (`designbar.css`, `design.css`): the bar 44 px tall with the
// title at 13 px and 600, the layers 14 rem and the side 17 rem at a desk's width; a layer a line 28 px tall, 2 by 6 px
// in, each level 10 px further in, the one chosen on bg3; ↑ ↓ Home End along the lines and Enter choosing; Insert's tiles
// at least 62 px wide with a 22 px mark, a press putting one in; the inspector's parts under a line, a label 4.6 rem wide
// 6 px before its 26 px box, two side by side 8 px apart, a colour's 14 px swatch, a `%` at the end; a width written by
// Enter, one refused in the error ink with the words kept and Esc putting it back, a choice, an opacity, a fill marked as
// an override and Reset; at a phone's width the board first and the rest under it. Its shot `canvas-frame`.
//
//   node test/designside.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('designside', said);
const browser = await launch();
const view = '.mg-view:not([hidden]) .demo-design';
const thing = (id) => `${view} [data-thing="${id}"]`;
const layer = (id) => `${view} .mg-layer[data-layer="${id}"]`;
const field = (id) => `${view} .mg-inspect-field[data-field="${id}"]`;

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
  await palette('Open view: Design');
  await viewOpened(page);
  await page.waitForSelector(thing('button'));
  const frame = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  const rect = (selector) => page.evaluate((selector) => {
    const box = document.querySelector(selector)?.getBoundingClientRect();
    return box ? { x: box.x, y: box.y, width: box.width, height: box.height, right: box.right, bottom: box.bottom } : null;
  }, selector);
  const style = (selector, ...names) => page.evaluate(([selector, names]) => {
    const one = document.querySelector(selector);
    const said = one && getComputedStyle(one);
    return said ? Object.fromEntries(names.map((name) => [name, said.getPropertyValue(name)])) : null;
  }, [selector, names]);
  const near = (a, b, by = 0.5) => Math.abs(a - b) <= by;
  // Mythwright's grounds as its client mixes them (`themes.ts`): bg1 4%, bg3 13% of the look's words into its ground, read
  // from the look's own colours; a colour mixed is said by the browser as `color(srgb …)`.
  const [bgHex, textHex] = await page.evaluate(() => ['--mg-bg', '--mg-text'].map((name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim()));
  const red = (hex) => parseInt(hex.slice(1, 3), 16);
  const mix = (share) => red(bgHex) + (red(textHex) - red(bgHex)) * share;
  const ground = (said) => (/^rgb/.test(said) ? Number(/rgb\((\d+)/.exec(said)[1]) : Number(/srgb ([\d.]+)/.exec(said)[1]) * 255);

  // The frame: the bar, the layers and the side.
  const bar = await rect(`${view} .mg-canvas-bar`);
  const barSaid = await style(`${view} .mg-canvas-bar`, 'padding-left', 'background-color', 'border-bottom-width');
  const title = await style(`${view} .mg-canvas-title`, 'font-size', 'font-weight');
  const layers = await rect(`${view} .mg-canvas-layers`);
  const side = await rect(`${view} .mg-canvas-side`);
  const sideSaid = await style(`${view} .mg-canvas-side`, 'padding-top', 'font-size', 'row-gap', 'border-left-width');
  said(near(bar.height, 44) && barSaid['padding-left'] === '10px' && barSaid['border-bottom-width'] === '1px' && near(ground(barSaid['background-color']), mix(0.04), 1) && title['font-size'] === '13px' && title['font-weight'] === '600', `the bar is 44 px tall, 10 px in on bg1 with a line under it, its title at ${title['font-size']} and ${title['font-weight']}`);
  said(near(layers.width, 224) && near(side.width, 272) && sideSaid['padding-top'] === '8px' && sideSaid['font-size'] === '12px' && sideSaid['row-gap'] === '10px' && sideSaid['border-left-width'] === '1px', `at a desk's width the layers are 14 rem (${layers.width} px) and the side 17 rem (${side.width} px), 8 px in at 12 px, the side's parts 10 px apart`);

  // The layers: a heading, lines 28 px tall, a level 10 px in.
  const heading = await style(`${view} .mg-canvas-layers .mg-canvas-heading`, 'font-size', 'font-weight', 'letter-spacing', 'text-transform', 'margin-top', 'margin-left');
  const card = await rect(layer('card'));
  const words = await rect(layer('words'));
  const lineSaid = await style(layer('words'), 'padding-top', 'padding-left', 'column-gap', 'font-size');
  said(heading['font-size'] === '12px' && heading['font-weight'] === '600' && heading['text-transform'] === 'uppercase' && heading['letter-spacing'] === '0.72px' && heading['margin-top'] === '8px' && heading['margin-left'] === '4px', `the layers' heading at 12 px and 600, in capitals 0.06 em apart, 8 px over and 4 px in`);
  said(near(words.height, 28) && near(words.x - card.x, 10) && lineSaid['padding-top'] === '2px' && lineSaid['padding-left'] === '6px' && lineSaid['column-gap'] === '6px' && lineSaid['font-size'] === '12px', `a layer is a line ${words.height} px tall, 2 by 6 px in at 12 px, its mark 6 px before its name, a node ${Math.round(words.x - card.x)} px further in than its frame`);

  // Chosen from the layers by a press, and along them by the keys.
  await page.click(layer('words'));
  await frame();
  const chosen = await page.evaluate((view) => ({ pressed: document.querySelector(`${view} .mg-layer[aria-pressed="true"]`)?.dataset.layer, marked: document.querySelector(`${view} .mg-marks-selected`)?.dataset.marked, title: document.querySelector(`${view} .mg-inspector-title`)?.textContent }), view);
  const pressedGround = await style(layer('words'), 'background-color');
  said(chosen.pressed === 'words' && chosen.marked === 'words' && chosen.title === 'Words' && near(ground(pressedGround['background-color']), mix(0.13), 1), `a line pressed chooses what it names on the board and in the inspector (${chosen.title}), the line on bg3`);
  await page.focus(layer('card'));
  await page.keyboard.press('ArrowDown');
  const down = await page.evaluate(() => document.activeElement?.dataset.layer);
  await page.keyboard.press('End');
  const last = await page.evaluate(() => document.activeElement?.dataset.layer);
  await page.keyboard.press('Home');
  const first = await page.evaluate(() => document.activeElement?.dataset.layer);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await frame();
  const keyed = await page.evaluate((view) => document.querySelector(`${view} .mg-inspector-title`)?.textContent, view);
  said(down === 'title' && last === 'three' && first === 'card' && keyed === 'Button', `↓ goes to the next line (${down}), End to the last (${last}), Home to the first (${first}), and Enter chooses (${keyed})`);

  // Insert: tiles at least 62 px wide, a 22 px mark over an 11 px name.
  const tile = await rect(`${view} .mg-insert-tile[data-insert="text"]`);
  const mark = await rect(`${view} .mg-insert-tile[data-insert="text"] .mg-insert-mark`);
  const tileSaid = await style(`${view} .mg-insert-tile[data-insert="text"]`, 'padding-top', 'padding-left', 'padding-bottom');
  const tileName = await style(`${view} .mg-insert-tile[data-insert="text"] .mg-insert-name`, 'font-size');
  said(tile.width >= 62 && near(mark.width, 22) && near(mark.height, 22) && tileSaid['padding-top'] === '7px' && tileSaid['padding-left'] === '3px' && tileSaid['padding-bottom'] === '5px' && tileName['font-size'] === '11px', `Insert's tiles are ${Math.round(tile.width)} px wide, 7 by 3 px in, a 22 px mark over a name at ${tileName['font-size']}`);

  // The inspector: parts under a line, a label column 4.6 rem wide, 26 px boxes.
  const label = await rect(`${field('height')} .mg-inspect-label`);
  const box = await rect(`${field('height')} input`);
  const boxSaid = await style(`${field('height')} input`, 'padding-left', 'font-size', 'border-top-width');
  const part = await style(`${view} .mg-inspect-part[data-part="Size"]`, 'border-top-width', 'padding-top');
  const partHead = await style(`${view} .mg-inspect-part[data-part="Size"] h4`, 'font-size', 'font-weight', 'margin-top', 'margin-bottom');
  said(near(box.x - label.x, 73.6 + 6) && near(box.height, 26) && boxSaid['padding-left'] === '6px' && boxSaid['font-size'] === '12px' && part['border-top-width'] === '1px' && part['padding-top'] === '2px' && partHead['font-size'] === '12px' && partHead['font-weight'] === '700' && partHead['margin-top'] === '8px' && partHead['margin-bottom'] === '4px', `a field's label is a column 4.6 rem wide, its box ${Math.round((box.x - label.x) * 10) / 10} px from the label's start and ${box.height} px tall, 6 px in at 12 px; a part under a line, its heading at 12 px and 700`);
  const left = await rect(`${field('x')} input`);
  const top = await rect(`${field('y')} input`);
  const topLabel = await rect(`${field('y')} .mg-inspect-label`);
  const leftField = await rect(field('x'));
  const topField = await rect(field('y'));
  said(near(left.y, top.y) && near(topField.x - leftField.right, 8) && near(top.x - topLabel.right, 6), `Left and Top side by side, 8 px apart, the second's label as wide as its word (${Math.round(topLabel.width)} px)`);
  const swatch = await rect(`${field('fill')} .mg-inspect-swatch`);
  const fillBox = await rect(`${field('fill')} input`);
  const suffix = await page.evaluate((selector) => getComputedStyle(document.querySelector(selector), '::after').content, `${field('opacity')} .mg-inspect-control`);
  said(near(swatch.width, 14) && near(swatch.x - fillBox.x, 6) && suffix === '"%"', `a colour's swatch is 14 px, 6 px in its box; an opacity says ${suffix} at its end`);

  // Its own fields over the parts, under no heading (gap 120): Name, its kind and id faint under it, then Size.
  const bare = await style(`${view} .mg-inspect-part[data-bare]`, 'border-top-width', 'padding-top');
  const bareHeads = await page.evaluate((view) => document.querySelectorAll(`${view} .mg-inspect-part[data-bare] h4`).length, view);
  const nameLabel = await rect(`${field('name')} .mg-inspect-label`);
  const nameBox = await rect(`${field('name')} input`);
  const kindLine = await rect(`${view} .mg-inspect-line[data-line="kind"]`);
  const kindSaid = await style(`${view} .mg-inspect-line[data-line="kind"]`, 'color', 'margin-bottom');
  const faint = await page.evaluate(() => {
    const probe = document.createElement('span');
    probe.style.color = 'var(--mg-faint)';
    document.body.append(probe);
    const said = getComputedStyle(probe).color;
    probe.remove();
    return said;
  });
  const kindWords = await page.evaluate((view) => document.querySelector(`${view} .mg-inspect-line[data-line="kind"]`).textContent, view);
  const sizePart = await rect(`${view} .mg-inspect-part[data-part="Size"]`);
  said(bare['border-top-width'] === '0px' && bare['padding-top'] === '0px' && bareHeads === 0 && near(nameBox.x - nameLabel.x, 73.6 + 6) && near(nameBox.height, 26) && kindLine.y >= nameBox.bottom && kindSaid.color === faint && kindSaid['margin-bottom'] === '4px' && kindWords === 'box · button' && sizePart.y > kindLine.bottom, `the node's own fields stand first under no heading or line: Name's box ${nameBox.height} px, then "${kindWords}" in the faint ink, then Size`);
  await pictures.look(page, 'canvas-frame', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });

  // Written: a width by Enter; one refused, the words kept, Esc putting it back.
  await page.click(`${field('width')} input`, { clickCount: 3 });
  await page.keyboard.type('200');
  await page.keyboard.press('Enter');
  await page.waitForFunction((selector) => Math.round(document.querySelector(selector).getBoundingClientRect().width) === 200, thing('button'));
  said(true, 'a width written and Enter pressed is the box\'s width on the board (200 px)');
  await page.click(`${field('width')} input`, { clickCount: 3 });
  await page.keyboard.type('0');
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${field('width')} .mg-inspect-wrong`);
  const refused = await page.evaluate((selector) => {
    const wrong = document.querySelector(`${selector} .mg-inspect-wrong`);
    return { words: wrong.textContent, ink: getComputedStyle(wrong).color, error: getComputedStyle(document.documentElement).getPropertyValue('--mg-error').trim(), kept: document.querySelector(`${selector} input`).value };
  }, field('width'));
  const width = (await rect(thing('button'))).width;
  said(refused.words === 'A width is a number of pixels, 1 or more.' && refused.kept === '0' && Math.round(width) === 200, `a width of 0 is refused under its field ("${refused.words}"), the words kept and the box as it was`);
  const inkOf = await page.evaluate((ink) => {
    const probe = document.createElement('span');
    probe.style.color = ink;
    document.body.append(probe);
    const said = getComputedStyle(probe).color;
    probe.remove();
    return said;
  }, refused.error);
  said(refused.ink === inkOf, `the refusal is in the error ink (${refused.ink})`);
  await page.keyboard.press('Escape');
  await frame();
  const back = await page.evaluate((selector) => ({ value: document.querySelector(`${selector} input`).value, wrong: !!document.querySelector(`${selector} .mg-inspect-wrong`) }), field('width'));
  said(back.value === '200' && !back.wrong, `Esc puts back what it said (${back.value}) and the refusal goes`);

  // A choice, an opacity, and a fill marked as an override with its Reset.
  await page.selectOption(`${field('width')} select`, 'hug');
  await page.click(`${field('opacity')} input`, { clickCount: 3 });
  await page.keyboard.type('50');
  await page.keyboard.press('Tab');
  await page.waitForFunction((selector) => getComputedStyle(document.querySelector(selector)).opacity === '0.5', thing('button'));
  const sized = await page.evaluate((selector) => document.querySelector(`${selector} select`).value, field('width'));
  said(sized === 'hug', `a choice beside the width is chosen (${sized}); an opacity left by Tab is the box's (0.5)`);
  await page.click(`${field('fill')} input`, { clickCount: 3 });
  await page.keyboard.type('#ffd8a8');
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${field('fill')}[data-marked="true"]`);
  const over = await page.evaluate((selector) => {
    const label = document.querySelector(`${selector} .mg-inspect-label`);
    return { ink: getComputedStyle(label).color, weight: getComputedStyle(label).fontWeight, said: document.querySelector(`${selector} .mg-inspect-over`)?.textContent, swatch: getComputedStyle(document.querySelector(`${selector} .mg-inspect-swatch`)).backgroundColor };
  }, field('fill'));
  const filled = await style(thing('button'), 'background-color');
  said(over.ink === 'rgb(151, 71, 255)' && over.weight === '600' && over.said === 'OverriddenReset' && over.swatch === 'rgb(255, 216, 168)' && filled['background-color'] === 'rgb(255, 216, 168)', `a fill written is the box's and its swatch's, and marked as an override: its label violet at 600, Overridden and Reset under it`);
  await page.click(`${field('fill')} .mg-inspect-reset`);
  await page.waitForSelector(`${field('fill')}:not([data-marked])`);
  said(true, 'Reset takes the override away');

  // Insert by a press: a new box, chosen, in the layers.
  await page.click(`${view} .mg-insert-tile[data-insert="text"]`);
  await page.waitForSelector(layer('new-5'));
  const inserted = await page.evaluate((view) => ({ title: document.querySelector(`${view} .mg-inspector-title`)?.textContent, pressed: document.querySelector(`${view} .mg-layer[aria-pressed="true"]`)?.dataset.layer }), view);
  said(inserted.title === 'Text 3' && inserted.pressed === 'new-5', `Text pressed puts in a text, chosen and in the layers (${inserted.title})`);

  // At a phone's width: the board first, the layers and the side under it.
  await page.evaluate((view) => (document.querySelector(`${view} .mg-canvas-frame`).style.width = '560px'), view);
  await frame();
  const board = await rect(`${view} .mg-canvas-board`);
  const stackedLayers = await rect(`${view} .mg-canvas-layers`);
  const stackedSide = await rect(`${view} .mg-canvas-side`);
  said(board.y < stackedLayers.y && stackedLayers.y < stackedSide.y && near(stackedLayers.width, 560, 1), `at a phone's width the board comes first and the layers and the side stand under it, each the frame's width`);
  await page.evaluate((view) => (document.querySelector(`${view} .mg-canvas-frame`).style.width = ''), view);

  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('designside'));
