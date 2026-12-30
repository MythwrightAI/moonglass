import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { GraphLink, GraphNode, NextThing } from '../src/core/graph.ts';
import { arranged, arrowToward, asSeen, dotRadius, fitView, givenPlaces, inSight, inkOf, INK_UNSAID, FORCES, hitAt, kept, labelsPlaced, layoutStep, linkedToward, neighboursOf, onScreen, placesOf, STEPS, strengthAt } from '../src/core/graph.ts';
import type { LayoutKit, LayoutTold } from '../src/core/graphkit.ts';
import { graphLayoutKit, graphWorkerMain } from '../src/core/graphkit.ts';

const ring = (n: number): { nodes: GraphNode[]; links: GraphLink[] } => ({
  nodes: Array.from({ length: n }, (_, i) => ({ id: `n${i}`, label: `Node ${i}`, kind: i % 2 ? 'odd' : 'even' })),
  links: Array.from({ length: n }, (_, i) => ({ from: `n${i}`, to: `n${(i + 1) % n}` })),
});

function laid(nodes: GraphNode[], links: GraphLink[]) {
  const places = placesOf(nodes);
  let last = Infinity;
  for (let step = 0; step < STEPS; step += 1) last = layoutStep(places, links, strengthAt(step));
  return { places, last };
}

test('a graph lays out the same each time, and settles', () => {
  const { nodes, links } = ring(40);
  const one = laid(nodes, links);
  const two = laid(nodes, links);
  assert.deepEqual([...one.places.values()], [...two.places.values()]);
  assert.ok(one.last < 2, `the last step moved ${one.last.toFixed(2)} px`);
});

test('linked things end near their spacing; no two things sit on each other', () => {
  const { nodes, links } = ring(30);
  const { places } = laid(nodes, links);
  const lengths = links.map((link) => Math.hypot(places.get(link.from)!.x - places.get(link.to)!.x, places.get(link.from)!.y - places.get(link.to)!.y));
  const mean = lengths.reduce((a, b) => a + b, 0) / lengths.length;
  assert.ok(mean > FORCES.spacing * 0.5 && mean < FORCES.spacing * 3, `links average ${mean.toFixed(1)} px`);
  const all = [...places.values()];
  let nearest = Infinity;
  for (let i = 0; i < all.length; i += 1) for (let j = i + 1; j < all.length; j += 1) nearest = Math.min(nearest, Math.hypot(all[i]!.x - all[j]!.x, all[i]!.y - all[j]!.y));
  assert.ok(nearest > 10, `the nearest two are ${nearest.toFixed(1)} px apart`);
});

test('8,000 things lay out a step at a time in time to be drawn', () => {
  const { nodes, links } = ring(8000);
  const places = placesOf(nodes);
  const started = performance.now();
  for (let step = 0; step < 5; step += 1) layoutStep(places, links, strengthAt(step));
  const each = (performance.now() - started) / 5;
  assert.ok(each < 250, `a step of 8,000 took ${each.toFixed(0)} ms`);
});

test('an arrow goes to the nearest linked thing that lies its way, or nowhere', () => {
  const places = new Map([
    ['a', { x: 0, y: 0 }],
    ['right', { x: 50, y: 5 }],
    ['far right', { x: 150, y: 0 }],
    ['down', { x: 0, y: 60 }],
    ['unlinked', { x: 20, y: 0 }],
  ]);
  const neighbours = neighboursOf([{ from: 'a', to: 'right' }, { from: 'a', to: 'far right' }, { from: 'down', to: 'a' }]);
  assert.equal(linkedToward('a', 'ArrowRight', places, neighbours), 'right');
  assert.equal(linkedToward('a', 'ArrowDown', places, neighbours), 'down');
  assert.equal(linkedToward('a', 'ArrowLeft', places, neighbours), null);
  assert.equal(linkedToward('a', 'x', places, neighbours), null);
});

