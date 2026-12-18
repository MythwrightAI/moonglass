// Pictures among an outline's lines (moonglass-217), pure: a thing with a picture the page may load is a tile, as many side by
// side as the panel has room for, and one without is a line among them, as Mythwright's Docs shows what is attached to a
// channel. Where the arrows go from one, since tiles stand across as well as down; and where a tile carried lands.

import { loadableImage } from './inline.ts';
import type { OutlineNode } from './outline.ts';
import type { TreeLine } from './tree.ts';

/** The picture a thing is drawn as, an address the page may load; null for one drawn as a line. */
export function pictureOf(node: OutlineNode): string | null {
  return node.children?.length || node.placeholder || (node.line && node.line !== 'thing') ? null : loadableImage(node.picture || null);
}

/** The tiles that line `index` is one of, with no line between them, as they are laid out: their first and last. */
function runOf(lines: readonly TreeLine[], tiled: (node: OutlineNode) => boolean, index: number): [number, number] | null {
  const same = (one: TreeLine | undefined) => Boolean(one && tiled(one.node as OutlineNode));
  if (!same(lines[index])) return null;
  let [first, last] = [index, index];
  while (same(lines[first - 1])) first -= 1;
  while (same(lines[last + 1])) last += 1;
  return [first, last];
}

/**
 * Where an arrow goes among tiles standing `across` side by side: ← and → to the picture beside, ↑ and ↓ a row of them, then on
 * to the line over or under them all; from a line under them, ↑ to the first of their last row. The id gone to; null where the
 * key stops there; undefined where it is the tree's own to answer.
 */
export function tileStep(lines: readonly TreeLine[], tiled: (node: OutlineNode) => boolean, at: string, key: string, across: number): string | null | undefined {
  const index = lines.findIndex((one) => one.node.id === at);
  const idAt = (to: number) => lines[to]?.node.id ?? null;
  const most = Math.max(1, across);
  const lastRow = ([first, last]: [number, number]) => first + Math.floor((last - first) / most) * most;
  const run = runOf(lines, tiled, index);
  if (!run) {
    const over = key === 'ArrowUp' ? runOf(lines, tiled, index - 1) : null;
    return over ? idAt(lastRow(over)) : undefined;
  }
  const [first, last] = run;
  switch (key) {
    case 'ArrowRight':
      return index < last ? idAt(index + 1) : null;
    case 'ArrowLeft':
      return index > first ? idAt(index - 1) : undefined;
    case 'ArrowDown':
      return index >= lastRow(run) ? idAt(last + 1) : idAt(Math.min(last, index + most));
    case 'ArrowUp':
      return index - most >= first ? idAt(index - most) : idAt(first - 1);
    default:
      return undefined;
  }
}

/** Where what is carried over a tile lands: before it over its left half, after it over its right. */
export function tileDrop(line: string, box: { left: number; width: number }, x: number): { line: string; where: 'before' | 'after' } {
  return { line, where: x < box.left + box.width / 2 ? 'before' : 'after' };
}
