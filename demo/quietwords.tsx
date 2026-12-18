// The demo's Quiet words (from the palette): small words as Mythwright says them, each in a part of its own that its
// check pictures alone. Who is typing as a line of its own, its room kept and three dots swelling before the words
// (gap 206); a log with nothing in it said as a page says it is empty (gap 207); the look's settings as a section's
// lines, each name in small capitals beside choices 24 px tall (gaps 209 and 216).

import { useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { LogSource } from '../src/core/logs.ts';
import { LogView, LookSettings, Typing } from '../src/preact/index.ts';

const NOTHING: LogSource = { lines: () => [], stands: () => 'here' };

function Writing() {
  const [names, setNames] = useState<string[]>(['Quarry Hand']);
  return (
    <>
      <div class="demo-quiet-said">
        <p class="demo-quiet-message">The base coat is down on VF-01002.</p>
        <Typing names={names} look="line" />
        <p class="demo-quiet-message">Station 4 is clear again.</p>
      </div>
      <button type="button" class="mg-control mg-button" onClick={() => setNames(names.length ? [] : ['Quarry Hand'])}>
        {names.length ? 'Stop writing' : 'Write'}
      </button>
    </>
  );
}

export function addQuietWords(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.quiet-words', name: 'Open view: Quiet words', paletteOnly: true, run: () => app.openView('quiet-words') });
  app.views.add({
    id: 'quiet-words',
    title: 'Quiet words',
    glyph: 'grid',
    home: 'main',
    body: {
      kind: 'custom',
      component: () => (
        <div class="demo-smallparts">
          <section class="demo-smallparts-part demo-quiet-typing" data-part="typing" aria-label="Who is writing">
            <Writing />
          </section>
          <section class="demo-smallparts-part demo-quiet-log" data-part="log" aria-label="A turn's log">
            <LogView source={NOTHING} label="What the painter's program printed" tools={false} empty="Nothing was written" emptyAs="title" />
          </section>
          <section class="demo-smallparts-part demo-quiet-looks" data-part="looks" aria-label="Appearance">
            <LookSettings app={app} look="line" />
          </section>
        </div>
      ),
    },
  });
}
