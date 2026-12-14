// Fields and pickers in Preact (decision 0028): a field with its label and, under it, the sentence that says what is
// wrong (the server's refusal or the field's own) or a hint; a select that looks like a field; a tag box; a date field
// with a calendar; a colour field with a picker; a group of fields that can be turned off together. Every popup opens
// below its field by presence, takes the keyboard (the arrows, Enter, Esc giving it back), and closes on a press
// outside. The rules (a month's weeks, dates and colours read and moved, a tag box's keys) are `src/core/field.ts`.
//
//   <Field label="Due" problem={problem}><DateField value={due} onChange={setDue} onProblem={setProblem} /></Field>

import type { ComponentChildren, VNode } from 'preact';
import { cloneElement, Fragment, toChildArray } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Day } from '../core/field.ts';
import { colourStep, dateStep, hexOf, hsvOf, monthGrid, offered, partsOf, readColour, readDay, rgbOf, tagKey } from '../core/field.ts';
import { menuPlace, menuStep, typeahead } from '../core/menu.ts';
import { presenceProps, usePresence } from './presence.tsx';

let made = 0;
/** An id of its own, made once. */
function useId(given?: string): string {
  const id = useRef(given ?? `mg-field-${++made}`);
  return id.current;
}

/**
 * A field: its label, the control (given the label's id, `aria-describedby` and `aria-invalid`), and under it the
 * sentence saying what is wrong (`problem`, as an alert) or a hint. As a form draws it (`look="form"`, decision 0077):
 * the label in the words' ink at 600, a mark the kit draws where it is to be answered (`required`), and its help
 * between the label and the control.
 */
export function Field({ label, problem, hint, help, required = false, look = 'usual', labelAt = 'over', id: given, class: own, children }: { label: string; problem?: string | null; hint?: string; /** What the question asks, between its label and the control. */ help?: ComponentChildren; /** To be answered: a mark by the label, and the control told. */ required?: boolean; /** `caps`: the label in small capitals in the faint ink, as Mythwright's forms label a box (gap 162). */ look?: 'usual' | 'form' | 'caps'; /** The label over its box (the usual), or beside it at its left in the code's dim type (gap 88). */ labelAt?: 'over' | 'beside'; id?: string; class?: string; children: ComponentChildren }) {
  const id = useId(given);
  const said = problem || hint;
  const [control, ...rest] = toChildArray(children);
  const described = [help ? `${id}-help` : '', said ? `${id}-said` : ''].filter(Boolean).join(' ') || undefined;
  const wired = control && typeof control === 'object' ? cloneElement(control as VNode, { id, 'aria-describedby': described, 'aria-invalid': problem ? true : undefined, 'aria-required': required || undefined }) : control;
  return (
    <div class={`mg-field${look === 'form' ? ' mg-field-form' : look === 'caps' ? ' mg-field-caps' : ''}${labelAt === 'beside' ? ' mg-field-beside' : ''}${own ? ` ${own}` : ''}`} data-problem={problem ? '' : undefined}>
      <label class="mg-field-label" for={id} id={`${id}-label`}>
        {label}
        {required && (
          <span class="mg-field-required" aria-hidden="true">
            {' '}*
          </span>
        )}
      </label>
      {help && (
        <p id={`${id}-help`} class="mg-field-help">
          {help}
        </p>
      )}
      {wired}
      {rest}
      {said && (
        <p id={`${id}-said`} class={problem ? 'mg-field-problem' : 'mg-field-hint'} role={problem ? 'alert' : undefined}>
          {said}
        </p>
      )}
    </div>
  );
}

/** A box of several lines of words, two lines tall at first, taller as the person drags it. */
export function TextBox({ value, onInput, rows = 2, placeholder, id, ...aria }: { value: string; onInput: (value: string) => void; rows?: number; placeholder?: string; id?: string; 'aria-describedby'?: string; 'aria-invalid'?: boolean; 'aria-required'?: boolean; 'aria-label'?: string }) {
  return <textarea id={id} class="mg-input mg-textbox" rows={rows} placeholder={placeholder} value={value} onInput={(event) => onInput(event.currentTarget.value)} {...aria} />;
}

/**
 * A title edited in place: drawn as the words it is, with no box, until it has the keyboard; Enter keeps it, Esc puts
 * back what it was, and leaving keeps what was written (`onDone` told each, the app answering with a sentence or not).
 */
