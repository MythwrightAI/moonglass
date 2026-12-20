import type { TableSource } from 'moonglass/core/windowed.ts';
import { TableView } from 'moonglass/preact/index.ts';

export const Grid = ({ source }: { source: TableSource }) => <TableView source={source} label="Orders" chosen={0} look="grid" />; // asks a-grid-as-the-classic: line
export const Sheet = ({ source }: { source: TableSource }) => <TableView source={source} label="Orders" chosen={0} />;
export const marked = '<div data-look="grid">';
