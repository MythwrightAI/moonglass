// A tree (an outliner, a resources tree) kept in step with the shared selection both ways: choosing a line selects
// what it names, and a pick made elsewhere (a click in the viewport) opens the way to its line and scrolls it into
// sight. Read by a screen reader as one tree, worked by the arrow keys (`core/tree.ts`), with a filter if asked.

import { focusLater } from '../core/keyboard.ts';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Selection } from '../core/selection.ts';
import type { TreeNode } from '../core/tree.ts';
import { lineOf, linesOf, treeKey, wayTo } from '../core/tree.ts';
import { useHeard } from './workbench.tsx';

export interface TreeProps {
  nodes: readonly TreeNode[];
  selection: Selection;
  label: string;
  /** Lines open at first. */
  open?: readonly string[];
  /** A box to filter the lines by name. */
  filterable?: boolean;
  /** A line's pick was activated: a double click or Enter on a line already chosen (to frame it in a viewport). */
  onActivate?: (pick: string) => void;
  /** The name it tells the selection it chose with. */
  from?: string;
}

/**
 * A tree of things inside things, such as folders, layers or a scene: opened, chosen and walked by the keys.
 * @panel
 * @also hierarchy, folders, outline, nested list
 */
export function TreeView({ nodes, selection, label, open: first = [], filterable = false, onActivate, from = 'tree' }: TreeProps) {
  useHeard((heard) => selection.listen(heard));
  const [open, setOpen] = useState<Set<string>>(() => new Set(first));
  const [filter, setFilter] = useState('');
  const [cursor, setCursor] = useState<string | null>(null);
  const box = useRef<HTMLUListElement>(null);
  const picked = selection.current;

  // A pick made elsewhere opens the way to its line and brings it into sight.
  useEffect(() => {
    if (!picked) return;
    const way = wayTo(nodes, picked);
    if (way && way.some((id) => !open.has(id))) setOpen((was) => new Set([...was, ...way]));
    requestAnimationFrame(() => box.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }));
  }, [picked, nodes]);

  const lines = useMemo(() => linesOf(nodes, open, filter), [nodes, open, filter]);
  const chosen = lineOf(lines, picked);
  const at = (cursor && lines.some((line) => line.node.id === cursor) ? cursor : null) ?? chosen?.node.id ?? lines[0]?.node.id ?? null;

  const toggle = (id: string, to: boolean) =>
    setOpen((was) => {
      const next = new Set(was);
      if (to) next.add(id);
      else next.delete(id);
      return next;
    });
  const choose = (id: string, activate = false) => {
    const node = lines.find((line) => line.node.id === id)?.node;
    if (!node?.pick) return;
    if (activate && selection.is(node.pick)) onActivate?.(node.pick);
    selection.select(node.pick, from);
  };
  const focus = (id: string) => {
    setCursor(id);
    choose(id);
    focusLater(() => box.current?.querySelector<HTMLElement>(`[data-line="${CSS.escape(id)}"]`));
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (!at) return;
    const move = treeKey(lines, at, event.key);
    if (!move) return;
    event.preventDefault();
    event.stopPropagation();
    if ('focus' in move) focus(move.focus);
    else if ('toggle' in move) toggle(move.toggle, move.to);
    else choose(move.choose, true);
  };

  return (
    <div class="mg-tree-box">
      {filterable && <input spellcheck={false} class="mg-tree-filter" placeholder={`Filter ${label.toLowerCase()}`} aria-label={`Filter ${label}`} value={filter} onInput={(event) => setFilter(event.currentTarget.value)} />}
      <ul class="mg-tree" role="tree" aria-label={label} ref={box} onKeyDown={onKeyDown}>
        {lines.map((line) => {
          const { node } = line;
          return (
            <li
              key={node.id}
              role="treeitem"
              data-line={node.id}
              data-kind={node.kind}
              aria-level={line.depth + 1}
              aria-expanded={line.branch ? line.open : undefined}
              aria-selected={node.pick !== undefined && node.pick === picked}
              tabIndex={node.id === at ? 0 : -1}
              style={{ paddingLeft: `${8 + line.depth * 14}px` }}
              onFocus={() => setCursor(node.id)}
              onClick={(event) => {
                setCursor(node.id);
                if ((event.target as Element).classList.contains('mg-twist') && line.branch) return toggle(node.id, !line.open);
                if (node.pick) choose(node.id);
                else if (line.branch) toggle(node.id, !line.open);
              }}
              onDblClick={() => node.pick && onActivate?.(node.pick)}
            >
              <span class={`mg-twist${line.branch ? '' : ' mg-twist-none'}${line.open ? ' mg-twist-open' : ''}`} aria-hidden="true" />
              {node.kind && <span class={`mg-kind mg-kind-${node.kind}${node.tone ? ` mg-tone-${node.tone}` : ''}`} aria-hidden="true" />}
              <span class="mg-tree-name">{node.name}</span>
              {node.badge && <span class="mg-tree-badge">{node.badge}</span>}
            </li>
          );
        })}
        {lines.length === 0 && <li class="mg-tree-none">Nothing is called that.</li>}
      </ul>
    </div>
  );
}
