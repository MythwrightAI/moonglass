import type { ComponentProps } from 'preact';
import { Board } from 'moonglass/preact/index.ts';
export const Use = (props: ComponentProps<typeof Board>) => <Board {...props} />; // asks list-height: person; asks board-follows-card: person; asks board-lost-drag: person
