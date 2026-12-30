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
window.fresh = () => window.draw({ source: { ...source } });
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

  // Pictures in the boxes (moonglass-418). Each is one dot that goes from the left (100) by the middle (500) to the right
  // (900) of its field, so where it stands says how far the playing is.
  const dot = (x, y = 300) => [{ kind: 'circle', key: 'dot', x, y, size: 180, tone: 'ink', words: 'Dot' }];
  const glides = (y) => ({ label: 'The dot goes across', steps: [{ marks: dot(100, y), rest: 300 }, { marks: dot(500, y), ms: 400, ease: 'linear', rest: 200 }, { marks: dot(900, y), ms: 800, ease: 'linear' }] });
  const holder = (id, x, y, more) => ({ id, label: id, second: 'Turned oak', at: { x, y }, picture: glides(), ...more });
  const row = [
    [holder('Alder', 0, 0), holder('Birch', 200, 0), holder('Cedar', 400, 0), holder('Damson', 600, 0), { id: 'Elm', label: 'Elm', second: 'No picture', at: { x: 300, y: 200 } }],
    [{ from: 'Alder', to: 'Birch' }, { from: 'Birch', to: 'Cedar' }, { from: 'Cedar', to: 'Damson' }],
  ];
  // Where a thing's picture stands on the canvas, in its pixels, two inside its edge so that a chosen box's ring is left out.
  const places = (own, ids) =>
    own.page.evaluate(
      async ([ids]) => {
        const surface = document.querySelector('.mg-graph-surface');
        const [x, y, scale] = surface.dataset.view.split(' ').map(Number);
        const canvas = document.querySelector('.mg-graph-canvas');
        return Object.fromEntries(
          window
            .things()
            .filter((one) => ids.includes(one.id))
            .map((one) => {
              const cx = canvas.clientWidth / 2 + (one.at.x - x) * scale;
              const cy = canvas.clientHeight / 2 + (one.at.y - y) * scale;
              return [one.id, { left: Math.round(cx - 80) + 2, top: Math.round(cy - (one.second ? 71 : 63)) + 2, width: 156, height: 92 }];
            }),
        );
      },
      [ids],
    );
  // Every frame drawn over `ms` while `work` is done: when, where each picture's dot stands in its field (null where it is
  // not seen), and what differs from the frame before outside the pictures of `ids`' first.
  const watched = async (own, ids, ms, work = async () => {}) => {
    const rects = await places(own, ids);
    await own.page.evaluate(
      ([rects, ids]) => {
        const canvas = document.querySelector('.mg-graph-canvas');
        const g = canvas.getContext('2d');
        const stood = (rect) => {
          const data = g.getImageData(rect.left, rect.top, rect.width, rect.height).data;
          const ground = (rect.width * 3 + 3) * 4;
          let sum = 0;
          let count = 0;
          for (let i = 0; i < data.length; i += 4) {
            if (Math.abs(data[i] - data[ground]) + Math.abs(data[i + 1] - data[ground + 1]) + Math.abs(data[i + 2] - data[ground + 2]) < 90) continue;
            sum += (i / 4) % rect.width;
            count += 1;
          }
          return count ? Math.round((sum / count + 2) / 0.16) : null;
        };
        const whole = () => new Uint32Array(g.getImageData(0, 0, canvas.width, canvas.height).data.buffer);
        const own = rects[ids[0]];
        const record = (window.record = { frames: [], asked: 0, pressed: null, real: window.requestAnimationFrame });
        let was = whole();
        record.presses = [];
        record.press = () => {
          record.presses.push(performance.now());
          record.pressed ??= record.presses[0];
        };
        addEventListener('pointerdown', record.press, true);
        addEventListener('keydown', record.press, true);
        window.requestAnimationFrame = (work) => {
          record.asked += 1;
          return record.real.call(window, (t) => {
            work(t);
            const now = whole();
            let outside = 0;
            for (let i = 0; i < now.length; i += 1) {
              if (now[i] === was[i]) continue;
              const x = i % canvas.width;
              const y = Math.floor(i / canvas.width);
              if (x < own.left || x >= own.left + own.width || y < own.top || y >= own.top + own.height) outside += 1;
            }
            was = now;
            record.frames.push({ at: performance.now(), outside, x: Object.fromEntries(Object.entries(rects).map(([id, rect]) => [id, stood(rect)])) });
          });
        };
      },
      [rects, ids],
    );
    const began = Date.now();
    await work();
    await own.page.waitForTimeout(Math.max(0, ms - (Date.now() - began)));
    return own.page.evaluate(() => {
      const record = window.record;
      window.requestAnimationFrame = record.real;
      removeEventListener('pointerdown', record.press, true);
      removeEventListener('keydown', record.press, true);
      const from = record.pressed ?? record.frames[0]?.at ?? 0;
      const gaps = record.frames.slice(1).map((one, i) => one.at - record.frames[i].at);
      return { asked: record.asked, presses: record.presses.map((one) => one - from), gap: Math.max(16.7, ...gaps.filter((one) => one < 200)), frames: record.frames.map((one) => ({ ...one, at: one.at - from })) };
    });
  };
  const xs = (seen, id) => seen.frames.map((one) => one.x[id]);
  const by = (x, to) => x !== null && x !== undefined && Math.abs(x - to) <= 12;
  const left = (seen, id) => seen.frames.filter((one) => !by(one.x[id], 900));
  // How often a picture began again from its first step.
  const begun = (seen, id) => xs(seen, id).filter((x, i, all) => by(x, 100) && !by(all[i - 1] ?? 900, 100)).length;
  const pictured_ = async (initial = {}, things = row) => {
    const own = await opening({ initial: { tools: false, ...initial }, things });
    await own.page.evaluate(() => window.motion('on'));
    await own.page.mouse.move(2, 2);
    await own.frames();
    return own;
  };
  const pressOn = async (own, id) => {
    const point = await own.at(id);
    await own.page.mouse.click(point.x, point.y);
    await own.page.mouse.move(2, 2);
  };
  const pixelsOf = async (own, id) => {
    const rect = (await places(own, [id]))[id];
    return own.page.evaluate((rect) => document.querySelector('.mg-graph-canvas').getContext('2d').getImageData(rect.left, rect.top, rect.width, rect.height).data.join(), rect);
  };
  const atRest = async (own) => (await framesAsked(own.page, 1500)).asked;
  const four = ['Alder', 'Birch', 'Cedar', 'Damson'];

  {
    const own = await pictured_();
    // An attribute the graph watches, set to what it was: one frame.
    const shown = await watched(own, four, 200, () => own.page.evaluate(() => (document.documentElement.dataset.tier = 'full')));
    const last = shown.frames.at(-1)?.x;
    const rest = await atRest(own);
    const before = await pixelsOf(own, 'Alder');
    const seen = await watched(own, four, 2600, () => pressOn(own, 'Alder'));
    const first = (to) => seen.frames.find((one) => by(one.x.Alder, to) && one.at > 200)?.at;
    const middle = first(500);
    const ended = seen.frames.find((one, i) => one.at > 1200 && by(one.x.Alder, 900))?.at;
    const late = 2 * seen.gap + 20;
    said(rest === 0 && four.every((id) => by(last?.[id], 900)), `the last step stands still in every box, and no frame is asked for (${JSON.stringify(last ?? null)}; ${rest} in 1.5 s)`);
    said(begun(seen, 'Alder') === 1 && middle >= 850 - 20 && middle <= 850 + late && ended >= 1850 - 20 && ended <= 1850 + late, `the chosen one plays once, each step as long as it says: from the press at the middle after ${middle?.toFixed(0)} ms (850), at its end after ${ended?.toFixed(0)} ms (1850), frames up to ${seen.gap.toFixed(0)} ms apart`);
    const gliding = xs(seen, 'Alder').filter((x) => x !== null && x > 130 && x < 470).length;
    const outside = seen.frames.filter((one) => one.at > 200).reduce((sum, one) => sum + one.outside, 0);
    said(gliding > 5 && outside === 0 && ['Birch', 'Cedar', 'Damson'].every((id) => !left(seen, id).length), `it glides (${gliding} places on the way to the middle), and only its own part of the canvas changes (${outside} pixels elsewhere)`);
    const after = await atRest(own);
    said(after === 0 && (await pixelsOf(own, 'Alder')) === before, `then no frame is asked for (${after} in 1.5 s) and the picture is, to the pixel, the one from before it was chosen`);

    const line = (await own.page.locator('.mg-graph-said').textContent()) ?? '';
    said(line.startsWith('Alder · Turned oak · The dot goes across · ') && line.split('The dot goes across').length === 2 && (await own.surface.getAttribute('tabindex')) === '0' && (await own.page.locator('[tabindex]').count()) === 1, `what it shows is said once, after its title and second line (“${line}”), with no new Tab stop`);

    const again = await watched(own, four, 2400, () => pressOn(own, 'Alder'));
    said(begun(again, 'Alder') === 1, `pressed again, it plays again (${begun(again, 'Alder')} time)`);

    const other = await watched(own, four, 3200, async () => {
      await pressOn(own, 'Alder');
      await own.page.waitForTimeout(600);
      await pressOn(own, 'Birch');
    });
    const chose = other.presses[1];
    const stopped = left(other, 'Alder').filter((one) => one.at > chose + 2 * other.gap + 20).length;
    said(left(other, 'Alder').length > 0 && !stopped && begun(other, 'Birch') === 1, `another chosen half way: the first stands still at once (${stopped} frames later than it should) and the other plays`);

    const escaped = await watched(own, four, 1200, async () => {
      await pressOn(own, 'Alder');
      await own.page.waitForTimeout(500);
      await own.page.keyboard.press('Escape');
    });
    const let_ = escaped.presses[1];
    const on = left(escaped, 'Alder').filter((one) => one.at > let_ + 2 * escaped.gap + 20).length;
    said(left(escaped, 'Alder').length > 0 && !on && (await atRest(own)) === 0, `Esc half way: still at once (${on} frames later than it should), and no frame after`);

    // Going along with the arrows held.
    await pressOn(own, 'Alder');
    await own.page.waitForTimeout(2400);
    await own.surface.focus();
    const held = await watched(own, ['Birch', 'Cedar', 'Damson'], 2800, async () => {
      for (let i = 0; i < 3; i += 1) {
        await own.page.keyboard.press('ArrowRight');
        await own.page.waitForTimeout(40);
      }
    });
    said((await own.chosen())?.startsWith('Damson') && !left(held, 'Birch').length && !left(held, 'Cedar').length && begun(held, 'Damson') === 1, `with the arrows held, nothing passed starts to play (${left(held, 'Birch').length}, ${left(held, 'Cedar').length} frames), and the one stopped at plays once`);
    await own.key('Escape');

    // A source that says it changed, a pan and a zoom do not begin it again.
    const moved = await watched(own, four, 2600, async () => {
      await pressOn(own, 'Birch');
      await own.page.waitForTimeout(700);
      await own.page.evaluate(() => window.change((nodes, links) => [nodes.map((one) => ({ ...one })), links]));
    });
    said(begun(moved, 'Birch') === 1 && left(moved, 'Birch').at(-1).at > 1500, `a source that says it changed does not begin it again (${begun(moved, 'Birch')} time, to ${left(moved, 'Birch').at(-1).at.toFixed(0)} ms)`);
    await own.key('Escape');
    await pressOn(own, 'Birch');
    await own.page.waitForTimeout(600);
    await own.key('Alt+ArrowRight');
    await own.key('=');
    await own.page.waitForTimeout(1700);
    const panned = await watched(own, ['Birch'], 500);
    said(panned.asked === 0, `after a pan and a zoom half way it ends and rests, not begun again (${panned.asked} frames)`);

    // Out of sight, and a hidden page.
    await own.key('0');
    await pressOn(own, 'Alder');
    await own.page.waitForTimeout(500);
    await own.surface.dispatchEvent('wheel', { deltaX: 4000, deltaY: 0 });
    await own.frames();
    const gone = await atRest(own);
    await own.key('0');
    await pressOn(own, 'Alder');
    await own.page.waitForTimeout(500);
    await own.page.evaluate(() => (Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }), document.dispatchEvent(new Event('visibilitychange'))));
    await own.frames();
    const hidden = await atRest(own);
    const stands_ = await watched(own, ['Alder'], 100, () => own.page.evaluate(() => (delete document.hidden, document.dispatchEvent(new Event('visibilitychange')))));
    said(gone === 0 && hidden === 0 && stands_.frames.length > 0 && !left(stands_, 'Alder').length, `out of sight it stops and asks for no frame (${gone}), and so on a hidden page (${hidden}), still as the page is seen again`);
    await own.key('Escape');

    // Dark to light: painted again in the look.
    const dark = await pixelsOf(own, 'Cedar');
    await own.page.evaluate(() => Object.assign(document.documentElement.dataset, { theme: 'grid-iron', light: 'true' }));
    await own.frames();
    const light = await watched(own, ['Cedar'], 100, () => own.page.evaluate(() => window.draw({})));
    await own.frames();
    const lit = await pixelsOf(own, 'Cedar');
    said(dark !== lit && !left(light, 'Cedar').length, 'dark to light, each picture is painted again in the look');
    await own.page.close();
  }

  // With motion not asked for, the last step stands.
  for (const [how, set] of [
    ['reduced motion', (own) => own.page.emulateMedia({ reducedMotion: 'reduce' })],
    ['calm motion', (own) => own.page.evaluate(() => window.motion('off'))],
    ['the flat tier', (own) => own.page.evaluate(() => (document.documentElement.dataset.tier = 'flat'))],
  ]) {
    const own = await pictured_();
    await set(own);
    await own.frames();
    const seen = await watched(own, four, 1200, () => pressOn(own, 'Alder'));
    const rest = await atRest(own);
    said((await own.chosen())?.startsWith('Alder') && !left(seen, 'Alder').length && rest === 0, `with ${how} nothing plays (${left(seen, 'Alder').length} frames elsewhere) and no frame is asked for (${rest})`);
    await own.page.close();
  }

  // The app's own choice plays once, when the view has arrived; one it only hands back does not play twice.
  {
    const own = await pictured_({ chosen: null, handBack: 100 });
    const back = await watched(own, four, 2800, () => pressOn(own, 'Alder'));
    said(begun(back, 'Alder') === 1, `a choice the app hands back plays once (${begun(back, 'Alder')})`);
    await own.page.evaluate(() => (window.handBack = 0, window.draw({ chosen: null })));
    await own.frames();
    const set = await watched(own, four, 2800, () => own.page.evaluate(() => window.draw({ chosen: 'Cedar' })));
    said(begun(set, 'Cedar') === 1, `one the app sets itself plays once (${begun(set, 'Cedar')})`);
    await own.key('=', 5);
    await own.page.evaluate(() => window.draw({ chosen: 'Alder' }));
    await own.page.waitForTimeout(600);
    const there = await watched(own, ['Alder'], 100);
    await own.page.waitForTimeout(2200);
    const rest = await atRest(own);
    said(there.asked > 0 && rest === 0, `one out of sight is gone to and plays there (${there.asked} frames asked on arriving), then rests (${rest})`);
    await own.page.close();
  }

  // A stage too low for a box with a picture: the one pressed plays all the same.
  {
    const own = await opening({ initial: { tools: false }, things: [[holder('Alder', 0, 0)], []], width: 600, height: 170 });
    await own.page.evaluate(() => window.motion('on'));
    const seen = await watched(own, ['Alder'], 2600, () => pressOn(own, 'Alder'));
    const rest = await atRest(own);
    said(begun(seen, 'Alder') === 1 && rest === 0, `in a stage too low for its box a picture plays all the same (${begun(seen, 'Alder')}), then rests (${rest})`);
    await own.page.close();
  }

  // An app that hands over a new source as it hears a choice: the picture plays all the same.
  {
    const own = await pictured_();
    const seen = await watched(own, four, 2800, async () => {
      await pressOn(own, 'Alder');
      await own.page.evaluate(() => window.fresh());
    });
    said(begun(seen, 'Alder') === 1, `a new source handed over as a thing is chosen does not lose its playing (${begun(seen, 'Alder')})`);
    await own.page.close();
  }

  // A dot becomes a box as it is chosen, and plays; a thing alone with one step never asks for a frame.
  {
    const own = await pictured_({}, [[holder('Alder', 0, 0), holder('Birch', 20, 5), holder('Cedar', 400, 0, { picture: { steps: [{ marks: dot(900) }] } })], [{ from: 'Alder', to: 'Birch' }]]);
    const boxes = await own.surface.getAttribute('data-boxes');
    await pressOn(own, 'Alder');
    await own.page.waitForTimeout(2400);
    await own.surface.focus();
    const seen = await watched(own, ['Birch'], 2600, () => own.page.keyboard.press('ArrowRight'));
    said(boxes === '2' && begun(seen, 'Birch') === 1, `a thing drawn as a dot becomes a box as it is chosen, and plays (${boxes} boxes before)`);
    await own.key('Escape');
    const one = await watched(own, ['Cedar'], 700, () => pressOn(own, 'Cedar'));
    said(one.asked <= 3, `one step alone never plays (${one.asked} frames asked for as it was chosen)`);
    await own.page.close();
  }

  // Shots, of the mill's parts with pictures, one of them chosen and played.
  {
    const circle = (key, x, y, size, tone, more) => ({ kind: 'circle', key, x, y, size, tone, words: key, ...more });
    const bar = (key, x, y, size, height, tone) => ({ kind: 'bar', key, x, y, size, height, tone, words: key });
    const wheel = (turn) => [{ kind: 'ring', key: 'rim', x: 500, y: 300, size: 440, tone: 'ink', words: 'Rim' }, circle('hub', 500, 300, 90, 'accent'), circle('paddle', 500 + 220 * Math.cos(turn), 300 + 220 * Math.sin(turn), 130, 'blue'), bar('water', 500, 560, 900, 50, 'teal')];
    const gate = (y) => [bar('left', 400, 300, 60, 460, 'dim'), bar('right', 620, 300, 60, 460, 'dim'), bar('board', 510, y, 150, 260, 'orange'), bar('water', 200, 450, 320, 200, 'blue')];
    const sacks = (y) => [bar('rope', 500, 170, 20, 340, 'dim'), { kind: 'box', key: 'sack', x: 500, y, size: 190, height: 170, tone: 'yellow', words: 'Sack' }, bar('floor', 500, 540, 700, 40, 'ink')];
    const stones = (x) => [bar('bed', 500, 420, 560, 120, 'dim'), bar('runner', 500, 280, 560, 120, 'ink'), circle('grain', x, 150, 70, 'yellow')];
    const part = (id, second, x, y, kind, picture) => ({ id, label: id, second, kind, at: { x, y }, ...(picture ? { picture } : {}) });
    const things = [
      [
        part('Water wheel', 'Undershot', 0, 0, 'assembly', { label: 'A paddle goes round with the water', steps: [{ marks: wheel(1.6) }, { marks: wheel(3.1) }, { marks: wheel(4.7) }] }),
        part('Sluice', 'Holds back the tide', 0, 220, 'assembly', { steps: [{ marks: gate(330) }, { marks: gate(160) }] }),
        part('Sack hoist', 'Lifts to the loft', 0, -220, 'assembly', { steps: [{ marks: sacks(440) }, { marks: sacks(200) }] }),
        part('Stone pair', 'Grinds the grain', 280, 0, 'assembly', { steps: [{ marks: stones(250) }, { marks: stones(750) }] }),
        part('Power train', 'Wheel to spindle', 280, 220, 'system'),
        part('Milling floor', 'Stones and feed', 560, 0, 'system', { steps: [{ marks: [{ kind: 'text', key: 't', x: 500, y: 300, size: 90, value: 'Flour', words: 'Flour' }, circle('a', 200, 300, 90, 'yellow')] }] }),
      ],
      [{ from: 'Water wheel', to: 'Power train', arrow: true }, { from: 'Power train', to: 'Stone pair', arrow: true }, { from: 'Sluice', to: 'Water wheel', dashed: true }, { from: 'Stone pair', to: 'Milling floor', arrow: true }, { from: 'Sack hoist', to: 'Stone pair' }],
    ];
    const own = await opening({ initial: { tools: false }, things, width: 900, height: 700 });
    await own.page.evaluate(() => window.motion('on'));
    await pressOn(own, 'Water wheel');
    await own.page.waitForTimeout(2400);
    await own.frames();
    await pictures.look(own.page, 'graph-pictures', { canvases: false, clip: { x: 0, y: 0, width: 900, height: 700 } });
    await own.page.evaluate(() => Object.assign(document.documentElement.dataset, { theme: 'grid-iron', light: 'true' }));
    await own.frames();
    await own.page.evaluate(() => window.draw({}));
    await own.frames();
    await pictures.look(own.page, 'graph-pictures-light', { canvases: false, clip: { x: 0, y: 0, width: 900, height: 700 } });
    await own.page.close();
  }

  // 300 things panned, with pictures and without: what drawing a frame takes, and what is held.
  {
    const measured = async (withPictures) => {
      const things = [
        Array.from({ length: 300 }, (_, i) => ({ id: `n${i}`, label: `Part ${i}`, second: `Store ${i % 40}`, kind: ['material', 'part', 'assembly'][i % 3], at: { x: (i % 20) * 220, y: Math.floor(i / 20) * 180 }, ...(withPictures ? { picture: { steps: [{ marks: [...dot(100 + (i % 30) * 27, 100 + Math.floor(i / 30) * 40), { kind: 'box', key: 'b', x: 500, y: 450, size: 300, height: 80, words: 'Box' }, { kind: 'ring', key: 'r', x: 700, y: 250, size: 200, words: 'Ring' }] }] } } : {}) })),
        Array.from({ length: 299 }, (_, i) => ({ from: `n${i}`, to: `n${i + 1}`, arrow: true })),
      ];
      const own = await browser.newPage({ viewport: { width: 1440, height: 860 } });
      own.on('pageerror', (error) => errors.push(error.message));
      await own.setContent('<!doctype html><html data-tier="full"><body style="margin:0"><div id="stage" style="width:1440px;height:860px"></div></body></html>');
      await own.addStyleTag({ content: file('.css') });
      await own.evaluate((things) => {
        const made = document.createElement.bind(document);
        const canvases = (window.canvases = []);
        document.createElement = (name, more) => {
          const one = made(name, more);
          if (name === 'canvas') canvases.push(one);
          return one;
        };
        Object.assign(window, { initial: { limits: { min: 1, max: 1 } }, initialThings: things });
      }, things);
      await own.addScriptTag({ content: file('.js') });
      const session = await own.context().newCDPSession(own);
      const took = await own.evaluate(async () => {
        const real = window.requestAnimationFrame;
        const times = [];
        window.requestAnimationFrame = (work) =>
          real((t) => {
            const began = performance.now();
            work(t);
            document.querySelector('.mg-graph-canvas').getContext('2d').getImageData(0, 0, 1, 1);
            times.push(performance.now() - began);
          });
        const surface = document.querySelector('.mg-graph-surface');
        const turns = () => new Promise((done) => real(() => real(done)));
        await turns();
        const wheel = async (deltaX, deltaY) => {
          surface.dispatchEvent(new WheelEvent('wheel', { deltaX, deltaY, bubbles: true, cancelable: true }));
          await turns();
        };
        // From a corner along the whole graph, down and back, so that every thing comes into sight.
        await wheel(-1500, -900);
        times.length = 0;
        for (let i = 0; i < 160; i += 1) await wheel(Math.floor(i / 40) % 2 ? -75 : 75, i % 40 === 0 && i ? 600 : 0);
        window.requestAnimationFrame = real;
        const drawn = times.filter((one) => one > 0.3).sort((a, b) => a - b);
        return { frames: drawn.length, middle: drawn[Math.floor(drawn.length / 2)], high: drawn[Math.floor(drawn.length * 0.95)], boxes: Number(surface.dataset.boxes) };
      });
      const { usedSize } = await session.send('Runtime.getHeapUsage');
      const held = await own.evaluate(() => {
        const small = window.canvases.filter((one) => !one.isConnected && one.width > 0);
        return { canvases: small.length, bytes: small.reduce((sum, one) => sum + one.width * one.height * 4, 0) };
      });
      const rest = (await framesAsked(own, 1000)).asked;
      await own.close();
      return { ...took, heap: usedSize, ...held, rest };
    };
    const bare = await measured(false);
    const full = await measured(true);
    const line = (one) => `${one.middle?.toFixed(1)} ms the middle frame and ${one.high?.toFixed(1)} ms the 95th of ${one.frames}, ${(one.heap / 1e6).toFixed(1)} MB of script memory and ${(one.bytes / 1e6).toFixed(1)} MB in ${one.canvases} small canvases`;
    said(full.boxes === 300 && full.canvases <= 202 && full.rest === 0 && full.middle < 250, `300 things panned, without pictures ${line(bare)}; with them ${line(full)}; then ${full.rest} frames at rest`);
  }

  assert.deepEqual(errors, []);
  said(true, 'no page errors');
} finally {
  await browser.close();
}
process.exit(end('graphplaces'));
