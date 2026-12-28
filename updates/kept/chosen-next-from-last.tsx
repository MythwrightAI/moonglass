// An app of 0.202.0 with a box of tags.
import { TagBox } from 'moonglass/preact/index.ts';

export function Extras({ tags, save }: { tags: string[]; save: (tags: string[]) => void }) {
  return <TagBox label="Extras" tags={tags} onChange={save} />; // asks chosen-next-from-last: person asks boxes-alone-take-a-key: person; asks word-tag-tones: person; asks calendar-actions: person
}
