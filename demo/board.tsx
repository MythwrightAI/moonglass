// The demo's Board (decision 0030): the orders as cards in columns of their status, as plain data through a
// `BoardSource`: each card a model, its colour as a label, who has it, and the orders it waits on. The source refuses
// as a server would: an order shipped while what it waits on is not, or a column filled past its limit.

import type { BoardCard, BoardColumn, BoardSource } from '../src/core/board.ts';
import type { MoonGlass } from '../src/core/app.ts';
import { Board } from '../src/preact/index.ts';

const COLUMNS: BoardColumn[] = [
  { id: 'ordered', name: 'Ordered' },
  { id: 'building', name: 'Building', limit: 6 },
  { id: 'painting', name: 'Painting', limit: 4 },
  { id: 'testing', name: 'Testing' },
  { id: 'shipped', name: 'Shipped', done: true },
];
const MODELS = ['Coupe GT', 'Estate', 'Hatch E', 'Roadster', 'Van L2'];
const COLOURS = ['red', 'blue', 'white', 'night', 'teal', 'gold'];
const WHO = ['Ada', 'Lin', 'Sam', null];

/** The orders, the same each time: a long queue still to start, and a few in each step. */
/** What each column says under its name on the Lanes (decision 0074). */
const SAYS: Record<string, string> = {
  ordered: 'Waiting for a slot on the line.',
  building: 'On the body line, a shift each.',
  painting: 'In the paint shop.',
  testing: 'On the test track.',
  shipped: 'Gone to the dealer.',
};

function orders(long = false): BoardCard[] {
  const cards: BoardCard[] = [];
  const place = ['building', 'building', 'building', 'building', 'painting', 'painting', 'painting', 'testing', 'testing', 'shipped', 'shipped'];
  for (let i = 0; i < 300 + place.length; i += 1) {
    const id = `SO-${52000 + i}`;
    const column = place[i] ?? 'ordered';
    cards.push({
      id,
      // On the Lanes, every third title runs long, so a card is as tall as its words.
      title: `${MODELS[i % MODELS.length]} for ${['Turku', 'Lyon', 'Porto', 'Graz', 'Oslo'][i % 5]}${long && i % 3 === 1 ? ', with the towing pack, the winter tyres and a roof box the dealer asked for last week' : ''}`,
      column,
      kind: MODELS[i % MODELS.length]!.split(' ')[0]!.toLowerCase(),
      labels: [COLOURS[i % COLOURS.length]!],
      assignee: column === 'ordered' ? null : WHO[i % WHO.length]!,
      waitsOn: i === 7 ? ['SO-52004'] : i === 8 ? ['SO-52009'] : undefined,
    });
  }
  return cards;
}

/** The orders as a board source, kept in memory, refusing as a server would. */
export function ordersBoard(long = false): BoardSource & { reset(): void } {
  let cards = orders(long);
  const columns = long ? COLUMNS.map((one) => ({ ...one, says: SAYS[one.id] })) : COLUMNS;
  const heard = new Set<() => void>();
  const tell = () => heard.forEach((one) => one());
  return {
    columns: () => columns,
    cards: (column) => cards.filter((one) => one.column === column),
    move(id, column, before) {
      const card = cards.find((one) => one.id === id);
      const into = COLUMNS.find((one) => one.id === column);
      if (!card || !into) return 'That order is no longer on the board.';
      const there = cards.filter((one) => one.column === column && one.id !== id);
      if (into.limit !== undefined && card.column !== column && there.length >= into.limit) return `${into.name} holds at most ${into.limit} orders: move one on first.`;
      if (into.done) {
        const waits = (card.waitsOn ?? []).filter((other) => cards.find((one) => one.id === other)?.column !== 'shipped');
        if (waits.length) return `${id} waits on ${waits.join(', ')}: ship that first.`;
      }
      const moved = { ...card, column };
      const rest = cards.filter((one) => one.id !== id);
      const at = before ? rest.findIndex((one) => one.id === before) : -1;
      cards = at >= 0 ? [...rest.slice(0, at), moved, ...rest.slice(at)] : [...rest, moved];
      tell();
    },
    listen(one) {
      heard.add(one);
      return () => void heard.delete(one);
    },
    reset() {
      cards = orders(long);
      tell();
    },
  };
}

/** The Board view: the orders, a card opened to the inspector's word, a refusal said as a toast. */
export function OrdersBoard({ app, source }: { app: MoonGlass; source: BoardSource }) {
  return <Board source={source} label="Orders by status" onOpen={(card) => app.toasts.add(`${card.id}: ${card.title}`)} onRefused={(said) => app.toasts.add(said, { kind: 'error' })} />;
}

/** The Lanes (Alt+Shift+B): the same orders as Mythwright draws a board, columns open and each card as tall as its face. */
export function OrdersLanes({ app, source }: { app: MoonGlass; source: BoardSource }) {
  return <Board source={source} label="Orders in lanes" columns="open" fit="face" onOpen={(card) => app.toasts.add(`${card.id}: ${card.title}`)} onRefused={(said) => app.toasts.add(said, { kind: 'error' })} />;
}
