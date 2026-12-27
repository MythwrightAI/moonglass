// A value shown raw or as a tree, and two values' differences as one tree (decision 0086). Raw is its JSON, two spaces
// in; the tree a line an entry, each branch with its count and a box to fold it, each leaf its key and its value in
// its type's ink. A bar over it switches between them, finds by key or value (opening the branches over what it finds,
// Enter and Shift+Enter between them), and copies the JSON. Either is drawn a row at a time, so a large value stays
// fast. The tree is worked by the keys an outline is: ↑ ↓ j k along, → l opens or goes in, ← h folds or goes up, Home
// End, Enter or Space folds. The rules are `core/values.ts`.

import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { DiffNode, ValueLine } from '../core/values.ts';
import { copyOf, countSays, diffCounts, diffLines, hasTree, openFor, rawLines, treeStep, turnedWith, valueDiff, valueFound, valueLines } from '../core/values.ts';
import { tooltip } from '../core/tooltip.ts';
import { foundIn, foundSaid, foundStep } from '../core/logs.ts';
import { windowOf } from '../core/windowed.ts';
import { IconButton } from './head.tsx';
import { useRowHeight } from './scale.ts';
import { Segmented } from './tabstrip.tsx';

/** Words with what a search found marked. */
function Marked({ text, sought }: { text: string; sought: string }) {
  const found = sought ? foundIn(text, sought) : [];
  if (!found.length) return <>{text}</>;
  const out: ComponentChildren[] = [];
  let at = 0;
  for (const [from, to] of found) {
    if (from > at) out.push(text.slice(at, from));
    out.push(<mark key={from}>{text.slice(from, to)}</mark>);
    at = to;
  }
  if (at < text.length) out.push(text.slice(at));
  return <>{out}</>;
}

/** Copy, saying for a moment that it did. */
function CopyButton({ text, label, copy }: { text: () => string; label: string; copy?: (text: string) => Promise<void> | void }) {
  const [copied, setCopied] = useState<'no' | 'yes' | 'failed'>('no');
  const onCopy = async () => {
    try {
      await (copy ?? ((said: string) => navigator.clipboard.writeText(said)))(text());
      setCopied('yes');
    } catch {
      setCopied('failed');
    }
  };
  return (
    <button type="button" class="mg-value-copy" data-copied={copied} onClick={() => void onCopy()} onBlur={() => setCopied('no')} onPointerLeave={() => setCopied('no')} {...tooltip(label)}>
      {copied === 'yes' ? 'Copied' : copied === 'failed' ? 'Not copied' : 'Copy'}
    </button>
  );
}

