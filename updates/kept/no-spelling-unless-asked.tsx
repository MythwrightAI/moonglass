import { Composer, TextBox } from 'moonglass/preact/index.ts';

export const Say = () => <Composer onSend={() => {}} />; // asks no-spelling-unless-asked: line
export const Notes = () => <TextBox value="" onInput={() => {}} />; // asks no-spelling-unless-asked: line
export const Own = () => <textarea aria-label="Notes" />;
