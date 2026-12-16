// Two texts' difference (decision 0087), as a review shows a change: in one column (each line's number in the older
// text and the newer, − and + in a gutter) or side by side; lines taken out on the error ink's ground and put in on the
// go ink's, the words that changed deeper; long runs of kept lines folded round the changes, opened by a press or
// Enter. Drawn a row at a time, so a long file stays fast; n and p (or F7 and Shift+F7) go to the next and previous
// change, as the bar's arrows do. The rules are `core/diff.ts`.

import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { DiffLine, Folded, Piece, SideRow } from '../core/diff.ts';
import { changeStep, changesIn, diffLines, diffSaid, foldedLines, foldSaid, sideBySide } from '../core/diff.ts';
import { windowOf } from '../core/windowed.ts';
import { IconButton } from './head.tsx';
import { useRowHeight } from './scale.ts';
import { Segmented } from './tabstrip.tsx';

export interface DiffViewProps {
  older: string;
  newer: string;
  label: string;
  /** In one column (the default) or side by side: the app's, where it keeps the person's choice. */
  layout?: 'one' | 'side';
  onLayout?: (layout: 'one' | 'side') => void;
  /** How many kept lines stand either side of a change before the rest is folded. */
  around?: number;
  /** What each side is called, over its column side by side: `Before`, `After`. */
  names?: [string, string];
  /** The tallest the box grows before it scrolls, as CSS. */
  tall?: string;
  /** What heads the bar. */
  head?: ComponentChildren;
}

/** A line's words, those that changed marked. */
function Words({ pieces }: { pieces: readonly Piece[] }) {
  return (
    <>
      {pieces.map((one, k) => (one.kind === 'same' || pieces.length === 1 ? <span key={k}>{one.text}</span> : one.kind === 'added' ? <ins key={k}>{one.text}</ins> : <del key={k}>{one.text}</del>))}
      {pieces.every((one) => !one.text) && ' '}
    </>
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
export function DiffView({ older, newer, label, layout: asked, onLayout, around = 3, names = ['Before', 'After'], tall = '420px', head }: DiffViewProps) {
  const [own, setOwn] = useState<'one' | 'side'>('one');
  const layout = asked ?? own;
  const [opened, setOpened] = useState<ReadonlySet<number>>(new Set());
  const lines = useMemo(() => diffLines(older, newer), [older, newer]);
  const counts = diffSaid(lines);
  const folded = useMemo(() => foldedLines(lines, around, opened), [lines, around, opened]);
  const rows: Array<DiffLine | Folded | SideRow> = useMemo(() => (layout === 'side' ? sideBySide(folded) : folded), [folded, layout]);
  const changes = useMemo(() => changesIn(rows as never), [rows]);
  const [at, setAt] = useState<number | null>(null);
  const row = useRowHeight(20);
  const box = useRef<HTMLDivElement>(null);
  const [view, setView] = useState({ top: 0, height: 400 });
  useLayoutEffect(() => {
    const el = box.current!;
    const read = () => setView((was) => (was.top === el.scrollTop && was.height === el.clientHeight ? was : { top: el.scrollTop, height: el.clientHeight }));
    const watch = new ResizeObserver(read);
    watch.observe(el);
    el.addEventListener('scroll', read, { passive: true });
    read();
    return () => {
      watch.disconnect();
      el.removeEventListener('scroll', read);
    };
  }, []);

  const go = (way: 1 | -1) => {
    const to = changeStep(changes, at, way);
    if (to === null) return;
    setAt(to);
    const el = box.current;
    // The change a third of the way down, where what comes before it is still read.
    if (el) el.scrollTop = Math.max(0, to * row - el.clientHeight / 3);
  };
  const open = (fold: Folded) => setOpened((was) => new Set([...was, fold.at]));
  const onKey = (event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === 'n' || (event.key === 'F7' && !event.shiftKey)) {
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
  const sight = windowOf(view.top, view.height, row, rows.length, 12);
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
  // The gutters as wide as the longest number either text has.
  const digits = String(Math.max(older.split('\n').length, newer.split('\n').length)).length;

  return (
    <div class="mg-diff" data-layout={layout} style={{ '--mg-diff-digits': String(Math.max(2, digits)) }}>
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
      {layout === 'side' && (
        <div class="mg-diff-names" aria-hidden="true">
          <span>{names[0]}</span>
          <span>{names[1]}</span>
        </div>
      )}
      <div class="mg-diff-rows" ref={box} role="document" aria-label={label} tabIndex={0} onKeyDown={onKey} style={{ maxHeight: tall }}>
        <div class="mg-diff-space" style={{ height: `${sight.height}px` }}>
          {rows.slice(sight.first, sight.last).map((one, k) => (
            <div key={sight.first + k} class={`mg-diff-row${sight.first + k === at ? ' is-at' : ''}`} style={{ top: `${(sight.first + k) * row}px`, height: `${row}px` }}>
              {draw(one)}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
