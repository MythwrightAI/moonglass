// A view the server shows (decision 0064): a table's filter, sorts, group and words asked of the server, which answers
// how many rows and bands the view comes to and those of a page, so a view of a million rows reads only the pages in
// sight. The same shape as a view kept on the page (`viewedSource`), so a table draws either alike. Pure but for the
// fetches it is given, with its cases (`test/pagedview.test.ts`).

import { cellColourOf, colourOf } from './layouts.ts';
import { pager } from './paged.ts';
import type { Filter, Shown, Sort, View, ViewedSource } from './views.ts';
import { viewedFields } from './views.ts';
import type { Field, Row, TableSource } from './windowed.ts';

/** What the server is asked to do of a view: only what changes which rows there are and their order. */
export interface ViewQuery {
  filter?: Filter;
  sorts?: readonly Sort[];
  group?: string | null;
  words: string;
}

/** A view's entry, as the server answers it: a band's heading with its count, or a row, its place in the source and its number among the rows. */
export type ViewedEntry = { band: string; count: number } | { row: Row; at: number; number: number; indexInBand?: number };

/** How many entries a view comes to (rows and bands), and how many of them are rows. */
export interface ViewedCount {
  groups?: readonly { band: string; count: number }[];
  atLeast?: boolean;
  entries: number;
  rows: number;
}

/** What a source whose server shows views offers. */
export interface ViewTaker {
  locateRow?(query: ViewQuery, key: string): Promise<number | null>;
  countView(query: ViewQuery): Promise<ViewedCount>;
  fetchView(query: ViewQuery, from: number, to: number): Promise<ViewedEntry[]>;
}

/** The server's part of a view: its filter, sorts, group and the words searched; columns and colours stay the page's. */
export function queryOf(view: View, words = ''): ViewQuery {
  const query: ViewQuery = { words: words.trim() };
  if (view.filter && view.filter.rules.length) query.filter = view.filter;
  if (view.sorts && view.sorts.length) query.sorts = view.sorts;
  if (view.group) query.group = view.group;
  return query;
}

/** A query said the same way each time it means the same, to keep what was read for it. */
export function queryKey(query: ViewQuery): string {
  return JSON.stringify([query.words, query.group ?? null, query.sorts ?? [], query.filter ?? null]);
}

export interface PagedViewAsk extends ViewTaker {
  fields: Field[];
  view: View;
  words?: string;
  /** How many rows the source has. */
  total?: () => number;
  /** The source's own change, by its place in the source. */
  base?: TableSource['change'];
  page?: number;
  keep?: number;
  retryAfter?: number;
  now?: () => number;
  later?: (ms: number, run: () => void) => void;
}

export interface PagedView extends ViewedSource {
  loading(index: number): boolean;
  failed(index: number): string | null;
  /** Reads the view again from the server: its count and its pages. */
  refresh(): void;
  /** Settles once its count and every page asked for have come: for a check. */
  settled(): Promise<void>;
  /** The query asked of the server. */
  query: ViewQuery;
}

