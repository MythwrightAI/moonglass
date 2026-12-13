// A side panel's outline (decision 0044): Pinned and Recents above, then the whole tree. Every branch opened or shut
// at once; a toggle or a mark column beside the names; buttons on a line that fade in as it is pointed at or has the
// keyboard; a line moved by Alt and the arrows, or dragged to land before, inside or after another, the source asked
// and its answer kept; the twist drawn as a chevron, a plus or a triangle. Enter or a click opens a thing. The rules
// are `src/core/outline.ts` and `src/core/tree.ts`.
//
//   <Outline source={pages} label="Pages" onOpen={(node) => open(node.id)} pinned={pinned} onPinned={setPinned} />
//   <Outline source={steps} label="Build" expanded={open} onExpanded={setOpen} show={{ tools: false, pinned: false, recents: false }} current={now} />
//
// Controlled (decision 0053): `expanded` and `onExpanded` keep which branches are open outside it (an app folds a group
// once, at a moment of its own, then keeps the person's choice), and `show` leaves out the tools, Pinned or Recents. A
// line carries its own `mark` (✓, a number), `count` and `state` (a class `is-<state>`); a folded branch holding the
// current thing shows a dot.

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { ask } from '../core/cells.ts';
import { DRAG_FROM } from '../core/drag.ts';
import type { Loaded, OutlineNode, OutlineSource, Place } from '../core/outline.ts';
import { altMove, branches, currentOf, dropOn, dropPlace, foldedHolding, loadRefusal, nextMark, nodeOf, opened, toggled, toLoad, withLoaded } from '../core/outline.ts';
import { linesOf, treeKey } from '../core/tree.ts';
import { useHeard } from './workbench.tsx';

const ROW = 28;

/** A button on a line, faded in as the line is pointed at or has the keyboard. */
export interface LineButton {
  id: string;
  label: string;
  /** What it shows: a short mark (a letter, a sign). */
  mark: string;
  run: (node: OutlineNode) => void;
}

export interface OutlineProps {
  source: OutlineSource;
  label: string;
  onOpen?: (node: OutlineNode) => void;
  /** The things pinned above the tree, kept by the app; with `onPinned`, each line has Pin. */
  pinned?: readonly string[];
  onPinned?: (pinned: string[]) => void;
  /** The things opened lately; kept by the outline where the app keeps none. */
  recent?: readonly string[];
  onRecent?: (recent: string[]) => void;
  /** How a branch's twist is drawn. */
  fold?: 'chevron' | 'plus' | 'triangle';
  buttons?: readonly LineButton[];
  /** Told a sentence a move or a change was refused with. */
  onRefused?: (said: string) => void;
  /** The branches open, kept by the app (with `onExpanded`); the outline keeps its own where none is given. */
  expanded?: readonly string[];
  /** Told the branches open after each change, whoever keeps them. */
  onExpanded?: (ids: string[]) => void;
  /** What is drawn above the tree: Expand all and Collapse all (`tools`), Pinned and Recents. Each shown by default. */
  show?: { tools?: boolean; pinned?: boolean; recents?: boolean };
  /** The current thing (`aria-current`, and a dot on a folded branch holding it); else the first whose state is `now`. */
  current?: string | null;
}

