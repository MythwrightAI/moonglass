// The demo's frame around the dock, laid out as Mythwright's own is: a narrow rail on the left, a bar across the
// top, and a tree of the factory's resources as the first view in the dock.

import { useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import { groupOf } from '../src/core/dock.ts';
import { keysOf } from '../src/core/commands.ts';
import { mac, ToolStrip, useHeard } from '../src/preact/index.ts';

const ICONS: Record<string, string> = {
  tree: 'M4 5h6M4 12h6M4 19h6M14 5h6M14 12h6M14 19h6',
  viewport: 'M3 6h18v12H3zM3 15h18M7 18v2M17 18v2',
  stations: 'M4 5h16M4 10h16M4 15h16M4 20h16',
  orders: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
  line: 'M4 7h10M18 7h2M4 17h4M12 17h8M14 4v6M8 14v6',
  palette: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l5 5',
  tier: 'M12 3l2.5 5.5L20 9l-4 4 1 6-5-3-5 3 1-6-4-4 5.5-.5z',
  select: 'M5 3l13 7-6 1.5L9.5 18z',
  pan: 'M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3',
  inspect: 'M10 4a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM14.5 14.5L20 20M8 10h4',
};

export function Icon({ name }: { name: string }) {
  return (
    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={ICONS[name] ?? ICONS.tree} />
    </svg>
  );
}

const RAIL = [
  ['resources', 'tree', 'Resources'],
  ['viewport', 'viewport', 'Body line'],
  ['stations', 'stations', 'Stations'],
  ['orders', 'orders', 'Orders'],
  ['line', 'line', 'Line controls'],
] as const;

export function Rail({ app }: { app: MoonGlass }) {
  useHeard((heard) => app.listen(heard));
  const bindings = app.bindings();
  const tip = (name: string, command: string) => [name, ...keysOf(bindings, command, mac)].join('  ·  ');
  return (
    <nav class="rail" aria-label="Views">
      <div class="rail-mark" aria-hidden="true" />
      {RAIL.map(([view, icon, name]) => {
        const holder = groupOf(app.dock.root, view);
        const showing = holder?.active === view;
        return (
          <button key={view} class="rail-button" aria-pressed={showing} aria-label={name} title={tip(name, `view.open.${view}`)} onClick={() => app.run(`view.open.${view}`)}>
            <Icon name={icon} />
          </button>
        );
      })}
      <div class="rail-gap" />
      <button class="rail-button" aria-label="Commands" title={tip('Commands', 'palette.open')} onClick={() => app.run('palette.open')}>
        <Icon name="palette" />
      </button>
      <button class="rail-button" aria-label="Next tier" title={tip('Next tier', 'tier.next')} onClick={() => app.run('tier.next')}>
        <Icon name="tier" />
      </button>
    </nav>
  );
}

export function TopBar({ app, status }: { app: MoonGlass; status: () => { path: string; tier: string; built: number } }) {
  const now = status();
  return (
    <header class="topbar">
      <div class="brand">
        <span class="brand-name">Vehicle Factory</span>
        <span class="brand-sub">moon glass demo</span>
      </div>
      <div class="crumbs" aria-label="Where">
        Factory <span>›</span> Lines <span>›</span> <b>Body line</b>
      </div>
      <ToolStrip app={app} icon={(tool) => <Icon name={tool.glyph ?? tool.id} />} />
      <button class="search" onClick={() => app.run('palette.open')}>
        <Icon name="palette" />
        <span>Search commands</span>
        <kbd>{mac ? '⌘K' : 'Ctrl K'}</kbd>
      </button>
      <div class="pills">
        <span class="pill" title="Cars that have left the line">
          {now.built} built
        </span>
        <span class="pill pill-path">{now.path}</span>
        <span class="pill pill-tier" data-tier={now.tier}>
          {now.tier}
        </span>
      </div>
    </header>
  );
}

interface Node {
  id: string;
  name: string;
  opens?: string;
  children?: Node[];
}

const TREE: Node[] = [
  {
    id: 'factory',
    name: 'Factory',
    children: [
      {
        id: 'lines',
        name: 'Lines',
        children: [
          { id: 'body-line', name: 'Body line', opens: 'viewport' },
          { id: 'paint-line', name: 'Paint line', opens: 'viewport' },
        ],
      },
      {
        id: 'parts',
        name: 'Parts',
        opens: 'stations',
        children: ['Frames', 'Drivetrains', 'Body panels', 'Paint', 'Wheels'].map((name) => ({ id: `part-${name}`, name, opens: 'stations' })),
      },
      { id: 'orders', name: 'Orders', opens: 'orders' },
    ],
  },
];

/** The resources tree: a tree a screen reader reads as one, worked by the arrow keys, Enter opening what a line names. */
export function Resources({ app }: { app: MoonGlass }) {
  const [open, setOpen] = useState<Set<string>>(new Set(['factory', 'lines', 'parts']));
  const [at, setAt] = useState('body-line');
  const lines: { node: Node; depth: number; parent: string | null }[] = [];
  const walk = (nodes: Node[], depth: number, parent: string | null) => {
    for (const node of nodes) {
      lines.push({ node, depth, parent });
      if (node.children && open.has(node.id)) walk(node.children, depth + 1, node.id);
    }
  };
  walk(TREE, 0, null);
  const toggle = (id: string, to?: boolean) =>
    setOpen((was) => {
      const next = new Set(was);
      if (to ?? !next.has(id)) next.add(id);
      else next.delete(id);
      return next;
    });
  const choose = (node: Node) => {
    setAt(node.id);
    if (node.opens) app.run(`view.open.${node.opens}`);
  };
  const focusLine = (id: string) => {
    setAt(id);
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-tree-line="${id}"]`)?.focus());
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const index = lines.findIndex((line) => line.node.id === at);
    const line = lines[index];
    if (!line) return;
    const has = Boolean(line.node.children);
    const expanded = open.has(line.node.id);
    const go = {
      ArrowDown: () => lines[index + 1] && focusLine(lines[index + 1]!.node.id),
      ArrowUp: () => lines[index - 1] && focusLine(lines[index - 1]!.node.id),
      ArrowRight: () => (has && !expanded ? toggle(line.node.id, true) : has && lines[index + 1] && focusLine(lines[index + 1]!.node.id)),
      ArrowLeft: () => (has && expanded ? toggle(line.node.id, false) : line.parent && focusLine(line.parent)),
      Enter: () => choose(line.node),
      ' ': () => choose(line.node),
    }[event.key];
    if (!go) return;
    event.preventDefault();
    event.stopPropagation();
    go();
  };
  return (
    <div class="resources">
      <div class="resources-head">Resources</div>
      <ul class="tree" role="tree" aria-label="Resources" onKeyDown={onKeyDown}>
        {lines.map(({ node, depth }) => (
          <li
            key={node.id}
            role="treeitem"
            data-tree-line={node.id}
            aria-level={depth + 1}
            aria-expanded={node.children ? open.has(node.id) : undefined}
            aria-selected={node.id === at}
            tabIndex={node.id === at ? 0 : -1}
            style={{ paddingLeft: `${10 + depth * 16}px` }}
            onClick={() => {
              if (node.children) toggle(node.id);
              choose(node);
            }}
          >
            <span class={`twist${node.children ? '' : ' twist-none'}${open.has(node.id) ? ' twist-open' : ''}`} aria-hidden="true" />
            {node.name}
          </li>
        ))}
      </ul>
    </div>
  );
}
