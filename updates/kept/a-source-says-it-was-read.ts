// The same list three ways: in the app's hand from the first, handed on from another source, and read from a server.
import type { BoardCard, BoardSource } from 'moonglass/core/board.ts';
import { pagedSource } from 'moonglass/core/paged.ts';
import type { PagedSource } from 'moonglass/core/paged.ts';
import type { Row, TableSource } from 'moonglass/core/windowed.ts';

const ORDERS: Row[] = [];
export const inHand: TableSource = { fields: [{ id: 'order', name: 'Order' }], count: () => ORDERS.length, read: (from, to) => ORDERS.slice(from, to) }; // asks a-source-says-it-was-read: line

const CARDS: BoardCard[] = [];
export const board: BoardSource = { columns: () => [{ id: 'todo', name: 'To do' }], cards: () => CARDS, move: () => undefined }; // asks a-source-says-it-was-read: line

export function narrowed(source: TableSource, words: string): TableSource {
  const kept = () => source.read(0, source.count()).filter((row) => String(row.order).includes(words));
  return { fields: source.fields, count: () => kept().length, read: (from, to) => kept().slice(from, to) }; // asks a-source-says-it-was-read: person
}

export function fetched(): TableSource {
  let rows: Row[] = [];
  const heard = new Set<() => void>();
  void fetch('/orders').then(async (said) => {
    rows = (await said.json()) as Row[];
    heard.forEach((one) => one());
  });
  return { fields: [], count: () => rows.length, read: (from, to) => rows.slice(from, to), listen: (one) => (heard.add(one), () => void heard.delete(one)) }; // asks a-source-says-it-was-read: person
}

export const paged = (): PagedSource => pagedSource({ fields: [], count: () => 0, fetch: async () => [] }); // asks a-source-says-it-was-read: person
