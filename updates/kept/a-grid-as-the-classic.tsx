import type { TableSource } from 'moonglass/core/windowed.ts';
import { TableView } from 'moonglass/preact/index.ts';

export const Grid = ({ source }: { source: TableSource }) => <TableView source={source} label="Orders" chosen={0} look="grid" />; // asks a-grid-as-the-classic: line; asks alternate-table-rows: person; asks cell-mark-by-key: person; asks fold-table-groups: person; asks pressed-line-keys: person; asks keys-wait-for-a-cell: person; asks late-answer-leaves-the-keyboard: person
export const Sheet = ({ source }: { source: TableSource }) => <TableView source={source} label="Orders" chosen={0} />; // asks alternate-table-rows: person; asks cell-mark-by-key: person; asks fold-table-groups: person; asks pressed-line-keys: person; asks keys-wait-for-a-cell: person; asks late-answer-leaves-the-keyboard: person
export const marked = '<div data-look="grid">';
