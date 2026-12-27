import type { TableSource } from 'moonglass/core/windowed.ts';
import { TableView } from 'moonglass/preact/index.ts';

export const Agents = ({ source }: { source: TableSource }) => <TableView source={source} label="Agents" chosen={0} look="list" />; // asks a-grid-as-the-classic: line; asks a-lists-columns-give-way: line; asks alternate-table-rows: person; asks cell-mark-by-key: person; asks fold-table-groups: person; asks pressed-line-keys: person; asks keys-wait-for-a-cell: person; asks late-answer-leaves-the-keyboard: person
