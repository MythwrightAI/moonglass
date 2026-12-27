// An app of 0.202.0 with a box one writes code in.
import { CodeView } from 'moonglass/preact/index.ts'; // asks code-escape-goes-on: person

export function Script({ text, keep }: { text: string; keep: (text: string) => void }) {
  return <CodeView text={text} label="The script" editable onChange={keep} />; // asks code-escape-goes-on: person
}