export function Outline({ source, label, onOpen, pinned = [], onPinned, recent: given, onRecent, fold = 'chevron', buttons = [], onRefused, expanded, onExpanded, show = {}, current: currentGiven }: OutlineProps) {
  useHeard((heard) => (source.listen ? source.listen(heard) : () => {}));
  const had = source.nodes();
  // Lazy things' children as they are fetched (decision 0067): a loading line, then the children or the refusal.
  const [loads, setLoads] = useState<ReadonlyMap<string, Loaded>>(() => new Map());
  const nodes = useMemo(() => withLoaded(had, loads), [had, loads]);
  const columns = source.columns ?? [];
  const [own, setOwn] = useState<Set<string>>(() => new Set(expanded ?? []));
  // Kept by the app where it gives them, else by the outline; either way the app is told each change.
  const open = useMemo(() => (expanded ? new Set(expanded) : own), [expanded, own]);
  const setOpen = (change: (was: ReadonlySet<string>) => Set<string>) => {
    const next = change(open);
    if (!expanded) setOwn(next);
    onExpanded?.([...next]);
  };
  const current = currentOf(nodes, currentGiven);
  const dotted = foldedHolding(nodes, current, open);
  const [cursor, setCursor] = useState<string | null>(null);
  const [kept, setKept] = useState<readonly string[]>([]);
  const [drag, setDrag] = useState<{ id: string; drop: { line: string; where: 'before' | 'inside' | 'after' } | null; x: number; y: number } | null>(null);
  const [said, setSaid] = useState('');
  const box = useRef<HTMLUListElement>(null);
  const moving = useRef(false);
  const recent = (given ?? kept).filter((id) => nodeOf(nodes, id));
  const lines = useMemo(() => linesOf(nodes, open, ''), [nodes, open]);
  const at = cursor && lines.some((line) => line.node.id === cursor) ? cursor : (lines[0]?.node.id ?? null);

  useLayoutEffect(() => {
    if (!moving.current || !at) return;
    box.current?.querySelector<HTMLElement>(`[data-line="${CSS.escape(at)}"]`)?.focus();
    moving.current = false;
  });

  const go = (id: string) => {
    moving.current = true;
    setCursor(id);
  };
  // A lazy thing opened whose children were never asked for: asked now, once.
  useEffect(() => {
    if (!source.load) return;
    for (const id of toLoad(had, open, loads)) {
      setLoads((was) => new Map(was).set(id, { state: 'loading' }));
      const settle = (loaded: Loaded) => setLoads((was) => (was.get(id)?.state === 'loading' ? new Map(was).set(id, loaded) : was));
      Promise.resolve()
        .then(() => source.load!(id))
        .then((children) => settle({ state: 'done', children }), (failed: unknown) => settle({ state: 'refused', why: loadRefusal(failed) }));
    }
  }, [had, open, loads]);
  /** A refused line asked again: its refusal let go, so the thing open asks for its children once more. */
  const askAgain = (node: OutlineNode) => {
    const parent = lines.find((line) => line.node.id === node.id)?.parent;
    if (parent) setLoads((was) => {
      const next = new Map(was);
      next.delete(parent);
      return next;
    });
  };
  const toggle = (id: string, to: boolean) => setOpen((was) => toggled(was, id, to));
  const openThing = (node: OutlineNode) => {
    const next = opened(recent, node.id);
    setKept(next);
    onRecent?.(next);
    onOpen?.(node);
  };
  const reveal = (id: string) => {
    // The way to a thing opened, so its line shows, and the keyboard on it.
    const way: string[] = [];
    const walk = (list: readonly OutlineNode[], trail: string[]): boolean => list.some((one) => (one.id === id ? (way.push(...trail), true) : walk(one.children ?? [], [...trail, one.id])));
    walk(nodes, []);
    setOpen((was) => new Set([...was, ...way]));
    go(id);
  };
  const move = async (id: string, place: Place | null) => {
    // A line in place of children is nothing to move, nor a place to move to.
    if (!place || !source.move || nodeOf(nodes, id)?.placeholder || (place.parent && nodeOf(nodes, place.parent)?.placeholder)) return;
    const answer = await ask(() => source.move!(id, place.parent, place.index));
    if (!answer.ok) {
      setSaid(answer.why!);
      onRefused?.(answer.why!);
      return;
    }
    setSaid('');
    if (place.parent) setOpen((was) => new Set([...was, place.parent!]));
    go(id);
  };
  const setColumn = async (node: OutlineNode, column: (typeof columns)[number]) => {
    if (!source.set) return;
    const now = node.values?.[column.id];
    const answer = await ask(() => source.set!(node.id, column.id, column.kind === 'toggle' ? !now : nextMark(column, now)));
    if (!answer.ok) {
      setSaid(answer.why!);
      onRefused?.(answer.why!);
    }
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (!at) return;
    const node = nodeOf(nodes, at);
    if (event.altKey && /^Arrow/.test(event.key)) {
      event.preventDefault();
      event.stopPropagation();
      return void move(at, altMove(nodes, at, event.key));
    }
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'Enter' && node) {
      event.preventDefault();
      if (node.placeholder) return node.placeholder === 'refused' ? askAgain(node) : undefined;
      return openThing(node);
    }
    // x ticks the first toggle column, m turns the first mark column.
    const column = event.key === 'x' ? columns.find((one) => one.kind === 'toggle') : event.key === 'm' ? columns.find((one) => one.kind === 'mark') : undefined;
    if (column && node) {
      event.preventDefault();
      return void setColumn(node, column);
    }
    const step = treeKey(lines, at, event.key);
    if (!step) return;
    event.preventDefault();
    event.stopPropagation();
    if ('focus' in step) go(step.focus);
    else if ('toggle' in step) toggle(step.toggle, step.to);
  };

  // A drag: once the pointer has gone a few pixels, a ghost follows it and a line shows where it would land.
  const pressed = useRef<{ id: string; x: number; y: number } | null>(null);
  const onPointerDown = (event: PointerEvent, id: string) => {
    if (event.button !== 0 || (event.target as HTMLElement).closest('button') || nodeOf(nodes, id)?.placeholder) return;
    pressed.current = { id, x: event.clientX, y: event.clientY };
  };
  const onPointerMove = (event: PointerEvent) => {
    const from = pressed.current;
    if (!from) return;
    if (!drag && Math.hypot(event.clientX - from.x, event.clientY - from.y) < DRAG_FROM) return;
    const list = box.current!;
    const top = list.getBoundingClientRect().top;
    // A line is as tall as the look draws it (decision 0061): its height is read, the usual where there is none.
    const row = list.querySelector('.mg-outline-line')?.getBoundingClientRect().height || ROW;
    const index = Math.floor((event.clientY - top) / row);
    const fraction = (event.clientY - top) / row - index;
    const onLine = dropOn(lines, Math.max(0, Math.min(lines.length - 1, index)), index < 0 ? 0 : index >= lines.length ? 1 : fraction);
    const drop = onLine && dropPlace(nodes, from.id, onLine) ? onLine : null;
    (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
    setDrag({ id: from.id, drop, x: event.clientX, y: event.clientY });
  };
  const onPointerUp = () => {
    const was = drag;
    pressed.current = null;
    setDrag(null);
    if (was?.drop) void move(was.id, dropPlace(nodes, was.id, was.drop));
  };
  const twist = (branch: boolean, isOpen: boolean) => (!branch ? '' : fold === 'plus' ? (isOpen ? '−' : '+') : fold === 'triangle' ? (isOpen ? '▾' : '▸') : '');

  const section = (title: string, ids: readonly string[]) =>
    ids.length > 0 && (
      <div class="mg-outline-section" role="group" aria-label={title}>
        <p class="mg-outline-heading">{title}</p>
        {ids.map((id) => {
          const node = nodeOf(nodes, id)!;
          return (
            <button key={id} type="button" class="mg-outline-quick" onClick={() => (reveal(id), openThing(node))}>
              {node.kind && <span class={`mg-kind mg-kind-${node.kind}`} aria-hidden="true" />}
              {node.name}
            </button>
          );
        })}
      </div>
    );

  return (
    <div class="mg-outline" data-fold={fold} onKeyDown={(event) => event.key === 'Escape' && drag && (event.preventDefault(), (pressed.current = null), setDrag(null))}>
      {show.tools !== false && (
        <div class="mg-outline-tools">
          <span class="mg-outline-title">{label}</span>
          <button type="button" class="mg-outline-tool" onClick={() => setOpen(() => new Set(branches(nodes)))}>
            Expand all
          </button>
          <button type="button" class="mg-outline-tool" onClick={() => setOpen(() => new Set())}>
            Collapse all
          </button>
        </div>
      )}
      {show.pinned !== false && section('Pinned', pinned.filter((id) => nodeOf(nodes, id)))}
      {show.recents !== false && section('Recents', recent)}
      {said && (
        <p class="mg-outline-said" role="alert">
          {said}
        </p>
      )}
      <ul class="mg-outline-tree" role="tree" aria-label={label} ref={box} onKeyDown={onKeyDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp}>
        {lines.map((line) => {
          const { node } = line as { node: OutlineNode } & typeof line;
          const target = drag?.drop?.line === node.id ? drag.drop.where : undefined;
          return (
            <li
              key={node.id}
              role="treeitem"
              class={`mg-outline-line${drag?.id === node.id ? ' mg-outline-dragged' : ''}${node.state ? ` is-${node.state}` : ''}${node.placeholder ? ` mg-outline-placeholder is-${node.placeholder}` : ''}`}
              aria-busy={node.placeholder === 'loading' || undefined}
              data-line={node.id}
              data-state={node.state}
              data-holds-current={dotted.has(node.id) || undefined}
              aria-current={node.id === current ? 'true' : undefined}
              data-drop={target}
              aria-level={line.depth + 1}
              aria-expanded={line.branch ? line.open : undefined}
              aria-selected={node.id === at}
              tabIndex={node.id === at ? 0 : -1}
              style={{ paddingLeft: `${6 + line.depth * 16}px`, '--mg-outline-cols': String(columns.length) }}
              onPointerDown={(event) => onPointerDown(event, node.id)}
              onClick={(event) => {
                if (drag) return;
                setCursor(node.id);
                if (node.placeholder) return node.placeholder === 'refused' ? askAgain(node) : undefined;
                if ((event.target as HTMLElement).closest('.mg-outline-twist') && line.branch) return toggle(node.id, !line.open);
                openThing(node);
              }}
            >
              <span class={`mg-outline-twist${line.branch ? '' : ' mg-outline-leaf'}${line.open ? ' mg-outline-open' : ''}`} aria-hidden="true">
                {twist(line.branch, line.open)}
              </span>
              {node.kind && <span class={`mg-kind mg-kind-${node.kind}`} aria-hidden="true" />}
              {node.mark !== undefined && <span class="mg-outline-mark">{node.mark}</span>}
              <span class="mg-outline-name">{node.name}</span>
              {dotted.has(node.id) && <span class="mg-outline-dot" role="img" aria-label="The current one is inside" />}
              {node.count !== undefined && <span class="mg-outline-count">{node.count}</span>}
              <span class="mg-outline-buttons">
                {onPinned && (
                  <button type="button" tabIndex={-1} aria-label={`${pinned.includes(node.id) ? 'Unpin' : 'Pin'} ${node.name}`} onClick={(event) => (event.stopPropagation(), onPinned(pinned.includes(node.id) ? pinned.filter((one) => one !== node.id) : [...pinned, node.id]))}>
                    {pinned.includes(node.id) ? '★' : '☆'}
                  </button>
                )}
                {buttons.map((one) => (
                  <button key={one.id} type="button" tabIndex={-1} aria-label={`${one.label}: ${node.name}`} onClick={(event) => (event.stopPropagation(), one.run(node))}>
                    {one.mark}
                  </button>
                ))}
              </span>
              {columns.map((column) => {
                const value = node.values?.[column.id];
                return (
                  <button
                    key={column.id}
                    type="button"
                    tabIndex={-1}
                    class={`mg-outline-cell mg-outline-${column.kind}`}
                    data-on={column.kind === 'toggle' ? (value ? 'true' : 'false') : undefined}
                    aria-label={`${column.name}: ${column.kind === 'toggle' ? (value ? 'on' : 'off') : value || 'none'}`}
                    onClick={(event) => (event.stopPropagation(), void setColumn(node, column))}
                  >
                    {column.kind === 'mark' ? value || '' : ''}
                  </button>
                );
              })}
            </li>
          );
        })}
      </ul>
      {drag && (
        <div class="mg-outline-ghost" style={{ transform: `translate(${drag.x + 12}px, ${drag.y + 8}px)` }} aria-hidden="true">
          {nodeOf(nodes, drag.id)?.name}
        </div>
      )}
    </div>
  );
}
