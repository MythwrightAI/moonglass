import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { HEAD, ROOM, layDiagram, type Diagram, type DiagramEdge, type LaidDiagram } from '../src/core/diagram.ts';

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
  // Fingerprint of every box, bend and drawing size with the margins measured to the outermost point.
  assert.equal(createHash('sha256').update(JSON.stringify(plain)).digest('hex'), '10933c8072642a3d8a70da40cb3bdcc604461ed5c744d75396b0a0dd34e3b521');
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

/** What words standing at `at` meet in this drawing, first of all: a box, other words, an arrowhead or another arrow's line, or nothing. */
function met(laid: LaidDiagram, right: boolean, index: number, [x, y]: readonly [number, number], apart = 4): string | null {
  const size = measure(laid.edges[index]!.label!);
  const near = (cx: number, cy: number, width: number, height: number, by: number) =>
    Math.abs(cx - x) < (width + size.width) / 2 + by - 1e-6 && Math.abs(cy - y) < (height + size.height) / 2 + by - 1e-6;
  if (laid.nodes.some((one) => near(one.x + one.width / 2, one.y + one.height / 2, one.width, one.height, 4))) return 'a box';
  if (laid.edges.some((one, i) => i !== index && one.at && one.label && near(...one.at, measure(one.label).width, measure(one.label).height, apart))) return 'words';
  for (const [i, { points }] of laid.edges.entries()) {
    // Cut the line down to what of it is between the words' left and right, then their top and foot: anything left is under them, a corner grazed aside.
    const under = (from: readonly [number, number], to: readonly [number, number]) => {
      let [first, last] = [0, 1];
      for (const [k, middle, half] of [[0, x, size.width / 2 - 0.011], [1, y, size.height / 2 - 0.011]] as const) {
        const way = to[k] - from[k];
        if (Math.abs(way) < 1e-9 && Math.abs(from[k] - middle) >= half) return false;
        if (Math.abs(way) < 1e-9) continue;
        const ends = [(middle - half - from[k]) / way, (middle + half - from[k]) / way];
        first = Math.max(first, Math.min(...ends));
        last = Math.min(last, Math.max(...ends));
      }
      return first < last;
    };
    // The whole head, however it slants: `HEAD` px back from its tip along the way the diagram goes, and as far aside.
    const [tip, before] = [points.at(-1)!, points.at(-2)!];
    const [bx, by] = right ? [Math.sign(before[0] - tip[0]) * 6, 0] : [0, Math.sign(before[1] - tip[1]) * 6];
    if (near(tip[0] + bx, tip[1] + by, right ? 12 : 24, right ? 24 : 12, 4)) return 'an arrowhead';
    if (i !== index && points.some((one, k) => k > 0 && under(points[k - 1]!, one))) return 'a line';
  }
  return null;
}

/** An arrow's middle: its middle point where it has one, else halfway along its middle stretch. */
function middleOf(points: LaidDiagram['edges'][number]['points']): [number, number] {
  const mid = (points.length - 1) / 2;
  const [a, b] = [points[Math.floor(mid)]!, points[Math.ceil(mid)]!];
  return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
}

const linked = (direction: 'right' | 'down', list: readonly (readonly [string, string, string?])[]): Diagram => ({
  direction, nodes: [...new Set(list.flatMap(([a, b]) => [a, b]))].map((id) => ({ id, label: id })),
  edges: list.map(([from, to, label]) => ({ from, to, ...(label ? { label } : {}) })),
});

// The roads of a lesson on graphs, one way each: reading which length is which road's is the lesson.
const roads = [['a', 'c', '3'], ['a', 'b', '7'], ['c', 'b', '1'], ['c', 'd', '8'], ['b', 'd', '2']] as const;
for (const direction of ['right', 'down'] as const) {
  test('each length stands at the middle of its own road, a bend or not, going ' + direction, () => {
    const laid = clear(linked(direction, roads));
    for (const [index, { points, at, label }] of laid.edges.entries()) {
      assert.ok(Math.hypot(at![0] - middleOf(points)[0], at![1] - middleOf(points)[1]) < 1e-6, `${label} stands at its road's middle`);
      assert.equal(met(laid, direction === 'right', index, at!, 12), null, `${label} is no other road's`);
    }
  });
}

