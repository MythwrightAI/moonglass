// A table source read from somewhere slow a page at a time (decision 0034), pure but for the fetch it is given: the
// table reads the rows in sight as ever (`read`), and what is not here yet is asked for a page at a time, shown as
// loading meanwhile and drawn when it comes (the source tells the table, `listen`). Only so many pages are kept, those
// read longest ago let go first, so a source of millions of rows costs what a few thousand do. A page that could not be
// had is said in its rows, and asked again when they are read after a while.
//
//   const ledger = pagedSource({ fields, count: () => 1_000_000, fetch: (from, to) => api.rows(from, to) });
//   <TableView source={ledger} label="Ledger" />

import type { View } from './views.ts';
import type { Field, Row, TableSource } from './windowed.ts';
import type { ViewTaker } from './pagedview.ts';
import { pagedView } from './pagedview.ts';

export interface PagedAsk {
  fields: Field[];
  /** How many rows there are. */
  count(): number;
  /** The rows from `from` up to but not including `to`; refused with an error whose message is said in its rows. */
  fetch(from: number, to: number): Promise<Row[]>;
  /** Rows a page: 100 where none is said. */
  page?: number;
  /** Pages kept: 60 where none is said. */
  keep?: number;
  /** Milliseconds before a page that could not be had is asked for again: 2,000 where none is said. */
  retryAfter?: number;
  /** The clock, in milliseconds (a check gives its own). */
  now?: () => number;
  /** Runs `run` after `ms`: how a page that failed is read again by itself (a check gives its own). */
  later?: (ms: number, run: () => void) => void;
  /** How it stands until it is known how many rows there are, and what Try again asks (moonglass-214). */
  stands?: TableSource['stands'];
  again?: TableSource['again'];
  change?: TableSource['change'];
  add?: TableSource['add'];
  /**
   * Where the server shows a view itself (decision 0064): its rows and bands for a view's filter, sorts, group and
   * words, counted and fetched a page at a time. Given, a table's views read through it and never load the rows.
   */
  view?: ViewTaker;
}

/** The pages rows `from` to `to` (not including `to`) lie on. */
export function pagesOf(from: number, to: number, page: number): number[] {
  if (to <= from) return [];
  const out: number[] = [];
  for (let p = Math.floor(from / page); p <= Math.floor((to - 1) / page); p += 1) out.push(p);
  return out;
}

/** The pages kept, those read longest ago let go first once there are more than `keep`. */
export class PageCache<T = Row> {
  private pages = new Map<number, T[]>();
  readonly keep: number;
  constructor(keep: number) {
    this.keep = keep;
  }

  get(page: number): T[] | undefined {
    const rows = this.pages.get(page);
    if (rows) {
      // Read now: the last to be let go.
      this.pages.delete(page);
      this.pages.set(page, rows);
    }
    return rows;
  }

  put(page: number, rows: T[]): void {
    this.pages.delete(page);
    this.pages.set(page, rows);
    while (this.pages.size > this.keep) this.pages.delete(this.pages.keys().next().value!);
  }

  has(page: number): boolean {
    return this.pages.has(page);
  }

  get size(): number {
    return this.pages.size;
  }

  clear(): void {
    this.pages.clear();
  }
}

export interface PagedSource extends TableSource {
  loading(index: number): boolean;
  failed(index: number): string | null;
  /** Lets every page go and reads what is in sight again (the rows changed where they are kept). */
  refresh(): void;
  /** Settles once no page is being fetched: for a check. */
  settled(): Promise<void>;
}

/** What a pager is asked: how many things there are, and those from `from` up to `to`, a page at a time. */
export interface PagerAsk<T> {
  count(): number;
  fetch(from: number, to: number): Promise<T[]>;
  page?: number;
  keep?: number;
  retryAfter?: number;
  now?: () => number;
  later?: (ms: number, run: () => void) => void;
}

/** Things read a page at a time, of any kind: rows for `pagedSource`, a view's rows and bands for `pagedView`. */
export interface Pager<T> {
  /** The thing at `index` where its page is here; its page is asked for where not. */
  get(index: number, low?: number, high?: number): T | undefined;
  loading(index: number): boolean;
  failed(index: number): string | null;
  listen(heard: () => void): () => void;
  /** Tells whoever listens, as when something read for it came. */
  tell(): void;
  refresh(): void;
  settled(): Promise<void>;
}

