// A document written in Markdown and kept (moonglass-165): the words in the browser's own box with the kit's row of tools over
// them, read as `Prose` draws them beside or in their place, and told to the app as they change, which keeps them where it likes
// and says how that went (`said`: Saved, Saving…). The tools and their keys (Ctrl+B, I, E, Shift+X) put the marks in, a list goes
// on as Enter is pressed in it and ends on an empty item, and every change is one edit the browser's undo takes back. A task
// ticked where the words are read is ticked in them. An editor that hides the marks as they are written is the app's own, with
// the kit's `BlockMenu` and `FormatBar` (decision 0106).
//
//   <MarkdownEditor label="Notes" value={notes} onChange={keep} said={saving ? 'Saving…' : 'Saved'} />

import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { FormatTool, Written } from '../core/format.ts';
import { formatWritten } from '../core/format.ts';
import { markOwnWords } from '../core/ownwords.ts';
import { changedPart, lineKindAt, listGoesOn, taskTicked, wordsIn } from '../core/markdownwrite.ts';
import type { LineKindOffer } from './composertools.tsx';
import { ToolRow, toolOfPress } from './composertools.tsx';
import type { ProseProps } from './prose.tsx';
import { Prose } from './prose.tsx';
import { replaceText } from './textchange.ts';
import { Segmented } from './tabstrip.tsx';

export type WrittenView = 'write' | 'both' | 'read';

export interface MarkdownEditorProps {
  /** What the document is, for those who cannot see it. */
  label: string;
  value: string;
  /** Told the words as each change is made; without it they are only read. */
  onChange?: (text: string) => void;
  /** How keeping them goes, in the app's words, at the row's end: `Saved`, `Saving…`, `Not saved: the server is away`. */
  said?: string;
  /** Written, read, or both side by side (one over the other where the room is narrow); the person changes it. */
  view?: WrittenView;
  onView?: (view: WrittenView) => void;
  /** The tools in runs, and the kinds of line under ¶. */
  groups?: readonly (readonly FormatTool[])[];
  kinds?: readonly LineKindOffer[];
  /** How the words are read: pictures, links and marks, as `Prose` takes them. */
  prose?: Omit<ProseProps, 'source' | 'doc' | 'onTask'>;
  /** How tall the words and their reading are, in pixels; each scrolls inside it. */
  height?: number;
  placeholder?: string;
  /** The browser's own spell check under the words; off until an app asks for it. */
  spellcheck?: boolean;
}

const GROUPS: readonly (readonly FormatTool[])[] = [
  ['bold', 'italic', 'strike', 'code'],
  ['link', 'bullets', 'numbers', 'todo', 'quote', 'codeblock'],
];
const KINDS: readonly LineKindOffer[] = [
  { value: 'text', label: 'Text' },
  { value: 'h1', label: 'Heading 1' },
  { value: 'h2', label: 'Heading 2' },
  { value: 'h3', label: 'Heading 3' },
];
const VIEWS: readonly WrittenView[] = ['write', 'both', 'read'];
const NARROW = 640;

/**
 * A document written in Markdown with a row of tools and read as it will be: notes, a page, a description that is kept.
 * @also rich text editor, formatted text, write formatted notes, edit Markdown, a page of words with headings and lists, bold and italic, write and preview
 * @not an editor that hides the marks as they are written (that is the app's own, with `BlockMenu` and `FormatBar`); a message to send (`Composer`).
 */
