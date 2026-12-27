import type { ComponentProps } from 'preact';
import { FigureTable } from 'moonglass/preact/index.ts';
export const Use = (props: ComponentProps<typeof FigureTable>) => <FigureTable {...props} />; // asks alternate-table-rows: person; asks figures-fit: person
