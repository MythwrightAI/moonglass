// A board in Preact (decision 0030): columns side by side, each drawing only the cards in sight, its head saying how
// many it holds (against its limit, where it has one). The keyboard goes through the cards by the arrows, Home and End;
// Enter opens one; Alt and the arrows, or `m` and a column's letter, move it. A title press opens it too; the pointer drags one, a ghost
// following it and a line where it would land, Esc calling the drag off. A move is shown at once and asked of the
// source, which answers yes, or no with a sentence (said through `onRefused`), the card going back. The app draws each
// card's face, or the board draws its kind, title, labels, who has it and what it waits on; the app gives its own class
// names (`names`) for its checks and stylesheets. The rules are `src/core/board.ts` and `src/core/drag.ts`.
//
//   <Board source={source} label="Orders" onOpen={(card) => open(card)} onRefused={(said) => app.toasts.add(said, { kind: 'error' })} />
//
// As Mythwright draws one (decision 0074): `columns="open"` (no box round a column, the columns sharing the width, a
// column's `says` under its name, its letter shown only once `m` asks for one) and `fit="face"` (a card as tall as its
// face, measured, the column still drawing only the cards in sight).
// With readOnly, only the source moves cards. A sentence there explains a move key through onRefused.

import { roomHeight, useWindowHeight } from './windowheight.ts';
import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { BoardCard, BoardColumn, BoardSource, ReadOnlyBoardSource, Spot } from '../core/board.ts';
import { acrossTo, beforeOf, boardStep, CARD_GAP, CARD_HEIGHT, columnLetter, columnOf, countSaid, foundPieces, inSight, keptBar, landingAt, matches, moveKey, opensCard, scrollToCard, shrankAlone, stacked, waitingOn } from '../core/board.ts';
import { dragging, listAt } from '../core/drag.ts';
import { isKnown, listShows } from '../core/stands.ts';
import type { Answer } from '../core/windowed.ts';
import { IconButton } from './head.tsx';
import { ListStanding } from './liststanding.tsx';

type Names = Partial<Record<'board' | 'column' | 'head' | 'cards' | 'card' | 'picked' | 'moving', string>>;

export type BoardProps = {
  /** Only a read-only board may take a source without move. */
  source: BoardSource | ReadOnlyBoardSource;
  /** Leave moves to the source. A sentence explains move keys through onRefused, otherwise the app keeps them. */
  readOnly?: boolean | string;
  label: string;
  /** Draws a card's face; the board's own (kind, title, labels, who has it, what it waits on) where none is given. */
  face?: (card: BoardCard, said: { waiting: readonly string[]; query: string }) => ComponentChildren;
  /** The app's class names, beside the board's own, for its checks and its stylesheets. */
  names?: Names;
  /** A card opened: one press on its title (mark it with data-card-title in a custom face), or Enter. A button, a link or a field in its face keeps its own press and Enter. */
  onOpen?: (card: BoardCard) => void;
  /** A move refused, with the source's sentence (a toast, say). */
  onRefused?: (said: string) => void;
  /** Only the cards that match it are shown (`matches`: every word, `@name` for who has it). */
  query?: string;
  /** Each column in a box of its own (the usual), or open: no box, the columns sharing the width, letters only after `m`. */
  columns?: 'boxed' | 'open';
  /** Every card the usual height (`fixed`), or each as tall as its face, measured (`face`). */
  fit?: 'fixed' | 'face';
  /** A column's count after its name (the usual), or at its head's right end in the head's words (gap 44). */
  count?: 'name' | 'end';
  /** The menu each column's head opens from beside its name (`app.menus`, its context the column's id), gap 44. */
  columnMenu?: string;
  /** The mark of that menu's button, a `Glyph`'s name: lines with a small gear, as Mythwright's (moonglass-212). */
  columnMark?: string;
  /** The room between cards, in pixels; the cards are still stacked by arithmetic. */
  gap?: number;
  /** A card to choose and bring into sight with the keyboard on it, as a link or a search asks for one (decision 0232): once, as it is there. */
  reveal?: string | null;
} & ({ source: BoardSource } | { readOnly: true | string });

const cls = (own: string, app?: string) => (app ? `${own} ${app}` : own);

