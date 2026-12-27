// The demo's Change notes (from the palette, moonglass-236): a change somebody asked about, a thread under the line it is of, as a
// review has it. A line is chosen by a press on its number or by the arrows and Enter, and a box to write in stands under it;
// Esc puts it away. A line somebody wrote on has a dot beside its number, and is never folded out of sight.

import { useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { DiffPlace } from '../src/core/diff.ts';
import { placeKey } from '../src/core/diff.ts';
import { focusLater } from '../src/core/keyboard.ts';
import type { Reply } from '../src/core/replies.ts';
import { DiffView, Replies } from '../src/preact/index.ts';
import { demoWhen } from './discussion.tsx';

const AT = Date.UTC(2026, 11, 12, 4, 34);
const REST = Array.from({ length: 24 }, (_, n) => `// Station ${n + 1} is checked by the one after it.`);
const BEFORE = [...REST, 'export function open(press: Press) {', '  const held = press.hold();', '  held.tryLock();', '  return held;', '}'].join('\n');
const AFTER = [...REST, 'export function open(press: Press) {', '  const held = press.hold();', '  if (!held.tryLock()) {', '    warn(UNSUPPORTED);', '  }', '  return held;', '}'].join('\n');

const FIRST: Record<string, Reply[]> = {
  'newer:3': [{ seq: 1, parent: null, who: 'Ana Moreno', by: 'ana', at: AT, body: 'Is this still so since the new gauge?' }],
  'newer:27': [
    { seq: 2, parent: null, who: 'Ana Moreno', by: 'ana', at: AT, body: 'What happens here on a press with no lock?' },
    { seq: 3, parent: 2, who: 'line-worker-1', by: 'line-worker-1', at: AT + 9 * 60_000, body: 'It starts without one, and prints a warning.' },
  ],
};

function ChangeNotes() {
  const [threads, setThreads] = useState(FIRST);
  const [asked, setAsked] = useState<DiffPlace | null>(null);
  const at = asked && placeKey(asked);
  const choose = (place: DiffPlace) => {
    setAsked(place);
    focusLater(() => document.querySelector<HTMLElement>(`.demo-changenotes [data-under="${placeKey(place)}"] textarea`));
  };
  const places = [...new Set([...Object.keys(threads), ...(at ? [at] : [])])];
  return (
    <div class="demo-changes demo-changenotes">
      <DiffView
        older={BEFORE}
        newer={AFTER}
        label="press.ts"
        tall="520px"
        onLine={choose}
        lineSaid="Comment on this line"
        notes={places.map((key) => {
          const [side, line] = key.split(':') as ['older' | 'newer', string];
          const said = threads[key] ?? [];
          return {
            side,
            line: Number(line),
            says: said.length ? (said.length === 1 ? '1 comment' : `${said.length} comments`) : undefined,
            under: (
              <div onKeyDown={(event) => event.key === 'Escape' && !event.defaultPrevented && key === at && (event.preventDefault(), setAsked(null))}>
                <Replies
                  look="card"
                  label={`Line ${line}`}
                  replies={said}
                  time={demoWhen}
                  post={key === at}
                  postLabel={`Say something on line ${line}`}
                  postSaid={{ placeholder: 'Say something on this line', send: 'Say', sending: 'Saying…' }}
                  onPostAway={() => setAsked(null)}
                  onReply={(body, parent) => {
                    const seq = Math.max(0, ...Object.values(threads).flat().map((one) => one.seq)) + 1;
                    setThreads({ ...threads, [key]: [...said, { seq, parent, who: 'You', by: 'you', at: AT + seq * 60_000, body }] });
                    setAsked(null);
                  }}
                />
              </div>
            ),
          };
        })}
      />
    </div>
  );
}

export function addChangeNotes(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.change-notes', name: 'Open view: Change notes', paletteOnly: true, run: () => app.openView('change-notes') });
  app.views.add({ id: 'change-notes', title: 'Change notes', glyph: 'chat', home: 'main', body: { kind: 'custom', component: () => <ChangeNotes /> } });
}