export function TitleField({ value, label, onDone, placeholder, size = 'larger' }: { value: string; label: string; onDone: (value: string) => void | string | Promise<void | string>; placeholder?: string; /** Its words larger than what it stands in (the usual), or at that place's own size and weight, as a head's title (gap 92). */ size?: 'larger' | 'place' }) {
  // The words are the field's own while they are written (an uncontrolled field), so no draw in between puts back a
  // letter just typed; what the app holds is written into it as it changes, and on Esc or a refusal.
  const box = useRef<HTMLInputElement>(null);
  const [refused, setRefused] = useState<string | null>(null);
  const putBack = useRef(false);
  const fit = (element: HTMLInputElement) => (element.size = Math.max(4, (element.value || placeholder || '').length));
  const show = (words: string) => {
    const element = box.current;
    if (!element) return;
    element.value = words;
    fit(element);
  };
  // Written in only as the app's value changes, never as it is first drawn: an effect run late on a busy page would put
  // back words typed since.
  const held = useRef(value);
  useLayoutEffect(() => {
    if (held.current === value) return;
    held.current = value;
    show(value);
  }, [value]);
  useLayoutEffect(() => void (box.current && fit(box.current)), []);
  const keep = async (words: string) => {
    if (words === value) return (show(value), setRefused(null));
    const said = await onDone(words);
    const no = typeof said === 'string' && said ? said : null;
    setRefused(no);
    if (no) show(value);
  };
  return (
    <div class="mg-titlefield" data-problem={refused ? '' : undefined} data-size={size === 'place' ? 'place' : undefined}>
      <input
        ref={box}
        class="mg-titlefield-words"
        aria-label={label}
        aria-invalid={refused ? true : undefined}
        placeholder={placeholder}
        defaultValue={value}
        onInput={(event) => (fit(event.currentTarget), refused && setRefused(null))}
        onKeyDown={(event) => {
          if (event.key === 'Enter') (event.preventDefault(), event.currentTarget.blur());
          if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            putBack.current = true;
            show(value);
            setRefused(null);
            event.currentTarget.blur();
          }
        }}
        onBlur={(event) => {
          if (putBack.current) return void (putBack.current = false);
          void keep(event.currentTarget.value.trim() || value);
        }}
      />
      {refused && (
        <p class="mg-field-problem" role="alert">
          {refused}
        </p>
      )}
    </div>
  );
}

/**
 * Fields kept together, and turned off together (a reader who may not change them): a fieldset with its legend, in a
 * box (`look="boxed"`, the usual) or with no box, its legend a heading over its fields (`look="heading"`, gap 96).
 */
export function FieldGroup({ legend, disabled = false, look = 'boxed', children }: { legend: string; disabled?: boolean; look?: 'boxed' | 'heading'; children: ComponentChildren }) {
  return (
    <fieldset class="mg-fieldset" data-look={look === 'heading' ? 'heading' : undefined} disabled={disabled}>
      <legend>{legend}</legend>
      {children}
    </fieldset>
  );
}

/** What holds a fixed element in place of the window: the nearest element round it that makes a box for it. */
function holderOf(element: HTMLElement): HTMLElement | null {
  for (let at = element.parentElement; at; at = at.parentElement) {
    const css = getComputedStyle(at);
    if (css.backdropFilter !== 'none' || css.filter !== 'none' || css.transform !== 'none' || css.perspective !== 'none' || /paint|layout|strict|content/.test(css.contain)) return at;
  }
  return null;
}

