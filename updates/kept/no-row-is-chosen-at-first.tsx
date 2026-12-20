import type { TableSource } from 'moonglass/core/windowed.ts';
import { TableView } from 'moonglass/preact/index.ts';

export const Parts = ({ source }: { source: TableSource }) => <TableView source={source} label="Parts" />; // asks no-row-is-chosen-at-first: line
export const Kept = ({ source }: { source: TableSource }) => <TableView source={source} label="Parts" chosen={2} />;
