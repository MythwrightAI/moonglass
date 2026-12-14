// A value shown raw or as a tree (decision 0086), and two values' differences as one tree, their rules pure. Each
// object and list is a branch with its count, each other value a leaf with its key and what it says; the first two
// levels open, what a person folds or opens kept as the paths turned from how they start. The lines drawn are the
// open tree flattened, so a large value is windowed a row at a time. A search finds lines by key or value and opens
// the branches over them. A value is the app's (JSON read); nothing here fetches one.

/** What a leaf's value is, for its colour. */
export type LeafType = 'string' | 'number' | 'boolean' | 'null' | 'other';

/** How a line of a difference stands: the same, there only after (`added`), only before (`removed`), or `changed`. */
export type Change = 'same' | 'added' | 'removed' | 'changed';

/** A line of the tree: a branch (an object or a list) with its count, or a leaf with what its value says. */
export type ValueLine =
  | { kind: 'branch'; key: string; path: string; depth: number; list: boolean; count: number; open: boolean; change?: Change }
  | { kind: 'leaf'; key: string; path: string; depth: number; says: string; whole: string; type: LeafType; change?: Change; was?: { says: string; type: LeafType } };

/** How long a value's words are on its line before they are cut: its whole is in its tip and in Copy. */
export const SAYS_AT_MOST = 400;

/** How deep the lines open at first go: the top's entries and theirs. */
export const OPEN_TO = 2;

/** Whether a value has a tree: an object or a list with something in it. */
export function hasTree(value: unknown): boolean {
  return typeof value === 'object' && value !== null && Object.keys(value).length > 0;
}

/** A path's next step, by a key that may hold anything, written so no two keys come to one path. */
export const pathOf = (parent: string, key: string): string => `${parent}/${encodeURIComponent(key)}`;

/** What a value that is no object or list says on its line, and whole: a string in its quotes. */
export function leafOf(value: unknown): { says: string; whole: string; type: LeafType } {
  if (typeof value === 'string') {
    const written = JSON.stringify(value);
    return { says: written.length > SAYS_AT_MOST ? `${written.slice(0, SAYS_AT_MOST)}…` : written, whole: value, type: 'string' };
  }
  if (value === null) return { says: 'null', whole: 'null', type: 'null' };
  if (typeof value === 'number' || typeof value === 'boolean') return { says: String(value), whole: String(value), type: typeof value as 'number' | 'boolean' };
  const written = JSON.stringify(value) ?? String(value);
  return { says: written, whole: written, type: 'other' };
}

/** A branch's count as written after its key: a list's in square brackets, an object's in braces. */
export const countSays = (line: { list: boolean; count: number }): string => (line.list ? `[${line.count}]` : `{${line.count}}`);

/** Whether a branch at `depth` is open: as it starts (the first `openTo` levels), unless a person turned it. */
export const isOpen = (path: string, depth: number, turned: ReadonlySet<string>, openTo = OPEN_TO): boolean => depth <= openTo !== turned.has(path);

/** The paths turned once `path` is pressed: turned from how it starts, or back to it. */
export function turnedWith(turned: ReadonlySet<string>, path: string): Set<string> {
  const next = new Set(turned);
  if (!next.delete(path)) next.add(path);
  return next;
}

/** The paths of every branch over `path`, nearest last: `/a`, `/a/b` for `/a/b/c`. */
export function pathsOver(path: string): string[] {
  const steps = path.split('/').slice(1);
  return steps.slice(0, -1).map((_, at) => `/${steps.slice(0, at + 1).join('/')}`);
}

const isBranch = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

/**
 * The lines of `value` as drawn: each branch open as it starts unless turned, or open because a line under it is
 * `shownOpen` (a search's finds), its entries under it a level in.
 */
export function valueLines(value: unknown, turned: ReadonlySet<string>, shownOpen: ReadonlySet<string> = new Set(), openTo = OPEN_TO): ValueLine[] {
  const out: ValueLine[] = [];
  const walk = (one: unknown, parent: string, depth: number) => {
    for (const [key, inner] of Object.entries(one as Record<string, unknown>)) {
      const path = pathOf(parent, key);
      if (isBranch(inner)) {
        const count = Object.keys(inner).length;
        const open = count > 0 && (shownOpen.has(path) || isOpen(path, depth, turned, openTo));
        out.push({ kind: 'branch', key, path, depth, list: Array.isArray(inner), count, open });
        if (open) walk(inner, path, depth + 1);
      } else out.push({ kind: 'leaf', key, path, depth, ...leafOf(inner) });
    }
  };
  if (isBranch(value)) walk(value, '', 1);
  return out;
}

/** The paths of every line of `value` whose key or words hold `words` (case ignored), in order. */
export function valueFound(value: unknown, words: string): string[] {
  const needle = words.trim().toLowerCase();
  if (!needle || !isBranch(value)) return [];
  const out: string[] = [];
  const walk = (one: Record<string, unknown>, parent: string) => {
    for (const [key, inner] of Object.entries(one)) {
      const path = pathOf(parent, key);
      const said = isBranch(inner) ? '' : leafOf(inner).whole;
      if (key.toLowerCase().includes(needle) || said.toLowerCase().includes(needle)) out.push(path);
      if (isBranch(inner)) walk(inner, path);
    }
  };
  walk(value, '');
  return out;
}

/** The branches to show open so every one of `found` is drawn. */
export function openFor(found: readonly string[]): Set<string> {
  const out = new Set<string>();
  for (const path of found) for (const over of pathsOver(path)) out.add(over);
  return out;
}

