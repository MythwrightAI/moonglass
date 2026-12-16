// A page's tabs block's row (gap 309, as Mythwright's card 1529 has it): pure. Its tabs' names, one renamed, added, moved or
// removed where it stands, and the keys along the row. What each change does to the page is the app's; this says what
// it is called and which tab is open after it; where a tab carried along the row lands is the drag primitive's (`dropIndex`).

/** What a new tab is called until it is called something. */
export const NEW_TAB = 'New tab';

/**
 * A tab's name as it is kept: on one line, and told apart from the block's other tabs (`others`) by a number where one
 * is called so already, since the tab open is known by its name. Empty where nothing but spaces was typed.
 */
export function tabName(typed: string, others: readonly string[]): string {
  const name = typed.replace(/\s+/g, ' ').trim();
  if (!name || !others.includes(name)) return name;
  let nth = 2;
  while (others.includes(`${name} ${nth}`)) nth += 1;
  return `${name} ${nth}`;
}

/** Where a key moves along a row of `count` tabs from `at`: the arrows round the ends, Home and End; null for any other. */
export function tabStep(key: string, at: number, count: number): number | null {
  if (count <= 0) return null;
  if (key === 'ArrowRight') return (at + 1) % count;
  if (key === 'ArrowLeft') return (at - 1 + count) % count;
  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  return null;
}

/** Which tab is open after the tab `from` is moved to `to`: the same tab, wherever it now stands. */
export function openAfterMove(open: number, from: number, to: number): number {
  if (open === from) return to;
  if (from < open && to >= open) return open - 1;
  if (from > open && to <= open) return open + 1;
  return open;
}

/** Which tab is open after the tab `gone` is removed from `count`: the same where it stays, else the one in its place. */
export function openAfterRemove(open: number, gone: number, count: number): number {
  const left = count - 1;
  if (left <= 0) return 0;
  if (open > gone) return open - 1;
  return Math.min(open, left - 1);
}
