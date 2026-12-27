import type { BoardProps } from 'moonglass/preact/index.ts';
export interface Orders extends BoardProps { orderCount: number } // asks board-props-union: person
export type Items = BoardProps & { orderCount: number };
