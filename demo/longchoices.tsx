// The demo's Long choices (from the palette): questions answered on a page as Mythwright's decide blocks are, with the
// kit's ChoiceList (moonglass-89): three in a row, eight ungrouped as a grid of pills, forty in five groups of which
// several may be chosen, and sixty in six groups with a find box over them. The words are a page's, 15 px on 1.55.

import { useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { ListedChoice } from '../src/preact/index.ts';
import { ChoiceList } from '../src/preact/index.ts';

const THREE: ListedChoice[] = ['Yes', 'No', 'Later'].map((name) => ({ id: name.toLowerCase(), name }));

const EIGHT: ListedChoice[] = ['Oak', 'Ash', 'Elm', 'Birch', 'Maple', 'Walnut', 'Cherry', 'Beech'].map((name) => ({ id: name.toLowerCase(), name }));

const PARTS: Record<string, string[]> = {
  Colour: ['Slate', 'Moss', 'Rust', 'Sand', 'Ink', 'Bone', 'Clay', 'Sky'],
  Size: ['Small', 'Medium', 'Large', 'Wide', 'Tall', 'Narrow', 'Long', 'Short'],
  Finish: ['Matte', 'Satin', 'Gloss', 'Brushed', 'Raw', 'Waxed', 'Oiled', 'Sealed'],
  Wheels: ['Steel', 'Alloy', 'Wire', 'Solid', 'Spoked', 'Split', 'Twin', 'Cast'],
  Trim: ['Chrome', 'Black', 'Bronze', 'Copper', 'Brass', 'Pewter', 'Nickel', 'None'],
};

const FORTY: ListedChoice[] = Object.entries(PARTS).flatMap(([group, names]) => names.map((name) => ({ id: `${group}-${name}`.toLowerCase(), name, group })));

const STACKS: Record<string, string[]> = {
  Languages: ['TypeScript', 'Rust', 'Go', 'Python', 'Kotlin', 'Swift', 'C++', 'Zig', 'Elixir', 'Ruby'],
  'Ways to draw': ['DOM', 'Canvas 2D', 'WebGL2', 'WebGPU', 'SVG', 'Terminal', 'Native widgets', 'Immediate mode', 'Retained scene', 'Signed distance'],
  'Where it keeps things': ['Files', 'SQLite', 'IndexedDB', 'A server', 'Memory only', 'Git', 'Object store', 'Journal', 'Key and value', 'Spreadsheet'],
  'How it is shared': ['Alone', 'Live together', 'By file', 'By link', 'By export', 'By review', 'By fork', 'By invitation', 'Read only', 'In public'],
  'Who uses it': ['Me', 'A team', 'A class', 'A studio', 'A newsroom', 'A lab', 'A shop', 'A family', 'A club', 'Everyone'],
  'How it starts': ['Empty', 'A template', 'An import', 'A sample', 'A scan', 'A sketch', 'A spreadsheet', 'A recording', 'A photo', 'A question'],
};

const SIXTY: ListedChoice[] = Object.entries(STACKS).flatMap(([group, names]) => names.map((name, nth) => ({ id: `${group}-${nth}`.toLowerCase().replace(/\s+/g, '-'), name, group, ...(name === 'Zig' ? { disabled: true, why: 'Not offered for this editor.' } : {}) })));

function Question({ app, title, choices, many, start }: { app: MoonGlass; title: string; choices: ListedChoice[]; many?: boolean; start: string[] }) {
  const [chosen, setChosen] = useState(start);
  return (
    <section class="demo-longchoices-question" data-question={title}>
      <p class="demo-longchoices-title">{title}</p>
      <ChoiceList
        label={title}
        choices={choices}
        chosen={chosen}
        many={many}
        onChange={(next, pressed) => {
          // Of several, the last is not taken off: the app's rule, as Mythwright's.
          if (many && !next.length) return app.toasts.add('Choose another before taking this one off.');
          setChosen(next);
          app.toasts.add(`${title}: ${choices.filter((one) => next.includes(one.id)).map((one) => one.name).join(', ')}${many ? ` (${choices.find((one) => one.id === pressed)?.name} pressed)` : ''}`);
        }}
      />
    </section>
  );
}

export function addLongChoices(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.long-choices', name: 'Open view: Long choices', paletteOnly: true, run: () => app.openView('long-choices') });
  app.views.add({
    id: 'long-choices',
    title: 'Long choices',
    glyph: 'list',
    home: 'main',
    body: {
      kind: 'custom',
      component: () => (
        <div class="demo-longchoices">
          <Question app={app} title="Ship it today?" choices={THREE} start={['yes']} />
          <Question app={app} title="Which wood?" choices={EIGHT} start={['ash']} />
          <Question app={app} title="What the car is made of" choices={FORTY} many start={['colour-moss', 'trim-black']} />
          <Question app={app} title="What the editor is built on" choices={SIXTY} start={[]} />
        </div>
      ),
    },
  });
}
