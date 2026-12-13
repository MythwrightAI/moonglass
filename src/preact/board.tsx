// A board in Preact (decision 0030): columns side by side, each drawing only the cards in sight, its head saying how
// many it holds (against its limit, where it has one). The keyboard goes through the cards by the arrows, Home and End;
// Enter opens one; Alt and the arrows, or `m` and a column's letter, move it. The pointer drags a card, a ghost
// following it and a line where it would land, Esc calling the drag off. A move is shown at once and asked of the
// source, which answers yes, or no with a sentence (said through `onRefused`), the card going back. The app draws each
// card's face, or the board draws its kind, title, labels, who has it and what it waits on; the app gives its own class
// names (`names`) for its checks and stylesheets. The rules are `src/core/board.ts` and `src/core/drag.ts`.
//
//   <Board source={source} label="Orders" onOpen={(card) => open(card)} onRefused={(said) => app.toasts.add(said, { kind: 'error' })} />

import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { BoardCard, BoardColumn, BoardSource, Spot } from '../core/board.ts';
import { beforeOf, boardStep, CARD_GAP, CARD_HEIGHT, columnLetter, columnOf, matches, moveKey, waitingOn } from '../core/board.ts';
import { dragging, listAt } from '../core/drag.ts';
import type { Answer } from '../core/windowed.ts';
import { scrollFor, windowOf } from '../core/windowed.ts';

type Names = Partial<Record<'board' | 'column' | 'head' | 'cards' | 'card' | 'picked' | 'moving', string>>;

export interface BoardProps {
  source: BoardSource;
  label: string;
  /** Draws a card's face; the board's own (kind, title, labels, who has it, what it waits on) where none is given. */
  face?: (card: BoardCard, said: { waiting: readonly string[] }) => ComponentChildren;
  /** The app's class names, beside the board's own, for its checks and its stylesheets. */
  names?: Names;
  /** A card opened (Enter, or a double click). */
  onOpen?: (card: BoardCard) => void;
  /** A move refused, with the source's sentence (a toast, say). */
  onRefused?: (said: string) => void;
  /** Only the cards that match it are shown (`matches`: every word, `@name` for who has it). */
  query?: string;
}

const ROW = CARD_HEIGHT + CARD_GAP;
const cls = (own: string, app?: string) => (app ? `${own} ${app}` : own);

interface Moving {
  id: string;
  column: number;
  index: number;
}

