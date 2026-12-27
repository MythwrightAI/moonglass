// An app of 0.202.0 with a title written in place.
import { TitleField } from 'moonglass/preact/index.ts';

export function Name({ name, save }: { name: string; save: (name: string) => void }) {
  return <TitleField label="Name" value={name} onDone={save} />; // asks details-say-which-thing: person asks boxes-go-by-what-was-sent: person asks no-spelling-unless-asked: line; asks outside-text-in-fields: person
}
