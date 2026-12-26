// The demo's Board (decision 0030): the orders as cards in columns of their status, as plain data through a
// `BoardSource`: each card a model, its colour as a label, who has it, and the orders it waits on. The source refuses
// as a server would: an order shipped while what it waits on is not, or a column filled past its limit.

import type { BoardCard, BoardColumn, BoardSource } from '../src/core/board.ts';
import { useEffect, useMemo, useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import { Board, FindWords, Glyph, IconButton, PageHead, ViewTabs, ViewTools } from '../src/preact/index.ts';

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
  // The Lanes' Building column has a rule paused, marked on its menu's button (gap 75).
  const columns = long ? COLUMNS.map((one) => ({ ...one, says: SAYS[one.id], marked: one.id === 'building' ? 'A rule is paused' : undefined })) : COLUMNS;
  const heard = new Set<() => void>();
  const tell = () => heard.forEach((one) => one());
  return {
    columns: () => columns,
    stands: () => 'here',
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

/** The cards a board shows narrowed to a model and to words, and sorted by title where asked; moves go to the board. */
function narrowed(source: BoardSource, kind: string | null, words: string, byTitle: boolean): BoardSource {
  const wanted = words.trim().toLowerCase();
  return {
    columns: () => source.columns(),
    stands: (column) => source.stands?.(column),
    cards: (column) => {
      const cards = source.cards(column).filter((one) => (!kind || one.kind === kind) && (!wanted || `${one.id} ${one.title}`.toLowerCase().includes(wanted)));
      return byTitle ? [...cards].sort((a, b) => a.title.localeCompare(b.title)) : cards;
    },
    move: (id, column, before) => source.move(id, column, before),
    listen: source.listen ? (heard) => source.listen!(heard) : undefined,
  };
}

/**
 * The Lanes (Ctrl+Alt+B): the same orders as Mythwright draws a board, columns open and each card as tall as its face,
 * under a board's head (gap 23): its name and count of cards, its view tab and +, Add card at the end of the tabs' row
 * (gap 50), its tools as icons.
 */
export function OrdersLanes({ app, source }: { app: MoonGlass; source: BoardSource }) {
  const [kind, setKind] = useState<string | null>(null);
  const [words, setWords] = useState('');
  const [finding, setFinding] = useState(false);
  const [byTitle, setByTitle] = useState(false);
  const [, redraw] = useState(0);
  useEffect(() => source.listen?.(() => redraw((n) => n + 1)), [source]);
  const shown = useMemo(() => narrowed(source, kind, words, byTitle), [source, kind, words, byTitle]);
  const kinds = [...new Set(MODELS.map((one) => one.split(' ')[0]!.toLowerCase()))];
  useEffect(() => {
    const filter = app.menus.add({ id: 'demo.lanes.filter', title: 'Filter', items: () => [{ id: 'all', label: 'Every model', checked: kind === null, run: () => setKind(null) }, { kind: 'separator' }, ...kinds.map((one) => ({ id: one, label: `Only ${one}`, checked: kind === one, run: () => setKind(one) }))] });
    const sort = app.menus.add({ id: 'demo.lanes.sort', title: 'Sort', items: () => [{ id: 'placed', label: 'As placed', checked: !byTitle, run: () => setByTitle(false) }, { id: 'title', label: 'By title', checked: byTitle, run: () => setByTitle(true) }] });
    const add = app.menus.add({ id: 'demo.lanes.add', title: 'New view', items: () => [{ id: 'board', label: 'Board', run: () => app.toasts.add('A board has one view here') }] });
    const column = app.menus.add({
      id: 'demo.lanes.column',
      title: 'This column',
      items: (id) => {
        const name = shown.columns().find((one) => one.id === id)?.name ?? id;
        return [
          { kind: 'heading', label: 'The bot' },
          { kind: 'heading', label: `The line's bot does nothing by itself with the orders that stand in ${name}.`, note: true },
          { id: 'rules', label: `Rules for ${name}`, hint: 'What the bot does as a card comes here', run: () => app.toasts.add(`The rules for ${name}`) },
          { id: 'said', label: 'What it says', run: () => app.toasts.add(`What ${name} says`) },
          { id: 'bot', label: `The bot moves a card out of ${name} once its checks pass, and tells the order's owner in the channel.`, face: { id: 'bot', name: 'line-bot' }, wrap: true, run: () => app.toasts.add(`The bot's rule for ${name}`) },
          { kind: 'separator' },
          { id: 'filter', label: 'Filter this column', run: () => app.toasts.add(`${name} filtered`) },
          { id: 'sort', label: 'Sort this column', run: () => app.toasts.add(`${name} sorted`) },
        ];
      },
    });
    return () => (filter(), sort(), add(), column());
  }, [kind, byTitle]);
  const count = shown.columns().reduce((sum, one) => sum + shown.cards(one.id).length, 0);
  return (
    <PageHead look="compact" label="Orders in lanes" title="Orders" said={`${count.toLocaleString('en')} cards`}>
      <div class="demo-lanes">
        <ViewTabs
          label="Orders"
          tabs={[{ id: 'board', name: 'Board', icon: <Glyph name="board" /> }]}
          at="board"
          onPick={() => {}}
          addMenu="demo.lanes.add"
          end={
            <button type="button" class="mg-icon-button mg-icon-worded" onClick={() => app.toasts.add('A new order')}>
              <Glyph name="plus" />
              Add card
            </button>
          }
        />
        <ViewTools label="Orders">
          <IconButton label="Filter" icon="filter" menu="demo.lanes.filter" count={kind ? 1 : 0} />
          <IconButton label="Sort" icon="sort" menu="demo.lanes.sort" count={byTitle ? 1 : 0} />
          <FindWords label="Orders" words={words} onWords={setWords} open={finding} onOpen={setFinding} />
        </ViewTools>
        <Board source={shown} label="Orders in lanes" columns="open" fit="face" count="end" columnMenu="demo.lanes.column" onOpen={(card) => app.toasts.add(`${card.id}: ${card.title}`)} onRefused={(said) => app.toasts.add(said, { kind: 'error' })} />
      </div>
    </PageHead>
  );
}

/** Production follows the factory's orders. The factory can still advance one while the board is read-only. */
export function Production({ app, source }: { app: MoonGlass; source: BoardSource }) {
  const [mode, setMode] = useState('reason');
  const [query, setQuery] = useState('');
  const reason = 'Only the factory moves orders.';
  const shown = useMemo(() => ({ ...source, columns: () => source.columns().slice(0, 3) }), [source]);
  useEffect(() => app.menus.add({
    id: 'production.column', title: 'Production',
    items: (id) => [{ id: 'count', label: `Count ${shown.columns().find(one => one.id === id)?.name}`, run: () => app.toasts.add(String(source.cards(String(id)).length)) }],
  }), [source, shown]);
  const advance = () => {
    const card = source.cards('ordered')[0];
    if (card) void Promise.resolve(source.move(card.id, 'building', source.cards('building')[0]?.id ?? null)).then(answer => {
      if (typeof answer === 'string') app.toasts.add(answer);
    });
  };
  return (
    <div class="demo-lanes" style={{ maxWidth: 840, maxHeight: 500 }}>
      <div class="mg-viewtools">
        <select class="mg-input" aria-label="Card moves" value={mode} onChange={event => setMode(event.currentTarget.value)}>
          <option value="reason">Read only with reason</option>
          <option value="silent">Read only</option>
          <option value="manual">Manual moves</option>
        </select>
        <input spellcheck={false} class="mg-input" aria-label="Find orders" placeholder="Find orders" value={query} onInput={event => setQuery(event.currentTarget.value)} />
        <button class="mg-button" type="button" onClick={advance}>Advance next order</button>
      </div>
      <Board source={shown} label="Production" query={query} columnMenu="production.column"
        readOnly={mode === 'reason' ? reason : mode === 'silent'}
        onOpen={card => app.toasts.add(`${card.id}: ${card.title}`)} onRefused={said => app.toasts.add(said)}
        face={card => <>
          <span class="mg-board-kind">{card.id}</span>
          <span class="mg-board-title"><span data-card-title="">{card.title}</span></span>
          <button type="button" style={{ alignSelf: 'start' }} onClick={() => app.toasts.add(`Details for ${card.id}`)}>Details</button>
        </>} />
    </div>
  );
}
