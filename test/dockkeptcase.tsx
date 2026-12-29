// The page `test/dockkept.mjs` writes on: a dock of three groups, the first with a long text, a box of one's own marks, a
// list, a page in a frame and a count its view holds, and a view to open beside it. For what is folded or put away: a list
// of unread messages that tells what is read, a surface that draws while shown, and a view the app has taken down.
import { render } from 'preact';
import { useState } from 'preact/hooks';
import { MoonGlass } from '../src/core/app.ts';
import { dock, fold, group, move, open, openBeside, resize, split, close } from '../src/core/dock.ts';
import type { Dock } from '../src/core/dock.ts';
import type { Message, MessageSource } from '../src/core/messages.ts';
import { MessageList } from '../src/preact/messages.tsx';
import { Workbench } from '../src/preact/workbench.tsx';

const rows = Array.from({ length: 200 }, (_, at) => `row ${at}`);
const counted = window as unknown as { loads: number };
counted.loads = 0;

function Box() {
  const [count, setCount] = useState(0);
  return (
    <div class="box">
      <button type="button" id="count" onClick={() => setCount(count + 1)}>{count}</button>
      <textarea id="text" spellcheck={false} defaultValue={rows.join('\n')} />
      <div id="marks" contentEditable spellcheck={false}>{rows.map((row) => <div key={row}>{row}</div>)}</div>
      <div id="list">{rows.map((row) => <p key={row}>{row}</p>)}</div>
      <iframe id="page" title="A page" srcdoc="<script>parent.loads++</script><p>a page</p>" />
    </div>
  );
}

const plain = (name: string) => () => <input aria-label={name} tabIndex={0} />;

// What the ref of a view's box found as it was called: whether the box stood in the page, and how wide it was.
const seen: { connected: boolean; width: number }[] = [];
const noted = (box: HTMLInputElement | null) => {
  if (!box) return;
  seen.push({ connected: box.isConnected, width: box.offsetWidth });
  box.focus();
};
const Refs = () => <input id="refs" aria-label="refs" ref={noted} />;
const Long = () => <div>{rows.map((row) => <p key={row}>{row}</p>)}</div>;
function Throws(): never {
  throw new Error('this view cannot be drawn');
}

const read: string[] = [];
const said: Message[] = [1, 2, 3].map((n) => ({ id: `m${n}`, author: 'ana', name: 'ana', at: Date.now() - 60_000 * (4 - n), text: `message ${n}` }));
const source: MessageSource = { messages: () => said, stands: () => 'here' };
const Talk = () => (
  <div style={{ height: '100%' }}>
    <MessageList source={source} label="Messages" me="ben" lastRead={0} onRead={(ids) => read.push(...ids)} />
  </div>
);

// What the surface was told and drew: it draws in every frame asked for while it is shown.
const surf = { mounted: 0, gone: 0, shown: false, drawn: 0 };

const layout = (third = 'other', first = 'box', folded = false): Dock => {
  const made = dock(split('s-a', 'row', { secondPx: 300 }, split('s-b', 'row', { firstPx: 320 }, group('one', [first]), group('two', ['mid'])), group('three', [third])));
  return folded ? fold(made, 'one', true) : made;
};

/** A dock on the page, in an element of its own. `main` is the view laid under the panels, `third` the third group's. */
function mount(main?: string, third?: string, first?: string, folded?: boolean) {
  const app = new MoonGlass(layout(third, first, folded));
  app.views.add({ id: 'box', title: 'Box', body: { kind: 'custom', component: Box } });
  for (const id of ['mid', 'other', 'extra']) app.views.add({ id, title: id, body: { kind: 'custom', component: plain(id) } });
  for (const [id, component] of [['refs', Refs], ['long', Long], ['throws', Throws], ['talk', Talk]] as const) app.views.add({ id, title: id, body: { kind: 'custom', component } });
  app.views.add({ id: 'drops', title: 'drops', putAway: 'down', body: { kind: 'custom', component: plain('drops') } });
  app.views.add({
    id: 'surf',
    title: 'surf',
    body: {
      kind: 'surface',
      mount: () => {
        surf.mounted++;
        const unframe = app.frames.onFrame(() => void (surf.shown && surf.drawn++));
        return { resize: () => {}, shown: (to) => void (surf.shown = to), dispose: () => (unframe(), void surf.gone++) };
      },
    },
  });
  const root = document.createElement('div');
  root.className = 'case';
  document.body.append(root);
  render(<Workbench app={app} main={main} viewport={main ? 'over' : 'beside'} />, root);
  return { app, root };
}

/** For `--measure`: a middle with ten panels beside it, each a box as above; `down` has them taken down as they are folded. */
function ten(down: boolean) {
  let root: Dock['root'] = group('mid', ['mid']);
  for (let n = 0; n < 10; n++) root = split(`t${n}`, 'row', { ratio: 0.92 }, root, group(`p${n}`, [`box${n}`]));
  const app = new MoonGlass(dock(root));
  app.views.add({ id: 'mid', title: 'mid', body: { kind: 'custom', component: plain('mid') } });
  for (let n = 0; n < 10; n++) app.views.add({ id: `box${n}`, title: `Box ${n}`, ...(down ? { putAway: 'down' as const } : {}), body: { kind: 'custom', component: Box } });
  const root_ = document.createElement('div');
  root_.className = 'case';
  document.body.append(root_);
  render(<Workbench app={app} />, root_);
  return app;
}

type Side = 'left' | 'right' | 'top' | 'bottom';
let made: ReturnType<typeof mount>;

const extra = () => {
  const node = made.app.dock.root;
  const find = (at: typeof node): string | null => (at.kind === 'group' ? (at.tabs.includes('extra') ? at.id : null) : (find(at.first) ?? find(at.second)));
  return find(node)!;
};

Object.assign(window, {
  ten,
  seen,
  read,
  surf,
  start: (main?: string, third?: string, first?: string, folded?: boolean) => (made = mount(main, third, first, folded)),
  second: () => mount(),
  stop: (one: ReturnType<typeof mount>) => {
    render(null, one.root);
    one.root.remove();
  },
  made: () => made,
  act: {
    open: (side: Side, beside = 'one') => made.app.setDock((was) => openBeside(was, 'extra', beside, side)),
    close: () => made.app.setDock((was) => close(was, 'extra')),
    beside: (view: string, side: Side) => made.app.setDock((was) => openBeside(was, view, 'one', side)),
    tab: (view: string) => made.app.setDock((was) => open(was, view, 'one')),
    shut: (view: string) => made.app.setDock((was) => close(was, view)),
    fold: (to: boolean) => made.app.setDock((was) => fold(was, extra(), to)),
    drag: (side: Side, to: string) => made.app.setDock((was) => move(was, 'extra', to, side)),
    edge: (px: number) => made.app.setDock((was) => resize(was, 's-b', { firstPx: px })),
    join: () => made.app.setDock((was) => open(was, 'extra', 'two')),
    reset: () => made.app.setDock(() => layout()),
  },
});
