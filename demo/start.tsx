// The demo's Start (Alt+Shift+H), laid out as Mythwright's start page (decision 0078): the search of everything placed
// in the page, a boxed panel of steps each with its status badge, and tags in their tones, chosen or from their names.

import type { MoonGlass } from '../src/core/app.ts';
import { Badge, Panel, PanelLine, Pill, SearchInPage } from '../src/preact/index.ts';

const STEPS = [
  { title: 'Square the frame jig', said: 'The jig is checked against its gauge before the first frame goes on.', state: 'done' as const },
  { title: 'Read the board', said: 'Anything held is said at the board before the line starts.', state: 'next' as const },
  { title: 'Walk the paint booth', said: 'The booth is aired and its filters looked at.', state: 'later' as const },
  { title: 'Check the torque wrenches', said: 'Two wrenches are out of their dates.', state: 'late' as const },
  { title: 'Order wheel nuts', said: 'The supplier refused the order: it needs a new number.', state: 'refused' as const },
];
const TONE = { done: 'good', next: 'neutral', later: 'neutral', late: 'warn', refused: 'error' } as const;
const KINDS = ['coupe', 'estate', 'hatch', 'roadster', 'van'];

function Start({ app }: { app: MoonGlass }) {
  return (
    <div class="demo-start">
      <div class="demo-start-column">
        <SearchInPage app={app} today="2026-12-13" />
        <Panel title="Setup guide" end={<span>1 of 5 done</span>}>
          {STEPS.map((one) => (
            <PanelLine
              key={one.title}
              badge={<Badge tone={TONE[one.state]}>{one.state}</Badge>}
              title={one.title}
              said={one.said}
              action={
                one.state !== 'done' && (
                  <button type="button" class="mg-button" onClick={() => app.toasts.add(one.title)}>
                    {one.state === 'refused' ? 'Ask again' : 'Open'}
                  </button>
                )
              }
            />
          ))}
        </Panel>
        <Panel title="Tags">
          <div class="demo-start-tags" aria-label="Tags from their names">
            {KINDS.map((one) => (
              <Pill key={one} tag={one}>
                {one}
              </Pill>
            ))}
          </div>
          <div class="demo-start-tags" aria-label="Tags in the tones chosen">
            {Array.from({ length: 9 }, (_, tone) => (
              <Pill key={tone} tag={tone}>
                tone {tone}
              </Pill>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  );
}

/** Registers the Start page. */
export function addStart(app: MoonGlass): void {
  app.views.add({ id: 'start', title: 'Start', glyph: 'note', home: 'main', body: { kind: 'custom', component: () => <Start app={app} /> } });
}