test('a point finds the thing under it; labels never cover one another, those asked for first', () => {
  const view = { x: 0, y: 0, scale: 2 };
  const places = new Map([['a', { x: 10, y: 0 }], ['b', { x: -40, y: 0 }]]);
  assert.deepEqual(onScreen({ x: 10, y: 0 }, view, 200, 100), { x: 120, y: 50 });
  assert.equal(hitAt({ x: 122, y: 52 }, places, view, 200, 100), 'a');
  assert.equal(hitAt({ x: 160, y: 52 }, places, view, 200, 100), null);
  const placed = labelsPlaced([{ id: 'a', label: 'Alpha', at: { x: 0, y: 0 } }, { id: 'b', label: 'Beta', at: { x: 10, y: 2 } }, { id: 'c', label: 'Gamma', at: { x: 0, y: 40 } }], (label) => label.length * 7);
  assert.deepEqual(placed.map((one) => one.id), ['a', 'c']);
});

test('a filter keeps the kinds on and the labels with every word', () => {
  const { nodes } = ring(6);
  assert.deepEqual([...kept(nodes, new Set(['odd']), '')], ['n1', 'n3', 'n5']);
  assert.deepEqual([...kept(nodes, null, 'node 4')], ['n4']);
});

test('the layout kit runs alone from its own text, to the same places to the last bit', () => {
  const { nodes, links } = ring(200);
  const alone = new Function(`return (${graphLayoutKit.toString()})`)()() as LayoutKit;
  const here = graphLayoutKit();
  const made = arranged(placesOf(nodes), links);
  const one = made.xy.slice();
  const two = made.xy.slice();
  for (let step = 0; step < 60; step += 1) {
    here.step(one, made.links, made.jitter, here.strengthAt(step));
    alone.step(two, made.links, made.jitter, alone.strengthAt(step));
  }
  assert.deepEqual([...two], [...one]);
});

test('a worker’s body lays a graph out a slice at a time, telling its places, to where the page would lay it', async () => {
  const { nodes, links } = ring(300);
  const page = laid(nodes, links).places;
  const made = arranged(placesOf(nodes), links);
  const told: LayoutTold[] = [];
  const scope: Parameters<typeof graphWorkerMain>[0] = { onmessage: null, postMessage: (one) => void told.push(one) };
  graphWorkerMain(scope, graphLayoutKit);
  scope.onmessage!({ data: { kind: 'lay', round: 1, xy: made.xy, links: made.links, jitter: made.jitter, from: 0, steps: STEPS } });
  for (let turn = 0; turn < 10_000 && told.at(-1)?.step !== STEPS; turn += 1) await new Promise((done) => setImmediate(done));
  const last = told.at(-1)!;
  assert.equal(last.step, STEPS);
  assert.ok(told.length >= 1 && told.every((one, i) => i === 0 || one.step > told[i - 1]!.step), 'its places told as it went, each further on');
  const fromWorker = made.ids.map((id, i) => ({ id, x: last.xy[i * 2], y: last.xy[i * 2 + 1] }));
  assert.deepEqual(fromWorker, made.ids.map((id) => ({ id, ...page.get(id)! })));
});

test('a new ask to a worker stops what it was doing: nothing more of the old is told', async () => {
  const { nodes, links } = ring(2000);
  const made = arranged(placesOf(nodes), links);
  const told: LayoutTold[] = [];
  const scope: Parameters<typeof graphWorkerMain>[0] = { onmessage: null, postMessage: (one) => void told.push(one) };
  graphWorkerMain(scope, graphLayoutKit);
  scope.onmessage!({ data: { kind: 'lay', round: 1, xy: made.xy.slice(), links: made.links, jitter: made.jitter, from: 0, steps: STEPS } });
  scope.onmessage!({ data: { kind: 'stop', round: 2 } });
  for (let turn = 0; turn < 50; turn += 1) await new Promise((done) => setImmediate(done));
  assert.equal(told.filter((one) => one.round === 1).length, 1, 'only the slice already done when it was stopped');
});

