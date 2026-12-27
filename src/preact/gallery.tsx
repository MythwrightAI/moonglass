// A view's rows as cards (decision 0036): a gallery of cards side by side, as many as fit across, or a list of one a
// line; a band's heading a line of its own. Only the lines in sight are drawn. The arrows go from card to card (keeping
// their place across), Home and End to the first and last, Enter or a double click opens one; rows are chosen as in a
// table: Ctrl or Cmd and a click, Shift and a click, Shift+Space, Ctrl+A, Esc. Each card is titled by the view's
// title field and shows a few of its other fields, tinted by the view's colours. The rules are `src/core/layouts.ts`.
// With a `cover` (decision 0138, gap 139) a card is the app's picture over a line of the app's, with no box of its own,
// as Mythwright's mockups are: the picture boxed by the line's edge (dashed where the app says), a press on it opening
// the card, and each card as wide as `width` where `fixed` says so.

import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Avatar } from './avatar.tsx';
import { LinkedRows } from './linked.tsx';
import { ChoiceTag } from './tagselect.tsx';
import { linkedIds, shownCell } from '../core/cells.ts';
import { pressOf } from '../core/commands.ts';
import { cardFields, cardStep, columnsIn, linesInSight, linesOf } from '../core/layouts.ts';
import type { Picked } from '../core/picking.ts';
import { NOTHING_PICKED, pickAll, pickClick, pickStretch } from '../core/picking.ts';
import type { Stands } from '../core/stands.ts';
import { linesToFill, listShows } from '../core/stands.ts';
import type { Shown } from '../core/views.ts';
import type { Field, Row } from '../core/windowed.ts';
import type { RowKey } from './rowkey.ts';
import { ListStanding } from './liststanding.tsx';
import { keyAt, usePlaced } from './rowkey.ts';

const GAP = 12;
const CARD_WIDTH = 220;
const BAND_LINE = 34;
/** Under a cover: 6 px, then a line of 20. */
const COVER_LINE = 26;

export interface CardsProps {
  /** What the view shows, in order (rows and bands' headings), and each row's colour. */
  shown: readonly Shown[];
  colourAt?: (index: number) => string | null;
  /** The colour of one of its fields, by the field's id (moonglass-218). */
  cellColourAt?: (index: number, field: string) => string | null;
  /** The fields shown on a card, the title first. */
  fields: readonly Field[];
  /** The first other text and a wrapping foot of tags in place of labelled fields. */
  fieldLook?: 'tags';
  title: Field | undefined;
  label: string;
  /** One card a line, across the width, its fields side by side. */
  list?: boolean;
  picked?: Picked;
  onPick?: (next: Picked) => void;
  /** Told a card opened: its row and its place in what the view shows. */
  onOpen?: (row: Row, index: number) => void;
  /** What a row is known by, whatever its place, so that a press begun on one ends on it though others come above it. */
  rowKey?: RowKey;
  /** A card's least height, its least width, the room round the cards and between them (decision 0131, gap 175). */
  least?: number;
  width?: number;
  room?: number;
  gap?: number;
  /** The room over the first line, where it differs from `room` (Mythwright's mockups: 4 over, 20 at the sides). */
  roomTop?: number;
  /** Each card exactly `width` wide, as many as fit, in place of sharing the line's width. */
  fixed?: boolean;
  /** The app's picture over each card (decision 0138): what it draws, and its edge dashed (a variant). */
  cover?: (row: Row) => { body: ComponentChildren; edge?: 'dashed' };
  /** How tall the picture is; by default five eighths of the card's width. */
  coverHeight?: number;
  /** What a card with a cover says under it, in place of its title alone. */
  line?: (row: Row) => ComponentChildren;
  /**
   * A grouped view's bands as their headings (the usual), or as a rule between one group and the next with no words
   * (`rules`, gap 235, Mythwright's mockups): `ruleRoom` px under the group's last cards and as much over the next.
   */
  bands?: 'heads' | 'rules';
  ruleRoom?: number;
  /**
   * How the rows stand (moonglass-214): with nothing said, cards that hold nothing are taken as still being read. What Try
   * again asks where they could not be, and what is said where there are known to be none.
   */
  stands?: Stands;
  again?: () => void;
  empty?: ComponentChildren;
}