/** What Copy gives: the value's JSON as a person reads it; a string as it is. */
export function copyOf(value: unknown): string {
  if (typeof value === 'string') return value;
  return JSON.stringify(value, null, 2) ?? String(value);
}

/** The value written raw: its JSON, two spaces in, a line a line. */
export function rawLines(value: unknown): string[] {
  return copyOf(value).split('\n');
}

/** The line the keys go to along the tree from `at` (a place among the lines drawn), or null where it stays. */
export function treeStep(lines: readonly ValueLine[], at: number | null, key: string): { to: number; turn?: string } | null {
  if (!lines.length) return null;
  if (key === 'Home') return { to: 0 };
  if (key === 'End') return { to: lines.length - 1 };
  if (at === null) return key === 'ArrowDown' || key === 'j' ? { to: 0 } : key === 'ArrowUp' || key === 'k' ? { to: lines.length - 1 } : null;
  const line = lines[at]!;
  if (key === 'ArrowDown' || key === 'j') return at < lines.length - 1 ? { to: at + 1 } : null;
  if (key === 'ArrowUp' || key === 'k') return at > 0 ? { to: at - 1 } : null;
  if (key === 'ArrowRight' || key === 'l') {
    if (line.kind !== 'branch' || line.count === 0) return null;
    return line.open ? { to: at + 1 } : { to: at, turn: line.path };
  }
  if (key === 'ArrowLeft' || key === 'h') {
    if (line.kind === 'branch' && line.open) return { to: at, turn: line.path };
    for (let k = at - 1; k >= 0; k -= 1) if (lines[k]!.depth < line.depth) return { to: k };
    return null;
  }
  return null;
}

/** A difference of two values: a tree of what each key came to, before and after. */
export interface DiffNode {
  key: string;
  path: string;
  change: Change;
  /** Its entries, where either side is a branch of the same kind. */
  entries?: DiffNode[];
  list?: boolean;
  before?: unknown;
  after?: unknown;
}

const kindOf = (value: unknown) => (Array.isArray(value) ? 'list' : isBranch(value) ? 'object' : 'leaf');

/** Two values compared key by key: a list by its places, an object by its keys in the order they come (after's first). */
export function valueDiff(before: unknown, after: unknown, key = '', path = ''): DiffNode {
  const kind = kindOf(after);
  if (kind !== 'leaf' && kind === kindOf(before)) {
    const was = before as Record<string, unknown>;
    const now = after as Record<string, unknown>;
    const keys = [...Object.keys(now), ...Object.keys(was).filter((one) => !(one in now))];
    if (kind === 'list') keys.sort((a, b) => Number(a) - Number(b));
    const entries = keys.map((one) => {
      const inner = pathOf(path, one);
      if (!(one in was)) return { ...valueDiff(undefined, now[one], one, inner), change: 'added' as const, after: now[one] };
      if (!(one in now)) return { ...valueDiff(was[one], undefined, one, inner), change: 'removed' as const, before: was[one] };
      return valueDiff(was[one], now[one], one, inner);
    });
    return { key, path, change: entries.some((one) => one.change !== 'same') ? 'changed' : 'same', entries, list: kind === 'list', before, after };
  }
  if (before === undefined) return { key, path, change: 'added', after, ...(kind !== 'leaf' ? { entries: Object.entries(after as Record<string, unknown>).map(([one, inner]) => valueDiff(undefined, inner, one, pathOf(path, one))).map((one) => ({ ...one, change: 'added' as const })), list: kind === 'list' } : {}) };
  if (after === undefined) return { key, path, change: 'removed', before, ...(kindOf(before) !== 'leaf' ? { entries: Object.entries(before as Record<string, unknown>).map(([one, inner]) => valueDiff(inner, undefined, one, pathOf(path, one))).map((one) => ({ ...one, change: 'removed' as const })), list: Array.isArray(before) } : {}) };
  return { key, path, change: JSON.stringify(before) === JSON.stringify(after) ? 'same' : 'changed', before, after };
}

/** How many lines of a difference are added, removed and changed, counting leaves (a branch added or removed counts once). */
export function diffCounts(node: DiffNode): { added: number; removed: number; changed: number } {
  const out = { added: 0, removed: 0, changed: 0 };
  const walk = (one: DiffNode) => {
    if (one.change === 'same') return;
    if (one.entries && one.change === 'changed') return one.entries.forEach(walk);
    out[one.change] += 1;
  };
  (node.entries ?? [node]).forEach(walk);
  return out;
}

/**
 * The lines of a difference as drawn: a branch with a change in it open, one the same folded (unless turned); a leaf
 * changed says what it was beside what it is.
 */
export function diffLines(root: DiffNode, turned: ReadonlySet<string>): ValueLine[] {
  const out: ValueLine[] = [];
  const walk = (entries: readonly DiffNode[], depth: number) => {
    for (const one of entries) {
      const shown = one.change === 'removed' ? one.before : one.after;
      if (one.entries) {
        const startsOpen = one.change === 'changed';
        const open = one.entries.length > 0 && startsOpen !== turned.has(one.path);
        out.push({ kind: 'branch', key: one.key, path: one.path, depth, list: one.list ?? false, count: one.entries.length, open, change: one.change });
        if (open) walk(one.entries, depth + 1);
      } else {
        const now = leafOf(shown);
        out.push({ kind: 'leaf', key: one.key, path: one.path, depth, ...now, change: one.change, ...(one.change === 'changed' ? { was: { says: leafOf(one.before).says, type: leafOf(one.before).type } } : {}) });
      }
    }
  };
  walk(root.entries ?? [], 1);
  return out;
}