/** Rows drawn a window at a time in a box that scrolls; the row at `cursor` is kept in sight as it moves. */
function Rows<T>({ rows, row, label, role, cursor, onKey, onBlur, draw, tall }: { rows: readonly T[]; row: number; label: string; role: 'tree' | 'document'; cursor: number | null; onKey: (event: KeyboardEvent) => void; onBlur?: () => void; draw: (one: T, at: number) => ComponentChildren; tall?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [view, setView] = useState({ top: 0, height: 320 });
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
  // The cursor kept in sight, as the keys or a search move it.
  useLayoutEffect(() => {
    const el = box.current;
    if (!el || cursor === null) return;
    const top = cursor * row;
    if (top < el.scrollTop) el.scrollTop = top;
    else if (top + row > el.scrollTop + el.clientHeight) el.scrollTop = top + row - el.clientHeight;
  }, [cursor, row]);
  const sight = windowOf(view.top, view.height, row, rows.length);
  return (
    <div class="mg-value-rows" ref={box} role={role} aria-label={label} tabIndex={0} onKeyDown={onKey} onBlur={onBlur} aria-activedescendant={cursor === null ? undefined : `${label}-${cursor}`.replace(/\s+/g, '-')} style={tall ? { maxHeight: tall } : undefined}>
      <div class="mg-value-space" style={{ height: `${sight.height}px` }}>
        {rows.slice(sight.first, sight.last).map((one, k) => (
          <div key={sight.first + k} class="mg-value-place" style={{ top: `${(sight.first + k) * row}px`, height: `${row}px` }}>
            {draw(one, sight.first + k)}
          </div>
        ))}
      </div>
    </div>
  );
}

/** A tree's line: its fold box (a branch), its key, then its count or its value; a difference's mark before it. */
function TreeLine({ line, id, cursor, sought, found, onTurn, onPoint, onChoose }: { line: ValueLine; id: string; cursor: boolean; sought: string; found: boolean; onTurn: () => void; onPoint: (event: PointerEvent) => void; onChoose: () => void }) {
  const change = line.change && line.change !== 'same' ? line.change : undefined;
  return (
    <div
      id={id}
      class={`mg-value-line${cursor ? ' is-cursor' : ''}${found ? ' is-found' : ''}`}
      role="treeitem"
      aria-level={line.depth}
      aria-expanded={line.kind === 'branch' && line.count > 0 ? line.open : undefined}
      data-path={line.path}
      data-change={change}
      style={{ paddingLeft: `calc(${(line.depth - 1) * 16 + 4}px * var(--mg-density))` }}
      onPointerDown={onPoint}
      onClick={() => { onChoose(); if (line.kind === 'branch') onTurn(); }}
      {...(line.kind === 'leaf' && line.whole.length > 60 ? tooltip(line.whole.slice(0, 600)) : {})}
    >
      {change && (
        <span class="mg-value-change" aria-label={change}>
          {change === 'added' ? '+' : change === 'removed' ? '−' : '~'}
        </span>
      )}
      <span class={`mg-value-twist${line.kind === 'branch' && line.count > 0 ? (line.open ? ' is-open' : ' is-shut') : ''}`} aria-hidden="true" />
      <span class="mg-value-key">
        <Marked text={line.key} sought={sought} />
      </span>
      {line.kind === 'branch' ? (
        <span class="mg-value-count">{countSays(line)}</span>
      ) : (
        <>
          <span class="mg-value-colon">: </span>
          {line.was && (
            <>
              <span class={`mg-value-said mg-value-was mg-value-${line.was.type}`}>{line.was.says}</span>
              <span class="mg-value-to" aria-label="became">
                {' → '}
              </span>
            </>
          )}
          <span class={`mg-value-said mg-value-${line.type}`}>
            <Marked text={line.says} sought={sought} />
          </span>
        </>
      )}
    </div>
  );
}

/** The tree's keys and its cursor: along the lines, opening and folding, Enter or Space turning a branch. */
function useTreeKeys(lines: readonly ValueLine[], turn: (path: string) => void) {
  const pending = useRef<string | null>(null);
  const [cursor, show] = useState<string | null>(null);
  const setCursor = (path: string) => { pending.current = null; show(path); };
  const onBlur = () => { pending.current = null; };
  const point = (path: string, button: number) => {
    if (button === 0) pending.current = path;
    else setCursor(path);
  };
  const at = cursor === null ? -1 : lines.findIndex((one) => one.path === cursor);
  const onKey = (event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const index = pending.current === null ? at : lines.findIndex(one => one.path === pending.current);
    const here = index < 0 ? null : index;
    if ((event.key === 'Enter' || event.key === ' ') && here !== null) {
      const line = lines[here]!;
      setCursor(line.path);
      if (line.kind === 'branch' && line.count > 0) {
        event.preventDefault();
        turn(line.path);
      }
      return;
    }
    const step = treeStep(lines, here, event.key);
    if (!step) return;
    event.preventDefault();
    if (step.turn) turn(step.turn);
    setCursor(lines[step.to]!.path);
  };
  return { cursor: at < 0 ? null : at, setCursor, point, onKey, onBlur };
}

export interface ValueViewProps {
  value: unknown;
  label: string;
  /** Shown raw or as a tree: the app's, where it keeps the person's choice; raw by default. */
  shown?: 'raw' | 'tree';
  onShown?: (shown: 'raw' | 'tree') => void;
  /** The raw text, where it is not the value's JSON (a string as it came, a value cut short). */
  raw?: string;
  /** The search in the bar; on by default. */
  search?: boolean;
  copy?: (text: string) => Promise<void> | void;
  /** The tallest the rows' box grows before it scrolls, as CSS: `320px` by default. */
  tall?: string;
  /** What heads the bar, before its tools. */
  head?: ComponentChildren;
}

/**
 * A structured value (JSON) raw or as a tree, searched and copied. A value raw or as a tree, with a switch between
 * them, a search and Copy over it.
 * @also JSON viewer, inspect data
 */
export function ValueView({ value, label, shown: asked, onShown, raw, search = true, copy, tall = '320px', head }: ValueViewProps) {
  const branched = hasTree(value);
  const [own, setOwn] = useState<'raw' | 'tree'>('raw');
  const shown = branched ? (asked ?? own) : 'raw';
  const show = (way: 'raw' | 'tree') => {
    setOwn(way);
    onShown?.(way);
  };
  const [sought, setSought] = useState('');
  const [foundAt, setFoundAt] = useState<number | null>(null);
  const [turned, setTurned] = useState<ReadonlySet<string>>(new Set());
  const turn = (path: string) => setTurned((was) => turnedWith(was, path));
  const row = useRowHeight(26);

  // Raw: its lines, and those the search finds.
  const rawText = useMemo(() => (raw !== undefined ? raw.split('\n') : rawLines(value)), [value, raw]);
  // The tree: its lines as drawn, the branches over what is found opened.
  const foundPaths = useMemo(() => (shown === 'tree' && sought ? valueFound(value, sought) : []), [value, sought, shown]);
  const lines = useMemo(() => (shown === 'tree' ? valueLines(value, turned, openFor(foundPaths)) : []), [value, turned, foundPaths, shown]);
  const keys = useTreeKeys(lines, turn);
  const [rawCursor, setRawCursor] = useState<number | null>(null);
  const found = useMemo(() => {
    if (!sought) return [] as number[];
    if (shown === 'raw') return rawText.flatMap((one, at) => (one.toLowerCase().includes(sought.toLowerCase()) ? [at] : []));
    const wanted = new Set(foundPaths);
    return lines.flatMap((one, at) => (wanted.has(one.path) ? [at] : []));
  }, [sought, shown, rawText, lines, foundPaths]);
  const findStep = (way: 1 | -1) => {
    const to = foundStep(found, foundAt, way);
    if (to === null) return;
    setFoundAt(to);
    if (shown === 'raw') setRawCursor(to);
    else keys.setCursor(lines[to]!.path);
  };
  const id = (at: number) => `${label}-${at}`.replace(/\s+/g, '-');
  const foundNow = foundAt === null ? null : found.includes(foundAt) ? foundAt : null;

  return (
    <div class="mg-value" data-shown={shown}>
      <div class="mg-value-bar">
        {head}
        {search && (
          <span class="mg-value-find">
            <input
              spellcheck={false}
              type="search"
              class="mg-value-find-field"
              placeholder="Find"
              aria-label={`Find in ${label}`}
              value={sought}
              onInput={(event) => {
                setSought((event.target as HTMLInputElement).value);
                setFoundAt(null);
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  findStep(event.shiftKey ? -1 : 1);
                } else if (event.key === 'Escape' && sought) {
                  event.preventDefault();
                  event.stopPropagation();
                  setSought('');
                  setFoundAt(null);
                }
              }}
            />
            {sought && (
              <span class="mg-value-found" role="status">
                {foundSaid(found, foundNow)}
              </span>
            )}
          </span>
        )}
        {branched && <Segmented label={`How ${label} is shown`} options={['raw', 'tree'] as const} value={shown} onChange={show} names={{ raw: 'Raw', tree: 'Tree' }} />}
        <CopyButton text={() => copyOf(value)} label={`Copy ${label} as JSON`} copy={copy} />
      </div>
      {shown === 'raw' ? (
        <Rows
          rows={rawText}
          row={row}
          label={label}
          role="document"
          cursor={rawCursor}
          tall={tall}
          onKey={() => {}}
          draw={(text, at) => (
            <div id={id(at)} class={`mg-value-raw${at === foundNow ? ' is-found' : ''}`}>
              <Marked text={text || ' '} sought={sought} />
            </div>
          )}
        />
      ) : (
        <Rows
          rows={lines}
          row={row}
          label={label}
          role="tree"
          cursor={keys.cursor}
          tall={tall}
          onKey={keys.onKey} onBlur={keys.onBlur}
          draw={(line, at) => <TreeLine line={line} id={id(at)} cursor={at === keys.cursor} sought={sought} found={at === foundNow} onTurn={() => turn(line.path)} onPoint={event => keys.point(line.path, event.button)} onChoose={() => keys.setCursor(line.path)} />}
        />
      )}
    </div>
  );
}

