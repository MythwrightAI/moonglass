// The drag primitive (decision 0030), pure: when a press becomes a drag, where a dragged item lands among a list's
// items or across lists, an item moved in a list, and the keys that move one without a pointer. A board's cards, a
// tree's lines and a table's columns are dragged by these; the binding draws the ghost and the drop line.

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** How far the pointer moves, in pixels, before a press becomes a drag (a click stays a click). */
export const DRAG_FROM = 4;

/** Whether a press that went from `from` to `to` has become a drag. */
export function dragging(from: { x: number; y: number }, to: { x: number; y: number }, least = DRAG_FROM): boolean {
  return Math.hypot(to.x - from.x, to.y - from.y) >= least;
}

/**
 * Where an item dropped at `along` (the pointer's y in a column, x in a row) lands among items at `boxes`: before the
 * first whose middle is past the pointer, else at the end. The item being dragged (`self`) is not counted, so dropping
 * it where it was leaves it there.
 */
export function dropIndex(along: number, boxes: readonly Box[], axis: 'y' | 'x' = 'y', self = -1): number {
  let index = 0;
  for (let i = 0; i < boxes.length; i += 1) {
    if (i === self) continue;
    const box = boxes[i]!;
    const middle = axis === 'y' ? box.top + box.height / 2 : box.left + box.width / 2;
    if (along < middle) return index;
    index += 1;
  }
  return index;
}

/** The list a point is over, among `lists` (their boxes, by id); null where it is over none. */
export function listAt(point: { x: number; y: number }, lists: readonly { id: string; box: Box }[]): string | null {
  const over = lists.find(({ box }) => point.x >= box.left && point.x < box.left + box.width && point.y >= box.top && point.y < box.top + box.height);
  return over?.id ?? null;
}

/** A list with the item at `from` moved to stand at `to` (an index among the others). */
export function moveItem<T>(list: readonly T[], from: number, to: number): T[] {
  if (from < 0 || from >= list.length) return [...list];
  const rest = list.filter((_, i) => i !== from);
  const at = Math.max(0, Math.min(rest.length, to));
  return [...rest.slice(0, at), list[from]!, ...rest.slice(at)];
}

/**
 * How fast a list scrolls while something is carried near the top or the foot of what is in `sight` of it, in pixels a
 * second (up is negative): 0 away from its edges, faster the further past them, never over 2,400.
 */
export function dragPace(along: number, sight: { top: number; bottom: number }): number {
  const edge = Math.min(24, (sight.bottom - sight.top) / 3);
  const over = sight.top + edge - along;
  const under = along - (sight.bottom - edge);
  const past = Math.max(over, under);
  return past <= 0 ? 0 : Math.min(2400, 60 + past * 20) * (under > over ? 1 : -1);
}

/** Where Alt and an arrow move an item at `index` of `count` along its list: one up or down, null at an end. */
export function reorderKey(index: number, count: number, key: string): number | null {
  if (key === 'ArrowUp' && index > 0) return index - 1;
  if (key === 'ArrowDown' && index < count - 1) return index + 1;
  return null;
}
