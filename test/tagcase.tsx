import { render } from 'preact';
import { TableView } from '../src/preact/table.tsx';
import { Cards } from '../src/preact/gallery.tsx';
import type { CardsProps } from '../src/preact/gallery.tsx';
import type { Field } from '../src/core/windowed.ts';

const fields: Field[] = [
  { id: 'order', name: 'Order' }, { id: 'model', name: 'Model' },
  { id: 'stage', name: 'Stage', kind: 'choice', options: ['Shipped', 'Testing', 'Painting', 'Queued', 'On hold'] },
  { id: 'labels', name: 'Labels', cardTags: 'list' },
  { id: 'owner', name: 'Owner', cardTags: id => ({ id, name: 'Eve Green' }) },
  { id: 'parts', name: 'Parts', kind: 'link', linkTitle: () => 'Wheel', openLink: id => document.title = id },
];
const shown = Array.from({ length: 2400 }, (_, at) => ({
  at, row: {
    order: 'SO-' + (52001 + at), model: at % 8 === 5 ? 'A long description of a custom paint finish. '.repeat(6) : 'Coupe GT',
    stage: fields[2]!.options![at % 5]!, ...(at % 8 === 5 && { labels: 'Gold, Blue', owner: 'eve', parts: 'p1' }),
  },
}));
const table = { fields: fields.slice(0, 3), count: () => 1, read: () => [shown[0]!.row] };
const draw = (shown: CardsProps['shown']) => render(<>
  <div style={{ position: 'absolute', left: '-800px', width: '750px', height: '200px' }} aria-hidden="true">
    <TableView source={table} label="Table" look="grid" />
  </div>
  <Cards shown={shown} fields={fields} title={fields[0]} label="Orders" fieldLook="tags"
  cellColourAt={(at, field) => at === 5 && field === 'stage' ? 'red' : null}
  onOpen={row => document.title = String(row.order)} />
</>, document.body);
draw(shown);
// The app's rows come again, one of them changed.
Object.assign(window, { again: () => draw(shown.map((one) => ({ ...one, row: one.at === 1001 ? { ...one.row, stage: 'Queued' } : one.row }))) });
