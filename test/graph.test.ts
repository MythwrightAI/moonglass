import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { GraphLink, GraphNode } from '../src/core/graph.ts';
import { FORCES, hitAt, kept, labelsPlaced, layoutStep, linkedToward, neighboursOf, onScreen, placesOf, STEPS, strengthAt } from '../src/core/graph.ts';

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
