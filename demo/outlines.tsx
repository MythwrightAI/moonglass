// Two outlines as two apps draw them (decision 0073). The Workspace (Alt+Shift+K) is a side panel as Mythwright draws one: a
// head with its title, icon tools and a search box with its keys (Alt+Shift+J), boxed folds with a tree's lines, an
// icon of the app's on each line, the projects in bold, a channel's members as lesser lines and a tag as faint words
// (gap 43). The Rail (Alt+Shift+Y) is a step rail as ArgoFab draws one:
// sections with their counts, opened and shut by a click; steps in several states at once, with a note for a screen
// reader and a tag; an action line with its keys; ← and → on a step left to the page; the keyboard landing on the
// step now, and the app told where it is.

import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { OutlineNode, OutlineSource } from '../src/core/outline.ts';
import { focusOutlineSearch, Outline, searchEverything } from '../src/preact/index.ts';

const WORKSPACE: OutlineNode[] = [
  {
    id: 'body-line',
    name: 'Body line',
    kind: 'project',
    strong: true,
    children: [
      { id: 'body-board', name: 'Board', kind: 'board' },
      { id: 'body-notes', name: 'Notes', kind: 'page', tag: 'draft' },
      {
        id: 'body-specs',
        name: 'Specs',
        kind: 'folder',
        children: [
          { id: 'body-frame', name: 'Frame', kind: 'page' },
          { id: 'body-doors', name: 'Doors', kind: 'page' },
        ],
      },
      { id: 'body-parts', name: 'Parts', kind: 'table' },
    ],
  },
  {
    id: 'paint-shop',
    name: 'Paint shop',
    kind: 'project',
    strong: true,
    children: [
      { id: 'paint-board', name: 'Board', kind: 'board' },
      { id: 'paint-colours', name: 'Colours', kind: 'table' },
      {
        id: 'paint-chat',
        name: 'paint-shop',
        kind: 'channel',
        children: [
          { id: 'paint-ana', name: 'ana-lima', kind: 'member', small: true },
          { id: 'paint-cleo', name: 'cleo-varga', kind: 'member', small: true, tag: 'away' },
        ],
      },
    ],
  },
  { id: 'library', name: 'Library', kind: 'folder', children: [{ id: 'library-readme', name: 'Readme', kind: 'page' }] },
];

/** Each kind's icon, as an app draws its own. */
const ICONS: Record<string, string> = {
  project: 'M3 6h7l2 2h9v11H3z',
  folder: 'M3 6h7l2 2h9v11H3z',
  board: 'M4 5h4v14H4zM10 5h4v9h-4zM16 5h4v6h-4z',
  page: 'M6 3h9l4 4v14H6zM15 3v4h4',
  table: 'M4 5h16v14H4zM4 10h16M4 15h16M10 5v14',
  channel: 'M9 4 7 20M17 4l-2 16M4 9h16M3 15h16',
  member: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c1-4 4-6 8-6s7 2 8 6',
};

const iconOf = (node: OutlineNode): ComponentChildren =>
  node.kind && ICONS[node.kind] ? (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round">
      <path d={ICONS[node.kind]} />
    </svg>
  ) : null;

const STEPS = [
  { id: 'setup', name: 'Initial setup', steps: ['Stack', 'Windows', 'Look'] },
  { id: 'build', name: 'Build setup', steps: ['Board', 'Team', 'Graph'] },
];

/** The rail's lines: sections with their counts, steps in their states (several at once), and the action at the end. */
export function railOf(now: number, inView: number): OutlineNode[] {
  let index = 0;
  const sections: OutlineNode[] = STEPS.map((section) => ({
    id: section.id,
    name: section.name,
    line: 'section',
    count: `${section.steps.filter((_, at) => index + at < now).length}/${section.steps.length}`,
    children: section.steps.map((name) => {
      const at = index++;
      const states = [at < now ? 'done' : at === now ? 'now' : 'later', ...(at === inView && at !== now ? ['in-view'] : [])];
      return { id: name.toLowerCase(), name, mark: at < now ? '✓' : String(at + 1), state: states, note: at < now ? 'done' : at === now ? 'the step now' : undefined, tag: name === 'Graph' ? 'new' : undefined };
    }),
  }));
  return [...sections, { id: 'add-step', name: 'Add a step', line: 'action', keys: 'Alt+Shift+N' }];
}

