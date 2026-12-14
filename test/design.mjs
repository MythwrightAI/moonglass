// A design canvas's marks (road step 10), on the demo's Design (from the palette), measured against Mythwright's Design
// page (`design.css`, the editor's marks): a box pointed at ringed 1 px in the pick's blue, chosen ringed 1.5 px with its
// name over it (11 px, 1 by 4 px in) and eight handles 8 px square; carried near a neighbour it is brought onto its edge
// within six pixels on the screen, a 1 px guide in the snap's red where they met, the room to its neighbours dashed with
// its size (10 px, 3 px in at the sides) at the middle; resized from a handle, that side alone brought onto what is near;
// at 200% every line, handle and label the same size on the screen and near still six pixels on it; in a row, one
// carried lands at a blue line and the row takes it there; the arrows move the one chosen, Esc lets it go. Its shot
// `canvas-marks` is held to a baseline.
//
//   node test/design.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('design', said);
const browser = await launch();
const view = '.mg-view:not([hidden]) .demo-design';
const thing = (id) => `${view} [data-thing="${id}"]`;

try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Control+k');
  await page.waitForSelector('.mg-palette-field');
  await page.keyboard.type('open view: design');
  await page.keyboard.press('Enter');
  await page.waitForSelector(thing('button'));
  const frame = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  const rect = (selector) => page.evaluate((selector) => {
    const box = document.querySelector(selector)?.getBoundingClientRect();
    return box ? { x: box.x, y: box.y, width: box.width, height: box.height } : null;
  }, selector);
  const middle = async (selector) => {
    const box = await rect(selector);
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  // The marks as drawn, on the screen.
  const marks = () => page.evaluate((view) => {
    const at = (one) => {
      const box = one.getBoundingClientRect();
      return { x: box.x, y: box.y, width: box.width, height: box.height };
    };
    const layer = document.querySelector(`${view} .mg-marks`);
    const name = layer.querySelector('.mg-marks-selected .mg-marks-name');
    const size = layer.querySelector('.mg-marks-size');
    const handle = layer.querySelector('.mg-marks-handle');
    return {
      hover: [...layer.querySelectorAll('.mg-marks-hover')].map((one) => ({ ...at(one), ring: getComputedStyle(one).boxShadow })),
      selected: [...layer.querySelectorAll('.mg-marks-selected')].map((one) => ({ ...at(one), ring: getComputedStyle(one).boxShadow })),
      name: name && { ...at(name), text: name.textContent, size: getComputedStyle(name).fontSize, pad: getComputedStyle(name).padding, ink: getComputedStyle(name).color, ground: getComputedStyle(name).backgroundColor },
      handles: [...layer.querySelectorAll('.mg-marks-handle')].map((one) => ({ side: one.dataset.handle, ...at(one) })),
      handle: handle && { border: getComputedStyle(handle).borderTopColor, ground: getComputedStyle(handle).backgroundColor },
      guides: [...layer.querySelectorAll('.mg-marks-guide')].map((one) => ({ axis: one.dataset.axis, ...at(one), ink: getComputedStyle(one).backgroundColor })),
      gaps: [...layer.querySelectorAll('.mg-marks-gap')].map((one) => ({ ...at(one), x: one.classList.contains('mg-marks-gap-x'), line: getComputedStyle(one).borderTopWidth === '0px' ? getComputedStyle(one).borderLeftStyle : getComputedStyle(one).borderTopStyle, text: one.textContent })),
      size: size && { ...at(size), size: getComputedStyle(size).fontSize, pad: getComputedStyle(size).padding, ground: getComputedStyle(size).backgroundColor, ink: getComputedStyle(size).color },
      drop: [...layer.querySelectorAll('.mg-marks-drop')].map((one) => ({ ...at(one), ground: getComputedStyle(one).backgroundColor })),
    };
  }, view);
  const near = (a, b, by = 0.5) => Math.abs(a - b) <= by;
  const BLUE = 'rgb(13, 153, 255)';
  const RED = 'rgb(242, 72, 34)';

  // Pointed at: a 1 px ring in the pick's blue, its name over it.
  await page.mouse.move(...Object.values(await middle(thing('title'))));
  await frame();
  const pointed = await marks();
  const title = await rect(thing('title'));
  said(pointed.hover.length === 1 && pointed.hover[0].ring.includes('0px 0px 0px 1px') && pointed.hover[0].ring.startsWith(BLUE) && near(pointed.hover[0].x, title.x) && near(pointed.hover[0].width, title.width), `a box pointed at is ringed 1 px in the pick's blue, over its edges (${pointed.hover[0]?.ring})`);

  // Chosen: a 1.5 px ring, its name, eight handles.
  await page.mouse.down();
  await page.mouse.up();
  await page.mouse.move(1900, 1060);
  await frame();
  const chosen = await marks();
  const corners = Object.fromEntries(chosen.handles.map((one) => [one.side, one]));
  const handlesRight = chosen.handles.length === 8 && chosen.handles.every((one) => near(one.width, 8) && near(one.height, 8)) && near(corners.nw.x + 4, title.x) && near(corners.nw.y + 4, title.y) && near(corners.se.x + 4, title.x + title.width) && near(corners.e.y + 4, title.y + title.height / 2);
  said(chosen.selected.length === 1 && chosen.selected[0].ring.includes('0px 0px 0px 1.5px') && chosen.name?.text === 'Title' && chosen.name.size === '11px' && chosen.name.pad === '1px 4px' && chosen.name.ground === BLUE && chosen.name.ink === 'rgb(255, 255, 255)' && near(chosen.name.y + chosen.name.height, title.y) && near(chosen.name.x, title.x) && handlesRight && chosen.handle.border === BLUE && chosen.handle.ground === 'rgb(255, 255, 255)', `chosen, it is ringed 1.5 px with its name over its top left (${chosen.name?.size}, ${chosen.name?.pad} in, white on the blue) and eight handles 8 px square centred on its corners and sides, white with a blue line`);

  // Carried near the Words' left edge: brought onto it, a guide where they met, the room to its neighbours said.
  const button = await rect(thing('button'));
  const words = await rect(thing('words'));
  const from = await middle(thing('button'));
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 10, from.y - 10, { steps: 3 });
  await page.mouse.move(from.x + 4, from.y - 20, { steps: 3 });
  await frame();
  const carried = await marks();
  const now = await rect(thing('button'));
  const guide = carried.guides.find((one) => one.axis === 'x');
  said(near(now.x, words.x) && guide && near(guide.x, words.x) && near(guide.width, 1) && guide.ink === RED && near(guide.y, title.y) && near(guide.y + guide.height, now.y + now.height), `carried 4 px off the left edge it shares with the Title and the Words it is brought onto it, a 1 px guide in the snap's red from the Title's top to its own foot (${guide && `${guide.width} by ${Math.round(guide.height)}`})`);
  const above = carried.gaps.find((one) => !one.x);
  said(above && near(above.y, words.y + words.height) && near(above.y + above.height, now.y) && above.line === 'dashed' && carried.size && carried.size.size === '10px' && carried.size.pad === '0px 3px' && carried.size.ground === RED && carried.size.ink === 'rgb(255, 255, 255)' && Number(above.text) === Math.round(now.y - (words.y + words.height)), `the room above it to the Words is dashed with its size, ${above?.text} px, at 10 px with 3 px at its sides, white on the red, at its middle`);
  // The shot while it is carried: its guide and the room to its neighbours.
  await pictures.look(page, 'canvas-marks', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });
  await page.mouse.up();
  await frame();
  const left = await marks();
  said(left.guides.length === 0 && left.gaps.length === 0 && near((await rect(thing('button'))).x, words.x), 'let go, it stays where it was brought, the guides and gaps gone');

  // Resized from its right handle toward the Words' right edge: that side alone brought onto it.
  await frame();
  const handle = await rect(`${view} .mg-marks-e`);
  const before = await rect(thing('button'));
  await page.mouse.move(handle.x + 4, handle.y + 4);
  await page.mouse.down();
  const to = words.x + words.width - (before.x + before.width) - 5;
  await page.mouse.move(handle.x + 4 + to / 2, handle.y + 4, { steps: 2 });
  await page.mouse.move(handle.x + 4 + to, handle.y + 4, { steps: 2 });
  await frame();
  const sized = await rect(thing('button'));
  const sizing = await marks();
  said(near(sized.x, before.x) && near(sized.x + sized.width, words.x + words.width) && sizing.guides.some((one) => one.axis === 'x' && near(one.x, words.x + words.width, 1)), `resized from its right handle 5 px short of the Words' right edge, its right is brought onto it and its left stays (${Math.round(sized.width)} px wide)`);
  await page.mouse.up();
  await page.mouse.move(1900, 1060);

  // The arrows move the one chosen a pixel, Shift ten; Esc lets it go.
  await page.focus(`${view} .demo-design-board`);
  const was = await rect(thing('button'));
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Shift+ArrowDown');
  await frame();
  const stepped = await rect(thing('button'));
  // Back on the left edge it shares, so that edge alone is near below.
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Escape');
  await frame();
  const gone = await marks();
  said(near(stepped.x - was.x, 1) && near(stepped.y - was.y, 10) && gone.selected.length === 0, `→ moves the one chosen a pixel and Shift+↓ ten (${Math.round(stepped.x - was.x)}, ${Math.round(stepped.y - was.y)}); Esc lets it go`);

  // At 200%: the marks one size on the screen, near still six pixels on it.
  await page.keyboard.press('+');
  await page.waitForFunction((view) => document.querySelector(`${view} .demo-design-plane`).style.transform === 'scale(2)', view);
  await frame();
  const twice = await middle(thing('title'));
  await page.mouse.move(twice.x, twice.y);
  await page.mouse.down();
  await page.mouse.up();
  await frame();
  const zoomed = await marks();
  said(zoomed.handles.length === 8 && zoomed.handles.every((one) => near(one.width, 8) && near(one.height, 8)) && near(zoomed.name.height, chosen.name.height) && zoomed.name.size === '11px', `at 200% the handles are still 8 px on the screen and the name as tall (${zoomed.name && Math.round(zoomed.name.height * 10) / 10} px)`);
  const words2 = await rect(thing('words'));
  const title2 = await rect(thing('title'));
  const from2 = await middle(thing('title'));
  await page.mouse.move(from2.x, from2.y);
  await page.mouse.down();
  // 5 screen pixels off the Words' left edge: within six on the screen, so brought onto it.
  await page.mouse.move(from2.x + 10, from2.y, { steps: 3 });
  await page.mouse.move(from2.x + 5 + (words2.x - title2.x), from2.y, { steps: 3 });
  await frame();
  const met2 = await marks();
  const moved2 = await rect(thing('title'));
  const guide2 = met2.guides.find((one) => one.axis === 'x');
  said(near(moved2.x, words2.x) && guide2 && near(guide2.width, 1), `at 200% a box carried 5 screen pixels off an edge is brought onto it, its guide still 1 px on the screen (${guide2 && guide2.width})`);
  await page.mouse.move(from2.x + 9 + (words2.x - title2.x), from2.y, { steps: 2 });
  await frame();
  const far2 = await rect(thing('title'));
  said(near(far2.x, words2.x + 9), `and 9 screen pixels off, it is not (${Math.round(far2.x - words2.x)} px off)`);
  await page.mouse.up();
  await page.keyboard.press('-');
  await page.waitForFunction((view) => document.querySelector(`${view} .demo-design-plane`).style.transform === 'scale(1)', view);
  await frame();

  // In the Row, the first carried past the second lands at a blue line after it; let go, the row takes it there.
  const one = await middle(thing('one'));
  const two = await rect(thing('two'));
  const three = await rect(thing('three'));
  await page.mouse.move(one.x, one.y);
  await page.mouse.down();
  await page.mouse.move(one.x + 20, one.y, { steps: 2 });
  await page.mouse.move(two.x + two.width - 10, one.y, { steps: 3 });
  await frame();
  const dropped = await marks();
  const line = dropped.drop[0];
  said(line && near(line.width, 2) && near(line.x, two.x + two.width + 1) && near(line.height, three.height) && line.ground === BLUE, `carried past the middle of the second, a 2 px blue line stands just after it (${line && Math.round(line.x - (two.x + two.width))} px past it)`);
  await page.mouse.up();
  await frame();
  const order = await page.evaluate((view) => [...document.querySelectorAll(`${view} [data-frame="row"] [data-thing]`)].sort((a, b) => a.getBoundingClientRect().x - b.getBoundingClientRect().x).map((one) => one.dataset.thing).join(' '), view);
  said(order === 'two one three' && (await marks()).drop.length === 0, `let go, the row takes it there (${order}) and the line goes`);

  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('design'));
