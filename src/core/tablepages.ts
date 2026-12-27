// Display pages are independent of the blocks a source fetches.
import type { TableSource } from './windowed.ts';

export type SizeChoice = number | 'off';
export interface TablePages {
  size?: SizeChoice;
  sizes?: readonly number[];
  most?: number;
  onSize?: (size?: SizeChoice) => void;
  onPage?: (current: number, group?: string) => void;
  names?: Partial<typeof pageWords>;
}
export const pageWords = {
  page: 'Page', of: 'of', least: 'at least', next: 'Next page', previous: 'Previous page',
  size: 'Rows per page', usual: 'As usual', off: 'No pages', per: 'per page', other: 'Another number',
  rows: 'rows', through: 'to', all: 'All rows', elsewhere: 'on other pages', retry: 'Try again',
  missing: 'To turn pages, ask the server for group counts.',
  invalid: (most: number) => `Enter a whole number from 1 to ${most}.`,
};
export type Pages = boolean | TablePages;
export function typedNumber(word: string, last: number) {
  const n = Number(word);
  return /^\d+$/.test(word.trim()) && n > 0 && n <= last && Number.isSafeInteger(n) ? n : null;
}
export function displaySize(choice?: SizeChoice, pages?: Pages) {
  const options = typeof pages === 'object' ? pages : {};
  return typedNumber(String(choice ?? options.size ?? (pages ? 50 : 0)), options.most ?? 200) ?? 0;
}
export function numbered(count: number, size: number, requested: number) {
  const last = Math.max(1, Math.ceil(count / size));
  const current = Math.max(1, Math.min(last, requested));
  const from = (current - 1) * size;
  return { current, last, from, to: Math.min(count, from + size) };
}

export function showing(base: TableSource, size: number, turns: Record<string, number>, folded?: readonly string[]) {
  const count = base.count();
  // A partial group list cannot locate the following rows reliably.
  const hidden = new Set(folded);
  const given = size || folded ? base.groups?.() : undefined;
  const groups = given && (given.some(g => !Number.isSafeInteger(g.count) || g.count < 0)
    || given.reduce((total,g) => total + g.count + 1, 0) !== count) ? null : given;
  const enabled = groups !== null && (!!size || (!!folded && !!groups));
  const headings = new Set<number>();
  let start = 0, length = 0;
  const sections = (groups ?? [{band:'', count}]).map(({band, count}) => {
    const head = length;
    if (groups) {
      headings.add(start++);
      length++;
    }
    const offset = start;
    const first = length;
    const span = numbered(count, enabled && size ? size : count || 1, Object.hasOwn(turns,band) ? turns[band]! : 1);
    const shut = !!groups && hidden.has(band);
    if (shut) span.to = span.from;
    start += count;
    length += span.to - span.from;
    return { band, count, head, first, offset, shut, ...span };
  });
  // Look up both coordinates without walking every group for every cell.
  const before = (index: number, original: boolean) => {
    let low = 0, high = sections.length;
    while (low < high) {
      const mid = (low + high) >>> 1;
      const s = sections[mid]!;
      const end = original ? s.offset + s.count : s.first + s.to - s.from;
      if (index < end) high = mid;
      else low = mid + 1;
    }
    return sections[low];
  };
  const section = (i: number) => before(i,false);
  const absolute = (i: number) => {
    if (!enabled) return i;
    const s = section(i);
    return !s ? count : i < s.first ? s.offset - 1 : s.offset + s.from + i - s.first;
  };
  const locate = (at: number) => before(at,true);
  const local = (at: number) => {
    const s = locate(at);
    if (!s) return -1;
    if (at < s.offset) return s.head;
    const n = at - s.offset;
    return n < s.from || n >= s.to ? -1 : s.first + n - s.from;
  };
  const heads = new Map(groups ? sections.map(s => [s.head,s]) : []);
  const heading = (i: number) => heads.get(i);
  const source: TableSource = !enabled ? base : {
    ...base, count: () => length,
    read(from,to) {
      const rows = [];
      for (let i=from; i<Math.min(length,to);) {
        const s = section(i)!;
        if (i < s.first) { rows.push({}); i++; continue; }
        const a = absolute(i);
        const b = Math.min(a + to-i, s.offset+s.to);
        rows.push(...(base.readWithin?.(a,b,s.offset+s.from,s.offset+s.to) ?? base.read(a,b)));
        i += b-a;
      }
      return rows;
    },
    loading: i => !heading(i) && !!base.loading?.(absolute(i)),
    failed: i => heading(i) ? null : base.failed?.(absolute(i)) ?? null,
    bandOf: i => heading(i) ?? null,
    bandAt: i => {
      const h = heading(i);
      return h ? `${h.band} · ${h.count}` : null;
    },
    numberAt: i => base.numberAt?.(absolute(i)) ?? absolute(i)+1,
    colourAt: i => base.colourAt?.(absolute(i)) ?? null,
    cellColourAt: (i,f) => base.cellColourAt?.(absolute(i),f) ?? null,
    indexInBand: i => base.indexInBand?.(absolute(i)) ?? absolute(i),
    change: base.change && ((i,f,v) => base.change!(absolute(i),f,v)),
  };
  return {
    /** Only the displayed slices, including each group heading. */
    source,
    /** Full number of entries, including headings. */
    count, enabled,
    /** Null when a server cannot locate all groups, undefined for an ungrouped view. */
    groups,
    /** Each slice has a displayed head and first row, and a full-view offset. */
    sections,
    /** Find the slice by displayed index. */
    section,
    /** Find the slice by full-view index. */
    locate,
    /** Displayed index or -1 for a row on a different page. */
    local,
    /** Full-view index for a displayed entry. */
    absolute,
    /** Full-view indices excluded from row selection. */
    headings,
  };
}