export interface ValueDiffProps {
  before: unknown;
  after: unknown;
  label: string;
  tall?: string;
  head?: ComponentChildren;
}

/**
 * Two structured values compared as one tree: what was added, removed and changed. Two values' differences as one
 * tree: what was added, removed and changed marked, what is the same folded.
 */
export function ValueDiff({ before, after, label, tall = '320px', head }: ValueDiffProps) {
  const root: DiffNode = useMemo(() => valueDiff(before, after), [before, after]);
  const counts = diffCounts(root);
  const [turned, setTurned] = useState<ReadonlySet<string>>(new Set());
  const turn = (path: string) => setTurned((was) => turnedWith(was, path));
  const lines = useMemo(() => diffLines(root, turned), [root, turned]);
  const keys = useTreeKeys(lines, turn);
  const row = useRowHeight(26);
  const id = (at: number) => `${label}-${at}`.replace(/\s+/g, '-');
  const said = root.change === 'same' ? 'The same' : [counts.added && `${counts.added} added`, counts.removed && `${counts.removed} removed`, counts.changed && `${counts.changed} changed`].filter(Boolean).join(', ');
  return (
    <div class="mg-value mg-value-diff">
      <div class="mg-value-bar">
        {head}
        <span class="mg-value-counts" role="status">
          {said}
        </span>
        <IconButton label="Open every change" icon="expand" onPress={() => setTurned(new Set())} />
      </div>
      <Rows rows={lines} row={row} label={label} role="tree" cursor={keys.cursor} tall={tall} onKey={keys.onKey} onBlur={keys.onBlur} draw={(line, at) => <TreeLine line={line} id={id(at)} cursor={at === keys.cursor} sought="" found={false} onTurn={() => turn(line.path)} onPoint={event => keys.point(line.path, event.button)} onChoose={() => keys.setCursor(line.path)} />} />
    </div>
  );
}
