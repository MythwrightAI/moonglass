import { Composer, TextBox } from 'moonglass/preact/index.ts'; // asks composer-measures-again: person

export const Say = () => <Composer onSend={() => {}} />; // asks no-spelling-unless-asked: line asks composer-measures-again: person; asks alternate-table-rows: person; asks cell-mark-by-key: person; asks viewer-picture-zoom: person; asks pressed-line-keys: person; asks unclosed-tags-read-at-once: person; asks sent-box-keeps-what-was-typed: person
export const Notes = () => <TextBox value="" onInput={() => {}} />; // asks no-spelling-unless-asked: line; asks outside-text-in-fields: person
export const Own = () => <textarea aria-label="Notes" />;