/** A popup below `anchor`, by presence, closed by a press outside it or `close`; placed before it is painted. */
export function Popover({ open, anchor, close, class: own, label, role = 'dialog', children }: { open: boolean; anchor: () => HTMLElement | null; close: () => void; class?: string; label: string; role?: string; children: ComponentChildren }) {
  const shown = usePresence(open, { kind: 'pop', origin: 'top left' });
  const pane = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const at = anchor();
    const element = pane.current;
    if (!at || !element) return;
    const box = at.getBoundingClientRect();
    // Fixed, it is placed from the window, unless an element round it holds it (a group's backdrop filter at the full
    // tier does): where it stands at 0 says how far that one is from the window's corner. Held, it is kept inside what
    // holds it too where that clips it: a rule's box past a group's edge had its button out of reach.
    element.style.left = '0px';
    element.style.top = '0px';
    const origin = element.getBoundingClientRect();
    const holder = Math.abs(origin.left) > 0.5 || Math.abs(origin.top) > 0.5 ? holderOf(element) : null;
    const held = holder && getComputedStyle(holder).overflow !== 'visible' ? holder.getBoundingClientRect() : undefined;
    const room = held ? { left: Math.max(0, held.left), top: Math.max(0, held.top), right: Math.min(innerWidth, held.right), bottom: Math.min(innerHeight, held.bottom) } : { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
    const place = menuPlace({ left: box.left - room.left, top: box.top - room.top, width: box.width, height: box.height }, { width: element.offsetWidth, height: element.offsetHeight }, { width: room.right - room.left, height: room.bottom - room.top });
    // A popover keeps to the whole pixel, as it always has; a menu stands at the half pixel (gap 232).
    element.style.left = `${Math.round(place.x) + room.left - origin.left}px`;
    element.style.top = `${Math.round(place.y) + room.top - origin.top}px`;
  });
  useEffect(() => {
    if (!open) return;
    const away = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!pane.current?.contains(target) && !anchor()?.contains(target)) close();
    };
    window.addEventListener('pointerdown', away, true);
    return () => window.removeEventListener('pointerdown', away, true);
  }, [open]);
  if (!shown.rendered) return null;
  return (
    <div {...presenceProps(shown, `mg-popup${own ? ` ${own}` : ''}`)} ref={pane} role={role as 'dialog'} aria-label={label}>
      {children}
    </div>
  );
}

export interface Choice<T extends string> {
  value: T;
  label: string;
  /** The heading it stands under in the list; a heading is drawn where it changes, and the keys pass over it. */
  group?: string;
}

/** A select that looks like a field: a button showing the choice, a list below it by the arrows, letters and Enter. */
export function Select<T extends string>({ value, options, onChange, label, id, disabled, ...rest }: { value: T; options: readonly (T | Choice<T>)[]; onChange: (value: T) => void; label: string; id?: string; disabled?: boolean; 'aria-describedby'?: string; 'aria-invalid'?: boolean }) {
  const choices = options.map((one) => (typeof one === 'string' ? { value: one, label: one } : one));
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(-1);
  const button = useRef<HTMLButtonElement>(null);
  const typed = useRef({ word: '', at: 0 });
  const items = choices.map((one) => ({ id: one.value, label: one.label }));
  const labels = choices.map((one) => one.label);
  const show = () => {
    setAt(Math.max(0, choices.findIndex((one) => one.value === value)));
    setOpen(true);
  };
  const pick = (index: number) => {
    const one = choices[index];
    if (one) onChange(one.value);
    setOpen(false);
    button.current?.focus();
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (!open) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        show();
      }
      return;
    }
    event.stopPropagation();
    const step = menuStep(items, at, event.key);
    if (step !== null) return (event.preventDefault(), setAt(step));
    if (event.key === 'Enter' || event.key === ' ') return (event.preventDefault(), pick(at));
    if (event.key === 'Escape' || event.key === 'Tab') return (event.key === 'Escape' && event.preventDefault(), setOpen(false));
    if (event.key.length === 1) {
      const time = performance.now();
      typed.current = { word: time - typed.current.at < 700 ? typed.current.word + event.key : event.key, at: time };
      const to = typeahead(labels, items, at, typed.current.word);
      if (to !== null) setAt(to);
    }
  };
  const listId = `${id ?? label}-list`;
  return (
    <>
      <button
        ref={button}
        id={id}
        type="button"
        class="mg-select"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open && at >= 0 ? `${listId}-${at}` : undefined}
        aria-label={label}
        disabled={disabled}
        aria-describedby={rest['aria-describedby']}
        aria-invalid={rest['aria-invalid']}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={onKeyDown}
      >
        <span class="mg-select-value">{choices.find((one) => one.value === value)?.label ?? ''}</span>
        <svg class="mg-select-chevron" viewBox="0 0 12 12" aria-hidden="true">
          <path d="M3 4.5l3 3 3-3" />
        </svg>
      </button>
      <Popover open={open} anchor={() => button.current} close={() => setOpen(false)} class="mg-listbox-pop" label={label} role="presentation">
        <ul class="mg-listbox" role="listbox" id={listId} aria-label={label}>
          {choices.map((one, index) => (
            <Fragment key={one.value}>
              {one.group !== undefined && one.group !== choices[index - 1]?.group && (
                <li class="mg-listbox-head" role="presentation" onPointerDown={(event) => event.preventDefault()}>
                  {one.group}
                </li>
              )}
              <li id={`${listId}-${index}`} role="option" aria-selected={one.value === value} data-current={index === at || undefined} onPointerMove={() => setAt(index)} onPointerDown={(event) => event.preventDefault()} onClick={() => pick(index)}>
                {one.label}
              </li>
            </Fragment>
          ))}
        </ul>
      </Popover>
    </>
  );
}

