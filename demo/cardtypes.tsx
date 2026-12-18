// The Tools' Board tab: a board's card types as Mythwright's Settings list them (gap 128), each its tone's mark beside
// its name in bold and what it is for, and New type's form, the mark beside the name it is given and its colour chosen
// from the nine tones as round swatches, by a press or the arrows.

import { useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import { ToneChoice, ToneMark } from '../src/preact/index.ts';

interface CardType {
  name: string;
  says: string;
  tone: number;
}

export function CardTypes({ app }: { app: MoonGlass }) {
  const [types, setTypes] = useState<CardType[]>([
    { name: 'Defect', says: 'Something on the line that is not as the spec says', tone: 5 },
    { name: 'Change', says: 'A change to a station asked for', tone: 4 },
    { name: 'Check', says: 'An inspection to be made', tone: 3 },
  ]);
  const [name, setName] = useState('');
  const [tone, setTone] = useState(0);
  return (
    <div class="demo-types">
      <ul class="demo-type-list" aria-label="Card types">
        {types.map((one) => (
          <li key={one.name} class="demo-type-row" data-type={one.name}>
            <ToneMark tone={one.tone} />
            <span class="demo-type-said">
              <span class="demo-type-name">{one.name}</span>
              <span class="demo-type-says">{one.says}</span>
            </span>
          </li>
        ))}
      </ul>
      <form
        class="demo-type-form"
        aria-label="New type"
        onSubmit={(event) => {
          event.preventDefault();
          if (!name.trim()) return;
          setTypes([...types, { name: name.trim(), says: '', tone }]);
          app.toasts.add(`${name.trim()} made`);
          setName('');
        }}
      >
        <label class="demo-type-field">
          <span>Name</span>
          <span class="demo-type-named">
            <ToneMark tone={tone} />
            <input spellcheck={false} class="mg-control demo-type-input" aria-label="Name" placeholder="Epic, Spike…" value={name} onInput={(event) => setName(event.currentTarget.value)} />
          </span>
        </label>
        <div class="demo-type-field">
          <span>Colour</span>
          <ToneChoice value={tone} onChange={setTone} />
        </div>
        <button type="submit" class="mg-control mg-button primary demo-type-create" disabled={!name.trim()}>
          Create
        </button>
      </form>
    </div>
  );
}
