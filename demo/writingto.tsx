// The demo's Writing to (from the palette): whom a new conversation is to, as Mythwright's To draws it (gap 192). The
// people chosen as chips with what takes each off, a line to type another in, and everyone who may be chosen listed
// under the box with what each is beside the name; the arrows and Enter choose, Backspace takes the last off. Under it a
// card's parent and its children (moonglass-235), each a tag of its number, its title and the column it is in.

import { useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { TagFace } from '../src/preact/index.ts';
import { Field, TagBox } from '../src/preact/index.ts';

const PEOPLE: Record<string, string> = {
  'Rowan Hale': 'person',
  'Quarry Hand': 'agent',
  'Line Bot': 'bot',
  'Mara Quill': 'person',
  'Paint Booth': 'agent',
  'Tess Arden': 'guest',
};

const CARDS: Record<string, TagFace> = {
  'line-99': { before: 'line-99', title: 'The line starts by itself' },
  'line-127': { before: '127', title: 'A guard on the press', after: 'Ready' },
  'line-128': { before: '128', title: 'A fresh start', after: 'Backlog' },
  'line-118': { before: '118', title: 'Plain words when it stops', after: 'Done', tone: 'good' },
  'line-131': { before: '131', title: 'Say which station waits, and for how long it has been waiting there', after: 'In progress' },
};

/** A card's parent, one at most, and its children, found by number or title; a title nobody has makes a card. */
function Family({ app }: { app: MoonGlass }) {
  const [parent, setParent] = useState<string[]>(['line-99']);
  const [children, setChildren] = useState<string[]>(['line-127', 'line-128', 'line-118']);
  const [made, setMade] = useState<Record<string, TagFace>>({});
  const all = { ...CARDS, ...made };
  const opened = (id: string) => void app.toasts.add(`${all[id]?.title}: opened`);
  return (
    <section class="demo-smallparts-part demo-writing-to" data-part="card-tags" aria-label="A card's family">
      <Field label="Parent">
        <TagBox label="Parent" placeholder="Choose a card" tags={parent} onChange={setParent} all={Object.keys(all)} face={(id) => all[id]} onOpen={opened} most={1} />
      </Field>
      <Field label="Children">
        <TagBox
          label="Children"
          placeholder="Add a card, or type a title to make one"
          tags={children}
          all={Object.keys(all)}
          face={(id) => all[id]}
          onOpen={opened}
          onChange={(next) => {
            const fresh = next.filter((one) => !all[one]);
            setMade((was) => ({ ...was, ...Object.fromEntries(fresh.map((title, at) => [title, { before: String(132 + Object.keys(was).length + at), title, after: 'Backlog' }])) }));
            setChildren(next);
          }}
        />
      </Field>
    </section>
  );
}

function WritingTo({ app }: { app: MoonGlass }) {
  const [to, setTo] = useState<string[]>(['Rowan Hale']);
  return (
    <div class="demo-smallparts">
      <section class="demo-smallparts-part demo-writing-to" data-part="writing-to" aria-label="A new conversation">
        <Field label="To">
          <TagBox look="people" label="To" placeholder="Add someone" tags={to} onChange={setTo} all={Object.keys(PEOPLE)} kinds={(name) => PEOPLE[name]} none="Everyone is on it." />
        </Field>
      </section>
      <Family app={app} />
    </div>
  );
}

export function addWritingTo(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.writing-to', name: 'Open view: Writing to', paletteOnly: true, run: () => app.openView('writing-to') });
  app.views.add({ id: 'writing-to', title: 'Writing to', glyph: 'list', home: 'main', body: { kind: 'custom', component: () => <WritingTo app={app} /> } });
}
