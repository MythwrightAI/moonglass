// The page that graphplaces.mjs and graphsight.mjs open: a graph whose places the app gives, as boxes, on a page of its
// own. It holds a made-up tide mill, and a world of as many things as asked (`window.openWorld`) of which an app hands
// over only what is in sight, as decision 0224 has it. Its source is taken from this folder, or from the one given.
import { build } from 'esbuild';

const contents = `
import './src/styles/moonglass.css';
import './src/styles/looks/mythwright.css';
import { h, render } from 'preact';
import { MoonGlass } from './src/core/app.ts';
import { boxSize } from './src/core/graphboxes.ts';
import { GraphCanvas } from './src/preact/graph.tsx';
import { hearKeys } from './src/preact/keys.ts';
import { paintGraph } from './src/preact/graphpaint.ts';
import { neighboursOf } from './src/core/graph.ts';
import { boxesChosen } from './src/core/graphboxes.ts';

// Whether drawing only what is in sight is, to the pixel, what drawing everything is: the same things painted both ways,
// with a margin round the stage without end and with the kit's own.
window.paintedBoth = ({ marks, titles, scale, x, y, beside = false }) => {
  const things = Array.from({ length: 700 }, (_, i) => ({ id: 'p' + i, label: i % 9 ? 'Part ' + i : 'A part with a very long name, number ' + i, kind: 'part', ...(i % 41 === 0 ? { many: i * 7 + 2 } : {}), at: { x: (i % 28) * 190 + ((i * 131) % 90), y: Math.floor(i / 28) * 90 + ((i * 71) % 40) } }));
  const between = things.slice(1).map((one, i) => ({ from: 'p' + i, to: one.id, arrow: i % 2 === 0, dashed: i % 5 === 0 }));
  between.push({ from: 'p0', to: 'p699' }, { from: 'p27', to: 'p672', arrow: true });
  const places = new Map(things.map((one) => [one.id, one.at]));
  const many = new Map(things.filter((one) => one.many).map((one) => [one.id, one.many]));
  const boxes = marks === 'boxes' ? new Map(things.filter((one) => !one.many).map((one) => [one.id, { width: 120, height: 30, title: one.label.slice(0, 14) }])) : undefined;
  if (boxes) {
    // Boxes standing off their places each way, some as far as may be and some hardly past them.
    if (beside) [...boxes.values()].forEach((size, i) => (size.beside = { x: [0, 240, -240, 30][i % 4], y: [-240, 240, 10, -60][i % 4] }));
    const taken = boxesChosen([...boxes].map(([id, size]) => ({ ...size, id, x: places.get(id).x * scale + (size.beside?.x ?? 0), y: places.get(id).y * scale + (size.beside?.y ?? 0) })), null);
    for (const id of [...boxes.keys()]) if (!taken.has(id)) boxes.delete(id);
  }
  const painted = (margin) => {
    const canvas = document.body.appendChild(document.createElement('canvas'));
    [canvas.width, canvas.height] = [900, 600];
    paintGraph(canvas.getContext('2d'), 900, 600, 1, {
      margin, many, boxes, stoodOff: new Set(beside && boxes ? things.filter((one) => !one.many).map((one) => one.id) : []), box: { ground: '#111', line: '#666', radius: 4, title: '600 13px sans-serif', second: '12px sans-serif' },
      nodes: things, links: between, places, view: { x, y, scale }, shown: new Set(places.keys()), neighbours: neighboursOf(between),
      hover: null, chosen: null, colour: () => '#4a8', marks, titles, ink: '#eee', dim: '#999', ground: '#111',
    });
    const data = canvas.getContext('2d').getImageData(0, 0, 900, 600).data;
    canvas.remove();
    return data;
  };
  const all = painted(Infinity);
  const sight = painted(undefined);
  let differ = 0;
  let ink = 0;
  for (let i = 0; i < all.length; i += 4) {
    if (all[i + 3]) ink += 1;
    if (all[i] !== sight[i] || all[i + 1] !== sight[i + 1] || all[i + 2] !== sight[i + 2] || all[i + 3] !== sight[i + 3]) differ += 1;
  }
  return { differ, ink };
};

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
// The same things, the app saying the box round everything: the graph then takes it that only a part is handed over.
window.withExtent = (extent) => window.draw({ source: { ...source, extent: () => extent } });
// The painter of three dimensions, its handle kept so that a check can ask where a thing is seen.
window.deepPainter = () => import('./src/three/graph.ts').then(({ graphIn3d }) => (into, view) => (window.deepHandle = graphIn3d(into, view)));

// One frame of the painter alone, for what a stage at rest does not show: the dots that move along a line, and which
// titles are written zoomed out. p90 is chosen and linked to p91, both far down the order.
window.paintedRest = ({ rest, chosen }) => {
  const things = Array.from({ length: 100 }, (_, i) => ({ id: 'p' + i, label: 'Part ' + i, kind: 'part', at: { x: (i % 10) * 220, y: Math.floor(i / 10) * 110 } }));
  const between = [{ from: 'p0', to: 'p1', flow: true }, { from: 'p90', to: 'p91' }];
  const canvas = document.body.appendChild(document.createElement('canvas'));
  [canvas.width, canvas.height] = [900, 600];
  const g = canvas.getContext('2d');
  const titles = [];
  const write = g.fillText.bind(g);
  g.fillText = (text, x, y) => (titles.push(text), write(text, x, y));
  const places = new Map(things.map((one) => [one.id, one.at]));
  paintGraph(g, 900, 600, 1, {
    rest, chosen, phase: 0.25, nodes: things, links: between, places, view: { x: 990, y: 495, scale: 0.4 }, shown: new Set(places.keys()),
    neighbours: neighboursOf(between), hover: null, colour: () => '#4a8', marks: 'squares', titles: 'beside', ink: '#eee', dim: '#999', ground: '#111',
  });
  // Round the dot a quarter along the line from p0 to p1.
  const dot = g.getImageData(450 - 396 + 22 - 3, 300 - 198 - 3, 6, 6).data.join();
  canvas.remove();
  return { dot, titles: titles.sort() };
};
window.change = (work) => { [nodes, links] = work(nodes, links); heard(); };
window.size = (node) => {
  const g = document.createElement('canvas').getContext('2d');
  const family = getComputedStyle(document.querySelector('.mg-graph-canvas')).fontFamily;
  return boxSize(node.label, node.second, (text, line) => { g.font = (line === 'title' ? '600 13px ' : '12px ') + family; return g.measureText(text).width; });
};

// A dot that goes from the left to the right of its field; each thing's stands at a height of its own, so that each
// picture is painted by itself.
const dot = (x, y) => [{ kind: 'circle', key: 'dot', x, y, size: 180, tone: 'ink', words: 'Dot' }];
const goes = (y) => ({ label: 'The dot goes across', steps: [{ marks: dot(100, y), rest: 300 }, { marks: dot(500, y), ms: 400, ease: 'linear', rest: 200 }, { marks: dot(900, y), ms: 800, ease: 'linear' }] });

// A world in rows: each thing linked to the next, every fifth to the one below, and long lines whose ends stand far
// apart. The app hands over what is in the box it is told and \`margin\` pixels round it, and where that is more than
// \`most\` things, blocks of them that stand for many.
window.openWorld = ({ count = 100000, cols = 400, gapX = 230, gapY = 90, jitter = 0, margin = 420, most = 1500, delay = 0, all = false, pictures = false, bounded = true, initial = {}, beside = 0 }) => {
  const every = Array.from({ length: count }, (_, i) => ({
    id: 't' + i, label: 'Part ' + i, second: 'Store ' + (i % 40), kind: ['material', 'part', 'assembly'][i % 3],
    at: { x: (i % cols) * gapX + (jitter ? (i * 7919) % jitter : 0), y: Math.floor(i / cols) * gapY + (jitter ? (i * 104729) % Math.ceil(jitter / 3) : 0) },
    ...(pictures ? { picture: goes(100 + (i % 5000) * 0.08) } : {}),
    // Above and below its place in turn.
    ...(beside ? { beside: { x: 0, y: i % 2 ? beside : -beside } } : {}),
  }));
  const rows = Math.ceil(count / cols);
  const extent = { x: 0, y: 0, width: (cols - 1) * gapX, height: (rows - 1) * gapY };
  const long = [{ from: 't0', to: 't' + (count - 1), dashed: true }];
  for (let i = 0; i + 6 * cols + 9 < count; i += 997) long.push({ from: 't' + i, to: 't' + (i + 6 * cols + 9), arrow: true });
  const near = (i) => [...(i % cols < cols - 1 && i + 1 < count ? [[i, i + 1]] : []), ...(i % 5 === 0 && i + cols < count ? [[i, i + cols]] : [])];
  let handed = [];
  let lines = [];
  let key = '';
  let tell;
  const hand = (things, between, name) => {
    if (name === key) return;
    [handed, lines, key] = [things, between, name];
    window.most = Math.max(window.most ?? 0, things.length);
    tell?.();
  };
  const crossing = (a, b, box) => {
    let from = 0, to = 1;
    for (const [p, q] of [[a.x - b.x, a.x - box.x0], [b.x - a.x, box.x1 - a.x], [a.y - b.y, a.y - box.y0], [b.y - a.y, box.y1 - a.y]]) {
      if (!p) { if (q < 0) return false; continue; }
      if (p < 0) from = Math.max(from, q / p); else to = Math.min(to, q / p);
    }
    return from <= to;
  };
  const answer = (view) => {
    const grow = margin / view.scale;
    const box = { x0: view.box.x - grow, y0: view.box.y - grow, x1: view.box.x + view.box.width + grow, y1: view.box.y + view.box.height + grow };
    const c0 = Math.max(0, Math.floor((box.x0 - jitter) / gapX)), c1 = Math.min(cols - 1, Math.ceil(box.x1 / gapX));
    const r0 = Math.max(0, Math.floor((box.y0 - jitter) / gapY)), r1 = Math.min(rows - 1, Math.ceil(box.y1 / gapY));
    const n = Math.max(0, c1 - c0 + 1) * Math.max(0, r1 - r0 + 1);
    if (n > most) {
      const k = Math.ceil(Math.sqrt(n / 60));
      const groups = [];
      for (let r = Math.floor(r0 / k) * k; r <= r1; r += k) {
        for (let c = Math.floor(c0 / k) * k; c <= c1; c += k) {
          const wide = Math.min(k, cols - c), tall = Math.min(k, rows - r);
          groups.push({ id: 'g' + k + ':' + c + ':' + r, label: 'Block ' + c + ' ' + r, kind: 'part', many: wide * tall, at: { x: (c + (wide - 1) / 2) * gapX, y: (r + (tall - 1) / 2) * gapY }, box: { x: c * gapX, y: r * gapY, width: (wide - 1) * gapX, height: (tall - 1) * gapY } });
        }
      }
      return hand(groups, [], ['g', k, c0, c1, r0, r1].join(' '));
    }
    const wanted = new Set();
    const between = [];
    const add = (i, j, more) => {
      wanted.add(i).add(j);
      between.push({ from: 't' + i, to: 't' + j, ...more });
    };
    for (let r = r0 - 1; r <= r1; r += 1) {
      for (let c = c0 - 1; c <= c1; c += 1) {
        if (r < 0 || c < 0) continue;
        const i = r * cols + c;
        if (i >= count) continue;
        if (r >= r0 && c >= c0) wanted.add(i);
        for (const [a, b] of near(i)) add(a, b);
      }
    }
    for (const one of long) if (crossing(every[+one.from.slice(1)].at, every[+one.to.slice(1)].at, box)) add(+one.from.slice(1), +one.to.slice(1), { dashed: one.dashed, arrow: one.arrow });
    const order = [...wanted].sort((a, b) => a - b);
    between.sort((a, b) => a.from.slice(1) - b.from.slice(1) || a.to.slice(1) - b.to.slice(1));
    hand(order.map((i) => every[i]), between, ['t', c0, c1, r0, r1, between.length].join(' '));
  };
  const source = { nodes: () => handed, links: () => lines, ...(bounded ? { extent: () => extent } : {}), listen: (f) => ((tell = f), () => {}) };
  if (all) {
    handed = every;
    lines = [];
    for (let i = 0; i < count; i += 1) for (const [a, b] of near(i)) lines.push({ from: 't' + a, to: 't' + b });
    lines.push(...long);
    lines.sort((a, b) => a.from.slice(1) - b.from.slice(1) || a.to.slice(1) - b.to.slice(1));
  }
  // With no extent said, something is handed over at the start: the first fit goes by it.
  if (!bounded) answer({ box: { x: 0, y: 0, width: 1400, height: 800 }, scale: 1 });
  window.asks = [];
  window.opened = [];
  nodes = handed;
  window.things = () => handed.map((one) => ({ ...one }));
  window.world = { every, extent };
  window.draw({
    source, tools: false,
    // A colour for each kind: else they go by the order first met, and blocks are met first.
    colourOf: (kind) => 'var(--mg-cat-' + (['material', 'part', 'assembly'].indexOf(kind) + 1) + ')',
    onView: (view) => {
      window.seen = view;
      window.asks.push({ resting: view.resting, box: view.box, scale: view.scale, at: performance.now() });
      if (all) return;
      if (delay) setTimeout(() => answer(view), delay);
      else answer(view);
    },
    onOpen: (node) => {
      window.opened.push(node.id);
      if (node.box) window.seen.show(node.box);
    },
    ...initial,
  });
};
if (window.initialWorld) window.openWorld(window.initialWorld);
else {
  if (window.initialThings) [nodes, links] = window.initialThings;
  window.handBack = window.initial?.handBack;
  window.draw(window.initial);
}
`;