const meanLink = (places: Map<string, { x: number; y: number; z?: number }>, links: GraphLink[]) =>
  links.map((link) => Math.hypot(places.get(link.from)!.x - places.get(link.to)!.x, places.get(link.from)!.y - places.get(link.to)!.y, (places.get(link.from)!.z ?? 0) - (places.get(link.to)!.z ?? 0))).reduce((a, b) => a + b, 0) / links.length;

test('forces given by the app lay a graph out tighter, and the usual stays to the last bit', () => {
  const { nodes, links } = ring(30);
  const usual = laid(nodes, links).places;
  const given = placesOf(nodes);
  for (let step = 0; step < STEPS; step += 1) layoutStep(given, links, strengthAt(step), {});
  assert.deepEqual([...given.values()], [...usual.values()], 'no forces given lays out as before');
  const tight = placesOf(nodes);
  for (let step = 0; step < STEPS; step += 1) layoutStep(tight, links, strengthAt(step), { spacing: 30, push: 400 });
  assert.ok(meanLink(tight, links) < meanLink(usual, links) * 0.7, `links average ${meanLink(tight, links).toFixed(1)} against ${meanLink(usual, links).toFixed(1)}`);
});

test('a graph lays out in three dimensions the same each time, settles, and keeps things apart', () => {
  const { nodes, links } = ring(40);
  const lay = () => {
    const places = placesOf(nodes, 3);
    let last = Infinity;
    for (let step = 0; step < STEPS; step += 1) last = layoutStep(places, links, strengthAt(step), undefined, 3);
    return { places, last };
  };
  const one = lay();
  assert.deepEqual([...one.places.values()], [...lay().places.values()]);
  assert.ok(one.last < 2, `the last step moved ${one.last.toFixed(2)}`);
  const all = [...one.places.values()];
  assert.ok(all.every((p) => typeof p.z === 'number') && Math.max(...all.map((p) => Math.abs(p.z!))) > 10, 'things stand at depths of their own');
  let nearest = Infinity;
  for (let i = 0; i < all.length; i += 1) for (let j = i + 1; j < all.length; j += 1) nearest = Math.min(nearest, Math.hypot(all[i]!.x - all[j]!.x, all[i]!.y - all[j]!.y, all[i]!.z! - all[j]!.z!));
  assert.ok(nearest > 10, `the nearest two are ${nearest.toFixed(1)} apart`);
  const mean = meanLink(one.places, links);
  assert.ok(mean > FORCES.spacing * 0.5 && mean < FORCES.spacing * 3, `links average ${mean.toFixed(1)}`);
});

test('a worker lays out with the forces and the dimensions asked, to where the page would', async () => {
  const { nodes, links } = ring(120);
  const forces = { spacing: 34, push: 520 };
  const page = placesOf(nodes, 3);
  for (let step = 0; step < STEPS; step += 1) layoutStep(page, links, strengthAt(step), forces, 3);
  const made = arranged(placesOf(nodes, 3), links, 3);
  const told: LayoutTold[] = [];
  const scope: Parameters<typeof graphWorkerMain>[0] = { onmessage: null, postMessage: (one) => void told.push(one) };
  graphWorkerMain(scope, graphLayoutKit);
  scope.onmessage!({ data: { kind: 'lay', round: 1, xy: made.xy, links: made.links, jitter: made.jitter, from: 0, steps: STEPS, forces, dims: 3 } });
  for (let turn = 0; turn < 10_000 && told.at(-1)?.step !== STEPS; turn += 1) await new Promise((done) => setImmediate(done));
  const last = told.at(-1)!;
  assert.deepEqual(
    made.ids.map((id, i) => ({ id, x: last.xy[i * 3], y: last.xy[i * 3 + 1], z: last.xy[i * 3 + 2] })),
    made.ids.map((id) => ({ id, ...page.get(id)! })),
  );
});

test('a dot is sized by its links, to at most 16 px, grown by the square root of the scale', () => {
  assert.equal(dotRadius(0), 3.5);
  assert.ok(Math.abs(dotRadius(4) - 7.1) < 1e-9);
  assert.equal(dotRadius(400), 16);
  assert.equal(dotRadius(0, 4), 7);
});

