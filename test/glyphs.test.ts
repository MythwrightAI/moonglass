import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GLYPH_NAMES, glyphDrawing, PATHS } from '../src/preact/glyphpaths.ts';

// The points a path passes through, absolute, for the commands the kit's drawings use (an arc's end, not its bulge).
function points(d: string): [number, number][] {
  const tokens = d.match(/[A-Za-z]|-?(?:\d*\.\d+|\d+\.?)/g) ?? [];
  const seen: [number, number][] = [];
  let x = 0, y = 0, start: [number, number] = [0, 0], cmd = '', i = 0;
  const num = () => Number(tokens[i++]);
  while (i < tokens.length) {
    const token = tokens[i] as string;
    if (/[A-Za-z]/.test(token)) { cmd = token; i++; }
    const rel = cmd === cmd.toLowerCase();
    const at = (nx: number, ny: number) => { x = rel ? x + nx : nx; y = rel ? y + ny : ny; seen.push([x, y]); };
    switch (cmd.toUpperCase()) {
      case 'Z': x = start[0]; y = start[1]; break;
      case 'M': at(num(), num()); start = [x, y]; cmd = rel ? 'l' : 'L'; break;
      case 'L': case 'T': at(num(), num()); break;
      case 'H': { const n = num(); x = rel ? x + n : n; seen.push([x, y]); break; }
      case 'V': { const n = num(); y = rel ? y + n : n; seen.push([x, y]); break; }
      case 'C': num(); num(); num(); num(); at(num(), num()); break;
      case 'S': case 'Q': num(); num(); at(num(), num()); break;
      case 'A': num(); num(); num(); num(); num(); at(num(), num()); break;
      default: throw new Error(`a command the test does not read: ${cmd}`);
    }
  }
  return seen;
}

test('the glyphs the client asked for are in the set: a paper clip, a way back, what is done to a thing and the kinds of things', () => {
  const asked = ['clip', 'chevron-left', 'move', 'out', 'chat', 'cross', 'archive', 'bars', 'lock', 'shield', 'clock', 'stop',
    'envelope', 'door', 'path', 'pipeline', 'activity', 'api', 'package', 'secret', 'layers', 'branch', 'repo', 'record',
    'library', 'robot', 'person', 'key', 'home', 'folder', 'plug', 'eye', 'bolt', 'globe', 'graph', 'design', 'metrics',
    'analytics', 'blueprint', 'diamond', 'type', 'news', 'council', 'mockup', 'sync', 'pause-circle', 'code', 'thread', 'smile', 'bookmark'];
  for (const name of asked) assert.ok(GLYPH_NAMES.includes(name), `${name} is a glyph`);
  assert.equal(new Set(GLYPH_NAMES).size, GLYPH_NAMES.length);
});

test('every glyph is drawn inside its grid of twenty-four, and a name the set has not is drawn as a dot', () => {
  for (const name of GLYPH_NAMES) {
    const { d, solid } = glyphDrawing(name);
    assert.ok(d || solid, `${name} draws something`);
    for (const part of [d, solid ?? '']) {
      for (const [x, y] of points(part)) assert.ok(x >= 0 && x <= 24 && y >= 0 && y <= 24, `${name} stays in its grid (${x}, ${y})`);
    }
  }
  assert.deepEqual(glyphDrawing('no-such-glyph'), { d: PATHS.dot });
  assert.deepEqual(glyphDrawing('toString'), { d: PATHS.dot });
});

test('a ring or a diamond with a part filled says that part, a mark filled whole has no strokes, and the way back is a chevron', () => {
  assert.ok(glyphDrawing('design').solid && glyphDrawing('blueprint').solid);
  assert.equal(glyphDrawing('news').d, '');
  assert.ok(glyphDrawing('council').solid);
  assert.equal(glyphDrawing('chevron-left').solid, undefined);
  assert.deepEqual(points(glyphDrawing('chevron-left').d), [[15, 5.4], [8.4, 12], [15, 18.6]]);
});

test('a panel is folded by a double chevron either way, each the other turned round', () => {
  const left = points(glyphDrawing('fold-left').d), right = points(glyphDrawing('fold-right').d);
  assert.equal(left.length, 6, 'two chevrons of three points');
  const turned = right.map(([x, y]) => [24 - x, y].join()).sort();
  assert.deepEqual(left.map((one) => one.join()).sort(), turned);
  assert.ok(left[1]![0] < left[0]![0] && right[1]![0] > right[0]![0], 'each points the way it is named');
});

test('the pin is slanted: its point at the lower left, its head at the upper right', () => {
  const drawn = points(glyphDrawing('pin').d);
  const [from, to] = drawn.slice(-2) as [[number, number], [number, number]];
  assert.ok(Math.abs(Math.abs(to[0] - from[0]) - Math.abs(to[1] - from[1])) < 0.11, 'its needle at forty-five degrees');
  assert.ok(to[0] < from[0] && to[1] > from[1], 'going down to the left');
  assert.ok(Math.max(...drawn.map(([x]) => x)) > 17 && Math.min(...drawn.map(([, y]) => y)) < 7, 'its head at the upper right');
});

test('the pin and the folds are the classic client’s own drawings, on a grid of sixteen, at one and a half times', () => {
  const classic = { pin: 'M9.6 2.4l4 4-1.2.5-2.2 2.2-.3 2.5-5.5-5.5 2.5-.3 2.2-2.2zM7.1 8.9L2.8 13.2', 'fold-right': 'M8 4l4 4-4 4M4 4l4 4-4 4' };
  const sorted = (all: [number, number][]) => all.map(([x, y]) => [x.toFixed(2), y.toFixed(2)].join()).sort();
  for (const [name, d] of Object.entries(classic)) {
    assert.deepEqual(sorted(points(glyphDrawing(name).d)), sorted(points(d).map(([x, y]) => [x * 1.5, y * 1.5])), name);
  }
});
