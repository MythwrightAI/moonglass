// The demo's New order (decision 0028): a dialog of fields, each kind the kit has, and a refusal shown as a sentence
// under the field it concerns, as a server's would be: a due date before today, or no colour a factory can paint.

import { useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { Day } from '../src/core/field.ts';
import { ChoiceCards, ColourField, DateField, Dialog, Field, FieldGroup, Select, TagBox } from '../src/preact/index.ts';

const MODELS = ['Coupe GT', 'Estate', 'Hatch E', 'Roadster', 'Van L2'] as const;
const EXTRAS = ['Tow bar', 'Roof rails', 'Heated seats', 'Sunroof', 'Winter tyres', 'Long range battery'];
const PAINTS = ['#d23c3c', '#2f6fd6', '#f4efe6', '#1b1f2a', '#3ecf8e', '#ffc94a'];

/** The order's form, and what was refused, field by field. */
function NewOrder({ close, today, done }: { close: () => void; today: Day; done: (said: string) => void }) {
  const [model, setModel] = useState<(typeof MODELS)[number]>('Coupe GT');
  const [colour, setColour] = useState('#2f6fd6');
  const [due, setDue] = useState<Day | null>(null);
  const [dueProblem, setDueProblem] = useState<string | null>(null);
  const [extras, setExtras] = useState<string[]>(['Tow bar']);
  const [delivery, setDelivery] = useState('truck');
  const [refused, setRefused] = useState<Record<string, string>>({});
  const send = () => {
    // As a server would answer: each refusal a sentence under its field.
    const problems: Record<string, string> = {};
    if (!due) problems.due = 'Say when the order is due.';
    else if (due < today) problems.due = `${due} is before today: an order is due today or later.`;
    if (colour.toLowerCase() === '#000000') problems.colour = 'The paint shop has no pure black: choose another, as #1b1f2a.';
    setRefused(problems);
    if (Object.keys(problems).length) return;
    close();
    done(`Order for a ${model}, due ${due}`);
  };
  return (
    <form
      class="demo-order"
      onSubmit={(event) => {
        event.preventDefault();
        send();
      }}
    >
      <Field label="Model">
        <Select label="Model" value={model} options={MODELS} onChange={setModel} />
      </Field>
      <Field label="Colour" problem={refused.colour} hint="As hex, or chosen in the picker">
        <ColourField label="Colour" value={colour} onChange={setColour} swatches={PAINTS} />
      </Field>
      <Field label="Due" problem={dueProblem ?? refused.due} hint="2026-12-13, 13/12/2026, or today">
        <DateField label="Due" value={due} onChange={setDue} onProblem={setDueProblem} today={today} />
      </Field>
      <Field label="Extras">
        <TagBox label="Extras" tags={extras} onChange={setExtras} all={EXTRAS} />
      </Field>
      <Field label="Delivery">
        <ChoiceCards
          lay="row"
          value={delivery}
          onChange={setDelivery}
          options={[
            { id: 'truck', name: 'Truck', says: 'To the dealer in three days.' },
            { id: 'rail', name: 'Rail', says: 'A week, and the dealer collects.' },
            { id: 'gate', name: 'At the gate', says: 'The owner collects at the plant.' },
          ]}
        />
      </Field>
      <FieldGroup legend="Dealer (set by the dealer's own system)" disabled>
        <Field label="Dealer">
          <input spellcheck={false} class="mg-input" value="Turku" readOnly />
        </Field>
      </FieldGroup>
      <div class="demo-order-foot">
        <button type="button" class="mg-control mg-button quiet" onClick={close}>
          Cancel
        </button>
        <button type="submit" class="mg-control mg-button primary demo-order-send">
          Place the order
        </button>
      </div>
    </form>
  );
}

/** The command New order (Alt+O) and its dialog, for state the demo keeps. */
export function addNewOrder(app: MoonGlass, open: (on: boolean) => void): void {
  app.commands.add({ id: 'order.new', name: 'New order', run: () => open(true) });
}

export function NewOrderDialog({ app, open, setOpen }: { app: MoonGlass; open: boolean; setOpen: (on: boolean) => void }) {
  // The demo's today is fixed, so its pictures and its checks are the same each day.
  const today = new URLSearchParams(location.search).get('today') ?? '2026-12-13';
  return (
    <Dialog open={open} onClose={() => setOpen(false)} label="New order" size="medium">
      {open && <NewOrder close={() => setOpen(false)} today={today} done={(said) => app.toasts.add(said, { kind: 'done' })} />}
    </Dialog>
  );
}
