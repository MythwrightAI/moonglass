// A cell being edited, by what its column holds: a line of text, a number, a choice from its list or a day. It keeps
// no rule of its own: the keys it hears are resolved through the table's bindings (`core/cells.ts`), and what it does
// with each is the table's. The caret leaving it keeps what was written, as Mythwright's cells do.

import { useLayoutEffect, useRef } from 'preact/hooks';
import { editText, shownCell } from '../core/cells.ts';
import type { Cell, Field } from '../core/windowed.ts';
import { TagSelect } from './tagselect.tsx';

export const initialText = (field: Field, value: Cell | undefined) =>
  field.kind === 'duration' ? shownCell(field, value) : editText(value);

export interface CellEditProps {
  field: Field;
  text: string;
  busy: boolean;
  onText: (text: string) => void;
  /** A key pressed in it, handed to the table; whether the table took it. */
  onKey: (event: KeyboardEvent) => boolean;
  /** The caret left it for somewhere else. */
  onLeave: () => void;
  /** A choice from a list of tags, as its cells are drawn (moonglass-209); the browser's own list where not. */
  tags?: boolean;
  /** One of those taken by a press. */
  onPressed?: () => void;
}

export function CellEdit({ field, text, busy, onText, onKey, onLeave, tags = false, onPressed }: CellEditProps) {
  const box = useRef<HTMLElement | null>(null);
  const { spellcheck = false } = field;
  useLayoutEffect(() => {
    const el = box.current;
    // Drawn anew while it is being saved, as where the row added is told before the answer: gone on to another box, the
    // keyboard stays there (moonglass-388).
    if (!el || (busy && document.activeElement !== document.body)) return;
    el.focus({ preventScroll: true });
    // The caret at the end of what is there, as a spreadsheet's F2 puts it.
    if (el instanceof HTMLInputElement && el.type === 'text') el.setSelectionRange(el.value.length, el.value.length);
  }, []);
  const common = {
    ref: (el: HTMLElement | null) => void (box.current = el),
    class: 'mg-cell-input',
    'aria-label': field.name,
    'aria-busy': busy || undefined,
    onKeyDown: (event: KeyboardEvent) => {
      if (!onKey(event)) return;
      event.preventDefault();
      event.stopPropagation();
    },
    onBlur: (event: FocusEvent) => {
      // The editor taken away, or the window losing the keyboard, is not the caret leaving.
      if (box.current?.isConnected && (event.relatedTarget !== null || document.hasFocus())) onLeave();
    },
  };
  if (field.kind === 'choice' && tags) {
    const options = (field.options ?? []).map((one) => ({ value: one, tone: field.tones?.[one] }));
    return <TagSelect class="mg-cell-input" label={field.name} value={text} options={options} onPick={onText} opened={!busy} busy={busy} hold={(button) => void (box.current = button)} onKey={onKey} onPressed={onPressed} onBlur={common.onBlur} />;
  }
  if (field.kind === 'choice') {
    return (
      <select {...common} value={text} onChange={(event) => onText(event.currentTarget.value)}>
        <option value="">—</option>
        {text && !field.options?.includes(text) && <option value={text}>{text}</option>}
        {(field.options ?? []).map((one) => (
          <option key={one} value={one}>
            {one}
          </option>
        ))}
      </select>
    );
  }
  // Being saved, the box takes no more: what is typed waits for the next one (moonglass-383).
  if (field.kind === 'date') return <input {...common} readOnly={busy} type="date" value={text} onInput={(event) => onText(event.currentTarget.value)} />;
  return (
    <input
      {...common}
      type="text"
      readOnly={busy}
      inputMode={field.kind === 'number' ? 'decimal' : undefined}
      spellcheck={spellcheck}
      value={text}
      onInput={(event) => onText(event.currentTarget.value)}
    />
  );
}
