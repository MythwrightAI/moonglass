// The page `test/hiddenlines.mjs` looks at: a box as `.mg-view`, in it a scroller of the app's with no position of its
// own and a few thousand pixels of words, and low among them one part that says a line nobody sees.
import { render } from 'preact';
import type { ComponentChildren } from 'preact';
import { MoonGlass } from '../src/core/app.ts';
import { dock, group } from '../src/core/dock.ts';
import { CodeView } from '../src/preact/code.tsx';
import { DoingList } from '../src/preact/doing.tsx';
import { FigureTable } from '../src/preact/figures.tsx';
import { MessageList } from '../src/preact/messages.tsx';
import { Pager } from '../src/preact/pager.tsx';
import { SceneView } from '../src/preact/scene.tsx';
import { TimelineView } from '../src/preact/timeline.tsx';

const app = new MoonGlass(dock(group('main', [])));
const SENTENCE = 'This is the line the run has stopped at while it waits for an answer from the person who asked for it';
const LINES = { first: [{ line: 2, says: 'Running now' }], second: [{ line: 3, says: 'Stopped here' }], long: [{ line: 1, says: SENTENCE }] };
const MESSAGES = [1, 2, 3].map((n) => ({ id: `m${n}`, author: 'ada', name: 'Ada', at: 1_700_000_000_000 + n * 1000, text: `Message ${n}` }));
const SCENE = [{ key: 'a', kind: 'circle' as const, x: 20, y: 20, size: 12, words: 'The first desk is waiting for service' }];
const TIMELINE = { tracks: [{ id: 't', name: 'The second machine in the hall' }], clips: [{ id: 's', track: 't', start: 1, duration: 3, name: 'Cutting the long boards' }], fps: 1, next: 1 };

const PARTS: Record<string, (step: string) => ComponentChildren> = {
  code: (step) => <CodeView label="Run" text={'one\ntwo\nthree\nfour'} marks={LINES[step as keyof typeof LINES] ?? []} />,
  short: (step) => <CodeView label="Run" find={false} text="one" marks={LINES[step as keyof typeof LINES] ?? []} />,
  figures: () => <FigureTable label="Values" rowsAs="list" columns={[{ key: 'name', name: 'Name of the value' }, { key: 'value', name: 'What it is set to' }]} rows={[{ name: 'REGION', value: 'north' }, { name: 'DEPTH', value: '4' }]} />,
  pager: (step) => <Pager count={2000} size={50} current={step === 'next' ? 2 : 1} onPage={() => {}} />,
  doing: (step) => <DoingList label="What is being done" steps={[{ id: 'a', text: 'Choosing the stack', state: step === 'next' ? 'done' : 'doing' }, { id: 'b', text: 'Writing it', state: step === 'next' ? 'doing' : 'waiting' }]} />,
  scene: () => (
    <div style={{ width: '200px', height: '100px' }}>
      <SceneView app={app} marks={SCENE} label="The desks" />
    </div>
  ),
  messages: (step) => (
    <div style={{ height: '200px' }}>
      <MessageList key={step} label="Messages" source={{ messages: () => MESSAGES, stands: () => 'here' }} me="me" lastRead={MESSAGES[0]!.at} newSaid={step === 'said' ? (count) => `${count} messages since you last read` : undefined} />
    </div>
  ),
  timeline: (step) => (
    <div style={{ display: 'flex', height: '90px' }}>
      <TimelineView app={app} label="Machines" line={TIMELINE} chosen={step === 'chosen' ? 's' : null} />
    </div>
  ),
};

/** Draws `part` as `step` says, `foot` with nothing after it. The same part drawn again is kept and changed. */
function show(part: string, step = '', foot = false) {
  render(
    <div style={{ position: 'relative', width: '600px', height: '420px' }}>
      <div class="mg-view">
        <div class="scroller" style={{ height: '100%', overflow: 'auto' }}>
          {Array.from({ length: 60 }, (_, at) => (
            <p key={at} class="above">
              Paragraph {at + 1}: words of the page that wrap as the room for them says, long enough to take two lines of it and no fewer than that.
            </p>
          ))}
          <div class="part" key={part}>
            {PARTS[part]!(step)}
          </div>
          {!foot && <p class="after">And a few words after it.</p>}
        </div>
      </div>
    </div>,
    document.getElementById('root')!,
  );
}

Object.assign(window, { show, clear: () => render(null, document.getElementById('root')!) });
