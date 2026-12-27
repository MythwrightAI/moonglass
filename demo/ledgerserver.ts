// A stand-in for a server that shows the ledger's views itself (decision 0064): a million entries filtered, searched,
// sorted and grouped here, where a real app's server would do it, and answered a page at a time after a moment. The
// page never has the ledger whole: it asks how many rows a view comes to and for the pages in sight. Each view is
// worked out once (its order of rows and its bands) and kept, the four asked last.

import type { ViewedCount, ViewedEntry, ViewQuery } from '../src/core/pagedview.ts';
import { queryKey } from '../src/core/pagedview.ts';
import { matchesFilter, searched } from '../src/core/views.ts';
import type { Row } from '../src/core/windowed.ts';
import { ledgerRows } from './data.ts';

const COUNT = 1_000_000;
const KEPT = 4;

/** The ledger as columns, made once on the first ask: a million rows as objects would weigh too much to keep. */
interface Columns {
  parts: string[];
  suppliers: string[];
  part: Uint16Array;
  supplier: Uint8Array;
  qty: Uint8Array;
  cost: Float64Array;
}
let columns: Columns | null = null;

function made(): Columns {
  if (columns) return columns;
  const parts: string[] = [];
  const suppliers: string[] = [];
  const index = (list: string[], seen: Map<string, number>, name: string) => {
    let at = seen.get(name);
    if (at === undefined) seen.set(name, (at = list.push(name) - 1));
    return at;
  };
  const partSeen = new Map<string, number>();
  const supplierSeen = new Map<string, number>();
  const out: Columns = { parts, suppliers, part: new Uint16Array(COUNT), supplier: new Uint8Array(COUNT), qty: new Uint8Array(COUNT), cost: new Float64Array(COUNT) };
  for (let from = 0; from < COUNT; from += 10_000) {
    ledgerRows(from, from + 10_000).forEach((row, at) => {
      const n = from + at;
      out.part[n] = index(parts, partSeen, row.part as string);
      out.supplier[n] = index(suppliers, supplierSeen, row.supplier as string);
      out.qty[n] = row.qty as number;
      out.cost[n] = row.cost as number;
    });
  }
  return (columns = out);
}

const entryOf = (n: number) => `L-${String(n + 1).padStart(7, '0')}`;

/** Row `n`, written into `into` (one object for a whole pass, so a pass makes no garbage). */
function rowAt(c: Columns, n: number, into: Row = {}): Row {
  into.entry = entryOf(n);
  into.part = c.parts[c.part[n]!]!;
  into.supplier = c.suppliers[c.supplier[n]!]!;
  into.qty = c.qty[n]!;
  into.cost = c.cost[n]!;
  return into;
}

/** A view worked out: each entry a row's place, or a band (`-1 - band`), and the bands' headings and counts. */
interface Worked {
  entries: Int32Array;
  bands: { key: string; count: number; at: number }[];
  rows: number;
}
const worked = new Map<string, Worked>();

/** The ranks of a column's names in the order the page sorts text (numbers within names counted as numbers). */
const ranks = (names: readonly string[]) => {
  const order = [...names.keys()].sort((a, b) => names[a]!.localeCompare(names[b]!, undefined, { numeric: true }));
  const rank = new Uint16Array(names.length);
  order.forEach((name, at) => (rank[name] = at));
  return rank;
};

function work(query: ViewQuery): Worked {
  const key = queryKey(query);
  const kept = worked.get(key);
  if (kept) {
    worked.delete(key);
    worked.set(key, kept);
    return kept;
  }
  const c = made();
  const row: Row = {};
  let order: number[] = [];
  for (let n = 0; n < COUNT; n += 1) {
    if (!query.filter && !query.words) {
      order.push(n);
      continue;
    }
    rowAt(c, n, row);
    if (matchesFilter(row, query.filter) && searched(row, query.words)) order.push(n);
  }
  const partRank = ranks(c.parts);
  const supplierRank = ranks(c.suppliers);
  const keyOf = (field: string, n: number): number => (field === 'part' ? partRank[c.part[n]!]! : field === 'supplier' ? supplierRank[c.supplier[n]!]! : field === 'qty' ? c.qty[n]! : field === 'cost' ? c.cost[n]! : n);
  if (query.sorts?.length) {
    const sorts = query.sorts;
    order.sort((a, b) => {
      for (const sort of sorts) {
        const by = keyOf(sort.field, a) - keyOf(sort.field, b);
        if (by) return sort.dir === 'up' ? by : -by;
      }
      return a - b;
    });
  }
  const bands: Worked['bands'] = [];
  let entries: Int32Array;
  if (query.group) {
    const field = query.group;
    const groups = new Map<string, number[]>();
    for (const n of order) {
      const name = String(rowAt(c, n, row)[field] ?? '');
      let list = groups.get(name);
      if (!list) groups.set(name, (list = []));
      list.push(n);
    }
    const names = [...groups.keys()].sort((a, b) => (a === '' ? 1 : b === '' ? -1 : 0));
    entries = new Int32Array(order.length + names.length);
    let at = 0;
    names.forEach((name, band) => {
      const list = groups.get(name)!;
      bands.push({ key: name || 'Empty', count: list.length, at });
      entries[at++] = -1 - band;
      for (const n of list) entries[at++] = n;
    });
  } else entries = Int32Array.from(order);
  const done = { entries, bands, rows: order.length };
  order = [];
  worked.set(key, done);
  while (worked.size > KEPT) worked.delete(worked.keys().next().value!);
  return done;
}

const after = <T,>(ms: number, run: () => T, down: () => boolean): Promise<T> =>
  new Promise((done, fail) => setTimeout(() => (down() ? fail(new Error('The ledger is not answering: these rows are asked for again in a moment.')) : done(run())), ms));

/** The server's two answers, a moment after each ask, and what was asked of it (for the check). */
export function ledgerServer(down: () => boolean) {
  const asked = { counts: 0, rows: 0 };
  return {
    asked,
    countView: (query: ViewQuery): Promise<ViewedCount> =>
      after(150, () => {
        asked.counts += 1;
        const one = work(query);
        return { entries: one.entries.length, rows: one.rows, groups: one.bands.map(({key,count}) => ({band:key,count})) };
      }, down),
    fetchView: (query: ViewQuery, from: number, to: number): Promise<ViewedEntry[]> =>
      after(150, () => {
        asked.rows += to - from;
        const one = work(query);
        const c = made();
        const out: ViewedEntry[] = [];
        for (let i = from; i < Math.min(to, one.entries.length); i += 1) {
          const n = one.entries[i]!;
          if (n < 0) {
            const band = one.bands[-1 - n]!;
            out.push({ band: band.key, count: band.count });
          } else {
            const bandsBefore = one.bands.filter((band) => band.at <= i).length;
            const start = one.bands[bandsBefore - 1]?.at;
            out.push({ row: rowAt(c, n), at: n, number: i + 1 - bandsBefore, indexInBand: start === undefined ? i : i - start - 1 });
          }
        }
        return out;
      }, down),
  };
}