test('titles under their dots stand centred under them, over them where under is taken, never covering one another', () => {
  const measure = (label: string) => label.length * 6;
  const placed = labelsPlaced(
    [
      { id: 'a', label: 'Alpha', at: { x: 100, y: 100 }, r: 5 },
      { id: 'b', label: 'Beta', at: { x: 104, y: 112 }, r: 4 },
      { id: 'c', label: 'Gamma', at: { x: 100, y: 104 }, r: 4 },
    ],
    measure,
    16,
    400,
    'under',
  );
  assert.deepEqual(placed[0], { id: 'a', x: 85, y: 108, width: 30 });
  assert.deepEqual(placed[1], { id: 'b', x: 92, y: 89, width: 24 }, 'Beta goes over its dot, under being Alpha’s');
  assert.equal(placed.length, 2, 'Gamma has no room under or over');
});

test('a point finds a thing within its own reach, where each thing has one', () => {
  const view = { x: 0, y: 0, scale: 1 };
  const places = new Map([['big', { x: 0, y: 0 }], ['small', { x: 30, y: 0 }]]);
  const reach = (id: string) => (id === 'big' ? 16 : 6);
  assert.equal(hitAt({ x: 114, y: 50 }, places, view, 200, 100, reach), 'big');
  assert.equal(hitAt({ x: 138, y: 50 }, places, view, 200, 100, reach), null);
  assert.equal(hitAt({ x: 133, y: 50 }, places, view, 200, 100, reach), 'small');
});

test('a kind\'s ink may be a look\'s token, read from the page, with its fallback where the look says nothing', () => {
  const look: Record<string, string> = { '--mg-record': ' #8fa8c4 ', '--mg-also': 'var(--mg-record)' };
  const read = (name: string) => look[name] ?? '';
  assert.equal(inkOf('#ff8a5b', read), '#ff8a5b', 'an ink is as given');
  assert.equal(inkOf('var(--mg-record)', read), '#8fa8c4');
  assert.equal(inkOf('var(--mg-also)', read), '#8fa8c4', 'a token that names another is followed');
  assert.equal(inkOf('var(--mg-none, #123456)', read), '#123456');
  assert.equal(inkOf('var(--mg-none, var(--mg-record))', read), '#8fa8c4');
  assert.equal(inkOf('var(--mg-none)', read), INK_UNSAID);
  const loop = (name: string) => (name === '--a' ? 'var(--b)' : 'var(--a)');
  assert.equal(inkOf('var(--a)', loop), INK_UNSAID, 'tokens naming each other end');
});

test('places the app gives are taken as they are; a thing with none, or no finite number, has no place', () => {
  const nodes: GraphNode[] = [
    { id: 'a', label: 'A', at: { x: 5, y: -7 } },
    { id: 'b', label: 'B' },
    { id: 'c', label: 'C', at: { x: Number.NaN, y: 0 } },
    { id: 'd', label: 'D', at: { x: 0, y: Infinity } },
    { id: 'e', label: 'E', at: { x: 1, y: 2, z: 3 } },
  ];
  assert.deepEqual([...givenPlaces(nodes)], [['a', { x: 5, y: -7 }], ['e', { x: 1, y: 2 }]]);
  assert.deepEqual([...givenPlaces(nodes, 3)], [['a', { x: 5, y: -7, z: 0 }], ['e', { x: 1, y: 2, z: 3 }]]);
  givenPlaces(nodes).get('a')!.x = 99;
  assert.equal(nodes[0]!.at!.x, 5, 'the app’s own place is not written to');
});

const room = (x: number, y: number, width = 60, height = 60) => ({ x, y, width, height });

