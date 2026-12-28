// The page `test/outlinedrop.mjs` drags on: an outline long enough to scroll, in each of the ways an app may let it, and a
// source that keeps its tree as it was and writes down what it was told.
import { render } from 'preact';
import type { OutlineNode, OutlineSource } from '../src/core/outline.ts';
import { dropPlace } from '../src/core/outline.ts';
import { dropPlaceSeveral } from '../src/core/outlinechoice.ts';
import { Outline } from '../src/preact/outline.tsx';
import { SortLines } from '../src/preact/sortlines.tsx';

const told: unknown[] = [];

const lesson = (n: number, more: Partial<OutlineNode> = {}): OutlineNode => ({ id: `l${n}`, name: `Lesson ${n}`, ...more });
const even = (count: number) => Array.from({ length: count }, (_, at) => lesson(at + 1));
// Groups under heads, lesser lines and lines of two rows, so no two sorts of line are as tall as each other.
const mixed = (): OutlineNode[] =>
  Array.from({ length: 5 }, (_, group) => ({
    id: `g${group}`,
    name: `Part ${group + 1}`,
    line: 'section' as const,
    children: Array.from({ length: 8 }, (_, at) => lesson(group * 8 + at + 1, at % 3 === 1 ? { small: true } : at % 3 === 2 ? { said: 'Two rows of words' } : {})),
  }));

/** The ways the panel is laid out, each an app's sheet over the kit's. */
const sheets = {
  // An app keeps the head in place and lets only the lines scroll, as MoonForge does.
  tree: '.case .mg-outline { display: flex; flex-direction: column; height: 360px; overflow: hidden } .case .mg-outline-tree { flex: 1; min-height: 0; overflow: auto }',
  // As the kit comes: the whole outline scrolls.
  outline: '.case .mg-outline { height: 360px }',
  // A box of the app's own scrolls, with its heading over it.
  app: '.case .room { height: 360px; overflow: auto } .case .mg-outline { height: auto }',
  // The same with room of its own round what it holds.
  padded: '.case .room { height: 360px; overflow: auto; padding: 24px 0 } .case .mg-outline { height: auto }',
  // The head stays at the top of the outline that scrolls under it.
  sticky: '.case .mg-outline { height: 360px } .case .mg-outline-head { position: sticky; top: 0; z-index: 1; background: var(--mg-panel, #222) }',
};

// What the source refuses a move with, while the check asks it to refuse; and what was opened or got the keyboard.
const asked: { refusing: string | null; opened: string[]; cursor: (string | null)[] } = { refusing: null, opened: [], cursor: [] };

function show({ sheet = 'tree', lines = 'even', count = 40, several = false, width = 300 }: { sheet?: keyof typeof sheets; lines?: 'even' | 'mixed'; count?: number; several?: boolean; width?: number }) {
  const nodes = lines === 'mixed' ? mixed() : even(count);
  asked.refusing = null;
  asked.opened.length = 0;
  asked.cursor.length = 0;
  const source: OutlineSource = {
    nodes: () => nodes,
    move: (id, parent, index) => asked.refusing ?? void told.push({ id, parent, index }),
    moveSeveral: (ids, parent, index) => void told.push({ ids, parent, index }),
  };
  told.length = 0;
  const root = document.getElementById('root')!;
  render(null, root);
  render(
    <div class="case" style={{ position: 'fixed', left: '40px', top: '80px', width: `${width}px` }}>
      <style>{sheets[sheet]}</style>
      <div class="room">
        <Outline source={source} label="Lessons" head={{ title: 'Lessons' }} onOpen={(node) => void asked.opened.push(node.id)} onCursor={(id) => void asked.cursor.push(id)} sections={lines === 'mixed' ? 'group' : 'line'} expanded={nodes.map((one) => one.id)} several={several || undefined} show={{ pinned: false, recents: false }} />
      </div>
    </div>,
    root,
  );
  // What a place is, worked out by the kit's own rule, to hold what the source is told against.
  Object.assign(window, {
    placed: (ids: string[], line: string, where: 'before' | 'inside' | 'after') =>
      ids.length > 1 ? { ids, ...dropPlaceSeveral(nodes, ids, { line, where }) } : { id: ids[0], ...dropPlace(nodes, ids[0]!, { line, where }) },
  });
}

// The sorts' lines in a popover too low for them all, which scrolls while one is held.
function sorts() {
  const fields = Array.from({ length: 8 }, (_, at) => ({ id: `f${at + 1}`, name: `Column ${at + 1}` }));
  told.length = 0;
  const root = document.getElementById('root')!;
  render(null, root);
  render(
    <div class="room" style={{ position: 'fixed', left: '40px', top: '80px', width: '360px', height: '150px', overflow: 'auto' }}>
      <SortLines fields={fields} sorts={fields.map((one) => ({ field: one.id, dir: 'up' as const }))} close={() => {}} change={(next) => void told.push(next.map((one) => one.field))} />
    </div>,
    root,
  );
}

Object.assign(window, { show, sorts, told, asked });