/** The page's script and style, from this folder's source; `plugins` may change it on the way, to time it as it was. */
export async function graphBundle(plugins = []) {
  const bundle = await build({
    stdin: { resolveDir: process.cwd(), loader: 'js', contents },
    bundle: true,
    write: false,
    outdir: 'out',
    jsx: 'automatic',
    jsxImportSource: 'preact',
    plugins,
  });
  return (ending) => bundle.outputFiles.find((one) => one.path.endsWith(ending)).text;
}

export const stageOf = (width, height) => `<!doctype html><html data-tier="full"><body style="margin:0"><div id="stage" style="width:${width}px;height:${height}px"></div></body></html>`;

/** Opens a graph on a page of its own, as an app would open it, with what a check does to it. */
export function graphOpener(browser, file, errors) {
  return async ({ initial = {}, things: ownThings, world, width = 1440, height = 860, css = '', ratio = 1 } = {}) => {
    const own = await browser.newPage({ viewport: { width: 1440, height: 860 }, deviceScaleFactor: ratio });
    own.on('pageerror', (error) => errors.push(error.message));
    await own.setContent(stageOf(width, height));
    await own.addStyleTag({ content: file('.css') + css });
    await own.evaluate(([initial, ownThings, world]) => Object.assign(window, { initial, initialThings: ownThings, initialWorld: world }), [initial, ownThings, world]);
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
}
