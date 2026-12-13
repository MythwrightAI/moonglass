import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paceOf } from '../src/core/backdrop.ts';
import { BubbleField } from '../src/core/bubbles.ts';
import { PetalField } from '../src/core/flowers.ts';
import type { Hittable } from '../src/core/inspect.ts';
import { bubbleReadout, filmOf, headerOf, hitAt, integrityOf, LEADER, petalReadout, placeLabel, RUPTURE_NM } from '../src/core/inspect.ts';

const things: Hittable[] = [
  { id: 1, x: 100, y: 100, reach: 40, depth: 0.2 },
  { id: 2, x: 130, y: 100, reach: 40, depth: 0.8 },
  { id: 3, x: 400, y: 300, reach: 20, depth: 0.5 },
];

test('the thing at a point: none where nothing reaches, the one that does, the nearest where two overlap', () => {
  const cases: [number, number, number | null][] = [
    [10, 10, null],
    [70, 100, 1],
    [115, 100, 2],
    [165, 100, 2],
    [400, 319, 3],
    [400, 321, null],
  ];
  for (const [x, y, id] of cases) assert.equal(hitAt(things, x, y)?.id ?? null, id, `at ${x}, ${y}`);
});

test('nothing is hit over the page’s content, even a thing that reaches there', () => {
  assert.equal(hitAt(things, 100, 100, [{ x: 80, y: 80, width: 40, height: 40 }]), null);
  assert.equal(hitAt(things, 70, 100, [{ x: 80, y: 80, width: 40, height: 40 }])?.id, 1);
});

test('the label stays inside the window near every edge and corner, and flips side and below where it must', () => {
  const view = { width: 1000, height: 700 };
  const label = { width: 214, height: 180 };
  for (const [x, y] of [[50, 50], [950, 50], [50, 650], [950, 650], [500, 350], [999, 1], [1, 699]] as const) {
    const at = placeLabel(x, y, 40, label, view);
    assert.ok(at.box.x >= LEADER.margin && at.box.x + label.width <= view.width - LEADER.margin, `x at ${x}, ${y}: ${at.box.x}`);
    assert.ok(at.box.y >= LEADER.margin && at.box.y + label.height <= view.height - LEADER.margin, `y at ${x}, ${y}: ${at.box.y}`);
  }
  assert.equal(placeLabel(950, 350, 40, label, view).side, 'left');
  assert.equal(placeLabel(100, 350, 40, label, view).side, 'right');
  assert.equal(placeLabel(500, 30, 40, label, view).below, true);
  assert.equal(placeLabel(500, 400, 40, label, view).below, false);
});

test('the leader leaves the rim at 45° and runs level into the label', () => {
  const at = placeLabel(300, 300, 50, { width: 200, height: 120 }, { width: 1200, height: 800 });
  assert.ok(Math.abs(Math.hypot(at.from.x - 300, at.from.y - 300) - 50) < 1e-9);
  assert.ok(Math.abs(at.elbow.x - at.from.x - (at.from.y - at.elbow.y)) < 1e-9);
  assert.equal(at.to.y, at.elbow.y);
});

test('the film thins towards black only late in its life, and its integrity is what is left of film and life', () => {
  assert.equal(filmOf(500, 0.5).thinnest, filmOf(500, 0).thinnest);
  assert.ok(filmOf(500, 0.95).thinnest < filmOf(500, 0.8).thinnest);
  assert.ok(Math.abs(filmOf(500, 1).thinnest - 0.47 * 500 * 0.06) < 1e-9);
  assert.equal(integrityOf(500, 0), 1);
  assert.ok(Math.abs(integrityOf(500, 0.5) - 0.5) < 1e-9);
  assert.equal(integrityOf(500, 1), 0);
  // Past the black-film threshold there is no film left to speak of.
  const thin = filmOf(500, 0.99).thinnest;
  assert.ok(thin < RUPTURE_NM && integrityOf(500, 0.99) === 0);
});

const full = paceOf({ tier: 'full', calm: false });

test('a bubble’s readout is its own figures, with its fate and time to it, and a passer is tagged', () => {
  const field = new BubbleField({ seed: 3, pops: 1 });
  field.resize(1440, 860, { speed: 1, breaks: true, count: 1 });
  for (let t = 0; t < 2; t += 1 / 30) field.step(1 / 30, { speed: full.speed, breaks: true, count: 1 });
  const one = field.bubbles.find((bubble) => bubble.state === 'live')!;
  const said = bubbleReadout(one, 1, true);
  assert.equal(headerOf(said), `BUBBLE · ${String(one.id).padStart(4, '0')}`);
  const names = said.fields.map(([name]) => name);
  assert.deepEqual(names, ['radius', 'depth', 'velocity', 'age', 'life used', 'film mean', 'film min', 'wobble', 'ends']);
  assert.match(said.fields.find(([name]) => name === 'ends')![1], /^RUPTURE \d+\.\d s$/);
  assert.equal(said.bar?.name, 'structural integrity');
  assert.match(bubbleReadout(one, 1, false).fields.at(-1)![1], /^FADE /);
  assert.equal(bubbleReadout({ ...one, passer: true }, 1, true).tag, 'PASSER');
  assert.equal(bubbleReadout({ ...one, state: 'popping' }, 1, true).bar?.share, 0);
});

test('a petal’s readout says its spin, fall and descent, and a blossom how open it is; no wilt is made up', () => {
  const field = new PetalField({ seed: 2, blossoms: 0.5 });
  field.resize(1440, 860, 1);
  for (let t = 0; t < 2; t += 1 / 30) field.step(1 / 30, { speed: 1, count: 1, lively: true });
  const petal = field.petals.find((one) => one.kind === 'petal')!;
  const blossom = field.petals.find((one) => one.kind === 'blossom')!;
  assert.deepEqual(petalReadout(petal, 860).fields.map(([name]) => name), ['size', 'depth', 'spin', 'fall', 'drift', 'age']);
  assert.ok(petalReadout(blossom, 860).fields.some(([name]) => name === 'open'));
  assert.equal(petalReadout(petal, 860).bar?.name, 'descent');
});
