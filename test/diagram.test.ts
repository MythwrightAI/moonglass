import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Diagram } from '../src/core/diagram.ts';
import { against, looks, rgb, sheet } from './lookcolours.ts';
import { CATEGORICAL, diagramFault, diagramSaid, diagramWidth, layDiagram, NODE_GAP, RANK_GAP, spread, toneColour } from '../src/core/diagram.ts';

const measure = (label: string) => ({ width: label.length * 7, height: 16 });
const line: Diagram = {
  nodes: [
    { id: 'frame', label: 'Frame' },
    { id: 'paint', label: 'Paint' },
    { id: 'wheels', label: 'Wheels' },
    { id: 'done', label: 'Done', shape: 'round' },
  ],
  edges: [
    { from: 'frame', to: 'paint' },
    { from: 'frame', to: 'wheels' },
    { from: 'paint', to: 'done', label: 'dry' },
    { from: 'wheels', to: 'done' },
  ],
};

test('each thing is laid one layer past the furthest that links to it, the layers a gap apart down the page', () => {
  const laid = layDiagram(line, measure);
  const at = new Map(laid.nodes.map((one) => [one.id, one]));
  assert.deepEqual(['frame', 'paint', 'wheels', 'done'].map((id) => at.get(id)!.rank), [0, 1, 1, 2]);
  assert.ok(at.get('paint')!.y - (at.get('frame')!.y + at.get('frame')!.height) >= RANK_GAP - 0.01);
  assert.equal(at.get('paint')!.y, at.get('wheels')!.y);
});

test('things in a layer never overlap and stand at least a gap apart', () => {
  const laid = layDiagram(line, measure);
  const layer = laid.nodes.filter((one) => one.rank === 1).sort((a, b) => a.x - b.x);
  assert.ok(layer[1]!.x - (layer[0]!.x + layer[0]!.width) >= NODE_GAP - 0.01);
});

test('one thing under two stands between them, and the first over two between them', () => {
  const laid = layDiagram(line, measure);
  const at = new Map(laid.nodes.map((one) => [one.id, one.x + one.width / 2]));
  const mid = (at.get('paint')! + at.get('wheels')!) / 2;
  assert.ok(Math.abs(at.get('done')! - mid) < 1, `done at ${at.get('done')}, the middle ${mid}`);
  assert.ok(Math.abs(at.get('frame')! - mid) < 1, `frame at ${at.get('frame')}, the middle ${mid}`);
});

test('a link runs from the foot of one thing to the head of the next, its words halfway', () => {
  const laid = layDiagram(line, measure);
  const at = new Map(laid.nodes.map((one) => [one.id, one]));
  const dry = laid.edges.find((one) => one.label === 'dry')!;
  const [first, last] = [dry.points[0]!, dry.points[dry.points.length - 1]!];
  assert.equal(first[1], at.get('paint')!.y + at.get('paint')!.height);
  assert.equal(last[1], at.get('done')!.y);
  assert.ok(dry.at && dry.at[1] > first[1] && dry.at[1] < last[1]);
});

test('a link past a layer bends through it, and a loop is laid without end', () => {
  const skip: Diagram = { nodes: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }, { id: 'c', label: 'C' }], edges: [{ from: 'a', to: 'b' }, { from: 'b', to: 'c' }, { from: 'a', to: 'c' }, { from: 'c', to: 'a' }] };
  const laid = layDiagram(skip, measure);
  const long = laid.edges.find((one) => one.from === 'a' && one.to === 'c')!;
  assert.equal(long.points.length, 3);
  const back = laid.edges.find((one) => one.from === 'c' && one.to === 'a')!;
  assert.ok(back.points[0]![1] > back.points[back.points.length - 1]![1], 'the link back runs up the page, from c to a');
});

test('across the page the layers run left to right', () => {
  const laid = layDiagram({ ...line, direction: 'right' }, measure);
  const at = new Map(laid.nodes.map((one) => [one.id, one]));
  assert.ok(at.get('paint')!.x > at.get('frame')!.x + at.get('frame')!.width);
  assert.equal(at.get('paint')!.x + at.get('paint')!.width / 2, at.get('wheels')!.x + at.get('wheels')!.width / 2);
});

test('the same diagram lays out the same, every time, with the room round it inside its size', () => {
  const a = layDiagram(line, measure);
  const b = layDiagram(line, measure);
  assert.deepEqual(a, b);
  for (const one of a.nodes) assert.ok(one.x >= 8 && one.y >= 8 && one.x + one.width <= a.width - 7.99 && one.y + one.height <= a.height - 7.99);
});

