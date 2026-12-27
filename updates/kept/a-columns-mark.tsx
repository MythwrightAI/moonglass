import type { BoardSource } from 'moonglass/core/board.ts';
import { Board } from 'moonglass/preact/index.ts';

export const Lanes = ({ source }: { source: BoardSource }) => <Board source={source} label="Lanes" columns="open" columnMenu="lanes.column" />; // asks a-columns-mark: line asks board-follows-card: person asks board-lost-drag: person; asks list-height: person
