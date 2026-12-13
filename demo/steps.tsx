// The demo's Steps (decision 0053, Alt+Y): an outline kept by the app, as ArgoFab's left column is. Its branches open
// are the app's (`expanded`, `onExpanded`): Approve folds Initial setup once, at a moment of the app's choosing, and
// from then on the person's own opening and shutting is kept. No tools, Pinned or Recents; each line has its own mark
// (✓ or its number), count and state (done, now, in view, later), and a folded group holding the step now shows a dot.

import { useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { OutlineNode, OutlineSource } from '../src/core/outline.ts';
import { Outline } from '../src/preact/index.ts';

const STEPS = [
  { group: 'setup', name: 'Initial setup', steps: ['Stack', 'Windows', 'Look'] },
  { group: 'build', name: 'Build setup', steps: ['Board', 'Team', 'Graph'] },
];

/** The steps as the outline shows them, the one at `now` (an index over every step) current, those before it done. */
export function stepsOf(now: number, inView: number | null): OutlineNode[] {
  let index = 0;
  return STEPS.map((group) => ({
    id: group.group,
    name: group.name,
    count: `${group.steps.filter((_, i) => index + i < now).length}/${group.steps.length}`,
    children: group.steps.map((name) => {
      const at = index++;
      const state = at < now ? 'done' : at === now ? 'now' : at === inView ? 'in-view' : 'later';
      return { id: name.toLowerCase(), name, mark: at < now ? '✓' : String(at + 1), state };
    }),
  }));
}

export function addSteps(app: MoonGlass): void {
  app.views.add({ id: 'steps', title: 'Steps', glyph: 'tree', home: 'side', body: { kind: 'custom', component: () => <Steps app={app} /> } });
}

function Steps({ app }: { app: MoonGlass }) {
  const [now, setNow] = useState(1);
  const [inView, setInView] = useState<number | null>(null);
  const [expanded, setExpanded] = useState<string[]>(['setup', 'build']);
  const [approved, setApproved] = useState(false);
  const source: OutlineSource = { nodes: () => stepsOf(now, inView) };
  const all = STEPS.flatMap((one) => one.steps.map((name) => name.toLowerCase()));
  return (
    <div class="demo-steps">
      <Outline
        source={source}
        label="Steps"
        show={{ tools: false, pinned: false, recents: false }}
        expanded={expanded}
        onExpanded={setExpanded}
        onOpen={(node) => {
          const at = all.indexOf(node.id);
          if (at >= 0) setInView(at === now ? null : at);
        }}
      />
      <div class="demo-steps-buttons">
        <button type="button" class="mg-button" onClick={() => setNow(Math.min(all.length - 1, now + 1))}>
          Next step
        </button>
        <button
          type="button"
          class="mg-button quiet"
          disabled={approved}
          onClick={() => {
            // Folded once, now; the person's opening it again is kept from here on.
            setApproved(true);
            setExpanded((was) => was.filter((one) => one !== 'setup'));
            app.toasts.add('Approved: Initial setup folded');
          }}
        >
          Approve
        </button>
      </div>
    </div>
  );
}
