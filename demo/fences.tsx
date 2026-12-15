// The demo's Fences (from the palette, moonglass-125): a page in Markdown whose fenced blocks the app draws itself where
// it knows their language (a tally drawn as bars), Prose's own code drawing where it does not (YAML), and a fenced block
// whose drawing fails left as code with the failure said under it.

import type { MoonGlass } from '../src/core/app.ts';
import type { ProseFence } from '../src/preact/index.ts';
import { Prose } from '../src/preact/index.ts';

const PAGE = `## Fenced blocks

The stations' cars this hour, drawn by the app from the block's words:

\`\`\`tally
Frame: 4
Paint: 7
Wheels: 2
\`\`\`

A language the app draws nothing for stays code:

\`\`\`yaml
crew: 5
shift: night
\`\`\`

And one whose drawing fails stays code, the failure said:

\`\`\`broken
a line the drawing cannot read
\`\`\``;

/** A tally: a line `name: count` each, drawn as bars as long as their counts beside the most. */
const tally: ProseFence = ({ text }) => {
  const rows = text
    .split('\n')
    .map((line) => /^\s*([^:]+):\s*(\d+)\s*$/.exec(line))
    .filter((one): one is RegExpExecArray => one !== null)
    .map((one) => ({ name: one[1]!.trim(), count: Number(one[2]) }));
  if (!rows.length) return null;
  const most = Math.max(...rows.map((one) => one.count));
  return (
    <div class="demo-tally" role="img" aria-label={rows.map((one) => `${one.name} ${one.count}`).join(', ')}>
      {rows.map((one) => (
        <div key={one.name} class="demo-tally-row" data-name={one.name}>
          <span class="demo-tally-name">{one.name}</span>
          <span class="demo-tally-bar" style={{ width: `${(one.count / most) * 100}%` }} />
          <span class="demo-tally-count">{one.count}</span>
        </div>
      ))}
    </div>
  );
};

const broken: ProseFence = () => {
  throw new Error('its words are not a drawing it knows.');
};

function Fences() {
  return (
    <div class="demo-fences">
      <Prose source={PAGE} id="fences" fences={{ tally, broken }} />
    </div>
  );
}

export function addFences(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.fences', name: 'Open view: Fences', paletteOnly: true, run: () => app.openView('fences') });
  app.views.add({ id: 'fences', title: 'Fences', glyph: 'page', home: 'main', body: { kind: 'custom', component: () => <Fences /> } });
}
