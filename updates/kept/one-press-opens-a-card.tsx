import type { BoardSource } from 'moonglass/core/board.ts';
import { Board } from 'moonglass/preact/index.ts';

export const Opened = ({ source }: { source: BoardSource }) => <Board source={source} label="Orders" onOpen={() => {}} />; // asks a-title-opens-a-card: person
export const Shown = ({ source }: { source: BoardSource }) => <Board source={source} label="Orders" />;
