// The demo's Plain rows (from the palette): two tables of figures as Mythwright draws plain lists (gaps 228 and 229).
// Tokens, a row at least 32 px with a 28 px value in the middle and no room of its own; the line's variables, a plain
// list of lines 28 px tall with no heads or rules, a name, its value and Remove.

import { useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import { FigureTable } from '../src/preact/index.ts';

const TOKENS = [
  { name: 'accent', value: '#dc7b32' },
  { name: 'gap', value: '8px' },
  { name: 'corner', value: '2px' },
];

function PlainRows({ app }: { app: MoonGlass }) {
  const [vars, setVars] = useState<Record<string, string>>({ SHIFT: 'night', STATIONS: '5', PAINT_WAIT: '2.4' });
  return (
    <div class="demo-smallparts">
      <section class="demo-smallparts-part" data-part="least" aria-label="Tokens" style={{ maxWidth: "560px" }}>
        <FigureTable
          label="Tokens"
          rowsAs="least"
          rows={TOKENS}
          columns={[
            { key: 'name', name: 'Token' },
            { key: 'value', name: 'Value', said: (value) => <button type="button" class="mg-control mg-button demo-token-value" onClick={() => app.toasts.add(`${String(value)} pressed`)}>{String(value)}</button> },
          ]}
        />
      </section>
      <section class="demo-smallparts-part" data-part="list" aria-label="Variables" style={{ maxWidth: "560px" }}>
        <FigureTable
          label="Variables"
          rowsAs="list"
          rows={Object.entries(vars).map(([name, value]) => ({ name, value }))}
          columns={[
            { key: 'name', name: 'Name', said: (value) => <code class="demo-var-name">{String(value)}</code> },
            { key: 'value', name: 'Value' },
            { key: 'remove', name: 'Remove', said: (_value, row) => <button type="button" class="mg-control mg-button ghost" onClick={() => setVars(Object.fromEntries(Object.entries(vars).filter(([one]) => one !== row.name)))}>Remove</button> },
          ]}
          keyOf={(row) => String(row.name)}
        />
      </section>
    </div>
  );
}

export function addPlainRows(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.plain-rows', name: 'Open view: Plain rows', paletteOnly: true, run: () => app.openView('plain-rows') });
  app.views.add({ id: 'plain-rows', title: 'Plain rows', glyph: 'list', home: 'main', body: { kind: 'custom', component: () => <PlainRows app={app} /> } });
}
