// A list of many choices (moonglass-89, for Mythwright's decide blocks and ArgoFab's interview, the owner 2026-12-14):
// choices in groups the app (or an agent) names, each group under its heading and folded past a few, a find box above
// them past a count the app gives, and the keys as Mythwright's decide grid has them. Pure: how they are laid out,
// narrowed, folded, numbered and walked, and what a press makes of the choice.

/** One choice: its id, its words, the group it stands in (none: among those of no group) and whether it may be pressed. */
export interface ListedChoice {
  id: string;
  name: string;
  group?: string;
  disabled?: boolean;
  /** Why it may not be pressed, in its tip. */
  why?: string;
}

/** A group as it is shown: its heading (none for the choices of no group), what shows of it, and how many are folded. */
export interface ChoiceGroup {
  name: string | null;
  shown: ListedChoice[];
  /** All of the group's choices (found, while words are typed). */
  count: number;
  /** How many are folded past the first few; 0 where it is open. */
  hidden: number;
}

/** The columns a list of `count` choices is laid in, as Mythwright's decide grid: none (a row) up to four, two up to eight, three past. */
export function choiceColumns(count: number): number | null {
  if (count <= 4) return null;
  return count <= 8 ? 2 : 3;
}

/** The choices whose words or group have every word typed, in the order given; all of them where nothing is typed. */
export function choicesFound(choices: readonly ListedChoice[], typed: string): ListedChoice[] {
  const words = typed.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [...choices];
  return choices.filter((one) => {
    const said = `${one.name} ${one.group ?? ''}`.toLowerCase();
    return words.every((word) => said.includes(word));
  });
}

/**
 * The choices laid in their groups, each group where its first choice stands, those of no group together where the
 * first of them stands. A group of more than `foldPast` shows its first `foldPast` unless it is `open`; nothing is
 * folded while words are typed, and a group with nothing found is left out.
 */
export function choicesLaid(choices: readonly ListedChoice[], { typed = '', open = [], foldPast = 6 }: { typed?: string; open?: readonly string[]; foldPast?: number } = {}): ChoiceGroup[] {
  const found = choicesFound(choices, typed);
  const finding = typed.trim() !== '';
  const order: (string | null)[] = [];
  for (const one of found) if (!order.includes(one.group ?? null)) order.push(one.group ?? null);
  return order.map((name) => {
    const all = found.filter((one) => (one.group ?? null) === name);
    const folds = !finding && name !== null && !open.includes(name) && all.length > foldPast;
    return { name, shown: folds ? all.slice(0, foldPast) : all, count: all.length, hidden: folds ? all.length - foldPast : 0 };
  });
}

/** The key that presses the choice shown `nth` (from 0): 1 to 9, then 0 for the tenth; none past it. */
export function choiceKey(nth: number): string | null {
  if (nth < 9) return String(nth + 1);
  return nth === 9 ? '0' : null;
}

/** The choice shown that a number key presses, from 0; null for any other key. */
export function choiceOfKey(key: string): number | null {
  if (!/^[0-9]$/.test(key)) return null;
  return key === '0' ? 9 : Number(key) - 1;
}

/**
 * Where the keyboard goes among the choices shown, counted along all the groups from 0, from `at`, for a key: ← and →
 * along them; ↑ and ↓ a row up or down in `columns` (into the group above or below, at the same column or its last
 * choice); Home and End the first and the last. In a single row (`columns` null) ↑ and ↓ go as ← and →. It stays at
 * either end; null for any other key.
 */
export function choiceMoved(sizes: readonly number[], columns: number | null, at: number, key: string): number | null {
  const count = sizes.reduce((sum, one) => sum + one, 0);
  if (!count) return null;
  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  const along = key === 'ArrowRight' ? 1 : key === 'ArrowLeft' ? -1 : columns === null && key === 'ArrowDown' ? 1 : columns === null && key === 'ArrowUp' ? -1 : 0;
  if (along) return Math.min(count - 1, Math.max(0, at + along));
  if (key !== 'ArrowDown' && key !== 'ArrowUp') return null;
  const across = columns!;
  // Which group `at` is in, and where in it.
  let group = 0;
  let start = 0;
  while (group < sizes.length && at >= start + sizes[group]!) start += sizes[group++]!;
  if (group >= sizes.length) return count - 1;
  const inside = at - start;
  const size = sizes[group]!;
  const column = inside % across;
  if (key === 'ArrowDown') {
    const lastRow = Math.floor((size - 1) / across);
    if (Math.floor(inside / across) < lastRow) return start + Math.min(inside + across, size - 1);
    let next = group + 1;
    let from = start + size;
    while (next < sizes.length && sizes[next] === 0) next += 1;
    if (next >= sizes.length) return at;
    for (let skipped = group + 1; skipped < next; skipped += 1) from += sizes[skipped]!;
    return from + Math.min(column, sizes[next]! - 1);
  }
  if (inside >= across) return at - across;
  let before = group - 1;
  while (before >= 0 && sizes[before] === 0) before -= 1;
  if (before < 0) return at;
  const begins = sizes.slice(0, before).reduce((sum, one) => sum + one, 0);
  const lastRowStart = Math.floor((sizes[before]! - 1) / across) * across;
  return begins + Math.min(lastRowStart + column, sizes[before]! - 1);
}

/** What is chosen once `id` is pressed: it alone, or of several, it put on or taken off, in the order the choices stand. */
export function choiceToggled(choices: readonly ListedChoice[], chosen: readonly string[], id: string, many: boolean): string[] {
  if (!many) return [id];
  const on = chosen.includes(id);
  return choices.filter((one) => (one.id === id ? !on : chosen.includes(one.id))).map((one) => one.id);
}
