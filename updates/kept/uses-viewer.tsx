import type { ComponentProps } from 'preact';
import { Viewer } from 'moonglass/preact/index.ts';
export const Use = (props: ComponentProps<typeof Viewer>) => <Viewer {...props} />; // asks alternate-table-rows: person; asks cell-mark-by-key: person; asks viewer-picture-zoom: person; asks pressed-line-keys: person
