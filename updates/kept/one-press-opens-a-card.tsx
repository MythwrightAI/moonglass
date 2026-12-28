import type { BoardSource } from 'moonglass/core/board.ts';
import { Board } from 'moonglass/preact/index.ts';

export const Opened = ({ source }: { source: BoardSource }) => <Board source={source} label="Orders" onOpen={() => {}} />; // asks a-title-opens-a-card: person asks board-follows-card: person asks board-lost-drag: person; asks list-height: person
export const Shown = ({ source }: { source: BoardSource }) => <Board source={source} label="Orders" />; // asks board-follows-card: person asks board-lost-drag: person; asks list-height: person
