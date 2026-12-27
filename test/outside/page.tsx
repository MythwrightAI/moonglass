// A page of an app that takes the kit as source, as one outside this repository does: it knows a browser and nothing of
// Node. `./check` types it, and the whole of `src/` with it, so (its `outside` gate), and `test/outside.test.ts` builds it.

import { render } from 'preact';
import { MoonGlass } from '../../src/core/app.ts';
import { dock, group } from '../../src/core/dock.ts';
import { TableView, Workbench } from '../../src/preact/index.ts';

const ROWS = [{ name: 'Door' }, { name: 'Roof' }];
const source = { fields: [{ id: 'name', name: 'Part' }], count: () => ROWS.length, read: (from: number, to: number) => ROWS.slice(from, to) };
const app = new MoonGlass(dock(group('main', ['parts'])));
app.views.add({ id: 'parts', title: 'Parts', glyph: 'list', home: 'main', body: { kind: 'custom', component: () => <TableView label="Parts" rowKey={(row) => String(row.name)} source={source} /> } });
render(<Workbench app={app} />, document.body);

// A board fed only by the app can omit move precisely when the app rules out manual moves.
import type { BoardProps, ReadOnlyBoardSource } from '../../src/preact/index.ts';
const feed: ReadOnlyBoardSource = { columns: () => [], cards: () => [] };
const board = { label: 'Production', source: feed };
({ ...board, readOnly: true } satisfies BoardProps);
({ ...board, readOnly: 'Only the factory moves orders.' } satisfies BoardProps);
// @ts-expect-error A board with manual moves still needs move.
board satisfies BoardProps;
// @ts-expect-error An explicit false also allows manual moves.
({ ...board, readOnly: false } satisfies BoardProps);

// Client calls kept when moving from peek-grip (moonglass-348).
import { peekWidthStyle } from '../../src/preact/places.tsx';
import { InboxLines, Replies, TableViews } from '../../src/preact/index.ts';
import type { InboxSource } from '../../src/core/inbox.ts';

export function client(inbox: InboxSource) {
  app.peeks.resize(420);
  const width = app.peeks.resized();
  return (
    <div style={peekWidthStyle(width, width !== null)}>
      <InboxLines label="Mail" source={inbox} tabs={<span>All</span>} shows="all" />
      <Replies replies={[]} triggers={['@']} offers={({ query }) => [{ id: query, label: query, insert: '@' + query }]} />
      <TableViews app={app} source={source} views={[]} label="Parts" onWidths={(widths) => console.log(widths.name)} />
    </div>
  );
}

// An existing app extends its text fields and reads their values without narrowing the kind.
import type { InspectField, InspectPart } from '../../src/preact/index.ts';
interface StockField extends InspectField { column: number }
const stock: StockField = { id: 'count', label: 'Count', value: '12', column: 2 };
const values = (fields: InspectField[]): string[] => fields.map(field => field.value);
const mixed: InspectPart = { fields: [stock, { kind: 'tags', id: 'tags', label: 'Tags', value: values([stock]), onChange: tags => { tags.join(); } }] };
void mixed;