/** A view the server shows, read a page at a time; its count asked first, loading until it comes. */
export function pagedView(ask: PagedViewAsk): PagedView {
  const query = queryOf(ask.view, ask.words);
  let counted: ViewedCount | null = null;
  let counting: Promise<void> | null = null;
  let refused: string | null = null;
  let refusedAt = 0;
  let round = 0;
  const now = ask.now ?? (() => Date.now());
  const retryAfter = ask.retryAfter ?? 2000;
  const later = ask.later ?? ((ms: number, run: () => void) => void setTimeout(run, ms));
  // Remember headings across page eviction. A server can also give the offset for a jump into an unseen band.
  const starts = new Map([[1, 1]]);
  const entries = pager<ViewedEntry>({
    ...ask,
    count: () => counted?.entries ?? 0,
    async fetch(from, to) {
      const asked = round;
      const page = await ask.fetchView(query, from, to);
      if (query.group && asked === round) {
        page.forEach((one, i) => {
          const index = from + i;
          // A row's place less its data number counts the headings before it.
          if ('band' in one) {
            const after = page[i + 1];
            const before = page[i - 1];
            if (after && 'number' in after) starts.set(index + 2 - after.number, index + 1);
            else if (before && 'number' in before) starts.set(index + 1 - before.number, index + 1);
          } else if (one.indexInBand !== undefined) {
            starts.set(index + 1 - one.number, index - one.indexInBand);
          }
        });
      }
      return page;
    },
  });
  const count = () => {
    // A count refused is asked again only after a while, as a page is (decision 0034).
    if (counted || counting || (refused !== null && now() - refusedAt < retryAfter)) return;
    const asked = round;
    counting = ask
      .countView(query)
      .then(
        (said) => {
          if (asked !== round) return;
          counted = said;
          refused = null;
        },
        (error: unknown) => {
          if (asked !== round) return;
          refused = (error as Error)?.message || String(error) || 'The view could not be had.';
          refusedAt = now();
          later(retryAfter, () => asked === round && entries.tell());
        },
      )
      .finally(() => {
        if (asked !== round) return;
        counting = null;
        entries.tell();
      });
  };
  const at = (index: number): ViewedEntry | undefined => entries.get(index);
  const row = (index: number) => {
    const one = at(index);
    return one && !('band' in one) ? one : undefined;
  };
  return {
    query,
    fields: viewedFields(ask.fields, ask.view),
    count: () => {
      count();
      // Until the count comes, one row says the view is loading (or why it could not be had).
      return counted ? counted.entries : 1;
    },
    groups: () => query.group ? counted?.groups ?? null : undefined,
    atLeast: () => !!counted?.atLeast,
    locateRow: ask.locateRow && (key => ask.locateRow!(query,key)),
    retryRows: entries.retry,
    readWithin(from,to,low,high) {
      return Array.from({length:to-from}, (_,i) => {
        const item = counted && entries.get(from+i,low,high);
        return item && 'row' in item ? item.row : {};
      });
    },
    total: () => ask.total?.() ?? counted?.rows ?? 0,
    rows: () => counted?.rows ?? 0,
    stands: () => (counted ? 'here' : refused !== null ? { failed: refused } : 'reading'),
    again: () => readAgain(),
    read(from, to) {
      if (!counted) return from < 1 && to > 0 ? [{}] : [];
      const out: Row[] = [];
      for (let i = from; i < Math.min(to, counted.entries); i += 1) {
        const one = at(i);
        out.push(one && !('band' in one) ? one.row : {});
      }
      return out;
    },
    loading: (index) => (counted ? entries.loading(index) : refused === null),
    failed: (index) => (counted ? entries.failed(index) : refused),
    bandOf: (index) => {
      const one = counted ? at(index) : undefined;
      return one && 'band' in one ? { band: one.band, count: one.count } : null;
    },
    bandAt: (index) => {
      const one = counted ? at(index) : undefined;
      return one && 'band' in one ? `${one.band} · ${one.count}` : null;
    },
    indexInBand: (index) => {
      const one = query.group && row(index);
      return one ? index - (starts.get(index + 1 - one.number) ?? 0) : index;
    },
    numberAt: (index) => row(index)?.number ?? null,
    sourceAt: (index) => row(index)?.at ?? null,
    colourAt: (index) => {
      const one = row(index);
      return one ? colourOf(one.row, ask.view.colours, ask.fields) : null;
    },
    cellColourAt: (index, field) => {
      const one = row(index);
      return one ? cellColourOf(one.row, field, ask.view.colours, ask.fields) : null;
    },
    // Only what has come: a view the server shows is never had whole on the page.
    shown: (): readonly Shown[] => [],
    listen: entries.listen,
    change: ask.base
      ? async (index, field, value) => {
          const one = row(index);
          if (!one) return 'That row has not come yet: wait for it, then change it.';
          const said = await ask.base!(one.at, field, value);
          // The server's view may now be another: read it again.
          if (said === undefined || said === true) readAgain();
          return said;
        }
      : undefined,
    refresh: () => readAgain(),
    async settled() {
      while (counting) await counting;
      await entries.settled();
    },
  };
  function readAgain() {
    round += 1;
    starts.clear();
    starts.set(1, 1);
    counted = null;
    counting = null;
    refused = null;
    entries.refresh();
  }
}
