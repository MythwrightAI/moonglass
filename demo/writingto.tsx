// The demo's Writing to (from the palette): whom a new conversation is to, as Mythwright's To draws it (gap 192). The
// people chosen as chips with what takes each off, a line to type another in, and everyone who may be chosen listed
// under the box with what each is beside the name; the arrows and Enter choose, Backspace takes the last off.

import { useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import { Field, TagBox } from '../src/preact/index.ts';

const PEOPLE: Record<string, string> = {
  'Rowan Hale': 'person',
  'Quarry Hand': 'agent',
  'Line Bot': 'bot',
  'Mara Quill': 'person',
  'Paint Booth': 'agent',
  'Tess Arden': 'guest',
};

function WritingTo() {
  const [to, setTo] = useState<string[]>(['Rowan Hale']);
  return (
    <div class="demo-smallparts">
      <section class="demo-smallparts-part demo-writing-to" data-part="writing-to" aria-label="A new conversation">
        <Field label="To">
          <TagBox look="people" label="To" placeholder="Add someone" tags={to} onChange={setTo} all={Object.keys(PEOPLE)} kinds={(name) => PEOPLE[name]} none="Everyone is on it." />
        </Field>
      </section>
    </div>
  );
}

export function addWritingTo(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.writing-to', name: 'Open view: Writing to', paletteOnly: true, run: () => app.openView('writing-to') });
  app.views.add({ id: 'writing-to', title: 'Writing to', glyph: 'list', home: 'main', body: { kind: 'custom', component: () => <WritingTo /> } });
}