test('a long way round keeps its word at its bend, and no gap grows for it', () => {
  const list = [['A call', 'Is it risky?'], ['Is it risky?', 'The whole call shown', 'yes'], ['Is it risky?', 'It runs', 'no'], ['The whole call shown', 'Refused', 'no'], ['The whole call shown', 'It runs', 'yes']] as const;
  const laid = clear(linked('right', list));
  const bare = layDiagram(linked('right', list.map(([a, b]) => [a, b] as const)), measure);
  assert.equal(laid.width, bare.width);
  assert.deepEqual(laid.edges[2]!.at!.map(Math.round), middleOf(laid.edges[2]!.points).map(Math.round));
  // The rest stand between two layers, their own arrowhead just past them: a few pixels from the middle and no further.
  for (const { points, at, label } of laid.edges) if (label) assert.ok(Math.hypot(at![0] - middleOf(points)[0], at![1] - middleOf(points)[1]) < 4);
});

test('in 400 diagrams words that would be clear at their middle stand there, and others only where they must', () => {
  let [still, moved, over] = [0, 0, 0];
  for (const one of [...samples(), ...samples().map((each) => ({ ...each, edges: each.edges.map((edge) => ({ ...edge, label: edge.label!.slice(0, 3) })) }))]) {
    const laid = layDiagram(one, measure);
    const right = one.direction === 'right';
    for (const [index, { points, at, label }] of laid.edges.entries()) {
      if (!label) continue;
      const middle = middleOf(points);
      const there = Math.hypot(at![0] - middle[0], at![1] - middle[1]) < 0.01;
      if (!there) assert.notEqual(met(laid, right, index, middle), null, `${label} left a place where it met nothing`);
      there ? (still += 1) : (moved += 1);
      // On its own arrow, wherever it went.
      assert.ok(points.some((to, k) => {
        if (!k) return false;
        const from = points[k - 1]!;
        const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
        const share = Math.max(0, Math.min(1, ((at![0] - from[0]) * dx + (at![1] - from[1]) * dy) / (dx * dx + dy * dy)));
        return Math.hypot(from[0] + dx * share - at![0], from[1] + dy * share - at![1]) < 1e-6;
      }), `${label} stands on its own arrow`);
      if (met(laid, right, index, at!) !== 'a line') continue;
      over += 1;
      // Another arrow is under them only where their own has no place that is free of one.
      for (let k = 1; k < points.length; k += 1) for (let far = 0; far <= 1; far += 1 / 32) {
        const [from, to] = [points[k - 1]!, points[k]!];
        const place = [from[0] + (to[0] - from[0]) * far, from[1] + (to[1] - from[1]) * far] as const;
        assert.notEqual(met(laid, right, index, place), null, `${label} has a free place at ${place.map(Math.round)}, and stands at ${at!.map(Math.round)}`);
      }
    }
  }
  assert.ok(still > 0 && moved > 0 && over > 0);
});

/** The least processor time of a few turns, in ms: what else the machine is doing then counts for little. */
function costs(diagrams: Diagram[]) {
  return Math.min(...Array.from({ length: 5 }, () => {
    const began = process.cpuUsage().user;
    for (const one of diagrams) layDiagram(one, measure);
    return (process.cpuUsage().user - began) / 1000;
  }));
}

