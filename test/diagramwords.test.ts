import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { HEAD, layDiagram, type Diagram, type DiagramEdge } from '../src/core/diagram.ts';

const measure = (label: string) => ({ width: label.length * 7, height: 16 });

function clear(diagram: Diagram) {
  const laid = layDiagram(diagram, measure);
  const occupied = [...laid.nodes.map(({ x, y, width, height }) => ({ x, y, width, height }))];
  for (const edge of laid.edges) {
    if (!edge.label) continue;
    assert.ok(edge.at);
    const { width, height } = measure(edge.label);
    const x = edge.at[0] - width / 2;
    const y = edge.at[1] - height / 2;
    assert.ok(x > 0 && y > 0 && x + width < laid.width && y + height < laid.height, 'inside the drawing');
    for (const box of occupied) {
      assert.ok(x > box.x + box.width || x + width < box.x || y > box.y + box.height || y + height < box.y,
        edge.label + ' clears boxes and earlier words');
    }
    occupied.push({ x, y, width, height });
    // An arrow whose head is under words does not say which way it goes: every head in the drawing, 12 px along its line.
    for (const { points } of laid.edges) {
      const [tip, before] = [points.at(-1)!, points.at(-2)!];
      const long = Math.hypot(tip[0] - before[0], tip[1] - before[1]);
      for (let along = 0; along <= 12; along += 1) {
        const [px, py] = [0, 1].map((i) => tip[i]! + ((before[i]! - tip[i]!) / long) * along) as [number, number];
        assert.ok(px < x || px > x + width || py < y || py > y + height, edge.label + ' leaves every arrowhead in sight');
      }
    }
  }
  return laid;
}

const nodes = ['a', 'b', 'c'].map(id => ({ id, label: id }));
const link = { from: 'a', to: 'b', label: 'divided by the root' };
for (const direction of ['right', 'down'] as const) {
  test('long words fit going ' + direction, () => {
    clear({ nodes, direction, edges: [link] });
  });
  test('two links share a gap going ' + direction, () => {
    clear({ nodes, direction, edges: [link, link] });
  });
  test('words past a layer and on the way back fit going ' + direction, () => {
    clear({ nodes, direction, edges: [link, { from: 'b', to: 'c' }, { ...link, to: 'c' }, { ...link, from: 'c', to: 'a' }] });
  });
}

test('words that fit keep the same gap', () => {
  const laid = clear({ nodes: nodes.slice(0, 2), direction: 'right', edges: [{ ...link, label: 'ok' }] });
  assert.deepEqual(laid.edges[0]!.at, [63, 24]);
  assert.equal(laid.width, 126);
});

function samples(): Diagram[] {
  let seed = 326;
  const pick = (n: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor(seed / 2 ** 32 * n);
  };
  return Array.from({ length: 200 }, (_, i) => {
    const nodes = Array.from({ length: 2 + pick(11) }, (_, j) => ({ id: String(j), label: 'N'.repeat(1 + pick(10)) }));
    const edges: DiagramEdge[] = [];
    const add = (a: number, b: number) => edges.push({ from: String(a), to: String(b), label: 'w'.repeat(pick(31)) });
    for (let j = 1; j < nodes.length; j++) add(pick(j), j);
    add(0, 1);
    add(nodes.length - 1, 0);
    for (let j = 0; j < nodes.length; j++) {
      const a = pick(nodes.length), b = pick(nodes.length);
      if (a !== b) add(a, b);
    }
    return { nodes, edges, direction: i % 2 ? 'right' : 'down' };
  });
}

test('200 diagrams keep every coordinate without arrow words', () => {
  const plain = samples().map(d => layDiagram({ ...d, edges: d.edges.map(({ from, to }) => ({ from, to })) }, measure));
  // Fingerprint of every box, bend and drawing size before the fix.
  assert.equal(createHash('sha256').update(JSON.stringify(plain)).digest('hex'), 'cccbac9b2b8f223eab320ae6d85a85fa149124c3f5fcd0b13d0cac27021d042c');
});

test('200 diagrams keep every arrow label clear', () => {
  samples().forEach(clear);
});

test('arrows use their own minimum type size when boxes use smaller letters', () => {
  const laid = layDiagram({ nodes: nodes.slice(0, 2), direction: 'right', edges: [link] },
    () => ({ width: 5, height: 10 }), measure);
  assert.ok(laid.nodes[1]!.x - laid.nodes[0]!.x - laid.nodes[0]!.width > measure(link.label).width);
});

test('two wide labels going down stand one over the other, the gap no larger than they and an arrowhead need', () => {
  const laid = clear({ nodes: nodes.slice(0, 2), direction: 'down', edges: [link, link] });
  assert.equal(laid.nodes[1]!.y - laid.nodes[0]!.y - laid.nodes[0]!.height, 4 + 16 + 4 + 16 + HEAD);
});
