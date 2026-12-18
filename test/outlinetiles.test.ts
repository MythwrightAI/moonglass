import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pictureOf, tileDrop, tileStep } from '../src/core/outlinetiles.ts';
import type { OutlineNode } from '../src/core/outline.ts';
import { linesOf } from '../src/core/tree.ts';

// Media: five pictures three across, then a file in the same group; then Files.
const picture = (id: string): OutlineNode => ({ id, name: `${id}.png`, picture: `data:image/png;base64,${id}` });
const nodes: OutlineNode[] = [
  { id: 'media', name: 'Media', line: 'section', children: [...['a', 'b', 'c', 'd', 'e'].map(picture), { id: 'notes', name: 'notes.txt' }] },
  { id: 'files', name: 'Files', line: 'section', children: [{ id: 'prices', name: 'prices.csv' }] },
];
const lines = linesOf(nodes, new Set(['media', 'files']));
const tiled = (node: OutlineNode) => pictureOf(node) !== null;
const from = (at: string, key: string) => tileStep(lines, tiled, at, key, 3);

test('a thing with a picture the page may load is a tile; one without, or with an address it may not, is a line', () => {
  assert.equal(pictureOf({ id: 'a', name: 'A', picture: 'blob:1' }), 'blob:1');
  assert.equal(pictureOf({ id: 'a', name: 'A' }), null);
  assert.equal(pictureOf({ id: 'a', name: 'A', picture: null }), null);
  assert.equal(pictureOf({ id: 'a', name: 'A', picture: 'javascript:alert(1)' }), null);
  assert.equal(pictureOf({ id: 'a', name: 'A', picture: 'data:image/png;base64,x', children: [{ id: 'b', name: 'B' }] }), null, 'what holds others is their head');
});

test('← and → go from picture to picture, and end with the pictures', () => {
  assert.equal(from('a', 'ArrowRight'), 'b');
  assert.equal(from('c', 'ArrowRight'), 'd');
  assert.equal(from('d', 'ArrowLeft'), 'c');
  assert.equal(from('e', 'ArrowRight'), null);
  assert.equal(from('a', 'ArrowLeft'), undefined, "the tree's own: to the group's head");
});

test('↑ and ↓ go a row of pictures at a time, and on to the lines over and under them', () => {
  assert.equal(from('a', 'ArrowDown'), 'd');
  assert.equal(from('c', 'ArrowDown'), 'e', 'the last row is shorter');
  assert.equal(from('d', 'ArrowDown'), 'notes');
  assert.equal(from('e', 'ArrowUp'), 'b');
  assert.equal(from('b', 'ArrowUp'), 'media');
  assert.equal(from('notes', 'ArrowUp'), 'd', "the last row's first");
  assert.equal(from('media', 'ArrowDown'), undefined, "the tree's own: to the first picture");
  assert.equal(from('prices', 'ArrowUp'), undefined);
  assert.equal(from('a', 'Home'), undefined);
});

test('pictures with no line between them are laid side by side, whoever holds them, and gone along so', () => {
  const two: OutlineNode[] = [{ id: 'one', name: 'One', children: [picture('a'), picture('b')] }, picture('c'), picture('d')];
  const shown = linesOf(two, new Set(['one']));
  const step = (at: string, key: string) => tileStep(shown, tiled, at, key, 3);
  assert.equal(step('b', 'ArrowRight'), 'c');
  assert.equal(step('a', 'ArrowDown'), 'd');
  assert.equal(step('d', 'ArrowUp'), 'a');
});

test('a picture carried lands before or after another, never inside one', () => {
  assert.deepEqual(tileDrop('b', { left: 100, width: 100 }, 130), { line: 'b', where: 'before' });
  assert.deepEqual(tileDrop('b', { left: 100, width: 100 }, 160), { line: 'b', where: 'after' });
});

test('as many pictures stand across as have room, each whole, and a line has the whole width', () => {
  const css = readFileSync(new URL('../src/styles/outlinegroups.css', import.meta.url), 'utf8');
  assert.match(css, /\.mg-outline-tree\[data-tiles\] \{[^}]*grid-template-columns: repeat\(auto-fill, minmax\(min\(100%, var\(--mg-outline-tile, 100px\)\), 1fr\)\);/);
  assert.match(css, /\.mg-outline-tree\[data-tiles\] > :not\(\.mg-outline-tile\) \{[^}]*grid-column: 1 \/ -1;/);
});
