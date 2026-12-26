// Two texts' difference (decision 0087), as a review shows a change: in one column (each line's number in the older
// text and the newer, − and + in a gutter) or side by side; lines taken out on the error ink's ground and put in on the
// go ink's, the words that changed deeper; long runs of kept lines folded round the changes, opened by a press or
// Enter. Drawn a row at a time, so a long file stays fast; n and p (or F7 and Shift+F7) go to the next and previous
// change, as the bar's arrows do. The rules are `core/diff.ts`.

import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { DiffLine, Folded, Piece, SideRow } from '../core/diff.ts';
import { changeStep, changesIn, diffLines, diffSaid, foldedLines, foldSaid, sideBySide } from '../core/diff.ts';
import { tooltip } from '../core/tooltip.ts';
import { spaced, windowIn } from '../core/windowed.ts';
import { diffWidth, revealEdit, slideDiff } from './diffscroll.ts';
import { IconButton } from './head.tsx';
import { useRowHeight } from './scale.ts';
import { Segmented } from './tabstrip.tsx';

export interface DiffViewProps {
  older: string;
  newer: string;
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
function OneLine({ line }: { line: DiffLine }) {
  return (
    <div class="mg-diff-line" data-kind={line.kind}>
      <span class="mg-diff-num">{line.older ?? ''}</span>
      <span class="mg-diff-num">{line.newer ?? ''}</span>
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
function Side({ line, side }: { line: DiffLine | null; side: 'older' | 'newer' }) {
  if (!line) return <div class="mg-diff-side is-empty" />;
  return (
    <div class="mg-diff-side" data-kind={line.kind}>
      <span class="mg-diff-num">{line[side] ?? ''}</span>
      <span class="mg-diff-mark">{MARK[line.kind]}</span>
      <span class="mg-diff-text">
        <Words pieces={line.pieces} />
      </span>
    </div>
  );
}

/**
 * Two versions of a text side by side or in one column, what changed marked, the rest folded.
 * @panel
 * @also compare, changes, versions, review
 */
export function DiffView({ older, newer, label, layout: asked, long = 'wrap', onLayout, around = 3, names = ['Before', 'After'], tall = '420px', head }: DiffViewProps) {
  const [own, setOwn] = useState<'one' | 'side'>('one');
  const layout = asked ?? own;
  const [opened, setOpened] = useState<ReadonlySet<number>>(new Set());
  const lines = useMemo(() => diffLines(older, newer), [older, newer]);
  const counts = useMemo(() => diffSaid(lines), [lines]);
  const digits = useMemo(() => Math.max(2, String(Math.max(older.split('\n').length, newer.split('\n').length)).length), [older, newer]);
  const folded = useMemo(() => foldedLines(lines, around, opened), [lines, around, opened]);
  const rows: Array<DiffLine | Folded | SideRow> = useMemo(() => (layout === 'side' ? sideBySide(folded) : folded), [folded, layout]);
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
  }, [scroll, rows, view.width, layout, digits, row]);
  const [revision, revise] = useState(0);
  const space = useMemo(() => spaced(row, rows.length, Array.from(rooms, ([at, px]) => ({ at, px }))), [rooms, revision, row, rows.length]);
  const sight = windowIn(space, view.top, view.height, row, rows.length, 12);
  const anchor = useRef<{ index: number; offset: number } | null>(null);
  const jumping = useRef<number | null>(null);
  useLayoutEffect(() => {
    setAt(null);
    jumping.current = scroll ? changes[0] ?? null : null;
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
    const drawn = el.firstElementChild!.children;
    let changed = false;
    for (let k = 0; k < drawn.length && !scroll; k++) {
      const index = sight.first + k;
      const height = (drawn[k] as HTMLElement).offsetHeight;
      if (!height || height === space.tall(index)) continue;
      if (height === row) rooms.delete(index);
      else rooms.set(index, height - row);
      changed = true;
    }
    if (changed) {
      // Wait for the new spacer height before restoring the partly visible row.
      const index = space.at(el.scrollTop);
      anchor.current = { index, offset: el.scrollTop - space.top(index) };
      revise(n => n + 1);
      return;
    }
    if (jumping.current !== null) {
      const target = drawn[jumping.current - sight.first];
      if (!target || !el.clientWidth) return;
      if (scroll) revealEdit(el, target);
      const mark = target.querySelector('ins, del')?.getClientRects()[0];
      const top = mark ? mark.top - el.getBoundingClientRect().top + el.scrollTop : space.top(jumping.current);
      el.scrollTop = top - el.clientHeight / 3;
      jumping.current = null;
    }
    if (scroll) slideDiff(el);
  });

  const go = (way: 1 | -1) => {
    const to = changeStep(changes, at, way);
    if (to === null) return;
    setAt(to);
    const el = box.current;
    // The change a third of the way down, where what comes before it is still read.
    if (el) {
      jumping.current = to;
      el.scrollTop = space.top(to) - el.clientHeight / 3;
      setView(was => ({ ...was, top: el.scrollTop }));
    }
  };
  const open = (fold: Folded) => setOpened((was) => new Set([...was, fold.at]));
  const onKey = (event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (scroll && (event.key === 'ArrowLeft' || event.key === 'ArrowRight') && box.current) {
      event.preventDefault();
      box.current.scrollLeft += event.key === 'ArrowRight' ? 40 : -40;
    } else if (event.key === 'End' && !event.shiftKey && box.current) {
      // Native smooth scrolling aims at the estimated end, which can move on the way.
      event.preventDefault();
      box.current.scrollTop = space.height;
    } else if (event.key === 'n' || (event.key === 'F7' && !event.shiftKey)) {
      event.preventDefault();
      go(1);
    } else if (event.key === 'p' || (event.key === 'F7' && event.shiftKey)) {
      event.preventDefault();
      go(-1);
    }
  };
  const show = (way: 'one' | 'side') => {
    setOwn(way);
    onLayout?.(way);
    setAt(null);
  };
  const place = at === null ? -1 : changes.indexOf(at);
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
          <Side line={one.left} side="older" />
          <Side line={one.right} side="newer" />
        </div>
      );
    return <OneLine line={one} />;
  };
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
        <IconButton label="The change before" icon="up" keys="p" onPress={() => go(-1)} />
        <IconButton label="The next change" icon="down" keys="n" onPress={() => go(1)} />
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
      <div class="mg-diff-rows" ref={box} role="document" aria-label={label} aria-description={`Lines taken out are from ${names[0]}, lines put in from ${names[1]}.`} tabIndex={0} onKeyDown={onKey} style={{ maxHeight: tall }}>
        <div class="mg-diff-space" style={{ height: `${sight.height}px` }}>
          {rows.slice(sight.first, sight.last).map((one, k) => (
            <div key={sight.first + k} class={`mg-diff-row${sight.first + k === at ? ' is-at' : ''}`} style={{ top: `${space.top(sight.first + k)}px` }}>
              {draw(one)}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
