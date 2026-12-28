// An app of 0.202.0 with a day in its form.
import { DateField } from 'moonglass/preact/index.ts';

export function Due({ due, save }: { due: string | null; save: (day: string | null) => void }) {
  return <DateField label="Due" value={due} onChange={save} />; // asks boxes-go-by-what-was-sent: person; asks calendar-actions: person
}
