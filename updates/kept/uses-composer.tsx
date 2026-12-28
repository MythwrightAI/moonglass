import type { ComponentProps } from 'preact';
import { Composer } from 'moonglass/preact/index.ts'; // asks composer-measures-again: person
export const Use = (props: ComponentProps<typeof Composer>) => <Composer {...props} />; // asks alternate-table-rows: person; asks cell-mark-by-key: person; asks viewer-picture-zoom: person; asks pressed-line-keys: person; asks composer-measures-again: person; asks unclosed-tags-read-at-once: person; asks sent-box-keeps-what-was-typed: person
