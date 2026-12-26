import type { TableSource } from 'moonglass/core/windowed.ts';
import { viewedRows, viewedSource, sortRows } from 'moonglass/core/views.ts';

const rows = [{ value: NaN }, { value: 2 }];
export const shown = viewedRows(rows, { id: 'one', name: 'Values', shared: true, sorts: [{ field: 'value', dir: 'up' }] }); // asks nan-sorts-last: person
export const sorted = sortRows(rows.map(row => ({ row })), [{ field: 'value', dir: 'down' }]); // asks nan-sorts-last: person
export const viewed = (source: TableSource) => viewedSource(source, { id: 'one', name: 'Values', shared: true, sorts: [{ field: 'value', dir: 'up' }] }); // asks nan-sorts-last: person
