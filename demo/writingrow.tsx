// The demo's Writing row (from the palette): the row of tools over a page being written, as Mythwright's: the marks,
// the kind of line under ¶ with the one the caret is in checked, the lists and a to-do list, quote and code, in runs with
// a rule between (ComposerTools `groups`, `kinds`, moonglass-90), and Comment at its end, an icon and its words as
// Mythwright's (IconButton `look="worded"`, moonglass-92). The words are a plain box standing in for an editor; under
// them a page under this one as the editor's view draws it (`PageLine`) and "+ New page" (`NewPage`, moonglass-93), and
// what a save that met a change made elsewhere offers: each side as written (ChoiceCards `look="written"`, moonglass-95).

import { useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { FormatTool, LineKindOffer } from '../src/preact/index.ts';
import { ChoiceCards, ComposerTools, formatWritten, IconButton, NewPage, PageLine } from '../src/preact/index.ts';

const GROUPS: FormatTool[][] = [
  ['bold', 'italic', 'underline', 'strike'],
  ['link', 'numbers', 'bullets', 'todo'],
  ['quote', 'code', 'codeblock'],
];

const KINDS: LineKindOffer[] = [
  { value: 'text', label: 'Text' },
  { value: 'h1', label: 'Heading 1' },
  { value: 'h2', label: 'Heading 2' },
  { value: 'h3', label: 'Heading 3' },
  { value: 'bullets', label: 'Bulleted list' },
  { value: 'numbers', label: 'Numbered list' },
  { value: 'todo', label: 'To-do list' },
  { value: 'quote', label: 'Quote' },
  { value: 'codeblock', label: 'Code block' },
];

/** The kind of the line the caret is in, read from how it begins. */
function kindAt(text: string, at: number): string {
  const line = text.slice(text.lastIndexOf('\n', at - 1) + 1).split('\n')[0]!;
  if (line.startsWith('### ')) return 'h3';
  if (line.startsWith('## ')) return 'h2';
  if (line.startsWith('# ')) return 'h1';
  if (line.startsWith('- [ ] ')) return 'todo';
  if (line.startsWith('- ')) return 'bullets';
  if (/^\d+\. /.test(line)) return 'numbers';
  if (line.startsWith('> ')) return 'quote';
  return 'text';
}

function WritingRow({ app }: { app: MoonGlass }) {
  const box = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState('## Bodywork\nThe frame is welded before the paint line.\nCheck the seams');
  const [kind, setKind] = useState('h2');
  const [side, setSide] = useState<string | null>('yours');
  const look = () => box.current && setKind(kindAt(box.current.value, box.current.selectionStart));
  const use = (tool: FormatTool) => {
    const area = box.current;
    if (!area) return;
    const made = formatWritten({ text: area.value, start: area.selectionStart, end: area.selectionEnd }, tool);
    area.value = made.text;
    setText(made.text);
    area.focus();
    area.setSelectionRange(made.start, made.end);
    look();
  };
  return (
    <div class="demo-writingrow">
      <div class="demo-writingrow-tools" onMouseDown={(event) => event.preventDefault()}>
        <ComposerTools groups={GROUPS} use={use} kinds={KINDS} kind={kind} onKind={(value) => use(value as FormatTool)} />
        <span class="demo-writingrow-rule" aria-hidden="true" />
        <IconButton look="worded" label="Comment on the words chosen, or on the page" keys="Ctrl+Alt+M" icon="chat" words="Comment" onPress={() => app.toasts.add('A comment begun on the words chosen')} />
      </div>
      <textarea spellcheck={false} ref={box} class="demo-writingrow-words" aria-label="The page's words" value={text} onInput={(event) => (setText(event.currentTarget.value), look())} onKeyUp={look} onClick={look} />
      <div class="demo-writingrow-choose" role="group" aria-label="Changed elsewhere">
        <p>Saved while it was changed elsewhere: choose which to keep.</p>
        <ChoiceCards
          look="written"
          lay="row"
          label="Which to keep"
          value={side}
          onChange={(one) => (setSide(one), app.toasts.add(`${one === 'yours' ? 'Yours' : 'Theirs'} kept`))}
          options={[
            { id: 'yours', name: 'Yours', says: 'The frame is welded\n  before the paint line.' },
            { id: 'theirs', name: 'Theirs', says: 'The frame is bolted.' },
          ]}
        />
      </div>
      <div class="demo-writingrow-pages">
        <PageLine href="#paint-line" title="Paint line" onLink={() => (app.toasts.add('Paint line opened'), true)} />
        <NewPage look="button" onPress={() => app.toasts.add('A page made under this one')} />
      </div>
    </div>
  );
}

export function addWritingRow(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.writing-row', name: 'Open view: Writing row', paletteOnly: true, run: () => app.openView('writing-row') });
  app.views.add({ id: 'writing-row', title: 'Writing row', glyph: 'pencil', home: 'main', body: { kind: 'custom', component: () => <WritingRow app={app} /> } });
}