test('a graph is fitted with room for what stands at its edges: one thing, a line of them, none, and a very wide one', () => {
  assert.equal(fitView([], 800, 600, { min: 0, max: 4 }), null);
  assert.deepEqual(fitView([room(30, 40)], 800, 600, { min: 0, max: 4 }), { x: 30, y: 40, scale: 4 });
  assert.deepEqual(fitView([room(0, 0), room(370, 0)], 800, 600, { min: 0, max: 4 }), { x: 185, y: 0, scale: 2 });
  assert.deepEqual(fitView([room(0, 0), room(0, 270)], 800, 600, { min: 0, max: 4 }), { x: 0, y: 135, scale: 2 });
  assert.equal(fitView([room(0, 0), room(100_000, 0)], 800, 600, { min: 0, max: 4 })!.scale, 0.0074);
  assert.equal(fitView([room(0, 0), room(100_000, 0)], 800, 600, { min: 0.05, max: 4 })!.scale, 0.05);
});

test('a fit leaves no box cut, however wide each is', () => {
  const things = [room(0, 0, 216, 70), room(900, 300, 90, 54), room(450, 600, 140, 70), room(20, 580, 60, 54)];
  const view = fitView(things, 700, 500, { min: 0, max: 3 })!;
  for (const one of things) {
    const at = onScreen(one, view, 700, 500);
    assert.ok(at.x - one.width / 2 >= -1e-6 && at.x + one.width / 2 <= 700 + 1e-6 && at.y - one.height / 2 >= -1e-6 && at.y + one.height / 2 <= 500 + 1e-6, `${at.x},${at.y} is cut`);
  }
});

test('a view may be stretched across alone: places down the stage keep their own scale', () => {
  assert.deepEqual(onScreen({ x: 10, y: 10 }, { x: 0, y: 0, scale: 3, down: 1 }, 200, 100), { x: 130, y: 60 });
  const view = fitView([room(0, 0), room(7400, 100)], 800, 600, { min: 0, max: 4, across: true })!;
  assert.equal(view.scale, 0.1);
  assert.equal(view.down, 1, 'down is never stretched past one pixel to a unit');
});

// Three boxes, each taking 216 × 70 in a fit, spread 540 across and 128 down.
const three = () => [room(0, 0, 216, 70), room(270, 64, 216, 70), room(540, -64, 216, 70)];
const whole = { min: 0, max: 3, middles: true };

test('where the boxes do not fit however far out, the middles of the things are fitted with a small margin', () => {
  for (const [width, height, scale] of [[216, 200, 200 / 540], [100, 400, 84 / 540], [900, 60, 44 / 128]] as const) {
    const view = fitView(three(), width, height, whole)!;
    assert.ok(Math.abs(view.scale - scale) < 1e-9, `${width} × ${height}: ${view.scale}`);
    assert.equal(view.cramped, true);
    assert.deepEqual([view.x, view.y], [270, 0]);
  }
  assert.equal(fitView(three(), 900, 600, whole)!.cramped, undefined);
  assert.equal(fitView(three(), 10, 10, whole)!.scale, 1, 'a stage smaller than the margin');
  assert.equal(fitView([room(30, 40, 216, 70)], 200, 60, whole)!.scale, 1, 'one thing alone');
  assert.equal(fitView(three(), 100, 400, { ...whole, min: 0.5 })!.scale, 0.5, 'limits hold');
});

test('things that stand nearly level in a stage with room for their boxes are no stage too small', () => {
  const lanes = [room(0, 0, 216, 70), room(300, 20, 216, 70), room(900, 0, 216, 70)];
  assert.equal(fitView([room(0, 0, 216, 70), room(270, 5, 216, 70)], 1440, 800, whole)!.cramped, undefined);
  assert.equal(fitView(lanes, 1440, 800, { ...whole, max: 1 })!.cramped, undefined);
  assert.equal(fitView(lanes, 1440, 800, { ...whole, across: true })!.cramped, undefined);
  assert.equal(fitView(lanes, 1440, 64, whole)!.cramped, true, 'a stage lower than a box still is');
});

test('across alone, a stage too small for the boxes keeps the graph in it both ways', () => {
  const narrow = fitView(three(), 100, 400, { ...whole, across: true })!;
  assert.ok(Math.abs(narrow.scale - 84 / 540) < 1e-9 && narrow.down === 1, `${narrow.scale} ${narrow.down}`);
  const low = fitView(three(), 900, 60, { ...whole, across: true })!;
  assert.ok(low.scale > 1 && Math.abs(low.down! - 44 / 128) < 1e-9, `${low.scale} ${low.down}`);
});

