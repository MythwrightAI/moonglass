// The demo's Properties (from the palette): a choice's options as Mythwright's Edit properties lists them (gap 104), and
// a page's History whose lines are chosen by a box at their left to compare two (gap 107). Every change is answered as a
// server would, Shipped refused removal while orders choose it.

import { useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { ChoiceOption, OptionColour } from '../src/core/options.ts';
import { OptionsList, SettingsLines } from '../src/preact/index.ts';

/** The app's names for the kit's tones, as Mythwright names its colours. */
const COLOURS: OptionColour[] = [
  { id: 'grey', name: 'Grey', tone: 0 },
  { id: 'brown', name: 'Brown', tone: 2 },
  { id: 'green', name: 'Green', tone: 3 },
  { id: 'blue', name: 'Blue', tone: 4 },
  { id: 'red', name: 'Red', tone: 5 },
  { id: 'purple', name: 'Purple', tone: 6 },
  { id: 'pink', name: 'Pink', tone: 7 },
];

const FIRST: ChoiceOption[] = [
  { name: 'Open', colour: 'blue', about: 'Taken, not yet built' },
  { name: 'Building', colour: 'brown' },
  { name: 'Painted' },
  { name: 'Shipped', colour: 'green' },
];

const REVISIONS = [5, 4, 3, 2, 1].map((nth) => ({ nth, who: nth % 2 ? 'Ada' : 'Planner', when: `${nth + 8}:0${nth} today` }));

function Properties({ app }: { app: MoonGlass }) {
  const [options, setOptions] = useState(FIRST);
  const [picked, setPicked] = useState<number[]>([]);
  const named = (name: string) => options.find((one) => one.name === name)!;
  return (
    <div class="demo-properties">
      <section class="demo-properties-part" aria-label="Edit properties">
        <h3>Status</h3>
        <OptionsList
          label="Status"
          options={options}
          colours={COLOURS}
          edits
          onOrder={(names) => setOptions(names.map(named))}
          onAdd={(name) => setOptions([...options, { name }])}
          onRename={(from, to) => setOptions(options.map((one) => (one.name === from ? { ...one, name: to } : one)))}
          onRemove={(name) => (name === 'Shipped' ? 'Shipped is chosen by 12 orders: choose another for them first.' : setOptions(options.filter((one) => one.name !== name)))}
          onColour={(name, colour) => setOptions(options.map((one) => (one.name === name ? { ...one, colour } : one)))}
          onAbout={(name, about) => setOptions(options.map((one) => (one.name === name ? { ...one, about } : one)))}
        />
      </section>
      <section class="demo-properties-part" aria-label="History">
        <h3>History</h3>
        <SettingsLines
          label="History"
          groups={[
            {
              id: 'revisions',
              lines: REVISIONS.map((one) => ({
                id: `r${one.nth}`,
                label: `Revision ${one.nth}`,
                value: `${one.who}, ${one.when}`,
                opens: true,
                press: () => app.toasts.add(`Opened revision ${one.nth}`),
                picked: picked.includes(one.nth),
                pickLabel: `Choose revision ${one.nth} to compare`,
                pick: (on: boolean) => setPicked(on ? [...picked, one.nth].slice(-2) : picked.filter((nth) => nth !== one.nth)),
              })),
            },
          ]}
        />
        <button type="button" class="mg-button demo-properties-compare" disabled={picked.length !== 2} onClick={() => app.toasts.add(`Compared revisions ${[...picked].sort().join(' and ')}`)}>
          Compare
        </button>
      </section>
    </div>
  );
}

/** Registers the Properties, opened from the palette. */
export function addProperties(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.properties', name: 'Open view: Properties', paletteOnly: true, run: () => app.openView('properties') });
  app.views.add({ id: 'properties', title: 'Properties', glyph: 'form', home: 'main', body: { kind: 'custom', component: () => <Properties app={app} /> } });
}

