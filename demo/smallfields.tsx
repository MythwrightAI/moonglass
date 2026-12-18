// The demo's Small fields (from the palette): a token's editor in a panel 300 px wide, as Mythwright's design library
// has one: its boxes, a select and a colour 28 px tall at 12 px (`mg-fields-small`, gap 187), and the select's list
// headed by the group each token is in (a choice's `group`, gap 189). Beside it an oven's numbers, held to their limits
// (moonglass-165).

import { useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { Choice } from '../src/preact/index.ts';
import { ColourField, Field, NumberBox, Select } from '../src/preact/index.ts';

const REFERS: Choice<string>[] = [
  { value: 'none', label: 'Its own value' },
  { value: 'paint.base', label: 'paint.base', group: 'Colours' },
  { value: 'paint.coat', label: 'paint.coat', group: 'Colours' },
  { value: 'line.warn', label: 'line.warn', group: 'Colours' },
  { value: 'space.station', label: 'space.station', group: 'Lengths' },
  { value: 'space.bay', label: 'space.bay', group: 'Lengths' },
  { value: 'type.label', label: 'type.label', group: 'Type' },
];

function TokenEditor({ app }: { app: MoonGlass }) {
  const [name, setName] = useState('paint.trim');
  const [colour, setColour] = useState('#c8641e');
  const [refers, setRefers] = useState('none');
  return (
    <div class="demo-smallfields-editor mg-fields-small">
      <Field label="Name">
        <input spellcheck={false} class="mg-input" value={name} onInput={(event) => setName(event.currentTarget.value)} />
      </Field>
      <Field label="Refers to">
        <Select label="Refers to" options={REFERS} value={refers} onChange={(one) => (setRefers(one), app.toasts.add(`paint.trim refers to ${one}`))} />
      </Field>
      <Field label="Colour">
        <ColourField label="Colour" value={colour} onChange={setColour} />
      </Field>
      <button type="button" class="mg-control mg-button" onClick={() => app.toasts.add(`${name} saved`)}>
        Save
      </button>
    </div>
  );
}

/** An oven set by numbers: a temperature in steps of 5, how many cars at once, and a note of how long with no least or most. */
function Oven() {
  const [heat, setHeat] = useState<number | null>(140);
  const [cars, setCars] = useState<number | null>(3);
  const [hours, setHours] = useState<number | null>(null);
  const [wrong, setWrong] = useState<Record<string, string | null>>({});
  const problem = (id: string) => (why: string | null) => setWrong((was) => ({ ...was, [id]: why }));
  return (
    <div class="demo-smallfields-editor">
      <Field label="Temperature" problem={wrong.heat ?? undefined} hint="60 to 220 °C, in steps of 5">
        <NumberBox value={heat} onChange={setHeat} onProblem={problem('heat')} min={60} max={220} step={5} unit="°C" />
      </Field>
      <Field label="Cars at once" problem={wrong.cars ?? undefined}>
        <NumberBox value={cars} onChange={setCars} onProblem={problem('cars')} min={1} max={4} />
      </Field>
      <Field label="Hours, if known" problem={wrong.hours ?? undefined}>
        <NumberBox value={hours} onChange={setHours} onEmpty={() => setHours(null)} onProblem={problem('hours')} min={0} step={0.25} buttons={false} unit="h" />
      </Field>
      <p data-said="oven">{`${heat} °C, ${cars} at once, ${hours === null ? 'hours not known' : `${hours} h`}`}</p>
    </div>
  );
}

export function addSmallFields(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.small-fields', name: 'Open view: Small fields', paletteOnly: true, run: () => app.openView('small-fields') });
  app.views.add({
    id: 'small-fields',
    title: 'Small fields',
    glyph: 'grid',
    home: 'main',
    body: {
      kind: 'custom',
      component: () => (
        <div class="demo-smallparts">
          <section class="demo-smallparts-part" data-part="token" aria-label="A token's editor">
            <TokenEditor app={app} />
          </section>
          <section class="demo-smallparts-part" data-part="oven" aria-label="An oven's numbers">
            <Oven />
          </section>
        </div>
      ),
    },
  });
}
