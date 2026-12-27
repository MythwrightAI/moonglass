import type { TableSource } from 'moonglass/core/windowed.ts';
import { TableView } from 'moonglass/preact/index.ts';

export const Parts = ({ source }: { source: TableSource }) => <TableView source={source} label="Parts" />; // asks no-row-is-chosen-at-first: line; asks alternate-table-rows: person; asks cell-mark-by-key: person; asks fold-table-groups: person; asks pressed-line-keys: person; asks keys-wait-for-a-cell: person; asks late-answer-leaves-the-keyboard: person
export const Kept = ({ source }: { source: TableSource }) => <TableView source={source} label="Parts" chosen={2} />; // asks alternate-table-rows: person; asks cell-mark-by-key: person; asks fold-table-groups: person; asks pressed-line-keys: person; asks keys-wait-for-a-cell: person; asks late-answer-leaves-the-keyboard: person
