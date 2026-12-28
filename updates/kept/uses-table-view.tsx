import type { ComponentProps } from 'preact';
import { TableView } from 'moonglass/preact/index.ts';
export const Use = (props: ComponentProps<typeof TableView>) => <TableView {...props} />; // asks alternate-table-rows: person; asks cell-mark-by-key: person; asks fold-table-groups: person; asks pressed-line-keys: person; asks keys-wait-for-a-cell: person; asks late-answer-leaves-the-keyboard: person