export function MarkdownEditor({ label, value, onChange, said, view: given, onView, groups = GROUPS, kinds = KINDS, prose, height = 360, placeholder, spellcheck = false }: MarkdownEditorProps) {
  const box = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const [composing, setComposing] = useState(false);
  const [own, setOwn] = useState<WrittenView>(given ?? 'write');
  const view = given && onView ? given : own;
  const [kind, setKind] = useState('text');
  const [narrow, setNarrow] = useState(false);
  const tools = groups.flat();

  useLayoutEffect(() => {
    const element = box.current!;
    const measure = () => setNarrow(element.clientWidth < NARROW);
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(element);
    return () => watch.disconnect();
  }, []);

  const look = () => area.current && setKind(lineKindAt(area.current.value, area.current.selectionStart));
  // A new box opens at the end. A removed box may never send compositionend.
  useLayoutEffect(() => {
    if (area.current) area.current.value = value;
    else setComposing(false);
  }, [view === 'read']);

  useLayoutEffect(() => {
    if (!composing && area.current && area.current.value !== value) {
      replaceText(area.current, value);
      look();
    }
  });

  /** Puts what a tool or a key made into the box as one edit, the least part it changed, so that undo takes it back at once. */
  const put = (made: Written) => {
    const field = area.current!;
    const part = changedPart(field.value, made.text);
    field.focus();
    field.setSelectionRange(part.from, part.to);
    const done = part.text ? document.execCommand('insertText', false, part.text) : part.from === part.to || document.execCommand('delete');
    // Where the browser has no such command, the words are put in all the same, with nothing for undo.
    if (!done) {
      field.setRangeText(part.text, part.from, part.to, 'end');
      field.dispatchEvent(new Event('input', { bubbles: true }));
    }
    field.setSelectionRange(made.start, made.end);
    look();
  };
  const use = (tool: FormatTool) => {
    const field = area.current;
    if (!field || !onChange) return;
    put(formatWritten({ text: field.value, start: field.selectionStart, end: field.selectionEnd }, tool));
  };
  const keys = (event: KeyboardEvent) => {
    if (!onChange || event.isComposing) return;
    const field = event.currentTarget as HTMLTextAreaElement;
    const tool = toolOfPress(event, tools);
    if (tool) {
      event.preventDefault();
      return use(tool);
    }
    if (event.key !== 'Enter' || event.shiftKey || event.ctrlKey || event.metaKey || event.altKey) return;
    const made = listGoesOn({ text: field.value, start: field.selectionStart, end: field.selectionEnd });
    if (!made) return;
    event.preventDefault();
    put(made);
  };
  const choose = (next: WrittenView) => {
    setOwn(next);
    onView?.(next);
  };

  const words = wordsIn(value);
  return (
    <div ref={box} class="mg-mdedit" role="group" aria-label={label} data-view={view} data-narrow={narrow || undefined} style={{ '--mg-mdedit-height': `${height}px` }}>
      <div class="mg-mdedit-bar">
        {view !== 'read' && (
          // A press on a tool leaves the keyboard and what is chosen in the words.
          <div class="mg-mdedit-tools" onMouseDown={(event) => (event.target as Element).closest('.mg-composer-tool') && event.preventDefault()}>
            <ToolRow foldAll groups={groups} use={use} disabled={!onChange} kinds={kinds} kind={kind} onKind={(one) => use(one as FormatTool)} />
          </div>
        )}
        <span class="mg-mdedit-said" role="status">
          {said}
        </span>
        <span class="mg-mdedit-count">{`${words} ${words === 1 ? 'word' : 'words'}`}</span>
        <Segmented label="Show the words" options={VIEWS} names={{ write: 'Write', both: 'Both', read: 'Read' }} value={view} onChange={choose} />
      </div>
      <div class="mg-mdedit-body">
        {view !== 'read' && (
          <textarea
            ref={area}
            class="mg-mdedit-words"
            aria-label={`${label}, in Markdown`}
            onCompositionStart={() => setComposing(true)}
            onCompositionEnd={() => setComposing(false)}
            readOnly={!onChange}
            placeholder={placeholder}
            spellcheck={spellcheck}
            onInput={(event) => {
              onChange?.(event.currentTarget.value);
              look();
            }}
            onKeyDown={keys}
            onKeyUp={look}
            onClick={look}
          />
        )}
        {view !== 'write' && (
          <div class="mg-mdedit-read" role="region" aria-label={`${label}, as it reads`} tabIndex={0} onKeyDown={(event) => markOwnWords(event, event.currentTarget)}>
            <Prose {...prose} source={value} onTask={onChange ? (index, done) => onChange(taskTicked(value, index, done)) : undefined} />
          </div>
        )}
      </div>
    </div>
  );
}
