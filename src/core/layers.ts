// What a design canvas's layers and inspector decide, pure (road step 10, as Mythwright's Design page has them): the
// layers as a tree of plain values read in order for the keys, and what a field of the inspector writes when it is
// left or Enter is pressed in it.

/** A line of the layers: a frame or a node, its own id (the app's), its name, the faint words after it, and what is in it. */
export interface LayerNode {
  id: string;
  name: string;
  /** Faint words after the name: a component's name, a breakpoint. */
  faint?: string;
  children?: readonly LayerNode[];
}

/** Every line of the layers in the order it is drawn, each with how deep it is. */
export function layersInOrder(nodes: readonly LayerNode[], depth = 0): { id: string; depth: number }[] {
  return nodes.flatMap((node) => [{ id: node.id, depth }, ...layersInOrder(node.children ?? [], depth + 1)]);
}

/** The line a key goes to from `at` along `order`: ↑ and ↓ a line, Home and End the first and last; null for any other key. */
export function layerStep(order: readonly string[], at: string | null, key: string): string | null {
  if (!order.length) return null;
  const here = at === null ? -1 : order.indexOf(at);
  switch (key) {
    case 'ArrowDown':
      return order[Math.min(order.length - 1, here + 1)]!;
    case 'ArrowUp':
      return order[Math.max(0, here < 0 ? 0 : here - 1)]!;
    case 'Home':
      return order[0]!;
    case 'End':
      return order.at(-1)!;
    default:
      return null;
  }
}

/** The same of a text of many lines: kept as it was written, its lines and the room before them, but for what is empty at its end. */
export function linesWrite(said: string, shown: string): string | null {
  const kept = (words: string) => words.replace(/\r\n?/g, '\n').trimEnd();
  return kept(said) === kept(shown) ? null : kept(said);
}

/** What a field left with `said` in it writes: nothing where it says what it said before, else the words trimmed (empty takes it away). */
export function fieldWrites(said: string, shown: string): string | null {
  const trimmed = said.trim();
  return trimmed === shown.trim() ? null : trimmed;
}
