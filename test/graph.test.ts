import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { GraphLink, GraphNode } from '../src/core/graph.ts';
import { arranged, FORCES, hitAt, kept, labelsPlaced, layoutStep, linkedToward, neighboursOf, onScreen, placesOf, STEPS, strengthAt } from '../src/core/graph.ts';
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
