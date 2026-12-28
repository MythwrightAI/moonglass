// An app of 0.202.0 with a thing's details beside it.
import { Inspector } from 'moonglass/preact/index.ts';

export function Details({ name, save }: { name: string; save: (id: string, value: string) => void }) {
  return <Inspector title="Order" parts={[{ title: 'Fields', fields: [{ id: 'name', label: 'Name', value: name }] }]} onChange={save} />; // asks enter-then-leaving-tells-once: person asks details-say-which-thing: person; asks outside-text-in-fields: person; asks word-tag-tones: person; asks calendar-actions: person; asks date-words: person
}
