// The demo's Repository (Alt+Shift+P): a boxed panel headed by where it is, as crumbs at the panel's title
// tokens, over an outline of files whose size and time stand in columns of words at each line's right (gap 89); and a
// list of objectives drawn as ArgoFab's rail draws one (its four asks): every line on one left edge, each line's mark
// drawn and not read out (its note says it), the dot on a folded heading saying the app's words, the keyboard's line
// unfilled with the focus ring alone, and a tag in the accent.

import { useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { OutlineNode, OutlineSource } from '../src/core/outline.ts';
import { Outline, Panel } from '../src/preact/index.ts';

const FILES: OutlineNode[] = [
  {
    id: 'src',
    name: 'src',
    kind: 'group',
    values: { size: '', when: '2 h ago' },
    children: [
      { id: 'src/line.ts', name: 'line.ts', kind: 'page', values: { size: '4.2 kB', when: '2 h ago' } },
      { id: 'src/paint.ts', name: 'paint.ts', kind: 'page', values: { size: '11.8 kB', when: 'yesterday' } },
    ],
  },
  { id: 'README.md', name: 'README.md', kind: 'page', values: { size: '1.3 kB', when: '3 days ago' } },
  { id: 'package.json', name: 'package.json', kind: 'page', values: { size: '612 B', when: '12 Nov' } },
];

const files: OutlineSource = {
  nodes: () => FILES,
  columns: [
    { id: 'size', name: 'Size', kind: 'words', width: 56 },
    { id: 'when', name: 'Changed', kind: 'words', width: 80 },
  ],
};

/** The objectives: Setup done (✓ said as "done"), Build with the one now inside it, a later one asked again. */
function objectives(): OutlineNode[] {
  return [
    {
      id: 'setup',
      name: 'Setup',
      line: 'section',
      children: [
        { id: 'brief', name: 'The brief', mark: '✓', note: 'done', state: 'done' },
        { id: 'stack', name: 'The stack', mark: '✓', note: 'done', state: 'done' },
      ],
    },
    {
      id: 'build',
      name: 'Build',
      line: 'section',
      children: [
        { id: 'panels', name: 'Panels', mark: '3', note: 'step 3, now', state: 'now' },
        { id: 'keys', name: 'Keys', mark: '4', note: 'step 4', tag: 'asked again', state: 'later' },
      ],
    },
  ];
}

function Repo({ app }: { app: MoonGlass }) {
  const [expanded, setExpanded] = useState<string[]>(['src', 'setup']);
  return (
    <div class="demo-outlines demo-repo">
      <Panel
        label="Files of shop"
        title={
          <span class="demo-repo-crumbs">
            <span class="demo-repo-crumb">shop</span> / <span>src</span>
          </span>
        }
        end={
          <>
            <span class="demo-repo-quiet">3 entries</span>
            <button type="button" class="mg-button demo-repo-again" onClick={() => app.toasts.add('Looked again')}>
              Look again
            </button>
          </>
        }
      >
        <Outline source={files} label="Files" show={{ tools: false, pinned: false, recents: false }} expanded={expanded.filter((one) => one === 'src')} onExpanded={(ids) => setExpanded([...ids, ...expanded.filter((one) => one !== 'src')])} onOpen={(node) => app.toasts.add(`Opened ${node.name}`)} />
      </Panel>
      <Outline
        source={{ nodes: objectives }}
        label="Objectives"
        show={{ tools: false, pinned: false, recents: false }}
        expanded={expanded.filter((one) => one !== 'src')}
        onExpanded={(ids) => setExpanded([...ids, ...expanded.filter((one) => one === 'src')])}
        indent="none"
        marks="drawn"
        insideSaid={(node) => `The objective now is in ${node.name}`}
        cursorMark="ring"
        tagInk="accent"
        branchClick="toggle"
      />
    </div>
  );
}

/** Registers the Repository. */
export function addRepo(app: MoonGlass): void {
  app.views.add({ id: 'repo', title: 'Repository', glyph: 'tree', home: 'main', body: { kind: 'custom', component: () => <Repo app={app} /> } });
}
