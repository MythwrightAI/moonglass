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