export function pager<T>(ask: PagerAsk<T>): Pager<T> & { retry(): void } {
  const page = Math.max(1, ask.page ?? 100);
  const cache = new PageCache<T>(Math.max(2, ask.keep ?? 60));
  const now = ask.now ?? (() => Date.now());
  const retryAfter = ask.retryAfter ?? 2000;
  const later = ask.later ?? ((ms: number, run: () => void) => void setTimeout(run, ms));
  const fetching = new Map<number, Promise<void>>();
  const failures = new Map<number, { why: string; at: number }>();
  const heard = new Set<() => void>();
  let round = 0;
  const tell = () => heard.forEach((one) => one());

  // Partial blocks have separate cache entries. Remember the last block containing
  // each row so metadata reads never start a wider request.
  const parts = new Map<number, { from: number; to: number }>();
  const partAt = (index: number) => {
    for (const [id, part] of parts) if (index >= part.from && index < part.to && (cache.has(id) || fetching.has(id) || failures.has(id))) return id;
    return Math.floor(index / page);
  };
  let serial = 0;
  const want = (p: number, from: number, to: number) => {
    if (cache.has(p) || fetching.has(p)) return;
    const failed = failures.get(p);
    if (failed && now() - failed.at < retryAfter) return;

    if (to <= from) return;
    const asked = round;
    const job = ask
      .fetch(from, to)
      .then(
        (rows) => {
          if (asked !== round) return;
          failures.delete(p);
          cache.put(p, rows.slice(0, to - from));
        },
        (error: unknown) => {
          if (asked !== round) return;
          failures.set(p, { why: (error as Error)?.message || String(error) || 'The rows could not be had.', at: now() });
          // The table is told again once it may ask again, so rows in sight are fetched without a scroll.
          later(retryAfter, () => asked === round && tell());
        },
      )
      .finally(() => {
        if (fetching.get(p) === job) fetching.delete(p);
        if (asked === round) tell();
      });
    fetching.set(p, job);
  };

  return {
    retry() {
      failures.clear();
      tell();
    },
    get(index, low = 0, high = Infinity) {
      let p = partAt(index);
      const kept = cache.get(p);
      if (kept) return kept[index - (parts.get(p)?.from ?? p * page)];
      if (p < 0) {
        const part = parts.get(p)!;
        if (part.from >= low && part.to <= high) {
          want(p, part.from, part.to);
          return undefined;
        }
      }
      p = Math.floor(index / page);
      const end = Math.min(ask.count(), (p+1)*page);
      const from = Math.max(low, p * page);
      const to = Math.min(high, end);
      if (from !== p * page || to !== end) {
        for (const id of parts.keys()) if (!cache.has(id) && !fetching.has(id) && !failures.has(id)) parts.delete(id);
        p = --serial;
        parts.set(p, { from, to });
      }
      want(p, from, to);
      return undefined;
    },
    loading: (index) => !cache.has(partAt(index)) && !failures.has(partAt(index)),
    failed: (index) => (cache.has(partAt(index)) ? null : (failures.get(partAt(index))?.why ?? null)),
    listen(one) {
      heard.add(one);
      return () => void heard.delete(one);
    },
    tell,
    refresh() {
      round += 1;
      parts.clear();
      cache.clear();
      fetching.clear();
      failures.clear();
      tell();
    },
    async settled() {
      while (fetching.size) await Promise.allSettled([...fetching.values()]);
    },
  };
}

export function pagedSource(ask: PagedAsk): PagedSource {
  const rows = pager<Row>(ask);
  return {
    fields: ask.fields,
    count: () => ask.count(),
    read(from, to) {
      const end = Math.min(to, ask.count());
      const out: Row[] = [];
      for (let i = from; i < end; i += 1) out.push(rows.get(i) ?? {});
      return out;
    },
    readWithin: (from,to,low,high) => Array.from({length:to-from}, (_,i) => rows.get(from+i,low,high) ?? {}),
    retryRows: rows.retry,
    loading: rows.loading,
    failed: rows.failed,
    listen: rows.listen,
    refresh: rows.refresh,
    settled: rows.settled,
    stands: ask.stands,
    again: ask.again,
    change: ask.change,
    add: ask.add,
    ...(ask.view ? { viewed: (view: View, words = '') => pagedView({ ...ask, ...ask.view!, fields: ask.fields, view, words, total: ask.count, base: ask.change }) } : {}),
  };
}