test('spread keeps each where it wants where there is room, and pools those that crowd round their mean', () => {
  assert.deepEqual(spread([0, 100, 300], [0, 50, 50]), [0, 100, 300]);
  assert.deepEqual(spread([100, 100], [0, 40]), [80, 120]);
});

test('a diagram is fitted to its column up to 1.6 times its width where its words still read, else scrolled', () => {
  assert.deepEqual(diagramWidth(500, 600, 14), { width: 500, scrolls: false });
  assert.deepEqual(diagramWidth(900, 600, 16), { width: 600, scrolls: false });
  assert.deepEqual(diagramWidth(1200, 600, 16), { width: 1200, scrolls: true });
  assert.deepEqual(diagramWidth(700, 600, 11), { width: 700, scrolls: true });
});

test('a link to a thing not there and two things of one name are said in a sentence', () => {
  assert.equal(diagramFault(line), null);
  assert.match(diagramFault({ nodes: [{ id: 'a', label: 'A' }], edges: [{ from: 'a', to: 'z' }] })!, /goes to z, which is not in the diagram/);
  assert.match(diagramFault({ nodes: [{ id: 'a', label: 'A' }, { id: 'a', label: 'B' }], edges: [] })!, /Two things are called a/);
});

test('a diagram is said by its name and its links, and its hues are the eight of Mythwright, a ninth the grey', () => {
  assert.equal(diagramSaid({ ...line, name: 'The line' }), 'The line: 4 things; Frame to Paint; Frame to Wheels; Paint to Done (dry); Wheels to Done.');
  assert.equal(toneColour(0, false), '#3987e5');
  assert.equal(toneColour(7, true), '#e34948');
  assert.equal(toneColour(8, true), null);
  assert.equal(toneColour(undefined, true), null);
});

test('two links between the same two things bow apart, each its words at its middle', () => {
  const both: Diagram = { nodes: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }], edges: [{ from: 'a', to: 'b', label: 'on' }, { from: 'b', to: 'a', dashed: true }] };
  const laid = layDiagram(both, measure);
  const [on, back] = laid.edges;
  assert.equal(on!.points.length, 3);
  assert.equal(back!.points.length, 3);
  assert.ok(Math.abs(on!.points[1]![0] - back!.points[1]![0]) >= 2 * 14 - 0.01, 'their middles stand apart');
  assert.deepEqual(on!.at, on!.points[1]);
});

test('hollow roles keep their layout and links and are read together by meaning', () => {
  const company = {
    nodes: [{ id: 'a', label: 'Owner' }, { id: 'b', label: 'Buyer' }, { id: 'c', label: 'Press lead' }],
    edges: [{ from: 'a', to: 'b' }, { from: 'b', to: 'c' }, { from: 'a', to: 'c' }],
  };
  const roles = (flags: (boolean | string)[]): Diagram => ({
    ...company, nodes: company.nodes.map((node, i) => ({ ...node, hollow: flags[i] })),
  });
  const vacant = roles([false, 'nobody in it', 'nobody in it']);
  const laid = layDiagram(vacant, measure);
  assert.deepEqual({ ...laid, nodes: laid.nodes.map(({ hollow, ...node }) => node) }, layDiagram(company, measure));
  const sentence = 'Diagram: 3 things; Owner to Buyer; Buyer to Press lead; Owner to Press lead';
  assert.equal(diagramSaid(company), sentence + '.');
  assert.equal(diagramSaid(roles([false, '', false])), sentence + '.');
  assert.equal(diagramSaid(vacant), sentence + '; nobody in it: Buyer, Press lead.');
  assert.equal(diagramSaid(roles(['', true, 'open'])), sentence + '; drawn hollow: Buyer; open: Press lead.');
});

test('hollow outlines contrast at least three to one with every page, with or without a tone', () => {
  const css = sheet('diagram.css');
  const mix = Number(/stroke: color-mix\(in srgb, var\(--mg-diagram-light\), var\(--mg-text\) (\d+)%\)/.exec(css)?.[1] ?? 0) / 100;
  for (const { name, light, said } of looks) {
    const ground = said('page-ground') ?? said('bg')!;
    const ink = said('text')!;
    const hues = CATEGORICAL[light ? 'light' : 'dark'];
    for (const hue of hues) {
      const stroke = rgb(hue).map((c, i) => light ? Math.round(c + (ink[i]! - c) * mix) : c);
      const ratio = against(stroke, ground);
      assert.ok(ratio >= 3, `${name} ${hue} reads ${ratio.toFixed(2)} to one`);
    }
    assert.ok(against(said('dim')!, ground) >= 3, name);
  }
  assert.match(css, /\[data-hollow\] .mg-diagram-shape \{[^}]*stroke: var\(--mg-dim\)/);
});
