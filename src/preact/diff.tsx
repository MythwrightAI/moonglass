// Two texts' difference (decision 0087), as a review shows a change: in one column (each line's number in the older
// text and the newer, − and + in a gutter) or side by side; lines taken out on the error ink's ground and put in on the
// go ink's, the words that changed deeper; long runs of kept lines folded round the changes, opened by a press or
// Enter. Drawn a row at a time, so a long file stays fast; n and p (or F7 and Shift+F7) go to the next and previous
// change, as the bar's arrows do, and go on into the next piece of a file inside `DiffPieces`. The rules are `core/diff.ts`.

// An app may say something of a line (moonglass-236): `notes` gives each its words, drawn as a mark beside its number, and what
// stands under it, a thread, with the lines after it moved clear by its height as it grows. With `onLine` a line is chosen:
// by a press on its number, or by ↑ ↓ (← → between two sides) and Enter.
//
//   <DiffView older={was} newer={now} label="folder.rs" onLine={setAsked}
//     notes={threads.map((one) => ({ side: 'newer', line: one.line, says: '2 comments', under: <Replies … /> }))} />

import type { ComponentChildren } from 'preact';
import { useContext, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { DiffLine, DiffNote, DiffPlace, Folded, Piece, SideRow } from '../core/diff.ts';
import { changeEnd, changeStart, changeStep, changeTop, changesIn, diffLines, diffSaid, firstNumber, foldedLines, foldSaid, lineStep, placeKey, placeOfLine, placesOf, rowKeyOf, sideBySide, threadIdentity, threadsByRow, wholeRow } from '../core/diff.ts';
import { focusLater } from '../core/keyboard.ts';
import { tooltip } from '../core/tooltip.ts';
import { spaced, windowIn } from '../core/windowed.ts';
import { DiffPiecesContext, type DiffPiece } from './diffpieces.tsx';
import { bringRound, diffWidth, revealEdit, slideDiff } from './diffscroll.ts';
import { IconButton } from './head.tsx';
import { useRowHeight } from './scale.ts';
import { Segmented } from './tabstrip.tsx';

export interface DiffViewProps {
  older: string;
  newer: string;
  /**
   * The line of its file each side begins at, where the texts are a piece of one: 1 where nothing is said. A patch's
   * `@@ -40,7 +43,9 @@` is `olderFrom={40} newerFrom={43}`, one DiffView for each piece. What is not a whole number
   * of 1 or more counts as 1. The margin, `notes`, `onLine` and what is spoken all go by these numbers.
   */
  olderFrom?: number;
  newerFrom?: number;
  label: string;
  /** In one column (the default) or side by side: the app's, where it keeps the person's choice. */
  layout?: 'one' | 'side';
  /** Wrap long lines by default, or scroll both columns together with their gutters fixed. */
  long?: 'wrap' | 'scroll';
  onLayout?: (layout: 'one' | 'side') => void;
  /** How many kept lines stand either side of a change before the rest is folded. */
  around?: number;
  /** What each side is called, in both layouts (older first), by default: `Before`, `After`. */
  names?: [string, string];
  /** The tallest the box grows before it scrolls, as CSS. */
  tall?: string;
  /** What heads the bar. */
  head?: ComponentChildren;
  /** What is said of a line: its mark's words, and what stands under it. A run of kept lines that would hide one is not folded. */
  notes?: ReadonlyArray<DiffNote<ComponentChildren>>;
  /** Told a line chosen, by a press on its number or by the keys and Enter. Without it no line is chosen. */
  onLine?: (place: DiffPlace) => void;
  /** What choosing one does, said as its number is pointed at. */
  lineSaid?: string;
}

/** What a line's number does and says: chosen by a press, marked where something is said of it. */
interface Choosing {
  at: string | null;
  notes: ReadonlyMap<string, DiffNote<ComponentChildren>>;
  onLine?: (place: DiffPlace) => void;
  said: string;
}

/** A line's number, the one it is known by: pressed it is the line chosen, and its mark says what is said of it. */
function Num({ line, side, choosing }: { line: DiffLine; side: 'older' | 'newer'; choosing: Choosing }) {
  const place = placeOfLine(line);
  const number = line[side];
  if (number === null) return <span class="mg-diff-num" />;
  // Both numbers of a kept line choose its newer place. Only that number carries the mark.
  const note = place.side === side ? choosing.notes.get(placeKey(place)) : undefined;
  const mark = note?.says && <span class="mg-diff-note" role="img" aria-label={note.says} {...tooltip(note.says)} />;
  if (!choosing.onLine)
    return (
      <span class="mg-diff-num">
        {mark}
        {number}
      </span>
    );
  return (
    <span class="mg-diff-num is-pressed-for" {...(note?.says ? {} : tooltip(choosing.said))} onClick={() => choosing.onLine!(place)}>
      {mark}
      {number}
    </span>
  );
}


/** A line's words, those that changed marked. */
function Words({ pieces }: { pieces: readonly Piece[] }) {
  return (
    <span class="mg-diff-ink">
      {pieces.map((one, k) => (one.kind === 'same' || pieces.length === 1 ? <span key={k}>{one.text}</span> : one.kind === 'added' ? <ins key={k}>{one.text}</ins> : <del key={k}>{one.text}</del>))}
      {pieces.every((one) => !one.text) && ' '}
    </span>
  );
}

const MARK = { same: ' ', removed: '−', added: '+' } as const;

/** One line in one column: its two numbers, its mark, its words. */
function OneLine({ line, choosing }: { line: DiffLine; choosing: Choosing }) {
  return (
    <div class={`mg-diff-line${choosing.at === placeKey(placeOfLine(line)) ? ' is-line' : ''}`} data-kind={line.kind}>
      <Num line={line} side="older" choosing={choosing} />
      <Num line={line} side="newer" choosing={choosing} />
      <span class="mg-diff-mark" aria-label={line.kind === 'same' ? undefined : line.kind}>
        {MARK[line.kind]}
      </span>
      <span class="mg-diff-text">
        <Words pieces={line.pieces} />
      </span>
    </div>
  );
}

/** One side of a row side by side: its number, its mark and its words, or empty where nothing stands there. */
function Side({ line, side, choosing }: { line: DiffLine | null; side: 'older' | 'newer'; choosing: Choosing }) {
  if (!line) return <div class="mg-diff-side is-empty" />;
  return (
    <div class={`mg-diff-side${choosing.at === placeKey(placeOfLine(line)) ? ' is-line' : ''}`} data-kind={line.kind}>
      <Num line={line} side={side} choosing={choosing} />
      <span class="mg-diff-mark">{MARK[line.kind]}</span>
      <span class="mg-diff-text">
        <Words pieces={line.pieces} />
      </span>
    </div>
  );
}

/** The outer box stays as wide as the scroll area so the inner one can stick to its left edge. */
function Thread({ lines, one, index, place, children }: {
  lines: readonly DiffLine[];
  one: DiffLine | Folded | SideRow;
  index: number;
  place: DiffPlace;
  children: ComponentChildren;
}) {
  const previous = useRef<ReturnType<typeof threadIdentity> | null>(null);
  const identity = threadIdentity(previous.current, lines, one);
  useLayoutEffect(() => { previous.current = identity; });
  return (
    <div class="mg-diff-thread" data-index={index}>
      <div key={identity.revision} class="mg-diff-under" data-under={placeKey(place)} role="group" aria-label={`Line ${place.line}${place.side === 'older' ? ', taken out' : ''}`}>
        {/* A comparison said under a line is no piece of the file: it stands alone (moonglass-397). */}
        <div class="mg-diff-under-box">
          <DiffPiecesContext.Provider value={null}>{children}</DiffPiecesContext.Provider>
        </div>
      </div>
    </div>
  );
}

/** A row's or a thread's height as it is laid out, in fractions: a dialog that grows as it opens draws it smaller than that. */
const laidTall = (node: HTMLElement) => parseFloat(getComputedStyle(node).height) || 0;

const NO_NOTES: ReadonlyArray<DiffNote<ComponentChildren>> = [];

/**
 * Two versions of a text side by side or in one column, what changed marked, the rest folded.
 * @panel
 * @also compare, changes, versions, review
 */
export function DiffView({ older, newer, olderFrom = 1, newerFrom = 1, label, layout: asked, long = 'wrap', onLayout, around = 3, names = ['Before', 'After'], tall = '420px', head, notes: given, onLine, lineSaid = 'Choose this line' }: DiffViewProps) {
  const notes = given ?? NO_NOTES;
  const review = !!given || !!onLine;
  const [own, setOwn] = useState<'one' | 'side'>('one');
  const layout = asked ?? own;
  const [opened, setOpened] = useState<ReadonlySet<number>>(new Set());
  const lines = useMemo(() => diffLines(older, newer, olderFrom, newerFrom), [older, newer, olderFrom, newerFrom]);
  const counts = useMemo(() => diffSaid(lines), [lines]);
  // The margin holds the last number either side shows.
  const digits = useMemo(() => {
    const last = (text: string, from: number) => (text ? firstNumber(from) + text.split('\n').length - 1 : 0);
    return Math.max(2, String(Math.max(last(older, olderFrom), last(newer, newerFrom))).length);
  }, [older, newer, olderFrom, newerFrom]);
  const said = new Map(notes.map((one) => [placeKey(one), one]));
  const noted = [...said.keys()].sort().join(' ');
  const folded = useMemo(() => foldedLines(lines, around, opened, new Set(noted ? noted.split(' ') : [])), [lines, around, opened, noted]);
  const rows: Array<DiffLine | Folded | SideRow> = useMemo(() => (layout === 'side' ? sideBySide(folded) : folded), [folded, layout]);
  // A note can be just a dot. Only rows with content below the line stay mounted.
  const held = [...said.values()].filter(note => note.under != null && note.under !== false).map(placeKey).sort().join(' ');
  const unders = useMemo(() => threadsByRow(rows, new Set(held ? held.split(' ') : [])), [held, rows]);
  const changes = useMemo(() => changesIn(rows).map(index => {
    // A pure insertion has no mark on the old line. Its partner follows the run of removals.
    const first = rows[index]!;
    if (first.kind !== 'removed' || first.pieces.some(piece => piece.kind !== 'same')) return index;
    let added = index + 1;
    while (rows[added]?.kind === 'removed') added++;
    return rows[added]?.kind === 'added' ? added : index;
  }), [rows]);
  const [at, setAt] = useState<number | null>(null);
  const row = useRowHeight(20);
  const box = useRef<HTMLDivElement>(null);
  // The line the keys are on, known by its number and never by its place.
  const [on, setOn] = useState<DiffPlace | null>(null);
  // The keyboard goes back to the lines where what it was in is taken from under one: a reply posted or called off, though the
  // thread stays. A frame later, and only where nothing has it: a reply answered in its thread gives it to that reply itself.
  const within = useRef<Element | null>(null);
  useLayoutEffect(() => {
    if (!within.current || within.current.isConnected) return;
    within.current = null;
    if (carry?.thread) return;
    focusLater(() => (document.activeElement === null || document.activeElement === document.body ? box.current : null), { still: true });
  });

  useLayoutEffect(() => setOn(null), [lines]);
  const revealLine = useRef<number | null>(null);
  const scroll = long === 'scroll';
  useLayoutEffect(() => {
    if (!scroll) return;
    const el = box.current!;
    el.style.setProperty('--mg-diff-ink', diffWidth(el, lines) + 'px');
  }, [scroll, lines, row]);
  useLayoutEffect(() => {
    if (!scroll) return;
    const el = box.current!;
    const slide = () => slideDiff(el);
    el.addEventListener('scroll', slide, { passive: true });
    document.addEventListener('selectionchange', slide);
    return () => {
      el.removeEventListener('scroll', slide);
      document.removeEventListener('selectionchange', slide);
    };
  }, [scroll]);
  const [view, setView] = useState({ top: 0, height: 400, width: 0 });
  useLayoutEffect(() => {
    const el = box.current!;
    const read = () => setView((was) => (was.top === el.scrollTop && was.height === el.clientHeight && was.width === el.clientWidth ? was : { top: el.scrollTop, height: el.clientHeight, width: el.clientWidth }));
    const watch = new ResizeObserver(read);
    watch.observe(el);
    el.addEventListener('scroll', read, { passive: true });
    read();
    return () => {
      watch.disconnect();
      el.removeEventListener('scroll', read);
    };
  }, []);

  // Estimate once for a given column width. A monospace cell is about 0.6 em.
  // Tabs, word breaks and fallback fonts are settled by the browser as rows come into sight.
  const rooms = useMemo(() => {
    const extra = new Map<number, number>();
    if (scroll || !view.width) return extra;
    const side = layout === 'side';
    const gutters = side ? 1 : 2;
    const cells = Math.max(1, Math.floor((view.width / (side ? 2 : 1) - 12 * gutters - 10) / (row * 0.36)) - digits * gutters - 2);
    const length = (line: DiffLine | null) => line?.pieces.reduce((n, piece) => n + piece.text.length, 0) ?? 0;
    rows.forEach((line, index) => {
      if (line.kind === 'fold') return;
      const n = line.kind === 'pair' ? Math.max(length(line.left), length(line.right)) : length(line);
      if (n > cells) extra.set(index, (Math.ceil(n / cells) - 1) * row);
    });
    return extra;
  }, [scroll, rows, view.width, layout, digits, row, unders]);
  const [revision, revise] = useState(0);
  const space = useMemo(() => spaced(row, rows.length, Array.from(rooms, ([at, px]) => ({ at, px }))), [rooms, revision, row, rows.length]);
  const sight = windowIn(space, view.top, view.height, row, rows.length, 12);
  const visible = Array.from({ length: sight.last - sight.first }, (_, i) => sight.first + i);
  const indices = unders.size ? [...new Set([...visible, ...unders.keys()])].sort((a, b) => a - b) : visible;
  // A reply can grow without rendering its parent. Reuse the normal row measurement pass.
  useLayoutEffect(() => {
    if (!unders.size) return;
    const watch = new ResizeObserver(() => revise(n => n + 1));
    for (const node of box.current!.firstElementChild!.children) {
      if (node.hasAttribute('data-index')) watch.observe(node);
    }
    return () => watch.disconnect();
  }, [rooms, unders, row]);
  const anchor = useRef<{ index: number; offset: number } | null>(null);
  // Read the outgoing DOM before reconciliation. The switch has already taken focus,
  // so remember the last thread independently of document.activeElement.
  const lastThread = useRef<string | null>(null);
  const restoredTop = useRef<number | null>(null);
  type Place = { key: string; offset: number; thread: boolean };
  const previous = useRef<{ layout: string; lines: typeof lines; read: () => Place | null } | null>(null);
  const restore = useRef<Place | null>(null);
  const carry = review && previous.current?.lines === lines && previous.current.layout !== layout
    ? previous.current.read() : null;
  useLayoutEffect(() => {
    previous.current = review ? { layout, lines, read() {
      const el = box.current!;
      const top = el.getBoundingClientRect().top + el.clientTop;
      const visible = (node: Element) => {
        const rect = node.getBoundingClientRect();
        return rect.bottom > top && rect.top < top + el.clientHeight;
      };
      const thread = lastThread.current && el.querySelector<HTMLElement>(`[data-under="${lastThread.current}"]`);
      if (thread && visible(thread))
        return { key: thread.dataset.under!, offset: thread.getBoundingClientRect().top - top, thread: true };
      const chosen = el.querySelector('.is-line');
      if (chosen && on && visible(chosen))
        return { key: placeKey(on), offset: chosen.getBoundingClientRect().top - top, thread: false };
      const index = space.at(el.scrollTop);
      const first = rows[index];
      if (!first) return null;
      const place = placesOf(first)[0];
      return { key: place ? placeKey(place) : rowKeyOf(first), offset: space.top(index) - el.scrollTop, thread: false };
    } } : null;
  });
  const jumping = useRef<number | null>(null);
  // Where this box is scrolled to for the change marked at row `to`, its words at `mark` and its line ending at `bottom`.
  // Where the first line is what has to stand whole, it is `first` high, or as high as is known so far.
  const boxTop = (to: number, mark: number, bottom: number, first?: number) => {
    const start = changeStart(rows, to);
    const held = wholeRow(rows, to);
    const ends = held === to ? bottom : space.top(held) + (first ?? space.tall(held));
    return changeTop(mark, ends, box.current!.clientHeight, start < to ? space.top(Math.max(0, start - 2)) : undefined);
  };
  useLayoutEffect(() => {
    setAt(null);
    revealLine.current = null;
    restore.current = carry;
    if (carry) anchor.current = null;
    jumping.current = scroll && !carry ? changes[0] ?? null : null;
    const el = box.current!;
    el.scrollLeft = 0;
    if (jumping.current !== null) el.scrollTop = jumping.current * row;
  }, [lines, layout, scroll]);
  useLayoutEffect(() => {
    const el = box.current!;
    if (scroll) {
      el.style.setProperty('--mg-diff-view', el.clientWidth + 'px');
      el.style.setProperty('--mg-diff-left', -el.scrollLeft + 'px');
    }
    if (anchor.current) {
      el.scrollTop = space.top(anchor.current.index) + anchor.current.offset;
      const top = el.scrollTop;
      setView(was => was.top === top ? was : { ...was, top });
      anchor.current = null;
    }
    const children = el.firstElementChild!.children;
    const drawn = unders.size ? el.querySelectorAll<HTMLElement>(':scope > .mg-diff-space > .mg-diff-row') : children;
    // Read all heights before writing positions. Keep fractional heights until the end of
    // each row, just as offsetHeight did when the threads were inside it.
    const positions: [HTMLElement, number][] = [];
    let changed = false;
    for (let k = 0; k < drawn.length; k++) {
      const index = indices[k]!;
      const threads = unders.get(index);
      if (scroll && !threads) continue;
      let node = drawn[k] as HTMLElement;
      let height = threads ? laidTall(node) : node.offsetHeight;
      if (threads) {
        for (let n = 0; n < threads.length; n++) {
          node = node.nextElementSibling as HTMLElement;
          positions.push([node, space.top(index) + height]);
          height += laidTall(node);
        }
        height = Math.round(height);
      }
      if (!height || height === space.tall(index)) continue;
      if (height === row) rooms.delete(index);
      else rooms.set(index, height - row);
      changed = true;
    }
    for (const [node, top] of positions) node.style.top = top + 'px';
    if (changed) {
      // Wait for the new spacer height before restoring the partly visible row.
      const index = space.at(el.scrollTop);
      anchor.current = { index, offset: el.scrollTop - space.top(index) };
      revise(n => n + 1);
      return;
    }
    const keep = restore.current;
    if (keep && el.clientHeight) {
      const index = rows.findIndex(one => one.kind === 'fold' ? rowKeyOf(one) === keep.key :
        placesOf(one).some(place => placeKey(place) === keep.key));
      const before = el.scrollTop;
      restore.current = null;
      if (index >= 0) {
        const item = drawn[indices.indexOf(index)];
        const node = keep.thread ? el.querySelector<HTMLElement>(`:scope > .mg-diff-space > .mg-diff-thread > [data-under="${keep.key}"]`) : item?.firstElementChild;
        if (node) {
          const rect = node.getBoundingClientRect();
          const offset = keep.thread ? Math.max(0, Math.min(keep.offset, el.clientHeight - rect.height)) : keep.offset;
          el.scrollTop += rect.top - el.getBoundingClientRect().top - el.clientTop - offset;
        } else {
          // Bring a virtual line into the measured window first.
          el.scrollTop = space.top(index) - keep.offset;
          if (!item) restore.current = keep;
        }
        const top = el.scrollTop;
        restoredTop.current = top;
        // The rows that come into sight here are measured next, and lines that wrap may be taller than was reckoned: the
        // place is put right again after each measuring, until nothing moves it.
        if (Math.abs(top - before) > 1) {
          restore.current = keep;
          revise(n => n + 1);
        }
        setView(was => was.top === top ? was : { ...was, top });
      }
    }
    if (jumping.current !== null) {
      if (!el.clientWidth) return;
      const to = jumping.current;
      const held = wholeRow(rows, to);
      const lineOf = (index: number) => drawn[indices.indexOf(index)]?.firstElementChild as HTMLElement | undefined;
      const target = lineOf(to);
      if (scroll && target) revealEdit(el, target);
      const mark = target?.querySelector('ins, del')?.getClientRects()[0];
      const top = mark ? mark.top - el.getBoundingClientRect().top + el.scrollTop : space.top(to);
      const bottom = target ? target.getBoundingClientRect().bottom - el.getBoundingClientRect().top - el.clientTop + el.scrollTop : space.top(to) + space.tall(to);
      el.scrollTop = boxTop(to, top, bottom, lineOf(held)?.offsetHeight);
      // The marked row may be far below the beginning scrolled to and never drawn: only a row that comes into sight
      // here is waited for, so that nothing is left to pull the box back later (moonglass-400).
      const sight = windowIn(space, el.scrollTop, el.clientHeight, row, rows.length, 0);
      if ([to, held].some(index => index >= sight.first && index < sight.last && !lineOf(index))) {
        const { scrollTop, clientHeight } = el;
        setView(was => was.top === scrollTop && was.height === clientHeight ? was : { ...was, top: scrollTop, height: clientHeight });
        return;
      }
      if (scroll && !target) el.scrollLeft = 0;
      jumping.current = null;
    }
    if (revealLine.current !== null) {
      const index = revealLine.current;
      const line = drawn[indices.indexOf(index)]?.firstElementChild as HTMLElement | undefined;
      if (line && el.clientHeight) {
        // Use only the measured line, excluding its thread. Align an oversized line once.
        const top = space.top(index);
        const bottom = top + line.offsetHeight;
        if (top < el.scrollTop || line.offsetHeight > el.clientHeight) el.scrollTop = top;
        else if (bottom > el.scrollTop + el.clientHeight) el.scrollTop = bottom - el.clientHeight;
        revealLine.current = null;
      }
    }
    if (scroll) slideDiff(el);
  });

  // Among the pieces of a file the mark is asked for between two draws, so it is held here too.
  const marked = useRef(at);
  marked.current = at;
  const mark = (to: number) => {
    revealLine.current = null;
    marked.current = to;
    setAt(to);
    const el = box.current;
    // By the heights known so far; put right once the line is drawn and measured.
    if (el) {
      jumping.current = to;
      el.scrollTop = boxTop(to, space.top(to), space.top(to) + space.tall(to));
      setView(was => ({ ...was, top: el.scrollTop }));
    }
  };
  // Among pieces, what scrolls round them moves too, once the change stands still in its own box: lines that wrap are
  // measured as they come into sight. A comparison alone never scrolls the page.
  const bring = (frames = 30, was = NaN) => requestAnimationFrame(() => {
    const el = box.current;
    const at = marked.current;
    if (!el || at === null) return;
    const { rows, space, row, indices } = latest.current;
    const drawn = el.querySelectorAll<HTMLElement>(':scope > .mg-diff-space > .mg-diff-row');
    const lineOf = (index: number) => drawn[indices.indexOf(index)];
    const held = wholeRow(rows, at);
    // The row of the words where it is drawn, and else the one the change begins with.
    const still = lineOf(at) ?? lineOf(held);
    const top = still && jumping.current === null ? still.getBoundingClientRect().top - el.getBoundingClientRect().top : NaN;
    if (top !== was && frames) return void bring(frames - 1, top);
    if (!still) return;
    // The whole change and two rows either side of it, where there are any.
    const first = held === at ? undefined : space.top(held) + (lineOf(held)?.offsetHeight ?? space.tall(held));
    bringRound(el, lineOf(at), space.top(Math.max(0, changeStart(rows, at) - 2)), space.top(Math.min(rows.length, changeEnd(rows, at) + 3)), row, first);
  });
  const pieces = useContext(DiffPiecesContext);
  // What is asked of a piece is answered from its last draw.
  const latest = useRef({ changes, mark, rows, space, row, indices });
  latest.current = { changes, mark, rows, space, row, indices };
  const piece = useMemo<DiffPiece>(() => ({
    lines: () => box.current!,
    changes: () => latest.current.changes,
    at: () => marked.current,
    mark: (to) => {
      latest.current.mark(to);
      bring();
    },
    letGo: () => {
      marked.current = null;
      jumping.current = null;
      setAt(null);
    },
  }), []);
  useLayoutEffect(() => pieces?.add(piece), [pieces]);
  const go = (way: 1 | -1, by: 'keys' | 'press') => {
    if (pieces) return pieces.step(piece, way, by);
    const to = changeStep(changes, at, way);
    if (to !== null) mark(to);
  };
  const open = (fold: Folded) => setOpened((was) => new Set([...was, fold.at]));
  const onKey = (event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if ((event.target as Element).closest('.mg-diff-under')?.closest('.mg-diff-rows') === box.current) return;
    if (onLine && event.target === box.current) {
      if (event.key === 'Enter' && on) return (event.preventDefault(), onLine(on));
      const to = lineStep(rows, on, event.key, space.at(view.top));
      if (to) {
        event.preventDefault();
        setOn(to);
        const index = rows.findIndex(one => placesOf(one).some(place => placeKey(place) === placeKey(to)));
        jumping.current = null;
        revealLine.current = index;
        const el = box.current!;
        if (!indices.includes(index)) {
          el.scrollTop = space.top(index);
          setView(was => ({ ...was, top: el.scrollTop }));
        }
        return;
      }
    }
    if (scroll && (event.key === 'ArrowLeft' || event.key === 'ArrowRight') && box.current) {
      event.preventDefault();
      box.current.scrollLeft += event.key === 'ArrowRight' ? 40 : -40;
    } else if (event.key === 'End' && !event.shiftKey && box.current) {
      // Native smooth scrolling aims at the estimated end, which can move on the way.
      event.preventDefault();
      box.current.scrollTop = space.height;
    } else if (event.key === 'n' || (event.key === 'F7' && !event.shiftKey)) {
      event.preventDefault();
      go(1, 'keys');
    } else if (event.key === 'p' || (event.key === 'F7' && event.shiftKey)) {
      event.preventDefault();
      go(-1, 'keys');
    }
  };
  const show = (way: 'one' | 'side') => {
    setOwn(way);
    onLayout?.(way);
    setAt(null);
  };
  const place = at === null ? -1 : changes.indexOf(at);
  // The orange mark stands on the first line of the change (moonglass-400). Another text or layout is drawn once with
  // the old mark still held, which may lie past its rows.
  const begun = at !== null && at < rows.length ? changeStart(rows, at) : -1;
  const choosing: Choosing = { at: on && onLine ? placeKey(on) : null, notes: said, onLine: onLine && ((place) => (setOn(place), onLine(place))), said: lineSaid };
  const draw = (one: (typeof rows)[number]) => {
    if (one.kind === 'fold')
      return (
        <button type="button" class="mg-diff-fold" onClick={() => open(one)}>
          {foldSaid(one)}
        </button>
      );
    if (one.kind === 'pair')
      return (
        <div class="mg-diff-pair">
          <Side line={one.left} side="older" choosing={choosing} />
          <Side line={one.right} side="newer" choosing={choosing} />
        </div>
      );
    return <OneLine line={one} choosing={choosing} />;
  };
  const onSaid = on && onLine ? lines.find((one) => placeKey(placeOfLine(one)) === placeKey(on)) : undefined;
  return (
    <div class="mg-diff" data-layout={layout} data-long={long} style={{ '--mg-diff-digits': String(digits), '--mg-diff-height': `${row}px` }}>
      <div class="mg-diff-bar">
        {head}
        <span class="mg-diff-counts" role="status">
          {counts.added || counts.removed ? (
            <>
              <span class="mg-diff-added">+{counts.added}</span> <span class="mg-diff-removed">−{counts.removed}</span>
            </>
          ) : (
            'No change'
          )}
          {place >= 0 && <span class="mg-diff-at"> · change {place + 1} of {changes.length}</span>}
        </span>
        <IconButton label="The change before" icon="up" keys="p" onPress={() => go(-1, 'press')} />
        <IconButton label="The next change" icon="down" keys="n" onPress={() => go(1, 'press')} />
        <Segmented label={`How ${label} is laid out`} options={['one', 'side'] as const} value={layout} onChange={show} names={{ one: 'One column', side: 'Side by side' }} />
      </div>
      <div class="mg-diff-names" aria-hidden="true">
        {layout === 'side' ? (
          <>
            <span>{names[0]}</span>
            <span>{names[1]}</span>
          </>
        ) : (
          <>
            <span data-kind="removed" {...tooltip(names[0])}>− {names[0]}</span>
            <span data-kind="added" {...tooltip(names[1])}>+ {names[1]}</span>
          </>
        )}
      </div>
      <div class="mg-diff-rows" ref={box} role="document" aria-label={label} aria-description={`Lines taken out are from ${names[0]}, lines put in from ${names[1]}.`} tabIndex={0} onKeyDown={onKey} onScroll={review ? () => {
        if (box.current!.scrollTop !== restoredTop.current && within.current !== document.activeElement) lastThread.current = null;
        restoredTop.current = null;
      } : undefined} onFocusIn={notes.length ? event => {
        lastThread.current = (event.target as Element).closest<HTMLElement>('.mg-diff-under')?.dataset.under ?? null;
        within.current = lastThread.current ? (event.target as Element) : null;
      } : undefined} style={{ maxHeight: tall }}>
        <div class="mg-diff-space" style={{ height: `${sight.height}px` }}>
          {indices.flatMap(index => {
            const one = rows[index]!;
            const threads = unders.get(index);
            const line = (
              <div key={review ? rowKeyOf(one) : index} data-index={threads ? index : undefined} class={`mg-diff-row${index === begun ? ' is-at' : ''}`} style={{ top: `${space.top(index)}px` }}>
                {draw(one)}
              </div>
            );
            // A pair has one row but two independent editors. Keep each beside its row,
            // keyed only by the line, even when its partner or the other thread changes.
            if (!threads) return line;
            return [line, ...threads.map(place => (
              <Thread key={`thread:${placeKey(place)}`} lines={lines} one={one} index={index} place={place}>
                {said.get(placeKey(place))!.under}
              </Thread>
            ))];
          })}
        </div>
      </div>
      {onLine && (
        <span class="mg-list-voice" role="status">
          {onSaid && `Line ${on!.line}${onSaid.kind === 'same' ? '' : `, ${onSaid.kind}`}${said.get(placeKey(on!))?.says ? `, ${said.get(placeKey(on!))!.says}` : ''}: ${onSaid.pieces.map((one) => one.text).join('').trim() || 'empty'}`}
        </span>
      )}
    </div>
  );
}