// A thing's box standing `dx`, `dy` pixels from its place, and the dot it keeps there.
const stood = (x: number, y: number, dx: number, dy: number) => [{ x, y, width: 116, height: 70, dx, dy }, room(x, y, 16, 16)];
/** Where what is fitted reaches on the stage, along each axis. */
function reached(things: { x: number; y: number; width: number; height: number; dx?: number; dy?: number }[], view: { x: number; y: number; scale: number; down?: number }, width: number, height: number) {
  const at = things.map((one) => ({ one, on: onScreen(one, view, width, height) }));
  return {
    left: Math.min(...at.map(({ one, on }) => on.x + (one.dx ?? 0) - one.width / 2)),
    right: Math.max(...at.map(({ one, on }) => on.x + (one.dx ?? 0) + one.width / 2)),
    top: Math.min(...at.map(({ one, on }) => on.y + (one.dy ?? 0) - one.height / 2)),
    foot: Math.max(...at.map(({ one, on }) => on.y + (one.dy ?? 0) + one.height / 2)),
  };
}
const inside = (seen: ReturnType<typeof reached>, width: number, height: number) => seen.left >= -1e-6 && seen.right <= width + 1e-6 && seen.top >= -1e-6 && seen.foot <= height + 1e-6;
/** The same room is left at both ends of an axis: nothing is wasted on the side nothing stands out to. */
const centred = (from: number, to: number, size: number) => Math.abs(from - (size - to)) < 1e-6;

test('a fit holds boxes that stand off their places to one side, and to both, with no more room than they take', () => {
  const up = [...stood(0, 0, 0, -200), ...stood(900, 0, 0, -200)];
  const one = fitView(up, 800, 400, whole)!;
  const seen = reached(up, one, 800, 400);
  assert.ok(inside(seen, 800, 400) && centred(seen.left, seen.right, 800) && centred(seen.top, seen.foot, 400), JSON.stringify(seen));
  assert.equal(one.cramped, undefined);
  assert.equal(seen.foot - seen.top, 200 + 35 + 8, 'from the top of a box to the foot of a dot');
  const both = [...stood(0, 0, -240, -100), ...stood(450, 0, 0, 100), ...stood(900, 0, 240, -100)];
  const two = reached(both, fitView(both, 1200, 500, whole)!, 1200, 500);
  assert.ok(inside(two, 1200, 500) && Math.abs(two.right - two.left - 1200) < 1e-6 && centred(two.top, two.foot, 500), JSON.stringify(two));
});

test('offsets that pull the ends inward are fitted whole too, also where one place holds the furthest both ways', () => {
  const inward = [...stood(0, 0, 240, 0), ...stood(1000, 0, -240, 0)];
  const seen = reached(inward, fitView(inward, 900, 300, whole)!, 900, 300);
  assert.ok(inside(seen, 900, 300), JSON.stringify(seen));
  const one = stood(30, 40, 0, -240);
  const view = fitView(one, 800, 600, whole)!;
  assert.ok(inside(reached(one, view, 800, 600), 800, 600), JSON.stringify(view));
});

test('across alone, offsets are pixels and are not stretched', () => {
  const things = [...stood(0, 0, -200, -150), ...stood(7400, 100, 200, 150)];
  const view = fitView(things, 1000, 700, { ...whole, across: true })!;
  const seen = reached(things, view, 1000, 700);
  assert.ok(inside(seen, 1000, 700) && Math.abs(seen.right - seen.left - 1000) < 1e-6 && centred(seen.top, seen.foot, 700), `${view.scale} ${view.down} ${JSON.stringify(seen)}`);
});

