import { Inspector } from 'moonglass/preact/index.ts';

const PARTS = [{ title: 'Order', fields: [{ id: 'stage', label: 'Stage', value: 'Built', kind: 'choice' as const, options: [{ value: 'Built' }] }] }];
export const Details = () => <Inspector title="Order" look="details" parts={PARTS} onChange={() => undefined} />; // asks a-choice-among-details-is-a-tag: person asks enter-then-leaving-tells-once: person asks details-say-which-thing: person; asks outside-text-in-fields: person; asks word-tag-tones: person; asks calendar-actions: person; asks date-words: person
export const Side = () => <Inspector title="Order" parts={PARTS} onChange={() => undefined} />; // asks enter-then-leaving-tells-once: person asks details-say-which-thing: person; asks outside-text-in-fields: person; asks word-tag-tones: person; asks calendar-actions: person; asks date-words: person
