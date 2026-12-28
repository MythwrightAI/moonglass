import type { MoonGlass } from 'moonglass/core/app.ts';
import type { TableSource } from 'moonglass/core/windowed.ts';
import { NOTHING_PICKED } from 'moonglass/core/picking.ts';
import { BulkBar, TableViews } from 'moonglass/preact/index.ts';

export const Orders = ({ app, source }: { app: MoonGlass; source: TableSource }) => <TableViews app={app} source={source} label="Orders" views={[]} onViews={() => {}} />; // asks rows-have-a-key: person, asks nan-sorts-last: person, asks widths-in-the-view: person, asks filters-by-field: person; asks alternate-table-rows: person; asks outside-text-in-fields: person; asks view-tab-hover-ink: person; asks cell-mark-by-key: person; asks fold-table-groups: person; asks calendar-actions: person; asks table-filter-values: person; asks pressed-line-keys: person; asks slipped-press-open: person; asks keys-wait-for-a-cell: person; asks late-answer-leaves-the-keyboard: person
export const Chosen = ({ app, source }: { app: MoonGlass; source: TableSource }) => <BulkBar app={app} table="orders" source={source} picked={NOTHING_PICKED} onPick={() => {}} />; // asks rows-have-a-key: person
