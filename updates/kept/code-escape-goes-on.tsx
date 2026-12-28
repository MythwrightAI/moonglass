// An app of 0.202.0 with a box one writes code in.
import { CodeView } from 'moonglass/preact/index.ts'; // asks code-escape-goes-on: person

export function Script({ text, keep }: { text: string; keep: (text: string) => void }) {
  return <CodeView text={text} label="The script" editable onChange={keep} />; // asks code-escape-goes-on: person; asks assembly-shell-colours: person; asks code-number-edge: person; asks code-and-diagrams-fade: person; asks outside-text-clears-undo: person; asks list-height: person; asks code-numbers-and-lifetimes: person
}
