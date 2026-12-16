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