/** The board: its columns and their cards, the keyboard and the pointer moving them. */
export function Board({ source, label, face, names = {}, onOpen, onRefused, query = '' }: BoardProps) {
  const [, redraw] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [pending, setPending] = useState<Moving | null>(null);
  const [drag, setDrag] = useState<{ id: string; x: number; y: number; to: Moving | null } | null>(null);
  const [tops, setTops] = useState<Record<string, number>>({});
  const [heights, setHeights] = useState<Record<string, number>>({});
  const [naming, setNaming] = useState(false);
  const holder = useRef<HTMLDivElement>(null);
  const pressed = useRef<{ id: string; x: number; y: number } | null>(null);
  const keyed = useRef(false);
  const frame = useRef(0);
  useEffect(() => source.listen?.(() => redraw((n) => n + 1)), [source]);

  // The columns and their cards as they will be once a move under way is made.
  const columns: readonly BoardColumn[] = source.columns();
  const all = columns.map((one) => [...source.cards(one.id)]);
  const byId = new Map(all.flat().map((one) => [one.id, one]));
  const shown = all.map((cards) => cards.filter((one) => matches(one, query)));
  const moving = pending ?? (drag?.to ? { ...drag.to, id: drag.id } : null);
  if (pending) {
    const card = byId.get(pending.id);
    if (card) {
      for (const list of shown) {
        const at = list.findIndex((one) => one.id === pending.id);
        if (at >= 0) list.splice(at, 1);
      }
      shown[pending.column]?.splice(Math.min(pending.index, shown[pending.column]!.length), 0, card);
    }
  }
  const counts = shown.map((one) => one.length);
  const spotOf = (id: string | null): Spot | null => {
    if (!id) return null;
    for (let column = 0; column < shown.length; column += 1) {
      const index = shown[column]!.findIndex((one) => one.id === id);
      if (index >= 0) return { column, index };
    }
    return null;
  };

  // A move: shown at once, asked of the source; refused, the card goes back and the sentence is said.
  const move = (id: string, to: Spot) => {
    const column = columns[to.column];
    if (!column) return;
    const before = beforeOf(shown[to.column] ?? [], id, to.index);
    setPending({ id, column: to.column, index: to.index });
    void Promise.resolve()
      .then(() => source.move(id, column.id, before))
      .then(
        (answer: Answer) => {
          setPending(null);
          if (answer === false || typeof answer === 'string') onRefused?.(typeof answer === 'string' ? answer : 'That move was refused.');
        },
        (error: unknown) => {
          setPending(null);
          onRefused?.(error instanceof Error ? error.message : String(error));
        },
      );
  };

  // The card the keyboard is on is kept in sight and given the keyboard, before the next key.
  const at = spotOf(picked);
  useLayoutEffect(() => {
    if (!at || !picked) return;
    const column = columns[at.column]!;
    const list = holder.current?.querySelector<HTMLElement>(`[data-column-id="${CSS.escape(column.id)}"] .mg-board-cards`);
    // A board out of sight (its view hidden) has no room to scroll in: asking it to would ask again every frame (0.48.1).
    if (list && list.clientHeight > 0) {
      const to = scrollFor(at.index, list.scrollTop, list.clientHeight, ROW);
      if (to !== null && Math.abs(list.scrollTop - to) > 0.5) {
        list.scrollTop = to;
        setTops((was) => (was[column.id] === to ? was : { ...was, [column.id]: to }));
      }
    }
    const card = holder.current?.querySelector<HTMLElement>(`[data-card="${CSS.escape(picked)}"]`);
    // The keyboard follows a card a key went to, though the card it was on was let go as the column scrolled.
    if (card && (holder.current?.contains(document.activeElement) || keyed.current)) {
      keyed.current = false;
      card.focus({ preventScroll: true });
      // Its column in sight across the board.
      card.closest('.mg-board-column')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  });

  const onKeyDown = (event: KeyboardEvent) => {
    const here = at ?? (counts.some(Boolean) ? boardStep(counts, { column: counts.findIndex(Boolean), index: 0 }, 'Home') : null);
    if (!here) return;
    const card = shown[here.column]?.[here.index];
    if (naming) {
      // `m` then a column's letter: the card to that column's end.
      setNaming(false);
      const column = columnOf(event.key, columns.length);
      if (column !== null && card) {
        event.preventDefault();
        event.stopPropagation();
        move(card.id, { column, index: counts[column] ?? 0 });
      }
      return;
    }
    if (event.altKey && card) {
      const to = moveKey(counts, here, event.key);
      if (to) {
        event.preventDefault();
        event.stopPropagation();
        return move(card.id, to);
      }
    }
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'Enter' && card) return (event.preventDefault(), onOpen?.(card));
    if (event.key === 'm' && card) return (event.preventDefault(), event.stopPropagation(), setNaming(true));
    const to = at ? boardStep(counts, at, event.key) : here;
    if (to) {
      event.preventDefault();
      event.stopPropagation();
      keyed.current = true;
      setPicked(shown[to.column]?.[to.index]?.id ?? null);
    }
  };

  // The pointer: a press on a card that moves four pixels is a drag, written at most once a frame.
  const target = (x: number, y: number): Moving | null => {
    const boxes = [...(holder.current?.querySelectorAll<HTMLElement>('.mg-board-cards') ?? [])].map((one, i) => {
      const box = one.getBoundingClientRect();
      return { id: String(i), box: { left: box.left, top: box.top, width: box.width, height: box.height }, scroll: one.scrollTop };
    });
    const over = listAt({ x, y }, boxes);
    if (over === null) return null;
    const column = Number(over);
    const list = boxes[column]!;
    const index = Math.max(0, Math.min(counts[column] ?? 0, Math.round((y - list.box.top + list.scroll - CARD_HEIGHT / 2) / ROW)));
    return { id: '', column, index };
  };
  useEffect(() => {
    if (!drag && !pressed.current) return;
    const onMove = (event: PointerEvent) => {
      const press = pressed.current;
      if (!press) return;
      if (!drag && !dragging(press, { x: event.clientX, y: event.clientY })) return;
      cancelAnimationFrame(frame.current);
      const { clientX: x, clientY: y } = event;
      frame.current = requestAnimationFrame(() => setDrag({ id: press.id, x, y, to: target(x, y) }));
    };
    const onUp = () => {
      cancelAnimationFrame(frame.current);
      // A drag Esc called off (the press let go of at once, before the board is drawn again) moves nothing.
      if (pressed.current && drag?.to) move(drag.id, drag.to);
      pressed.current = null;
      setDrag(null);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !drag) return;
      event.preventDefault();
      event.stopPropagation();
      pressed.current = null;
      setDrag(null);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('keydown', onKey, true);
    };
  });

  const ghost = drag ? byId.get(drag.id) : undefined;
  return (
    <div ref={holder} class={cls('mg-board', names.board)} role="group" aria-label={label} data-moving={moving ? '' : undefined} onKeyDown={onKeyDown}>
      {columns.map((column, c) => {
        const cards = shown[c]!;
        const top = tops[column.id] ?? 0;
        const height = heights[column.id] ?? 600;
        const window = windowOf(top, height, ROW, cards.length, 4);
        const over = column.limit !== undefined && cards.length > column.limit;
        const dropping = drag?.to && drag.to.column === c ? drag.to.index : null;
        return (
          <section key={column.id} class={cls('mg-board-column', names.column)} data-column-id={column.id} aria-label={column.name}>
            <header class={cls('mg-board-head', names.head)}>
              <span class="mg-board-letter" aria-hidden="true">
                {columnLetter(c)}
              </span>
              <span class="mg-board-name">{column.name}</span>
              <span class="mg-board-count" data-over={over || undefined}>
                {column.limit !== undefined ? `${cards.length} / ${column.limit}` : cards.length}
              </span>
            </header>
            <div
              class={cls('mg-board-cards', names.cards)}
              role="list"
              ref={(element) => {
                if (element && heights[column.id] !== element.clientHeight && element.clientHeight > 0) queueMicrotask(() => setHeights((was) => ({ ...was, [column.id]: element.clientHeight })));
              }}
              onScroll={(event) => {
                const now = (event.currentTarget as HTMLElement).scrollTop;
                cancelAnimationFrame(frame.current);
                frame.current = requestAnimationFrame(() => setTops((was) => ({ ...was, [column.id]: now })));
              }}
            >
              <div class="mg-board-space" style={{ height: `${Math.max(window.height, (dropping !== null ? cards.length + 1 : 0) * ROW)}px` }}>
                {cards.slice(window.first, window.last).map((card, k) => {
                  const index = window.first + k;
                  const waiting = waitingOn(card, byId, columns);
                  const chosen = card.id === picked;
                  return (
                    <div
                      key={card.id}
                      class={cls(`mg-board-card${chosen ? ' is-picked' : ''}${drag?.id === card.id ? ' is-dragged' : ''}`, [names.card, chosen ? names.picked : ''].filter(Boolean).join(' ') || undefined)}
                      role="listitem"
                      tabIndex={chosen || (!picked && c === counts.findIndex(Boolean) && index === 0) ? 0 : -1}
                      data-card={card.id}
                      aria-label={`${card.title}${card.assignee ? `, ${card.assignee}` : ''}${waiting.length ? `, waits on ${waiting.length}` : ''}`}
                      style={{ top: `${index * ROW + (dropping !== null && index >= dropping && drag?.id !== card.id ? ROW : 0)}px`, height: `${CARD_HEIGHT}px` }}
                      onFocus={() => setPicked(card.id)}
                      onPointerDown={(event) => {
                        if (event.button !== 0) return;
                        pressed.current = { id: card.id, x: event.clientX, y: event.clientY };
                        setPicked(card.id);
                        redraw((n) => n + 1);
                      }}
                      onDblClick={() => onOpen?.(card)}
                    >
                      {face ? face(card, { waiting }) : <Face card={card} waiting={waiting} />}
                    </div>
                  );
                })}
                {dropping !== null && <div class="mg-board-drop" style={{ top: `${dropping * ROW - CARD_GAP / 2 - 1}px` }} aria-hidden="true" />}
              </div>
            </div>
          </section>
        );
      })}
      {ghost && drag && (
        <div class={cls('mg-board-ghost', names.moving)} style={{ left: `${drag.x + 8}px`, top: `${drag.y + 8}px` }} aria-hidden="true">
          {ghost.title}
        </div>
      )}
      {naming && (
        <p class="mg-board-naming" role="status">
          Move to which column? {columns.map((one, i) => `${columnLetter(i)} ${one.name}`).join(' · ')}
        </p>
      )}
    </div>
  );
}

/** The board's own face of a card: its kind and title, its labels, who has it, and what it waits on. */
function Face({ card, waiting }: { card: BoardCard; waiting: readonly string[] }) {
  return (
    <>
      <div class="mg-board-top">
        {card.kind && <span class="mg-board-kind">{card.kind}</span>}
        {waiting.length > 0 && <span class="mg-board-waits">Waits on {waiting.length}</span>}
        {card.assignee && (
          <span class="mg-board-who" aria-hidden="true">
            {card.assignee.slice(0, 2)}
          </span>
        )}
      </div>
      <span class="mg-board-title">{card.title}</span>
      {card.labels && card.labels.length > 0 && (
        <span class="mg-board-labels">
          {card.labels.map((one) => (
            <span key={one} class="mg-board-label">
              {one}
            </span>
          ))}
        </span>
      )}
    </>
  );
}