// The budget. As measured on 2026-12-26, both take 2 to 10 times what they take with no words, on a machine at rest and on a busy one alike:
// that is what is held. The large one took 73 ms at rest and 709 with forty other programs at work, so its time is held only loosely.
const large = (): Diagram => ({
  nodes: Array.from({ length: 120 }, (_, i) => ({ id: String(i), label: `Thing ${i}` })),
  edges: Array.from({ length: 229 }, (_, i) => ({ from: String(i < 119 ? (i * 7) % (i + 1) : (i * 13) % 120), to: String(i < 119 ? i + 1 : (i * 31 + 5) % 120), label: `says ${i}` })).filter(({ from, to }) => from !== to),
});
for (const [name, diagrams] of [['200 usual diagrams', samples()], ['a diagram of 120 things and 229 links', [large()]]] as const) {
  test(`${name}: their words are placed within 15 times what the layout takes without them`, () => {
    costs(diagrams as Diagram[]);
    const words = costs(diagrams as Diagram[]);
    const rest = costs(diagrams.map((one) => ({ ...one, edges: one.edges.map(({ from, to }) => ({ from, to })) })));
    assert.ok(words < Math.max(rest, 4) * 15 && words < 3000, `${words.toFixed(1)} ms with words and ${rest.toFixed(1)} ms without`);
    if (process.env.SAY_TIMES) console.log(`${name}: ${words.toFixed(1)} ms with words, ${rest.toFixed(1)} without`);
  });
}

function margins(diagram: Diagram) {
  const { nodes, edges, width, height } = layDiagram(diagram, measure);
  const xs = nodes.flatMap(n => [n.x, n.x + n.width]);
  const ys = nodes.flatMap(n => [n.y, n.y + n.height]);
  for (const { points, at, label } of edges) {
    for (const [x, y] of points) {
      xs.push(x);
      ys.push(y);
    }
    if (label) {
      assert.ok(at);
      const size = measure(label);
      xs.push(at[0] - size.width / 2, at[0] + size.width / 2);
      ys.push(at[1] - size.height / 2, at[1] + size.height / 2);
    }
  }
  for (const [ends, size] of [[xs, width], [ys, height]] as const) {
    const first = Math.min(...ends);
    assert.ok(Math.abs(first - ROOM) < 1e-8, `first edge at ${first}, expected ${ROOM}`);
    assert.equal(size, Math.ceil(Math.max(...ends) + ROOM));
  }
}

test('an empty diagram keeps just its margins', () => {
  assert.deepEqual(layDiagram({ nodes: [], edges: [] }, measure),
    { width: 2 * ROOM, height: 2 * ROOM, nodes: [], edges: [] });
});

for (const direction of ['down', 'right'] as const) {
  test('a first layer pulled towards a wider one keeps its margins going ' + direction, () => {
    const nodes = Array.from('abcdef', id => ({ id, label: id }));
    const edges = ['bc', 'ad', 'bd', 'ae', 'ce', 'af', 'bf'].map(([from, to]) => ({ from: from!, to: to! }));
    margins({ nodes, edges, direction });
  });

  test('bows beyond narrow boxes keep their margins going ' + direction, () => {
    margins({ nodes: nodes.slice(0, 2), edges: Array(3).fill({ from: 'a', to: 'b' }), direction });
  });

  test('200 diagrams fit their boxes, links and words going ' + direction, () => {
    for (const diagram of samples()) {
      margins({ ...diagram, direction });
      margins({ ...diagram, direction, edges: diagram.edges.map(({ from, to }) => ({ from, to })) });
    }
  });
}

test('box words split at the space with the shortest longer line', async () => {
  const { diagramLines } = await import('../src/core/diagram.ts');
  for (const [label, expected] of [
    ['General Manager', ['General', 'Manager']],
    ['Head of Global Sales Operations', ['Head of Global', 'Sales Operations']],
    ['General  Manager', ['General', 'Manager']],
    ['Vice-President', ['Vice-President']], ['営業部長', ['営業部長']],
  ] as const) assert.deepEqual(diagramLines(label, measure), expected);
});

for (const direction of ['down', 'right'] as const) {
  test('wrapping only changes an overflowing drawing for a narrower one going ' + direction, () => {
    const company = { direction, nodes: nodes.map(n => ({ ...n, label: 'Regional Sales Manager' })), edges: [link] };
    const plain = layDiagram(company, measure);
    assert.deepEqual(layDiagram(company, measure, measure, plain.width), plain);
    assert.ok(layDiagram(company, measure, measure, 100).width < plain.width);
    for (const one of samples()) {
      const d = { ...one, direction, nodes: one.nodes.map(n => ({ ...n, label: 'General Manager' })) };
      assert.ok(layDiagram(d, measure, measure, 100).width <= layDiagram(d, measure).width);
    }
  });
}