test('in a room too small for the marks the places are fitted, whatever stands off them', () => {
  const things = [...stood(0, 0, 0, -200), ...stood(540, 128, 0, 200)];
  const view = fitView(things, 100, 200, whole)!;
  assert.equal(view.cramped, true);
  assert.ok(Math.abs(view.scale - 84 / 540) < 1e-9, `${view.scale}`);
  assert.deepEqual([view.x, view.y], [270, 64]);
});

test('with no offsets a fit is to the number what it was', () => {
  const things = [room(0, 0, 116, 52), room(300, 40, 216, 70), room(900, -20, 80, 52)];
  for (const given of [things, things.map((one) => ({ ...one, dx: 0, dy: 0 }))]) {
    assert.deepEqual(fitView(given, 800, 400, whole), { x: 438.46153846153845, y: 15.76923076923077, scale: 0.78 });
    assert.deepEqual(fitView(given, 800, 400, { ...whole, across: true }), { x: 438.46153846153845, y: 14.5, scale: 0.78, down: 1 });
    assert.deepEqual(fitView(given, 150, 90, whole), { x: 450, y: 10, scale: 0.14888888888888888, cramped: true });
  }
});

test('the arrows go by where things are seen, which a zoom across alone changes', () => {
  const places = new Map([['a', { x: 0, y: 0 }], ['b', { x: 100, y: 200 }]]);
  const neighbours = neighboursOf([{ from: 'a', to: 'b' }]);
  assert.equal(linkedToward('a', 'ArrowRight', asSeen(places, { x: 0, y: 0, scale: 10, down: 1 }), neighbours), 'b');
  assert.equal(asSeen(places, { x: 0, y: 0, scale: 10 }), places, 'zoomed both ways, nothing changes');
});

test('a mark is in sight where the whole of it is in the room', () => {
  const stage = { x: 0, y: 0, width: 800, height: 600 };
  const box = { width: 100, height: 40 };
  assert.equal(inSight({ x: 50, y: 20 }, box, stage), true);
  assert.equal(inSight({ x: 49, y: 300 }, box, stage), false);
  assert.equal(inSight({ x: 400, y: 581 }, box, stage), false);
});

test('an arrow goes where the app says, nowhere where it says none, and along the links where it leaves it to them', () => {
  const places = new Map([['a', { x: 0, y: 0 }], ['b', { x: 100, y: 0 }], ['c', { x: -500, y: 900 }]]);
  const neighbours = neighboursOf([{ from: 'a', to: 'b' }]);
  const toward = (next?: NextThing, shown = new Set(['a', 'b', 'c'])) => arrowToward('a', 'ArrowRight', places, neighbours, shown, next);
  const asked: string[] = [];
  assert.deepEqual(toward((from, key) => (asked.push(`${from} ${key}`), 'c')), { to: 'c', named: true });
  assert.deepEqual(asked, ['a ArrowRight']);
  assert.deepEqual(toward(() => null), { to: null, named: true });
  assert.deepEqual(toward(() => undefined), { to: 'b', named: false });
  assert.deepEqual(toward(), { to: 'b', named: false });
  assert.deepEqual(toward(() => 'gone'), { to: null, named: true }, 'one not there: nothing, and not the links');
  assert.deepEqual(toward(() => 'c', new Set(['a', 'b'])), { to: null, named: true }, 'one filtered away');
  assert.deepEqual(toward(undefined, new Set(['a'])), { to: null, named: false });
  // The chosen thing itself may not be there, in a graph handed over in part.
  const away = (next?: NextThing) => arrowToward('away', 'ArrowRight', places, neighbours, new Set(['a', 'b', 'c']), next);
  assert.deepEqual([away(() => 'c'), away(() => null), away(() => undefined)], [{ to: 'c', named: true }, { to: null, named: true }, { to: null, named: false }]);
});

test('words are searched for in the second line too', () => {
  const nodes: GraphNode[] = [{ id: 'a', label: 'Pump', second: 'Drinking water' }, { id: 'b', label: 'Water tank' }];
  assert.deepEqual([...kept(nodes, null, 'water')], ['a', 'b']);
  assert.deepEqual([...kept(nodes, null, 'pump drinking')], ['a']);
});
