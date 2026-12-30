// A graph whose places the app gives, drawn as boxes (decision 0222), on a page of its own: the parts a made-up tide
// mill is built from. Each thing stands where it was put; one added later moves neither the others nor the view; the
// keys pan, zoom and go along the lines; a box is pressed to its corners; a line is dashed or has an arrowhead where
// it says; the app chooses a thing and the view glides to it; a line is pressed; a zoom may stretch across alone;
// nothing is asked for at rest; and how long a frame takes with 5,000 things is said. Its shots are held to baselines.
//
//   node test/graphplaces.mjs [--accept] [--shots]     it needs ./build's node_modules and no server
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { baselines } from '../src/check/baseline.mjs';
import { framesAsked, launch, reporter } from '../src/check/browser.mjs';

const bundle = await build({
  stdin: {
    resolveDir: process.cwd(),
    loader: 'js',
    contents: `
import './src/styles/moonglass.css';
import './src/styles/looks/mythwright.css';
import { h, render } from 'preact';
import { MoonGlass } from './src/core/app.ts';
import { boxSize } from './src/core/graphboxes.ts';
import { GraphCanvas } from './src/preact/graph.tsx';
import { hearKeys } from './src/preact/keys.ts';

const columns = [
  [['Oak beam','Timber, seasoned'],['Elm paddle','Timber'],['Bronze bush','Cast'],['Iron band','Forged'],['Leather strap','Tanned'],['Peg','Ash'],['Grit stone','Quarried'],['Hemp rope','Laid'],['Tallow','Rendered'],['Copper nail','Drawn'],['Pitch','Boiled'],['Wedge']],
  [['Wheel rim','Eight segments'],['Paddle set','Twenty four boards'],['Axle','Turned oak'],['Bearing block','Bronze lined'],['Pit wheel','Cogs of ash'],['Wallower','Lantern gear'],['Upright shaft','Oak'],['Runner stone','Dressed'],['Bed stone','Dressed'],['Sluice gate','Boards and iron'],['Hoist']],
  [['Water wheel','Undershot'],['Main drive','Axle and gears'],['Stone pair','Grinds the grain'],['Sluice','Holds back the tide'],['Sack hoist','Lifts to the loft'],['Hopper','Feeds the stones'],['Meal spout','To the bins'],['Tentering gear','Sets the gap between the stones'],['Governor']],
  [['Power train','Wheel to spindle'],['Milling floor','Stones and feed'],['Water works','Pond, gate and race'],['Loft','Grain store'],['Bins','Meal store'],['Brake']],
  [['Tide mill','The whole machine'],['Mill pond','Filled twice a day']],
];
const kinds = ['material', 'part', 'assembly', 'system', 'mill'];
const id = (label) => label.toLowerCase().replaceAll(' ', '-');
let nodes = columns.flatMap((column, x) => column.map(([label, second], y) => ({ id: id(label), label, ...(second ? { second } : {}), kind: kinds[x], at: { x: x * 270, y: (y - (column.length - 1) / 2) * 64 } })));
const link = (from, to, more) => ({ from: id(from), to: id(to), ...more });
let links = [
  link('Oak beam','Wheel rim',{arrow:true}), link('Elm paddle','Paddle set',{arrow:true}), link('Bronze bush','Bearing block',{arrow:true}), link('Iron band','Wheel rim',{arrow:true}),
  link('Leather strap','Sluice gate',{dashed:true}), link('Peg','Pit wheel'), link('Grit stone','Runner stone',{arrow:true}), link('Grit stone','Bed stone',{arrow:true}),
  link('Hemp rope','Hoist'), link('Tallow','Bearing block',{dashed:true}), link('Copper nail','Sluice gate'), link('Pitch','Paddle set',{dashed:true}), link('Wedge','Wallower'),
  link('Wheel rim','Water wheel',{arrow:true}), link('Paddle set','Water wheel',{arrow:true}), link('Axle','Main drive',{arrow:true}), link('Bearing block','Main drive'),
  link('Pit wheel','Main drive',{arrow:true}), link('Wallower','Main drive'), link('Upright shaft','Main drive'), link('Runner stone','Stone pair',{arrow:true}), link('Bed stone','Stone pair',{arrow:true}),
  link('Sluice gate','Sluice',{arrow:true}), link('Hoist','Sack hoist',{arrow:true}),
  link('Water wheel','Power train',{arrow:true}), link('Main drive','Power train',{arrow:true}), link('Stone pair','Milling floor',{arrow:true}), link('Hopper','Milling floor'),
  link('Meal spout','Bins',{dashed:true,arrow:true}), link('Tentering gear','Milling floor',{dashed:true}), link('Sluice','Water works',{arrow:true}), link('Sack hoist','Loft',{dashed:true}),
  link('Power train','Tide mill',{arrow:true,flow:false}), link('Milling floor','Tide mill',{arrow:true}), link('Water works','Tide mill',{arrow:true}), link('Water works','Mill pond',{dashed:true}), link('Brake','Tide mill',{dashed:true}),
];
let heard;
const source = { nodes: () => nodes, links: () => links, listen: (f) => ((heard = f), () => {}) };
const app = new MoonGlass({});
// Said on the page, as the app's choice says it there.
window.motion = (value) => (document.documentElement.dataset.motion = value === 'off' ? 'calm' : 'eased');
window.motion('off');
hearKeys(app);
window.settled = [];
window.pressedLinks = [];
window.choices = [];
let props = {};
window.draw = (more = {}) => {
  props = { ...props, ...more };
  render(h(GraphCanvas, {
    app, source, label: 'Mill', places: 'given', marks: 'boxes',
    onSettled: (places) => window.settled.push([...places]),
    onPressLink: (one) => window.pressedLinks.push(one.from + '>' + one.to),
    onChoose: (node) => {
      window.choices.push(node?.id ?? null);
      // As an app that keeps the choice and hands it back late.
      if (window.handBack) setTimeout(() => window.draw({ chosen: node?.id ?? null }), window.handBack);
    },
    ...props,
  }), document.getElementById('stage'));
};
window.things = () => nodes.map((one) => ({ ...one }));
window.change = (work) => { [nodes, links] = work(nodes, links); heard(); };
window.size = (node) => {
  const g = document.createElement('canvas').getContext('2d');
  const family = getComputedStyle(document.querySelector('.mg-graph-canvas')).fontFamily;
  return boxSize(node.label, node.second, (text, line) => { g.font = (line === 'title' ? '600 13px ' : '12px ') + family; return g.measureText(text).width; });
};
if (window.initialThings) [nodes, links] = window.initialThings;
window.handBack = window.initial?.handBack;
window.draw(window.initial);
`,
  },
  bundle: true,
  write: false,
  outdir: 'out',
  jsx: 'automatic',
  jsxImportSource: 'preact',
});
const file = (ending) => bundle.outputFiles.find((one) => one.path.endsWith(ending)).text;