export function addOutlines(app: MoonGlass): void {
  app.views.add({ id: 'workspace', title: 'Workspace', glyph: 'tree', home: 'side', body: { kind: 'custom', component: () => <Workspace app={app} /> } });
  app.views.add({ id: 'rail', title: 'Rail', glyph: 'tree', home: 'side', body: { kind: 'custom', component: () => <Rail app={app} /> } });
  app.commands.add({ id: 'workspace.search', name: 'Search the workspace', run: () => void focusOutlineSearch('Workspace') });
  app.commands.add({ id: 'rail.add', name: 'Add a step', run: () => addStep() });
}

/** The rail's own Add a step, reached by its command as by its line. */
let addStep = () => {};

function Workspace({ app }: { app: MoonGlass }) {
  const source: OutlineSource = { nodes: () => WORKSPACE };
  const [expanded, setExpanded] = useState<string[]>(['body-line', 'body-specs', 'paint-shop', 'paint-chat']);
  return (
    <div class="demo-outlines">
      <Outline
        source={source}
        label="Workspace"
        fold="box"
        guides
        icon={iconOf}
        tags="words"
        cursorMark="focus"
        expanded={expanded}
        onExpanded={setExpanded}
        head={{
          title: 'Workspace',
          tools: [
            { id: 'collapse', label: 'Collapse all', run: 'collapse' },
            { id: 'expand', label: 'Expand all', run: 'expand' },
            { id: 'folder', label: 'New folder', glyph: 'folder-plus', run: () => app.toasts.add('A new folder') },
            { id: 'new', label: 'New page', glyph: 'plus', run: () => app.toasts.add('A new page') },
            { id: 'fold', label: 'Fold the panel', glyph: 'fold-left', run: () => app.toasts.add('The panel folded') },
          ],
          search: { placeholder: 'Search the workspace', keys: 'Alt+Shift+J', offer: (words) => searchEverything(app, words), offerKeys: 'Ctrl+Shift+F' },
        }}
        show={{ pinned: false, recents: false }}
        onOpen={(node) => app.toasts.add(`${node.name} opened`)}
      />
    </div>
  );
}

function Rail({ app }: { app: MoonGlass }) {
  const [now, setNow] = useState(1);
  const [inView, setInView] = useState(0);
  const [cursor, setCursor] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string[]>(['setup', 'build']);
  const [moved, setMoved] = useState('');
  const source: OutlineSource = { nodes: () => railOf(now, inView) };
  const all = STEPS.flatMap((one) => one.steps.map((name) => name.toLowerCase()));
  addStep = () => {
    setNow((was) => Math.min(all.length - 1, was + 1));
    app.toasts.add('A step added');
  };
  return (
    // ← and → left to the page by the outline move the step in view, as a page of steps does.
    <div
      class="demo-outlines demo-rail"
      onKeyDown={(event) => {
        const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
        if (!step || event.defaultPrevented) return;
        const next = Math.max(0, Math.min(all.length - 1, inView + step));
        setInView(next);
        setMoved(`${event.key === 'ArrowRight' ? '→' : '←'} ${all[next]}`);
      }}
    >
      <Outline
        source={source}
        label="Rail"
        show={{ tools: false, pinned: false, recents: false }}
        expanded={expanded}
        onExpanded={setExpanded}
        sideKeys="branches"
        branchClick="toggle"
        cursor={cursor}
        onCursor={setCursor}
        onOpen={(node) => {
          const at = all.indexOf(node.id);
          if (at >= 0) setInView(at);
        }}
        onAction={() => addStep()}
      />
      <p class="demo-rail-said" aria-live="polite">
        Keyboard on: <span class="demo-rail-cursor">{cursor ?? 'none'}</span>
        {moved && <span class="demo-rail-moved"> · {moved}</span>}
      </p>
    </div>
  );
}