/** Whether a press or a key was on a control of a card's face, which is its own. */
const onControl = (event: Event) => {
  const on = event.target instanceof Element ? event.target.closest('button, a[href], input, select, textarea, summary, label, [role="button"], [role="switch"], [role="checkbox"], [contenteditable], .mg-board-card') : null;
  return Boolean(on && !on.matches('.mg-board-card'));
};

interface Moving {
  id: string;
  column: number;
  index: number;
}

/**
 * The board: its columns and their cards, the keyboard and the pointer moving them.
 * @panel
 * @also kanban, columns, cards moved by dragging from one list to another, waiting, doing, done, pipeline, status
 *   board, read-only board, watch cards without dragging
 * @not with readOnly only the source moves cards; their faces are the app's (`face`).
 */
export function Board({ source, readOnly, label, face, names = {}, onOpen, onRefused, query = '', columns: look = 'boxed', fit = 'fixed', count: countAt = 'name', columnMenu, columnMark = 'rules', gap = CARD_GAP, reveal = null }: BoardProps) {
  const locked = readOnly === true || typeof readOnly === 'string';
  const [, redraw] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [pending, setPending] = useState<Moving | null>(null);
  const [drag, setDrag] = useState<{ id: string; x: number; y: number; to: Moving | null } | null>(null);
  const [tops, setTops] = useState<Record<string, number>>({});
  const [heights, setHeights] = useState<Record<string, number>>({});
  const [naming, setNaming] = useState(false);
  const holder = useRef<HTMLDivElement>(null);
  const pressed = useRef<{ id: string; x: number; y: number; movable: boolean } | null>(null);
  // Whether the press in hand, or the one just let go, carried its card: its click opens nothing.
  const carried = useRef(false);
  // The card a key asked to see (or one carried off with the keyboard), until it is whole in sight or somebody scrolls.
  const asked = useRef<string | null>(null);
  // The keyboard still to be given to that card.
  const keyed = useRef(false);
  // Whether a button, a finger or a pen is down on the board.
  const down = useRef(false);
  const frame = useRef(0);
  // Cancel the gesture, including a frame queued before the switch. A move already sent still gets its answer.
  useLayoutEffect(() => {
    if (!locked) return;
    if (pressed.current) {
      pressed.current.movable = false;
      cancelAnimationFrame(frame.current);
    }
    setDrag(null);
    setNaming(false);
  }, [locked]);
  useEffect(() => source.listen?.(() => redraw((n) => n + 1)), [source]);
  // Each card's height as its face draws it (`fit="face"`), measured as it is drawn and as it changes.
  const [sizes, setSizes] = useState<ReadonlyMap<string, number>>(() => new Map());
  const sizing = useRef<ResizeObserver | null>(null);
  const drawn = useRef(new Map<string, HTMLElement>());
  // Each card's box as last measured, how often one shrank by itself, and what each column's bar is kept for.
  const boxes = useRef(new Map<string, { width: number; height: number }>());
  const [shrunk, setShrunk] = useState(0);
  const bars = useRef(new Map<string, string | null>());
  useEffect(() => {
    if (fit !== 'face' || typeof ResizeObserver !== 'function') return;
    const observer = new ResizeObserver((entries) => {
      let shrank = false;
      for (const entry of entries) {
        const id = (entry.target as HTMLElement).dataset.card;
        const box = entry.borderBoxSize?.[0];
        if (!id || !box?.blockSize) continue;
        const now = { width: box.inlineSize, height: box.blockSize };
        shrank ||= shrankAlone(boxes.current.get(id), now);
        boxes.current.set(id, now);
      }
      if (shrank) setShrunk((n) => n + 1);
      setSizes((was) => {
        let next: Map<string, number> | null = null;
        for (const entry of entries) {
          const id = (entry.target as HTMLElement).dataset.card;
          const height = entry.borderBoxSize?.[0]?.blockSize ?? (entry.target as HTMLElement).offsetHeight;
          if (!id || !height || was.get(id) === height) continue;
          next ??= new Map(was);
          next.set(id, height);
        }
        return next ?? was;
      });
    });
    sizing.current = observer;
    for (const element of drawn.current.values()) observer.observe(element);
    return () => {
      observer.disconnect();
      sizing.current = null;
    };
  }, [fit]);
  const measure = (id: string) => (element: HTMLElement | null) => {
    if (fit !== 'face') return;
    const was = drawn.current.get(id);
    if (element === was) return;
    if (was) sizing.current?.unobserve(was);
    if (element) {
      drawn.current.set(id, element);
      sizing.current?.observe(element);
    } else drawn.current.delete(id);
  };
  const heightOf = (id: string) => (fit === 'face' ? (sizes.get(id) ?? CARD_HEIGHT) : CARD_HEIGHT);

  // The columns and their cards as they will be once a move under way is made.
  const columns: readonly BoardColumn[] = source.columns();
  useWindowHeight(holder);
  // A column can change height without a new render (a tab shown or the window resized).
  useLayoutEffect(() => {
    const watch = new ResizeObserver(entries => {
      const sizes: Record<string, number> = {};
      for (const { target } of entries) {
        const height = roomHeight(target as HTMLElement);
        if (height) sizes[target.parentElement!.dataset.columnId!] = height;
      }
      setHeights(was => Object.keys(sizes).some(id => sizes[id] !== was[id]) ? { ...was, ...sizes } : was);
    });
    for (const list of holder.current!.querySelectorAll(':scope > .mg-board-column > .mg-board-cards')) watch.observe(list);
    return () => watch.disconnect();
  }, [JSON.stringify(columns.map(one => one.id))]);
  const all = columns.map((one) => [...source.cards(one.id)]);
  const byId = new Map(all.flat().map((one) => [one.id, one]));
  // How each column stands: as it says itself, and with nothing said empty only beside others that hold cards.
  const shows = columns.map((one, c) => listShows(all[c]!.length, source.stands?.(one.id) ?? (byId.size ? 'here' : undefined)));
  const whole = listShows(columns.length, source.stands?.());
  // Said once for the board: by the first column that is read, and the first that could not be for the same reason.
  const firstSaying = shows.map((one, c) => shows.findIndex((other) => other.shows === one.shows && (other as { why?: string }).why === (one as { why?: string }).why) === c);
  const again = source.again && (() => source.again!());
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
  const stacks = shown.map((cards) => stacked(cards.map((one) => heightOf(one.id)), gap));
  const spotOf = (id: string | null): Spot | null => {
    if (!id) return null;
    for (let column = 0; column < shown.length; column += 1) {
      const index = shown[column]!.findIndex((one) => one.id === id);
      if (index >= 0) return { column, index };
    }
    return null;
  };

  // The card Tab reaches: the chosen one where it is shown, else the first shown. It is drawn wherever its column stands,
  // so a board that shows any card always has one to reach, and the keyboard stays on it as it is scrolled out of sight.
  const reached = spotOf(picked) ? picked : (shown.find((cards) => cards.length)?.[0]?.id ?? null);

  // A move: shown at once, asked of the source; refused, the card goes back and the sentence is said.
  const move = (id: string, to: Spot) => {
    if (locked || !('move' in source)) return;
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

  // A column of faces too tall without its scroll bar keeps it, or the two go round without end (moonglass-381). Only
  // once every card drawn is measured: a guessed height says nothing of what fits.
  useLayoutEffect(() => {
    if (fit !== 'face') return;
    columns.forEach((column, c) => {
      const list = holder.current?.querySelector<HTMLElement>(`[data-column-id="${CSS.escape(column.id)}"] .mg-board-cards`);
      // A board out of sight keeps what it had.
      if (!list?.clientHeight) return;
      const of = JSON.stringify([shrunk, shown[c]!.map((one) => one.id), list.clientHeight, list.offsetWidth, gap, drag?.to?.column === c]);
      const kept = keptBar(bars.current.get(column.id) ?? null, of, () => {
        list.style.overflowY = '';
        return [...list.querySelectorAll<HTMLElement>('[data-card]')].every((card) => sizes.has(card.dataset.card!)) && list.scrollHeight > list.clientHeight;
      });
      bars.current.set(column.id, kept);
      list.style.overflowY = kept === null ? '' : 'scroll';
    });
  });

  // A key brings its card into sight and gives it the keyboard, before the next key. A press never scrolls (moonglass-386).
  const at = spotOf(picked);
  // Moving between columns replaces the focused element. Remember it before the old column lets it go.
  // It is the card that has the keyboard, which is not the chosen one after a finger chose another and went on to scroll.
  const focused = holder.current?.ownerDocument.activeElement;
  const hasKeys = focused && holder.current?.contains(focused) ? focused.getAttribute('data-card') : null;
  const gone = spotOf(hasKeys);
  const follow = gone && focused!.closest('[data-column-id]')?.getAttribute('data-column-id') !== columns[gone.column]?.id ? hasKeys : null;
  const ask = (id: string) => {
    asked.current = id;
    keyed.current = true;
    // A key that leaves the choice where it was still brings its card back.
    redraw((n) => n + 1);
  };
  const revealed = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (!reveal) revealed.current = null;
    else if (revealed.current !== reveal && spotOf(reveal)) {
      revealed.current = reveal;
      setPicked(reveal);
      ask(reveal);
    }
  });
  useLayoutEffect(() => {
    if (follow) {
      asked.current = follow;
      keyed.current = true;
      // Chosen again first; it is brought into sight as that is drawn.
      if (follow !== picked) return setPicked(follow);
    }
    if (!at || !picked || asked.current !== picked) return;
    // Nothing scrolls under a button that is down, and what was asked meanwhile is not done as it is let go.
    if (down.current) {
      asked.current = null;
      keyed.current = false;
      return;
    }
    const card = holder.current?.querySelector<HTMLElement>(`[data-card="${CSS.escape(picked)}"]`);
    // The keyboard follows a card a key went to, though the card it was on was let go as the column scrolled.
    if (card && keyed.current) {
      keyed.current = false;
      card.focus({ preventScroll: true });
    }
    const column = columns[at.column]!;
    const list = holder.current?.querySelector<HTMLElement>(`[data-column-id="${CSS.escape(column.id)}"] .mg-board-cards`);
    // A board out of sight (its view hidden) has no room to scroll in: asking it to would ask again every frame (0.48.1).
    const room = list ? roomHeight(list) : 0;
    if (!list || room <= 0) return;
    const stack = stacks[at.column]!;
    const to = scrollToCard(stack, at.index, list.scrollTop, room, gap);
    if (to !== null && Math.abs(list.scrollTop - to) > 0.5) {
      list.scrollTop = to;
      setTops((was) => (was[column.id] === to ? was : { ...was, [column.id]: to }));
    }
    if (!card) return;
    // Its column in sight across the board: the board alone is scrolled, never what stands over it (moonglass-205).
    const across = holder.current!;
    const left = across.getBoundingClientRect().left + across.clientLeft;
    const by = acrossTo(card.closest('.mg-board-column')!.getBoundingClientRect(), { left, right: left + across.clientWidth });
    if (Math.abs(by) > 0.5) across.scrollLeft += by;
    // Done once it is in sight with no card round it still to be measured, which would move it again.
    const near = inSight(stack, list.scrollTop, room, 4, gap);
    const measured = fit !== 'face' || shown[at.column]!.slice(near.first, near.last).every((one) => sizes.has(one.id));
    if (measured && scrollToCard(stack, at.index, list.scrollTop, room, gap) === null) asked.current = null;
  });

  // A press, the wheel or a finger on the board: the person says where it stands from here on.
  useEffect(() => {
    const board = holder.current!;
    const own = () => {
      asked.current = null;
    };
    const press = (event: PointerEvent) => {
      own();
      if (event.button === 0) down.current = true;
    };
    const up = () => {
      down.current = false;
    };
    // A release the page never heard of.
    const moved = (event: PointerEvent) => {
      if ((event.buttons & 1) === 0) up();
    };
    const passive = { capture: true, passive: true };
    board.addEventListener('pointerdown', press, passive);
    board.addEventListener('wheel', own, passive);
    board.addEventListener('touchmove', own, passive);
    window.addEventListener('pointerup', up, true);
    window.addEventListener('pointercancel', up, true);
    window.addEventListener('pointermove', moved, true);
    return () => {
      board.removeEventListener('pointerdown', press, passive);
      board.removeEventListener('wheel', own, passive);
      board.removeEventListener('touchmove', own, passive);
      window.removeEventListener('pointerup', up, true);
      window.removeEventListener('pointercancel', up, true);
      window.removeEventListener('pointermove', moved, true);
    };
  }, []);

  const onKeyDown = (event: KeyboardEvent) => {
    // A column's own controls (its menu) keep their keys.
    if ((event.target as Element | null)?.closest?.('.mg-board-head')) return;
    const here = at ?? (counts.some(Boolean) ? boardStep(counts, { column: counts.findIndex(Boolean), index: 0 }, 'Home') : null);
    if (!here) return;
    const card = shown[here.column]?.[here.index];
    const refuse = () => {
      if (!readOnly || typeof readOnly !== 'string') return;
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) onRefused?.(readOnly);
    };
    if (naming && !locked) {
      // `m` then a column's letter: the card to that column's end.
      setNaming(false);
      const column = columnOf(event.key, columns.length);
      if (column !== null && card) {
        event.preventDefault();
        event.stopPropagation();
        ask(card.id);
        move(card.id, { column, index: counts[column] ?? 0 });
      }
      return;
    }
    if (event.altKey && card) {
      const to = moveKey(counts, here, event.key);
      if (to) {
        if (locked) return refuse();
        event.preventDefault();
        event.stopPropagation();
        ask(card.id);
        return move(card.id, to);
      }
    }
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'Enter' && onControl(event)) return;
    if (event.key === 'Enter' && card) return (event.preventDefault(), onOpen?.(card));
    if (event.key === 'm' && card) return locked ? refuse() : (event.preventDefault(), event.stopPropagation(), setNaming(true));
    const to = at ? boardStep(counts, at, event.key) : here;
    if (to) {
      event.preventDefault();
      event.stopPropagation();
      const id = shown[to.column]?.[to.index]?.id ?? null;
      setPicked(id);
      if (id) ask(id);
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
    const index = Math.min(counts[column] ?? 0, landingAt(stacks[column]!, y - list.box.top + list.scroll, gap));
    return { id: '', column, index };
  };
  // Listen before a press starts. The browser can take a touch for scrolling and send
  // pointercancel before an effect scheduled by pointerdown gets to run.
  useLayoutEffect(() => {
    const onMove = (event: PointerEvent) => {
      const press = pressed.current;
      if (!press) return;
      if ((event.buttons & 1) === 0) return cancel();
      if (!press.movable) return;
      if (!drag && !dragging(press, { x: event.clientX, y: event.clientY })) return;
      carried.current = true;
      cancelAnimationFrame(frame.current);
      const { clientX: x, clientY: y } = event;
      frame.current = requestAnimationFrame(() => setDrag({ id: press.id, x, y, to: target(x, y) }));
    };
    const cancel = () => {
      cancelAnimationFrame(frame.current);
      pressed.current = null;
      setDrag(null);
    };
    const onUp = () => {
      // Only a release of a movable card can commit the drag.
      if (pressed.current?.movable && drag?.to) move(drag.id, drag.to);
      cancel();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !drag) return;
      event.preventDefault();
      event.stopPropagation();
      cancel();
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', cancel);
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', cancel);
      window.removeEventListener('keydown', onKey, true);
    };
  });

  const ghost = drag ? byId.get(drag.id) : undefined;
  return (
    <div ref={holder} class={cls('mg-board', names.board)} role="group" aria-label={label} data-readonly={locked ? '' : undefined} data-openable={onOpen ? '' : undefined} data-moving={moving ? '' : undefined} data-columns={look === 'open' ? 'open' : undefined} data-fit={fit === 'face' ? 'face' : undefined} data-naming={naming || undefined} data-count={countAt === 'end' ? 'end' : undefined} onKeyDown={onKeyDown}>
      <ListStanding label={label} shows={whole} shape="cards" across={4} gap={12} count={4} tall={CARD_HEIGHT} again={again} />
      {columns.map((column, c) => {
        const cards = shown[c]!;
        const top = tops[column.id] ?? 0;
        const height = heights[column.id] ?? 600;
        const stack = stacks[c]!;
        const window = inSight(stack, top, height, 4, gap);
        // Where a card dragged here would stand, the cards from there on moved down by its height.
        const room = drag ? heightOf(drag.id) + gap : 0;
        const over = column.limit !== undefined && cards.length > column.limit;
        const dropping = drag?.to && drag.to.column === c ? drag.to.index : null;
        // The cards in sight, and the one Tab reaches where it stands before or after them, in the column's order.
        const drawnAt = cards.slice(window.first, window.last).map((_, k) => window.first + k);
        const apart = cards.findIndex((one) => one.id === reached);
        if (apart >= 0 && apart < window.first) drawnAt.unshift(apart);
        else if (apart >= window.last) drawnAt.push(apart);
        return (
          <section key={column.id} class={cls('mg-board-column', names.column)} data-column-id={column.id} aria-label={column.name}>
            <header class={cls('mg-board-head', names.head)}>
              <span class="mg-board-letter" aria-hidden="true">
                {columnLetter(c)}
              </span>
              <span class="mg-board-name">{column.name}</span>
              {columnMenu && <IconButton label={`More for ${column.name}`} icon={columnMark} menu={columnMenu} menuContext={column.id} marked={column.marked} />}
              <span class="mg-board-count" data-over={over || undefined}>
                {isKnown(shows[c]!) && countSaid(cards.length, all[c]!.length, column.limit, query.trim() !== '')}
              </span>
              {column.says && <p class="mg-board-says">{column.says}</p>}
            </header>
            <div
              class={cls('mg-board-cards', names.cards)}
              role="list"
              onScroll={(event) => {
                const now = (event.currentTarget as HTMLElement).scrollTop;
                cancelAnimationFrame(frame.current);
                frame.current = requestAnimationFrame(() => setTops((was) => ({ ...was, [column.id]: now })));
              }}
            >
              {(shows[c]!.shows === 'reading' || firstSaying[c]) && <ListStanding label={label} shows={shows[c]!} silent={!firstSaying[c]} shape="cards" gap={gap} count={3} tall={CARD_HEIGHT} again={again} />}
              <div class="mg-board-space" style={{ height: `${stack.height + (dropping !== null ? room : 0)}px` }}>
                {drawnAt.map((index) => {
                  const card = cards[index]!;
                  const waiting = waitingOn(card, byId, columns);
                  const chosen = card.id === picked;
                  return (
                    <div
                      key={card.id}
                      class={cls(`mg-board-card${chosen ? ' is-picked' : ''}${drag?.id === card.id ? ' is-dragged' : ''}`, [names.card, chosen ? names.picked : ''].filter(Boolean).join(' ') || undefined)}
                      role="listitem"
                      tabIndex={card.id === reached ? 0 : -1}
                      data-card={card.id}
                      aria-label={`${card.title}${card.assignee ? `, ${card.assignee}` : ''}${waiting.length ? `, waits on ${waiting.length}` : ''}`}
                      ref={measure(card.id)}
                      style={{ top: `${stack.tops[index]! + (dropping !== null && index >= dropping && drag?.id !== card.id ? room : 0)}px`, height: fit === 'face' ? undefined : `${CARD_HEIGHT}px` }}
                      onFocus={() => setPicked(card.id)}
                      onPointerDown={(event) => {
                        if (event.button !== 0) return;
                        carried.current = false;
                        pressed.current = { id: card.id, x: event.clientX, y: event.clientY, movable: !locked };
                        setPicked(card.id);
                      }}
                      onClick={(event) => {
                        const held = event.ctrlKey || event.metaKey || event.shiftKey || event.altKey;
                        const title = event.target instanceof Element && !!event.target.closest('[data-card-title]');
                        if (!event.defaultPrevented && opensCard({ title, button: event.button, detail: event.detail, held, dragged: carried.current, control: onControl(event) })) onOpen?.(card);
                      }}
                    >
                      {face ? face(card, { waiting, query }) : <Face card={card} waiting={waiting} query={query} />}
                    </div>
                  );
                })}
                {dropping !== null && <div class="mg-board-drop" style={{ top: `${(stack.tops[dropping] ?? stack.height) - gap / 2 - 1}px` }} aria-hidden="true" />}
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

/**
 * Words with what a search found in them marked (gap 151), for a card's face of the app's as for the board's own.
 * @helper
 */
export function FoundWords({ text, query }: { text: string; query: string }) {
  return (
    <>
      {foundPieces(text, query).map((piece, at) =>
        piece.found ? (
          <mark key={at} class="mg-found">
            {piece.text}
          </mark>
        ) : (
          piece.text
        ),
      )}
    </>
  );
}

/** The board's own face of a card: its kind and title, its labels, who has it, and what it waits on. */
function Face({ card, waiting, query }: { card: BoardCard; waiting: readonly string[]; query: string }) {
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
      <span class="mg-board-title">
        <span data-card-title=""><FoundWords text={card.title} query={query} /></span>
      </span>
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
