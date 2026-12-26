import type { MoonGlass } from 'moonglass/core/app.ts';
import type { TableSource } from 'moonglass/core/windowed.ts';
import { NOTHING_PICKED } from 'moonglass/core/picking.ts';
import { BulkBar, TableViews } from 'moonglass/preact/index.ts';

export const Orders = ({ app, source }: { app: MoonGlass; source: TableSource }) => <TableViews app={app} source={source} label="Orders" views={[]} onViews={() => {}} />; // asks rows-have-a-key: person, asks nan-sorts-last: person, asks widths-in-the-view: person, asks filters-by-field: person
export const Chosen = ({ app, source }: { app: MoonGlass; source: TableSource }) => <BulkBar app={app} table="orders" source={source} picked={NOTHING_PICKED} onPick={() => {}} />; // asks rows-have-a-key: person
