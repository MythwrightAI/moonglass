import type { TableSource } from 'moonglass/core/windowed.ts';
import { TableView } from 'moonglass/preact/index.ts';

export const Agents = ({ source }: { source: TableSource }) => <TableView source={source} label="Agents" chosen={0} look="list" />; // asks a-grid-as-the-classic: line; asks a-lists-columns-give-way: line
