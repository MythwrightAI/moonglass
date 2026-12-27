import { Composer, TextBox } from 'moonglass/preact/index.ts'; // asks composer-measures-again: person

export const Say = () => <Composer onSend={() => {}} />; // asks no-spelling-unless-asked: line asks composer-measures-again: person
export const Notes = () => <TextBox value="" onInput={() => {}} />; // asks no-spelling-unless-asked: line
export const Own = () => <textarea aria-label="Notes" />;