/**
 * Rows as a gallery of cards, or a list of one a line, with a cover picture where the app has one.
 * @panel
 * @also gallery of photographs, grid of pictures, thumbnails, tiles, products, collection, objects
 * @not a card is a row of a table, with one picture; several pictures of one thing are `Attachments`.
 */
export function Cards({ shown, colourAt, cellColourAt, fields, fieldLook, title, label, list = false, picked: given = NOTHING_PICKED, onPick: tell, onOpen, rowKey, least = 0, width = CARD_WIDTH, room = GAP, gap: between = GAP, roomTop = room, fixed = false, cover, coverHeight = Math.round((width * 5) / 8), line: lineOf, bands = 'heads', ruleRoom = 18, stands, again, empty }: CardsProps) {
  const rowAt = (index: number) => (shown[index] && !('band' in shown[index]!) ? (shown[index] as { row: Row }).row : undefined);
  const [picked, onPick] = usePlaced(given, tell, shown.length, rowKey && ((index) => (rowAt(index) ? rowKey(rowAt(index)!, index) : undefined)));
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 800, height: 400 });
  const [scrollTop, setScrollTop] = useState(0);
  const [at, setAt] = useState<number | null>(null);
  const moved = useRef(false);
  const tagged = fieldLook === 'tags' && (list || !cover);
  const { words, tags } = cardFields(fields, title);
  const rest = fields.filter((one) => one.id !== title?.id).slice(0, list ? 5 : 4);
  const columns = list ? 1 : columnsIn(size.width - 2 * room, width, between);
  const minimum = list ? 40 - between : Math.max(96, least);
  const cardLine = tagged ? minimum + between : list ? 40 : Math.max(least, cover ? coverHeight + COVER_LINE : 34 + 22 * rest.length + 20) + between;
  // As rules, a band is the room under a group and over the next with its rule (less the gap the cards' line has), and
  // the first is nothing.
  const ruled = bands === 'rules';
  const bandLine = ruled ? 2 * ruleRoom + 1 - between : BAND_LINE;
  // Measure only mounted grid rows. When an overscan row above the viewport changes height,
  // move the scroll origin by the same amount, keeping the first visible line in place. The heights are kept as rows
  // change: put back to the least, the lines above would move what is being read. One in sight is measured again.
  const heights = useMemo(() => new Map<number, number>(), [columns, size.width, tagged, between, minimum]);
  const [revision, revise] = useState(0);
  const adjust = useRef(0);
  const lines = useMemo(() => linesOf(shown, columns, cardLine, bandLine, ruled ? 0 : bandLine, heights), [shown, columns, cardLine, bandLine, ruled, heights, revision]);
  const height = lines.length ? lines.at(-1)!.top + lines.at(-1)!.height : 0;
  const sight = linesInSight(lines, scrollTop, size.height);
  const pickable = (index: number) => Boolean(shown[index]) && !('band' in shown[index]!);
  const firstCard = shown.findIndex((one) => !('band' in one));
  const here = at !== null && pickable(at) ? at : firstCard;

  useLayoutEffect(() => {
    const element = box.current!;
    const watch = new ResizeObserver(([entry]) => entry && setSize({ width: entry.contentRect.width, height: entry.contentRect.height }));
    watch.observe(element);
    let asked: number | null = null;
    const onScroll = () => {
      if (asked === null) asked = requestAnimationFrame(() => ((asked = null), setScrollTop(element.scrollTop)));
    };
    element.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      watch.disconnect();
      element.removeEventListener('scroll', onScroll);
      if (asked !== null) cancelAnimationFrame(asked);
    };
  }, []);

  useLayoutEffect(() => {
    if (!tagged) return;
    const root = box.current!;
    if (adjust.current) {
      root.scrollTop += adjust.current;
      adjust.current = 0;
      setScrollTop(root.scrollTop);
    }
    const watch = new ResizeObserver(entries => {
      let changed = false;
      for (const entry of entries) {
        const index = Number(entry.target.getAttribute('aria-rowindex')) - 1;
        const line = lines[index];
        const height = entry.contentRect.height + between;
        if (!line || !entry.contentRect.height || line.height === height) continue;
        heights.set(index, height);
        if (roomTop + line.top + line.height - between <= root.scrollTop) adjust.current += height - line.height;
        changed = true;
      }
      if (changed) revise(n => n + 1);
    });
    root.querySelectorAll('.mg-cards-line').forEach(element => watch.observe(element));
    return () => watch.disconnect();
  }, [tagged, lines, sight.first, sight.last, heights, roomTop, between]);

  // A card reached by the keys is scrolled to and given the keyboard, once it is drawn.
  useLayoutEffect(() => {
    if (!moved.current || here < 0) return;
    const line = lines.find((one) => 'cards' in one && one.cards.includes(here));
    const element = box.current!;
    if (line && (line.top < element.scrollTop || line.top + line.height > element.scrollTop + element.clientHeight)) {
      element.scrollTop = Math.max(0, line.top - (line.top < element.scrollTop ? 0 : element.clientHeight - line.height));
      setScrollTop(element.scrollTop);
    }
    const card = element.querySelector<HTMLElement>(`[data-card-at="${here}"]`);
    if (card) {
      card.focus({ preventScroll: true });
      moved.current = false;
    }
  });

  const go = (to: number | null) => {
    if (to === null || !pickable(to)) return;
    moved.current = true;
    setAt(to);
  };
  const rowOf = (index: number): Row => rowAt(index) ?? {};

  const onKeyDown = (event: KeyboardEvent) => {
    if ((event.target as HTMLElement).closest('input, textarea, button.mg-linked-row')) return;
    const press = pressOf(event);
    if (!press || here < 0) return;
    const step = cardStep(lines, here, event.key);
    let done = true;
    if (step !== null && !event.altKey && !event.ctrlKey && !event.metaKey) {
      // Shift and an arrow stretch the rows chosen over every card between, in the view's order.
      if (event.shiftKey && onPick) onPick(pickStretch(picked, here, step, pickable));
      go(step);
    } else if (press === 'enter') onOpen?.(rowOf(here), here);
    else if (press === 'shift+space' && onPick) onPick(pickClick(picked, here, 'toggle', pickable));
    else if ((press === 'ctrl+a' || press === 'meta+a') && onPick) onPick(pickAll(shown.length, pickable));
    else if (press === 'escape' && onPick && picked.rows.size) onPick(NOTHING_PICKED);
    else done = false;
    if (done) {
      event.preventDefault();
      event.stopPropagation();
    }
  };

  const drawn = lines.slice(sight.first, sight.last);
  const shows = listShows(shown.length, stands);
  return (
    <div data-tags={tagged || undefined} class={`mg-cards${list ? ' mg-cards-list' : ''}`} ref={box} role="grid" aria-label={label} aria-multiselectable={onPick ? true : undefined} aria-rowcount={shows.shows === 'reading' ? -1 : lines.length} aria-busy={shows.shows === 'reading' || undefined} style={{ '--mg-reading-room': `${roomTop}px ${room}px ${room}px` }} onKeyDown={onKeyDown}>
      <ListStanding label={label} shows={shows} shape="cards" across={columns} gap={between} tall={cardLine - between} count={columns * linesToFill(size.height, cardLine, 2, 6)} again={again} />
      {shows.shows === 'empty' && empty && <div class="mg-list-empty">{empty}</div>}
      <div class="mg-cards-room" hidden={!lines.length} style={{ height: `${height + between}px`, margin: `${roomTop}px ${room}px ${room}px` }}>
        {drawn.map((line, n) => {
          const index = sight.first + n;
          if ('band' in line) {
            return ruled ? (
              <div key={`band-${index}`} class="mg-cards-rule" role="row" aria-rowindex={index + 1} aria-label={line.band} data-first={line.top === 0 || undefined} style={{ top: `${line.top + ruleRoom - between}px` }} />
            ) : (
              <div key={`band-${index}`} class="mg-cards-band" role="row" aria-rowindex={index + 1} style={{ top: `${line.top}px` }}>
                <div role="rowheader">{line.band}</div>
              </div>
            );
          }
          return (
            <div key={`line-${list && rowKey ? keyAt(rowKey, rowOf(line.cards[0]!), line.cards[0]!) : index}`} class="mg-cards-line" role="row" aria-rowindex={index + 1} style={{ top: `${line.top}px`, height: tagged ? undefined : `${line.height - between}px`, minHeight: tagged ? `${minimum}px` : undefined, gap: `${between}px`, gridTemplateColumns: fixed ? `repeat(${columns}, ${width}px)` : `repeat(${columns}, minmax(0, 1fr))` }}>
              {line.cards.map((card) => {
                const row = rowOf(card);
                const text = tagged && !list && words ? shownCell(words, row[words.id]) : '';
                const isPicked = picked.rows.has(card);
                const pictured = cover && !list ? cover(row) : null;
                return (
                  <div
                    key={keyAt(rowKey, row, card)}
                    data-press={rowKey ? `${label}:${keyAt(rowKey, row, card)}` : undefined}
                    class={`mg-card${isPicked ? ' mg-card-picked' : ''}${pictured ? ' mg-card-covered' : ''}`}
                    role="gridcell"
                    tabIndex={card === here ? 0 : -1}
                    data-card-at={card}
                    data-colour={colourAt?.(card) ?? undefined}
                    aria-selected={onPick ? isPicked : undefined}
                    onFocus={() => card !== at && setAt(card)}
                    onClick={(event) => {
                      setAt(card);
                      if (!onPick) return;
                      if (event.shiftKey || event.ctrlKey || event.metaKey) onPick(pickClick(picked, card, event.shiftKey ? 'range' : 'toggle', pickable));
                      else if (picked.rows.size) onPick(NOTHING_PICKED);
                    }}
                    onDblClick={() => onOpen?.(row, card)}
                  >
                    {onPick && <span class="mg-pick" data-on={isPicked ? 'true' : 'false'} aria-hidden="true" onClick={(event) => (event.stopPropagation(), onPick(pickClick(picked, card, event.shiftKey ? 'range' : 'toggle', pickable)), setAt(card))} />}
                    {pictured ? (
                      <>
                        <div class="mg-card-cover" data-edge={pictured.edge} style={{ height: `${coverHeight}px` }} onClick={(event) => !(event.shiftKey || event.ctrlKey || event.metaKey) && onOpen?.(row, card)}>
                          {pictured.body}
                        </div>
                        <div class="mg-card-line">{lineOf ? lineOf(row) : <span class="mg-card-title">{title ? shownCell(title, row[title.id]) || 'Untitled' : 'Untitled'}</span>}</div>
                      </>
                    ) : (
                      <div class="mg-card-title" data-colour={(title && cellColourAt?.(card, title.id)) ?? undefined}>{title ? shownCell(title, row[title.id]) || 'Untitled' : 'Untitled'}</div>
                    )}
                    {text && words && <div class="mg-card-words" data-colour={cellColourAt?.(card, words.id) ?? undefined}>{text}</div>}
                    {tagged && (
                      <div class="mg-card-tags">
                        {tags.map(field => (
                          <CardValues key={field.id} field={field} row={row} current={card === here} colour={cellColourAt?.(card, field.id)} />
                        ))}
                      </div>
                    )}
                    {!pictured && !tagged && <dl class="mg-card-fields">
                      {rest.map((field) => (
                        <div key={field.id} class="mg-card-field">
                          <dt>{field.name}</dt>
                          <dd data-colour={cellColourAt?.(card, field.id) ?? undefined}>{shownCell(field, row[field.id]) || '—'}</dd>
                        </div>
                      ))}
                    </dl>}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function CardValues({ field, row, current, colour }: { field: Field; row: Row; current: boolean; colour?: string | null }) {
  const value = row[field.id];
  const values = field.cardTags || field.kind === 'link' ? linkedIds(value) : [shownCell(field, value)].filter(Boolean);
  return (
    <>
      {values.map((item, i) => {
        const person = typeof field.cardTags === 'function' && (field.cardTags(item) ?? { id: item, name: item });
        return (
          <span key={i} class="mg-card-value" data-colour={colour ?? undefined}>
            <span class="mg-card-label">{field.name} </span>
            {person ? (
              <>
                <span aria-hidden="true"><Avatar who={person} size="small" coloured /></span>
                {person.name}
              </>
            ) : field.kind === 'link' ? (
              <LinkedRows field={field} value={item} tabIndex={current ? 0 : -1} />
            ) : (
              <ChoiceTag option={item} tone={field.tones?.[item]} />
            )}
          </span>
        );
      })}
    </>
  );
}
