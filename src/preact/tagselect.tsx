// A choice drawn as a coloured tag, and chosen from a list of them (moonglass-209), as the classic client draws a choice's
// option in a table's cell, in the row opened and in what it is chosen from: 21 px tall at 12.5 px, 7 px in, its tone mixed into its
// ground and its edge. The tone is the app's, or the one the option's name comes to, the same wherever it is drawn
// (`choiceTone`).
//
//   <ChoiceTag option="paid" />
//   <TagSelect label="Stage" value={stage} options={[{ value: 'new' }, { value: 'paid' }]} onPick={setStage} />
//
// The list is on the page's body, so a table or a panel that scrolls never cuts it. By the keys: the arrows, Home, End and
// letters light an option, Enter, Tab and Space take it, Esc leaves it as it was. In a table's cell each key the list has no
// use for is the table's (`onKey`), and Enter, Tab and Esc are the table's too once the list has heard them.

import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { menuStep, typeahead } from '../core/menu.ts';
import { choiceTone } from '../core/tone.ts';
import { Popover } from './fields.tsx';
import { useLitSeen } from './litseen.ts';
import { OnBody } from './onbody.tsx';

/** An option to choose: what is written, what it is called, and its tone (its name's where none is said, none for `null`). */
export interface TagOption {
  value: string;
  label?: string;
  tone?: number | string | null;
}

/**
 * A choice's option as a coloured tag, as a table's cell draws it.
 * @helper
 */
export function ChoiceTag({ option, label = option, tone }: { option: string; label?: string; tone?: number | string | null }) {
  if (tone === null) return <span class="mg-cell-words">{label}</span>;
  return (
    <span class="mg-pill mg-choice-tag" data-tone={choiceTone(tone === undefined ? undefined : { [option]: tone }, option)}>
      {label}
    </span>
  );
}

export interface TagSelectProps {
  value: string;
  options: readonly TagOption[];
  onPick: (value: string) => void;
  label: string;
  /** What no choice is called, the first of the list. */
  none?: string;
  /** Opened, and given the keyboard, as it comes: a cell begun to be edited. */
  opened?: boolean;
  disabled?: boolean;
  busy?: boolean;
  class?: string;
  /** Given the button, for who holds the keyboard. */
  hold?: (button: HTMLButtonElement | null) => void;
  /** A key the list has done with or has no use for; whether it was taken. */
  onKey?: (event: KeyboardEvent) => boolean;
  /** Told once an option was taken by a press. */
  onPressed?: () => void;
  onBlur?: (event: FocusEvent) => void;
  /** The field it writes, said on the button for who looks for it (`data-field`). */
  field?: string;
}

let made = 0;

/**
 * One choice of several, each a coloured tag, from a list under it.
 * @helper
 */
export function TagSelect({ value, options, onPick, label, none = '—', opened = false, disabled, busy, class: own, hold, onKey, onPressed, onBlur, field }: TagSelectProps) {
  // What is chosen is offered though the options have it no longer.
  const lines: readonly TagOption[] = [{ value: '', label: none, tone: null }, ...(value && !options.some((one) => one.value === value) ? [{ value }] : []), ...options.filter((one) => one.value !== '')];
  const here = lines.findIndex((one) => one.value === value);
  const [open, setOpen] = useState(opened);
  const [at, setAt] = useState(here);
  const button = useRef<HTMLButtonElement>(null);
  const typed = useRef({ word: '', at: 0 });
  const id = useRef(`mg-tags-${++made}`);
  const seen = useLitSeen(open);
  /** A line lit by a key, which the list shows. */
  const light = (index: number) => (setAt(index), seen.keys());
  const words = lines.map((one) => one.label ?? one.value);
  const items = lines.map((one, index) => ({ id: one.value, label: words[index]! }));
  useLayoutEffect(() => void (opened && button.current?.focus({ preventScroll: true })), []);
  const show = () => (setAt(here), setOpen(true));
  const shown = lines[here];
  const heard = (event: KeyboardEvent) => (event.preventDefault(), event.stopPropagation());
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.isComposing) return;
    const plain = !event.ctrlKey && !event.metaKey && !event.altKey;
    if (!open) {
      if (onKey?.(event)) return heard(event);
      if (plain && (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Enter' || event.key === ' ')) return (heard(event), show());
      return;
    }
    const step = plain ? menuStep(items, at, event.key) : null;
    if (step !== null) return (heard(event), light(step));
    if (event.key === 'Escape') return (heard(event), setOpen(false), void onKey?.(event));
    if (event.key === 'Enter' || event.key === 'Tab' || event.key === ' ') {
      const lit = lines[at];
      if (lit) onPick(lit.value);
      setOpen(false);
      // Tab goes on as it does anywhere, unless the table takes it to the next cell.
      if (event.key === ' ' || onKey?.(event) || event.key === 'Enter') heard(event);
      return;
    }
    if (plain && event.key.length === 1) {
      heard(event);
      const time = performance.now();
      typed.current = { word: time - typed.current.at < 700 ? typed.current.word + event.key : event.key, at: time };
      const to = typeahead(words, items, at, typed.current.word);
      if (to !== null) light(to);
    }
  };
  const press = (one: TagOption) => {
    onPick(one.value);
    setOpen(false);
    button.current?.focus({ preventScroll: true });
    onPressed?.();
  };
  return (
    <>
      <button
        ref={(element) => {
          button.current = element;
          hold?.(element);
        }}
        type="button"
        class={`mg-tagselect${own ? ` ${own}` : ''}`}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={id.current}
        aria-activedescendant={open && at >= 0 ? `${id.current}-${at}` : undefined}
        aria-label={label}
        aria-busy={busy || undefined}
        data-field={field}
        data-value={value}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={onKeyDown}
        onBlur={onBlur}
      >
        {value && shown ? <ChoiceTag option={value} label={shown.label} tone={shown.tone} /> : <span class="mg-tagselect-none">{none}</span>}
      </button>
      <OnBody>
        <Popover open={open} anchor={() => button.current} close={() => setOpen(false)} class="mg-listbox-pop" label={label} role="presentation">
          <ul ref={seen.list} class="mg-listbox mg-tagselect-list" role="listbox" id={id.current} aria-label={label} tabIndex={-1} onMouseDown={(event) => event.preventDefault()}>
            {lines.map((one, index) => (
              <li key={one.value} id={`${id.current}-${index}`} role="option" aria-selected={one.value === value} data-current={index === at || undefined} data-value={one.value} onPointerMove={() => setAt(index)} onClick={() => press(one)}>
                {one.value ? <ChoiceTag option={one.value} label={one.label} tone={one.tone} /> : <span class="mg-tagselect-none">{none}</span>}
              </li>
            ))}
          </ul>
        </Popover>
      </OnBody>
    </>
  );
}