const { said, end } = reporter();
const pictures = baselines('graphplaces', said);
const browser = await launch();
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.setContent('<!doctype html><html data-tier="full"><body style="margin:0"><div id="stage" style="width:1440px;height:860px"></div></body></html>');
  await page.addStyleTag({ content: file('.css') });
  await page.addScriptTag({ content: file('.js') });
  const surface = page.locator('.mg-graph-surface');
  const frames = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(done)))));
  await frames();
  const view = async () => {
    const [x, y, scale, down = scale] = (await surface.getAttribute('data-view')).split(' ').map(Number);
    return { x, y, scale, down };
  };
  // Where a place in the graph is on the page.
  const on = async (at) => {
    const box = await surface.boundingBox();
    const seen = await view();
    return { x: box.x + box.width / 2 + (at.x - seen.x) * seen.scale, y: box.y + box.height / 2 + (at.y - seen.y) * seen.down };
  };
  const things = () => page.evaluate(() => window.things());
  const thing = async (id) => (await things()).find((one) => one.id === id);
  const chosen = async () => /^Mill: (.+), \d+ linked$/.exec((await surface.getAttribute('aria-label')) ?? '')?.[1] ?? null;
  const press = async (at) => {
    await page.mouse.click(at.x, at.y);
    await frames();
  };
  const esc = async () => {
    await surface.focus();
    await page.keyboard.press('Escape');
    await frames();
  };
  const away = () => page.mouse.move(2, 2);

  const all = await things();
  const settled = await page.evaluate(() => window.settled);
  const layout = await surface.getAttribute('data-layout');
  said(layout === 'given' && settled.length === 1 && settled[0].length === all.length && all.every((one) => settled[0].some(([id, at]) => id === one.id && at.x === one.at.x && at.y === one.at.y)), `${all.length} things, taken where the app put them and told once (${layout}, told ${settled.length} time)`);
  said((await surface.getAttribute('data-boxes')) === String(all.length), `fitted, every thing has room for its box (${await surface.getAttribute('data-boxes')})`);

  const wrong = [];
  for (const one of all) {
    await press(await on(one.at));    if ((await chosen()) !== [one.label, one.second].filter(Boolean).join(', ')) wrong.push(`${one.label}: ${await chosen()}`);
  }
  said(!wrong.length, `each thing stands where it was put: a press there chooses it (${wrong.join('; ') || 'all of them'})`);
  await esc();
  await away();
  await frames();
  await pictures.look(page, 'graph-places', { canvases: false });

  // A box's corner, to the pixel.
  const gear = await thing('tentering-gear');
  const size = await page.evaluate((one) => window.size(one), gear);
  const middle = await on(gear.at);
  await press({ x: middle.x + size.width / 2 - 2, y: middle.y + size.height / 2 - 2 });
  const inside = await chosen();
  await esc();
  await press({ x: middle.x - size.width / 2 + 2, y: middle.y - size.height / 2 + 2 });
  const other = await chosen();
  await esc();
  await press({ x: middle.x + size.width / 2 + 4, y: middle.y + size.height / 2 + 4 });
  said(inside?.startsWith('Tentering gear') && other?.startsWith('Tentering gear') && (await chosen()) === null && size.width <= 200 && size.width > 190 && size.title === 'Tentering gear' && size.second.endsWith('…'), `a press on either corner of a box finds its thing, just past it nothing; a long second line ends in three dots (${size.width} × ${size.height}, “${size.second}”)`);

  // The arrows along the lines, Esc.
  await press(await on((await thing('water-wheel')).at));
  await page.keyboard.press('ArrowRight');
  await frames();
  const along = await chosen();
  await page.keyboard.press('Escape');
  await frames();
  said(along?.startsWith('Power train') && (await chosen()) === null, `→ goes along a line to the thing that way (${along}), Esc lets go`);

  // A line pressed, by the pointer and by Shift and an arrow.
  const rim = await thing('wheel-rim');
  const wheel = await thing('water-wheel');
  await press(await on({ x: (rim.at.x + wheel.at.x) / 2, y: (rim.at.y + wheel.at.y) / 2 }));
  const byPointer = await page.evaluate(() => window.pressedLinks.at(-1));
  await press(await on(wheel.at));
  await page.keyboard.press('Shift+ArrowRight');
  await frames();
  const byKeys = await page.evaluate(() => window.pressedLinks.at(-1));
  said(byPointer === 'wheel-rim>water-wheel' && byKeys === 'water-wheel>power-train' && (await chosen())?.startsWith('Water wheel'), `a line is pressed (${byPointer}), and by Shift+→ from the chosen thing (${byKeys}), the choice staying`);
  await esc();
  await away();

  // An arrowhead where the line says so, and a dashed line with gaps.
  const alphaAt = (points) =>
    page.evaluate((points) => {
      const canvas = document.querySelector('.mg-graph-canvas');
      const box = canvas.getBoundingClientRect();
      const g = canvas.getContext('2d');
      return points.map((at) => g.getImageData(Math.round((at.x - box.x) * (canvas.width / box.width)), Math.round((at.y - box.y) * (canvas.height / box.height)), 1, 1).data[3]);
    }, points);
  // Seven pixels short of the box a line runs into, and three to each side of the line.
  const beside = async (from, to) => {
    const a = await on((await thing(from)).at);
    const b = await on((await thing(to)).at);
    const target = await page.evaluate((one) => window.size(one), await thing(to));
    const share = 1 - Math.min(target.width / 2 / Math.abs(b.x - a.x), target.height / 2 / Math.abs(b.y - a.y || 1e-9));
    const tip = { x: a.x + (b.x - a.x) * share, y: a.y + (b.y - a.y) * share };
    const long = Math.hypot(b.x - a.x, b.y - a.y);
    const way = { x: (b.x - a.x) / long, y: (b.y - a.y) / long };
    const foot = { x: tip.x - way.x * 7, y: tip.y - way.y * 7 };
    return alphaAt([
      { x: foot.x - way.y * 2.5, y: foot.y + way.x * 2.5 },
      { x: foot.x + way.y * 2.5, y: foot.y - way.x * 2.5 },
    ]);
  };
  const headed = await beside('elm-paddle', 'paddle-set');
  const bare = await beside('peg', 'pit-wheel');
  said(headed.every((one) => one > 60) && bare.every((one) => one < 30), `an arrowhead stands at the edge of the box a line points at, where it says so (${headed} against ${bare})`);
  const from = await on((await thing('pitch')).at);
  const to = await on((await thing('paddle-set')).at);
  // Sixty pixels along the line from a fifth of its way, where no box lies over it.
  const long = Math.hypot(to.x - from.x, to.y - from.y);
  const sample = Array.from({ length: 60 }, (_, i) => {
    const t = 0.2 + i / long;
    return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
  });
  const dashes = (await alphaAt(sample)).map((one) => one > 40);
  said(dashes.includes(true) && dashes.includes(false) && dashes.filter((one, i) => i && one !== dashes[i - 1]).length >= 6, `a dashed line has its gaps (${dashes.map((one) => (one ? '-' : ' ')).join('')})`);

  // One added later moves neither the others nor the view.
  const patch = async (id) => {
    const at = await on((await thing(id)).at);
    return (await page.screenshot({ clip: { x: at.x - 60, y: at.y - 20, width: 120, height: 40 } })).toString('base64');
  };
  const before = [await surface.getAttribute('data-view'), await patch('axle'), await patch('tide-mill')];
  await page.evaluate(() => window.change((nodes, links) => [[...nodes, { id: 'weathercock', label: 'Weathercock', kind: 'part', at: { x: 1300, y: 250 } }], links]));
  await frames();
  const after = [await surface.getAttribute('data-view'), await patch('axle'), await patch('tide-mill')];
  said(before.join() === after.join() && (await page.evaluate(() => window.settled.length)) === 2, `a thing added moves neither the others nor the view (${after[0]})`);

  // A place that is no number: not drawn, not counted, the fit unharmed.
  await page.evaluate(() => window.change((nodes, links) => [[...nodes, { id: 'nowhere', label: 'Nowhere', at: { x: Number.NaN, y: 0 } }, { id: 'unplaced', label: 'Unplaced' }], links]));
  await frames();
  const counted = await page.locator('.mg-graph-count').textContent();
  await surface.focus();
  await page.keyboard.press('0');
  await frames();
  said(counted === `${all.length + 1} of ${all.length + 3}` && Number.isFinite((await view()).scale) && (await view()).scale > 0.5, `a thing with no place is not counted as shown and does not break the fit (${counted})`);

  // The chosen thing taken away leaves nothing quiet.
  const rest = await patch('oak-beam');
  await press(await on((await thing('tide-mill')).at));
  await away();
  await frames();
  const quiet = await patch('oak-beam');
  await page.evaluate(() => window.change((nodes, links) => [nodes.filter((one) => one.id !== 'tide-mill'), links]));
  await frames();
  said(quiet !== rest && (await patch('oak-beam')) === rest, 'a chosen thing that is gone leaves nothing quiet');

  // The keys: zoom and pan.
  await surface.focus();
  await page.keyboard.press('0');
  await frames();
  const fitted = await view();
  await page.keyboard.press('=');
  await frames();
  const nearer = await view();
  await page.keyboard.press('Alt+ArrowRight');
  await frames();
  const panned = await view();
  said(nearer.scale > fitted.scale && panned.x !== nearer.x && panned.scale === nearer.scale, `= zooms (${fitted.scale} to ${nearer.scale}) and Alt+→ pans`);
  await page.keyboard.press('0');
  await frames();

  // Words searched for in the second line.
  await page.locator('.mg-graph-search').fill('cogs of ash');
  await frames();
  const found = await surface.getAttribute('data-shown');
  await page.locator('.mg-graph-search').fill('');
  await frames();
  said(found === '1', `a search finds a thing by its second line (${found} shown)`);

  await surface.focus();
  const still = await framesAsked(page, 1000);
  said(still.asked === 0, `no frame is asked for at rest (${still.asked} in 1 s)`);

  // The app chooses a thing and the view glides to it; a choice it only hands back does not move the view.
  await page.evaluate(() => (window.motion('on'), window.draw({ chosen: null })));
  await frames();
  await press(await on((await thing('axle')).at));
  const told = await page.evaluate(() => window.choices.at(-1));
  const home = await surface.getAttribute('data-view');
  await page.evaluate(() => window.draw({ chosen: 'axle' }));
  await page.waitForTimeout(500);
  const handed = await surface.getAttribute('data-view');
  // One in sight is chosen where it stands.
  await page.evaluate(() => window.draw({ chosen: 'mill-pond' }));
  await page.waitForTimeout(600);
  const seen = await surface.getAttribute('data-view');
  said(told === 'axle' && handed === home && seen === home && (await chosen())?.startsWith('Mill pond'), `a thing the app chooses that is in sight does not move the view, nor one it hands back (${home} → ${seen})`);
  // Zoomed in until it is not: the view glides to it, to the middle of the room over the line at the foot.
  await surface.focus();
  for (let i = 0; i < 4; i += 1) await page.keyboard.press('=');
  await page.evaluate(() => window.draw({ chosen: 'oak-beam' }));
  await page.waitForTimeout(600);
  const near = await view();
  await page.evaluate(() => window.draw({ chosen: 'mill-pond' }));
  await page.waitForTimeout(60);
  const half = await view();
  await page.waitForTimeout(600);
  const there = await view();
  const pond = await on((await thing('mill-pond')).at);
  const stage = await surface.boundingBox();
  const foot = await page.locator('.mg-graph-said').boundingBox();
  const middling = { x: stage.x + stage.width / 2, y: (stage.y + foot.y) / 2 };
  said(there.scale === near.scale && half.x !== there.x && Math.abs(pond.x - middling.x) < 1 && Math.abs(pond.y - middling.y) < 1, `one out of sight is glided to, to the middle of the room, the zoom as it is (${pond.x.toFixed(1)} ${pond.y.toFixed(1)}, the middle ${middling.x.toFixed(1)} ${middling.y.toFixed(1)})`);
  await page.evaluate(() => (window.motion('off'), window.draw({ chosen: undefined })));
  await esc();

  // Stretched across alone.
  await page.evaluate(() => window.draw({ zoom: 'across' }));
  await surface.focus();
  await page.keyboard.press('0');
  await frames();
  const wide = await view();
  await page.keyboard.press('=');
  await frames();
  const wider = await view();
  said(wider.scale > wide.scale && wider.down === wide.down && wide.down <= 1, `a zoom across alone stretches the places sideways and no other way (${wide.scale} to ${wider.scale}, down ${wider.down})`);
  await page.evaluate(() => window.draw({ zoom: 'both' }));
  await page.keyboard.press('0');
  await frames();

  // The other look, then zoomed out: boxes where there is room, dots where not.
  await page.evaluate(() => window.change((nodes, links) => [nodes.filter((one) => one.at && Number.isFinite(one.at.x) && one.id !== 'weathercock'), links]));
  await page.evaluate(() => Object.assign(document.documentElement.dataset, { theme: 'grid-iron', light: 'true' }));
  await page.keyboard.press('0');
  await away();
  await press(await on((await thing('main-drive')).at));
  await away();
  await frames();
  await pictures.look(page, 'graph-places-light', { canvases: false });
  await page.evaluate(() => (delete document.documentElement.dataset.light, delete document.documentElement.dataset.theme));
  await esc();
  for (let i = 0; i < 4; i += 1) await page.keyboard.press('-');
  await frames();
  const boxes = Number(await surface.getAttribute('data-boxes'));
  const shown = Number(await surface.getAttribute('data-shown'));
  said(boxes > 0 && boxes < shown, `zoomed out, ${boxes} of ${shown} are boxes and the rest dots`);
  await away();
  await pictures.look(page, 'graph-places-out', { canvases: false });

  // 5,000 things, panned by the wheel: what drawing a frame takes.
  await page.evaluate(() =>
    window.change(() => [
      Array.from({ length: 5000 }, (_, i) => ({ id: `n${i}`, label: `Part ${i}`, second: `Store ${i % 40}`, kind: ['material', 'part', 'assembly'][i % 3], at: { x: (i % 100) * 230, y: Math.floor(i / 100) * 70 } })),
      Array.from({ length: 4999 }, (_, i) => ({ from: `n${i}`, to: `n${i + 1}`, arrow: i % 2 === 0, dashed: i % 5 === 0 })),
    ]),
  );
  await surface.focus();
  const timed = async () => {
    await frames();
    return page.evaluate(async () => {
      const real = window.requestAnimationFrame;
      const took = [];
      window.requestAnimationFrame = (work) =>
        real((t) => {
          const began = performance.now();
          work(t);
          // Reading a pixel waits for the drawing to be done.
          document.querySelector('.mg-graph-canvas').getContext('2d').getImageData(0, 0, 1, 1);
          took.push(performance.now() - began);
        });
      const surface = document.querySelector('.mg-graph-surface');
      const views = new Set();
      for (let i = 0; i < 30; i += 1) {
        surface.dispatchEvent(new WheelEvent('wheel', { deltaX: i < 15 ? 40 : -40, deltaY: 0, bubbles: true, cancelable: true }));
        await new Promise((done) => real(() => real(() => real(done))));
        views.add(surface.dataset.view);
      }
      window.requestAnimationFrame = real;
      const drawn = took.filter((one) => one > 1).sort((a, b) => a - b);
      return { panned: views.size, frames: drawn.length, middle: drawn[Math.floor(drawn.length / 2)], worst: drawn.at(-1), boxes: Number(surface.dataset.boxes) };
    });
  };
  await page.keyboard.press('0');
  const whole = await timed();
  for (let i = 0; i < 12; i += 1) await page.keyboard.press('=');
  const close = await timed();
  const line = (one) => `${one.middle?.toFixed(1)} ms a frame (worst ${one.worst?.toFixed(1)}), ${one.boxes} of them boxes`;
  said(whole.panned > 5 && whole.frames > 5 && close.frames > 5 && whole.middle < 250 && close.middle < 250, `5,000 things panned: all in sight ${line(whole)}; zoomed in ${line(close)}`);

  // What follows has a page of its own each, opened as an app would open it.
  const opening = async ({ initial = {}, things: ownThings, width = 1440, height = 860, css = '' } = {}) => {
    const own = await browser.newPage({ viewport: { width: 1440, height: 860 } });
    own.on('pageerror', (error) => errors.push(error.message));
    await own.setContent(`<!doctype html><html data-tier="full"><body style="margin:0"><div id="stage" style="width:${width}px;height:${height}px"></div></body></html>`);
    await own.addStyleTag({ content: file('.css') + css });
    await own.evaluate(([initial, ownThings]) => Object.assign(window, { initial, initialThings: ownThings }), [initial, ownThings]);
    await own.addScriptTag({ content: file('.js') });
    const surface = own.locator('.mg-graph-surface');
    const frames = () => own.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(done)))));
    await frames();
    const raw = () => surface.getAttribute('data-view');
    const view = async () => {
      const [x, y, scale, down = scale] = (await raw()).split(' ').map(Number);
      return { x, y, scale, down };
    };
    const on = async (at) => {
      const box = await surface.boundingBox();
      const seen = await view();
      return { x: box.x + box.width / 2 + (at.x - seen.x) * seen.scale, y: box.y + box.height / 2 + (at.y - seen.y) * seen.down };
    };
    const things = () => own.evaluate(() => window.things());
    const at = async (id) => on((await things()).find((one) => one.id === id).at);
    const size = async (id) => own.evaluate((one) => window.size(one), (await things()).find((one) => one.id === id));
    const press = async (point) => {
      await own.mouse.click(point.x, point.y);
      await frames();
    };
    const key = async (name, times = 1) => {
      await surface.focus();
      for (let i = 0; i < times; i += 1) await own.keyboard.press(name);
      await frames();
    };
    const chosen = async () => /^Mill: (.+), \d+ linked$/.exec((await surface.getAttribute('aria-label')) ?? '')?.[1] ?? null;
    const resize = async (width, height) => {
      await own.evaluate(([w, h]) => Object.assign(document.getElementById('stage').style, { width: `${w}px`, height: `${h}px` }), [width, height]);
      await frames();
    };
    return { page: own, surface, frames, raw, view, on, at, size, press, key, chosen, resize };
  };
  const node = (id, x, y) => ({ id, label: id, at: { x, y } });
  const sizes = [[80, 220], [140, 240], [220, 250], [300, 260], [500, 400], [800, 560], [1100, 700], [1440, 860]];
  const close_ = (a, b, by) => Math.abs(a - b) <= by;

  // A stage smaller than a box, growing.
  {
    // With no row of tools, so that the stage is the size said.
    const initial = { tools: false };
    const full = await opening({ initial });
    const opened = await full.raw();
    await full.page.close();
    const small = await opening({ initial, width: 40, height: 200 });
    const tiny = await small.view();
    for (const [width, height] of sizes) await small.resize(width, height);
    await small.page.waitForTimeout(600);
    const grown = await small.raw();
    said(tiny.scale > 0.01 && grown === opened, `a graph opened in a stage 40 px wide is not lost (${tiny.scale}), and grown to 1440 px it is seen as one opened there (${grown} against ${opened})`);
    await small.page.close();
    const zoomed = await opening({ initial, width: 200, height: 200 });
    await zoomed.key('=');
    const at200 = await zoomed.view();
    for (const [width, height] of sizes.slice(3)) await zoomed.resize(width, height);
    await zoomed.page.waitForTimeout(600);
    const after = await zoomed.view();
    said(at200.scale > 0.01 && after.scale === at200.scale, `a person's zoom in a stage of 200 px stays as the stage grows (${at200.scale} then ${after.scale})`);
    await zoomed.page.close();
  }

  // Things nearly level: the view is kept as they are fitted, and one that comes later does not move it.
  {
    const level = await opening({ things: [[node('a', 0, 0), node('b', 270, 5)], []] });
    const was = await level.raw();
    await level.page.evaluate(() => window.change((nodes, links) => [[...nodes, { id: 'c', label: 'c', at: { x: 5000, y: 0 } }], links]));
    await level.frames();
    said((await level.raw()) === was, `things that stand nearly level are fitted once, and one added later does not move the view (${was} → ${await level.raw()})`);
    await level.page.close();
  }

  // In a stage too small for the boxes, a press leaves the view where the app's choice has led it.
  {
    const led = await opening({ initial: { tools: false }, width: 200, height: 200 });
    const whole = await led.raw();
    await led.page.evaluate(() => window.draw({ chosen: 'oak-beam' }));
    await led.frames();
    const there = await led.raw();
    await led.press({ x: 6, y: 6 });
    await led.page.evaluate(() => window.draw({ chosen: null }));
    await led.frames();
    said(there !== whole && (await led.raw()) === there, `in a small stage a press leaves the view where the app's choice led it (${whole}; ${there} → ${await led.raw()})`);
    await led.page.close();
  }

  // A very wide graph, seen whole again after zooming in.
  {
    const wide = await opening({ things: [[node('here', 0, 0), node('far', 100000, 0)], []] });
    const whole = (await wide.view()).scale;
    await wide.key('=', 6);
    await wide.key('-', 20);
    const out = (await wide.view()).scale;
    said(out === whole, `zoomed in six steps and out twenty, a graph 100,000 wide ends as it was fitted (${whole}, then ${out})`);
    await wide.page.close();
  }

  // Across alone, the arrows go by what is seen.
  {
    const across = await opening({ initial: { zoom: 'across', limits: { min: 0, max: 10 } }, things: [[node('a', 0, 0), node('b', 100, 200)], [{ from: 'a', to: 'b' }]] });
    await across.press(await across.at('a'));
    await across.key('Shift+ArrowRight');
    const line = await across.page.evaluate(() => window.pressedLinks.at(-1) ?? null);
    await across.key('ArrowRight');
    const went = await across.chosen();
    said(line === 'a>b' && went?.startsWith('b'), `across alone, → and Shift+→ go by where things are seen (${(await across.view()).scale} across: line ${line}, chosen ${went})`);
    await across.page.close();
  }

  // Chosen from the start, and before its thing is there.
  {
    const limits = { min: 1, max: 8 };
    const start = await opening({ initial: { chosen: 'far', limits }, things: [[node('here', 0, 0), node('far', 100000, 0)], []] });
    const at = (await start.view()).x;
    said(close_(at, 100000, 1), `a thing chosen from the start is gone to (${at})`);
    await start.page.close();
    const late = await opening({ initial: { chosen: 'late', limits }, things: [[node('here', 0, 0)], []] });
    await late.page.evaluate(() => window.change((nodes, links) => [[...nodes, { id: 'late', label: 'late', at: { x: 5000, y: 0 } }], links]));
    await late.frames();
    const then = (await late.view()).x;
    said(close_(then, 5000, 1),`one chosen before its thing is in the source is gone to as it comes (${then})`);
    await late.page.close();
  }

  // A person's presses, handed back late.
  {
    const pair = [[node('a', 0, 0), node('b', 600, 0)], []];
    const back = await opening({ initial: { chosen: null, handBack: 100 }, things: pair });
    await back.page.evaluate(() => window.motion('on'));
    // Wheeled so that the first box is cut at the left edge: a choice taken for the app's would move the view to it.
    const box = await back.surface.boundingBox();
    const first = await back.at('a');
    await back.surface.dispatchEvent('wheel', { deltaX: first.x - box.x - 20, deltaY: 0 });
    await back.frames();
    const before = await back.raw();
    const a = await back.at('a');
    const b = await back.at('b');
    await back.page.mouse.click(a.x, a.y);
    await back.page.waitForTimeout(20);
    await back.page.mouse.click(b.x, b.y);
    await back.page.waitForTimeout(900);
    said((await back.raw()) === before && (await back.chosen())?.startsWith('b'), `two presses 20 ms apart, each handed back 100 ms later, leave the view where it is (${before} → ${await back.raw()}) and the second chosen`);
    await back.page.close();
    const pending = await opening({ initial: { chosen: null }, things: pair });
    await pending.page.evaluate(() => window.draw({ chosen: 'late' }));
    await pending.frames();
    await pending.press(await pending.at('b'));
    const stood = await pending.raw();
    await pending.page.evaluate(() => window.draw({ chosen: 'b' }));
    await pending.page.evaluate(() => window.change((nodes, links) => [[...nodes, { id: 'late', label: 'late', at: { x: 5000, y: 0 } }], links]));
    await pending.frames();
    said((await pending.raw()) === stood, `a thing the app chose before it was there does not pull the view away once the person has pressed another (${stood} → ${await pending.raw()})`);
    await pending.page.close();
  }

  // The line pointed at is lit.
  {
    const lit = await opening();
    const rim = await lit.at('wheel-rim');
    const wheel = await lit.at('water-wheel');
    const middle = { x: (rim.x + wheel.x) / 2, y: (rim.y + wheel.y) / 2 };
    const ink = () =>
      lit.page.evaluate((at) => {
        const canvas = document.querySelector('.mg-graph-canvas');
        const box = canvas.getBoundingClientRect();
        const ratio = canvas.width / box.width;
        const data = canvas.getContext('2d').getImageData(Math.round((at.x - box.x) * ratio), Math.round((at.y - box.y - 3) * ratio), 1, Math.round(6 * ratio)).data;
        return Math.max(...data.filter((_, i) => i % 4 === 3));
      }, middle);
    const plain = await ink();
    await lit.page.mouse.move(middle.x, middle.y);
    await lit.frames();
    const pointed = await ink();
    const still = await framesAsked(lit.page, 1000);
    await lit.page.mouse.move(2, 2);
    await lit.frames();
    said(pointed > plain + 40 && (await ink()) === plain && still.asked === 0, `a line pointed at is lit, and not once left (${plain}, ${pointed}), with ${still.asked} frames asked for at rest`);
    await lit.page.close();
  }

  // The line at the foot covers no box.
  for (const look of ['plain', 'boxed']) {
    const foot = await opening({ initial: { look } });
    const covered = async () => {
      const line = await foot.page.locator(look === 'boxed' ? '.mg-graph-status' : '.mg-graph-said').boundingBox();
      const under = [];
      for (const one of await foot.page.evaluate(() => window.things())) {
        const at = await foot.on(one.at);
        const size = await foot.size(one.id);
        if (at.x + size.width / 2 > line.x && at.x - size.width / 2 < line.x + line.width && at.y + size.height / 2 > line.y) under.push(one.label);
      }
      return under;
    };
    const was = await foot.raw();
    await foot.press(await foot.at('wedge'));
    const under = await covered();
    said(!under.length && (await foot.raw()) === was, `${look}: no box is under the line at the foot (${under.join(', ') || 'none'}), and choosing moves nothing`);
    await foot.page.close();
  }

  // A page whose own letters come later has its boxes measured again.
  {
    const late = await opening({ css: '.mg-graph-canvas { font-family: Late, sans-serif !important }' });
    const was = await late.size('peg');
    await late.page.evaluate(async () => {
      // Wider by a good deal than the letters it takes the place of.
      const face = new FontFace('Late', 'local("DejaVu Sans Mono"), local("DejaVuSansMono")', { sizeAdjust: '140%' });
      document.fonts.add(face);
      await face.load();
    });
    await late.page.waitForTimeout(100);
    await late.frames();
    const now = await late.size('peg');
    const at = await late.at('peg');
    await late.press({ x: at.x + now.width / 2 - 1.5, y: at.y });
    said(now.width > was.width + 3 && (await late.chosen())?.startsWith('Peg'), `boxes are measured again once the page's letters have loaded (${was.width} then ${now.width} wide: ${await late.chosen()})`);
    await late.page.close();
  }

  assert.deepEqual(errors, []);
  said(true, 'no page errors');
} finally {
  await browser.close();
}
process.exit(end('graphplaces'));