/**
 * A tag box: chips for the tags and a line to type more, Enter or a comma adding, Backspace taking the last away.
 * `look="people"` (gap 192) is a list of whom something is to, as Mythwright's To: chips 24 px tall at 12.5 px, and
 * what may be chosen always listed under the box, each line 28 px with what it is (`kinds`) faint beside its name.
 */
export function TagBox({ tags, onChange, all = [], label, placeholder = 'Add a tag', id, look, kinds, none, ...rest }: { tags: readonly string[]; onChange: (tags: string[]) => void; all?: readonly string[]; label: string; placeholder?: string; id?: string; 'aria-describedby'?: string; 'aria-invalid'?: boolean; look?: 'people'; kinds?: (tag: string) => string | null | undefined; none?: string }) {
  const [words, setWords] = useState('');
  const [at, setAt] = useState(-1);
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const people = look === 'people';
  const offers = offered(all, tags, words, people ? Infinity : 8);
  const listId = `${id ?? label}-offers`;
  const add = (tag: string) => {
    const next = tagKey(tags, tag, 'Enter');
    if (next) onChange(next.tags);
    setWords('');
    setAt(-1);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (open && offers.length && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault();
      return setAt((was) => (event.key === 'ArrowDown' ? (was + 1) % offers.length : (was - 1 + offers.length) % offers.length));
    }
    if (event.key === 'Enter' && open && at >= 0 && offers[at]) return (event.preventDefault(), add(offers[at]));
    if (event.key === 'Escape' && open && !people) return (event.preventDefault(), event.stopPropagation(), setOpen(false));
    const next = tagKey(tags, words, event.key);
    if (!next) return;
    event.preventDefault();
    if (next.tags.length !== tags.length) onChange(next.tags);
    setWords(next.words);
    setAt(-1);
  };
  const lines = offers.map((one, index) => (
    <li key={one} id={`${listId}-${index}`} role="option" aria-selected={index === at} data-current={index === at || undefined} onPointerDown={(event) => event.preventDefault()} onPointerMove={people ? () => setAt(index) : undefined} onClick={() => add(one)}>
      {people ? <span class="mg-tagbox-name">{one}</span> : one}
      {people && kinds?.(one) && <span class="mg-tagbox-kind">{kinds(one)}</span>}
    </li>
  ));
  return (
    <>
    <div ref={box} class={`mg-tagbox${people ? ' is-people' : ''}`} onClick={() => input.current?.focus()}>
      {tags.map((tag) => (
        <span key={tag} class="mg-tag">
          {tag}
          <button type="button" aria-label={`Remove ${tag}`} onClick={() => onChange(tags.filter((one) => one !== tag))}>
            <svg viewBox="0 0 12 12" aria-hidden="true">
              <path d="M3 3l6 6M9 3l-6 6" />
            </svg>
          </button>
        </span>
      ))}
      <input
        ref={input}
        id={id}
        class="mg-tagbox-input"
        value={words}
        placeholder={tags.length ? '' : placeholder}
        aria-label={label}
        role="combobox"
        aria-expanded={people ? offers.length > 0 : open && offers.length > 0}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={(open || people) && at >= 0 ? `${listId}-${at}` : undefined}
        aria-describedby={rest['aria-describedby']}
        aria-invalid={rest['aria-invalid']}
        onInput={(event) => (setWords(event.currentTarget.value), setOpen(true), setAt(-1))}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
      />
      {!people && (
        <Popover open={open && offers.length > 0} anchor={() => box.current} close={() => setOpen(false)} class="mg-listbox-pop" label={`${label}: offered`} role="presentation">
          <ul class="mg-listbox" role="listbox" id={listId}>
            {lines}
          </ul>
        </Popover>
      )}
    </div>
    {people && (offers.length ? (
      <ul class="mg-tagbox-offered" role="listbox" id={listId} aria-label={`${label}: offered`}>
        {lines}
      </ul>
    ) : none ? (
      <p class="mg-tagbox-none">{none}</p>
    ) : null)}
    </>
  );
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

/**
 * A date field: the date typed (2026-12-13, 13/12/2026, today) and read as it is left or on Enter, or chosen in a
 * calendar below it (Alt+↓ or the button): the arrows move a day or a week, PageUp and PageDown a month, Enter chooses.
 * What cannot be read is said through `onProblem`, for the field to show.
 */
export function DateField({ value, onChange, onProblem, label, today = new Date().toISOString().slice(0, 10), id, ...rest }: { value: Day | null; onChange: (day: Day | null) => void; onProblem?: (problem: string | null) => void; label: string; today?: Day; id?: string; 'aria-describedby'?: string; 'aria-invalid'?: boolean }) {
  const [words, setWords] = useState(value ?? '');
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState<Day>(value ?? today);
  const input = useRef<HTMLInputElement>(null);
  const holder = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  useEffect(() => setWords(value ?? ''), [value]);
  // The keyboard on the day chosen, before the next key: at once where the calendar is drawn (a month moved under the
  // keyboard), else as it first opens.
  useLayoutEffect(() => {
    if (!open) return;
    const now = grid.current?.querySelector<HTMLElement>('[data-at]');
    if (now) now.focus();
    else requestAnimationFrame(() => grid.current?.querySelector<HTMLElement>('[data-at]')?.focus());
  }, [open, at]);
  const read = () => {
    if (!words.trim()) return (onChange(null), onProblem?.(null));
    const got = readDay(words, today);
    if ('problem' in got) return onProblem?.(got.problem);
    onProblem?.(null);
    setWords(got.day);
    onChange(got.day);
  };
  const choose = (day: Day) => {
    onProblem?.(null);
    setWords(day);
    onChange(day);
    setOpen(false);
    input.current?.focus();
  };
  const { year, month } = partsOf(at);
  const onGridKey = (event: KeyboardEvent) => {
    event.stopPropagation();
    const step = dateStep(at, event.key, event.shiftKey);
    if (step) return (event.preventDefault(), setAt(step));
    if (event.key === 'Enter' || event.key === ' ') return (event.preventDefault(), choose(at));
    if (event.key === 'Escape') return (event.preventDefault(), setOpen(false), input.current?.focus());
  };
  return (
    <div ref={holder} class="mg-datefield">
      <input
        ref={input}
        id={id}
        class="mg-input"
        value={words}
        placeholder="2026-12-13"
        aria-label={label}
        aria-describedby={rest['aria-describedby']}
        aria-invalid={rest['aria-invalid']}
        onInput={(event) => setWords(event.currentTarget.value)}
        onBlur={read}
        onKeyDown={(event) => {
          if (event.key === 'Enter') (event.preventDefault(), read());
          if (event.key === 'ArrowDown' && event.altKey) (event.preventDefault(), setAt(value ?? today), setOpen(true));
        }}
      />
      <button type="button" class="mg-field-button" aria-label={`Choose ${label.toLowerCase()} in a calendar`} aria-expanded={open} onClick={() => (setAt(value ?? today), setOpen(!open))}>
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d="M3 4h10v9H3zM3 7h10M6 2.5v3M10 2.5v3" />
        </svg>
      </button>
      <Popover open={open} anchor={() => holder.current} close={() => setOpen(false)} class="mg-calendar" label={`${label}: a calendar`}>
        <div class="mg-calendar-head">
          <button type="button" aria-label="The month before" onClick={() => setAt(dateStep(at, 'PageUp')!)}>
            ‹
          </button>
          <span aria-live="polite">
            {MONTHS[month - 1]} {year}
          </span>
          <button type="button" aria-label="The month after" onClick={() => setAt(dateStep(at, 'PageDown')!)}>
            ›
          </button>
        </div>
        <div ref={grid} class="mg-calendar-grid" role="grid" aria-label={`${MONTHS[month - 1]} ${year}`} onKeyDown={onGridKey}>
          <div role="row" class="mg-calendar-row">
            {WEEKDAYS.map((one) => (
              <span key={one} role="columnheader" class="mg-calendar-weekday">
                {one}
              </span>
            ))}
          </div>
          {monthGrid(year, month).map((week) => (
            <div key={week[0]} role="row" class="mg-calendar-row">
              {week.map((day) => (
                <button
                  key={day}
                  type="button"
                  role="gridcell"
                  class="mg-calendar-day"
                  tabIndex={day === at ? 0 : -1}
                  data-at={day === at || undefined}
                  data-outside={partsOf(day).month !== month || undefined}
                  data-today={day === today || undefined}
                  aria-selected={day === value}
                  aria-label={day}
                  onClick={() => choose(day)}
                >
                  {partsOf(day).date}
                </button>
              ))}
            </div>
          ))}
        </div>
      </Popover>
    </div>
  );
}

/**
 * A colour field: a swatch and the colour as hex, and a picker below (the swatch, or Alt+↓): a square of saturation
 * and value moved by the pointer or the arrows (Shift a tenth), a hue slider, the swatches offered.
 */
export function ColourField({ value, onChange, label, swatches = [], id, ...rest }: { value: string; onChange: (hex: string) => void; label: string; swatches?: readonly string[]; id?: string; 'aria-describedby'?: string; 'aria-invalid'?: boolean }) {
  const [open, setOpen] = useState(false);
  const [words, setWords] = useState(value);
  const holder = useRef<HTMLDivElement>(null);
  const square = useRef<HTMLDivElement>(null);
  const rgb = readColour(value) ?? { r: 0, g: 0, b: 0 };
  const [hsv, setHsv] = useState(hsvOf(rgb));
  useEffect(() => {
    setWords(value);
    const now = readColour(value);
    if (now && hexOf(rgbOf(hsv)) !== hexOf(now)) setHsv(hsvOf(now));
  }, [value]);
  useEffect(() => {
    if (open) requestAnimationFrame(() => square.current?.focus());
  }, [open]);
  const set = (next: typeof hsv) => {
    setHsv(next);
    onChange(hexOf(rgbOf(next)));
  };
  const fromPointer = (event: PointerEvent) => {
    const box = square.current!.getBoundingClientRect();
    set({ ...hsv, s: Math.max(0, Math.min(1, (event.clientX - box.left) / box.width)), v: Math.max(0, Math.min(1, 1 - (event.clientY - box.top) / box.height)) });
  };
  return (
    <div ref={holder} class="mg-colourfield">
      <button type="button" class="mg-colour-swatch" style={{ background: value }} aria-label={`Choose ${label.toLowerCase()}: ${value}`} aria-expanded={open} onClick={() => setOpen(!open)} />
      <input
        id={id}
        class="mg-input"
        value={words}
        aria-label={label}
        aria-describedby={rest['aria-describedby']}
        aria-invalid={rest['aria-invalid']}
        spellcheck={false}
        onInput={(event) => {
          setWords(event.currentTarget.value);
          const now = readColour(event.currentTarget.value);
          if (now) onChange(hexOf(now));
        }}
        onBlur={() => setWords(value)}
        onKeyDown={(event) => event.key === 'ArrowDown' && event.altKey && (event.preventDefault(), setOpen(true))}
      />
      <Popover open={open} anchor={() => holder.current} close={() => setOpen(false)} class="mg-colourpicker" label={`${label}: a picker`}>
        <div
          ref={square}
          class="mg-colour-square"
          role="slider"
          tabIndex={0}
          aria-label="Saturation and value"
          aria-valuetext={`saturation ${Math.round(hsv.s * 100)}%, value ${Math.round(hsv.v * 100)}%`}
          style={{ background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, hsl(${hsv.h} 100% 50%))` }}
          onPointerDown={(event) => {
            (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
            fromPointer(event);
          }}
          onPointerMove={(event) => event.buttons && fromPointer(event)}
          onKeyDown={(event) => {
            event.stopPropagation();
            const next = colourStep(hsv, event.key, event.shiftKey);
            if (next) return (event.preventDefault(), set(next));
            if (event.key === 'Escape' || event.key === 'Enter') (event.preventDefault(), setOpen(false), holder.current?.querySelector<HTMLElement>('.mg-colour-swatch')?.focus());
          }}
        >
          <span class="mg-colour-point" style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%` }} />
        </div>
        <input class="mg-colour-hue" type="range" min={0} max={359} value={Math.round(hsv.h)} aria-label="Hue" onInput={(event) => set({ ...hsv, h: Number(event.currentTarget.value) })} />
        {swatches.length > 0 && (
          <div class="mg-colour-swatches" role="group" aria-label="Swatches">
            {swatches.map((one) => (
              <button key={one} type="button" style={{ background: one }} aria-label={one} aria-pressed={one.toLowerCase() === value.toLowerCase()} onClick={() => (onChange(one), setOpen(false))} />
            ))}
          </div>
        )}
      </Popover>
    </div>
  );
}
