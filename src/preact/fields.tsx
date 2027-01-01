// Fields and pickers in Preact (decision 0028): a field with its label and, under it, the sentence that says what is
// wrong (the server's refusal or the field's own) or a hint; a select that looks like a field; a tag box; a date field
// with a calendar; a colour field with a picker; a group of fields that can be turned off together. Every popup opens
// below its field by presence, takes the keyboard (the arrows, Enter, Esc giving it back), and closes on a press
// outside. The rules (a month's weeks, dates and colours read and moved, a tag box's keys) are `src/core/field.ts`.
//
//   <Field label="Due" problem={problem}><DateField value={due} onChange={setDue} onProblem={setProblem} /></Field>

import { showWhole, useLitSeen } from './litseen.ts';
import { useKeptEsc, useSentText } from './savedtext.ts';
import { theirsSaid } from '../core/textchange.ts';
import { useTextChange } from './textchange.ts';
import { ask } from '../core/cells.ts';
import type { ComponentChildren, VNode } from 'preact';
import { cloneElement, Fragment, toChildArray } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { tooltip } from '../core/tooltip.ts';
import { toneOf } from '../core/tone.ts';
import type { TagFace } from '../core/cardtag.ts';
import { faceNamed, offeredFaces } from '../core/cardtag.ts';
import type { Day, TypedWords } from '../core/field.ts';
import { colourWritten, dateStep, hexOf, monthGrid, offered, partsOf, readColourAlpha, readDay, tagKey } from '../core/field.ts';
import { focusLater } from '../core/keyboard.ts';
import type { OfferedColour } from '../core/namedcolours.ts';
import { tiedTo } from '../core/namedcolours.ts';
import { CardTag, FaceParts } from './cardtag.tsx';
import { ColourPicker, swatchGround, usePicked } from './colourpicker.tsx';
import { menuPlace, menuStep, typeahead } from '../core/menu.ts';
import { usePutAway } from './opener.ts';
import { presenceProps, usePresence } from './presence.tsx';

let made = 0;
/** An id of its own, made once. */
function useId(given?: string): string {
  const id = useRef(given ?? `mg-field-${++made}`);
  return id.current;
}

/** What a box of the app's own in a field is given where it says nothing of spelling: the browser's check off, as in the kit's (moonglass-220). */
const plainWords = (control: VNode): { spellcheck?: false } => ((control.type === 'input' || control.type === 'textarea') && (control.props as { spellcheck?: boolean }).spellcheck === undefined ? { spellcheck: false } : {});

/**
 * A form's field: its label, the control, and what is wrong with it said under it. A form's field: its label, the
 * control (given the label's id, `aria-describedby` and `aria-invalid`), and under it the sentence saying what is
 * wrong (`problem`, as an alert) or a hint. As a form draws it (`look="form"`, decision 0077): the label in the
 * words' ink at 600, a mark the kit draws where it is to be answered (`required`), and its help between the label
 * and the control. The label and the hint may hold more than plain words (moonglass-228): a note in `.mg-field-aside`,
 * fainter than the name, or a link; the label is read out whole.
 * @also form, input, signup, sign up, people fill in, text field, label
 * @not one field: a form is several, and sending it is the app's.
 */
export function Field({ label, problem, hint, help, required = false, look = 'usual', labelAt = 'over', id: given, class: own, children }: { label: ComponentChildren; problem?: string | null; hint?: ComponentChildren; /** What the question asks, between its label and the control. */ help?: ComponentChildren; /** To be answered: a mark by the label, and the control told. */ required?: boolean; /** `caps`: the label in small capitals in the faint ink, as Mythwright's forms label a box (gap 162). */ look?: 'usual' | 'form' | 'caps'; /** The label over its box (the usual), or beside it at its left in the code's dim type (gap 88). */ labelAt?: 'over' | 'beside'; id?: string; class?: string; children: ComponentChildren }) {
  const id = useId(given);
  const said = problem || hint;
  const [control, ...rest] = toChildArray(children);
  const described = [help ? `${id}-help` : '', said ? `${id}-said` : ''].filter(Boolean).join(' ') || undefined;
  const wired = control && typeof control === 'object' ? cloneElement(control as VNode, { id, 'aria-describedby': described, 'aria-invalid': problem ? true : undefined, 'aria-required': required || undefined, ...plainWords(control as VNode) }) : control;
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

/**
 * A box of several lines of plain words, growing as it is dragged. A box of several lines of words, two lines tall
 * at first, taller as the person drags it.
 * @also notes, write a note, plain text, long answer, description, label text
 * @not plain words, with no formatting.
 */
export function TextBox({ value, onInput, rows = 2, placeholder, id, spellcheck = false, ...aria }: { value: string; onInput: (value: string) => void; rows?: number; placeholder?: string; id?: string; /** The browser's own spell check, off until an app asks for it. */ spellcheck?: boolean; 'aria-describedby'?: string; 'aria-invalid'?: boolean; 'aria-required'?: boolean; 'aria-label'?: string }) {
  const words = useTextChange<HTMLTextAreaElement>(value);
  return <textarea id={id} class="mg-input mg-textbox" spellcheck={spellcheck} rows={rows} placeholder={placeholder} {...words} onInput={(event) => onInput(event.currentTarget.value)} {...aria} />;
}

/**
 * A title edited in place, drawn as plain words until it is pressed. A title edited in place: drawn as the words it
 * is, with no box, until it has the keyboard; Enter keeps it, Esc puts back what it was, and leaving keeps what was
 * written (`onDone` told each, the app answering with a sentence or not).
 */
export function TitleField(props: TitleFieldProps) {
  const { thing, spellcheck = false } = props;
  // Another thing: the box is made anew, with the keyboard kept in it where it had it.
  const box = useRef<HTMLInputElement>(null);
  const shown = useRef(thing);
  const held = useRef(false);
  if (shown.current !== thing) {
    shown.current = thing;
    held.current = box.current !== null && document.activeElement === box.current;
  }
  useLayoutEffect(() => {
    if (held.current) box.current?.focus({ preventScroll: true });
    held.current = false;
  }, [thing]);
  return <Title key={thing ?? ''} {...props} spellcheck={spellcheck} at={box} alive={() => shown.current === thing} />;
}

export interface TitleFieldProps {
  value: string;
  label: string;
  onDone: (value: string) => void | string | Promise<void | string>;
  placeholder?: string;
  /** The browser's own spell check, off until an app asks for it. */
  spellcheck?: boolean;
  /** Its words larger than what it stands in (the usual), or at that place's own size and weight, as a head's title (gap 92). */
  size?: 'larger' | 'place';
  /**
   * Which thing this is the title of, an id. With it, somebody else's change leaves typed letters and the box says so, and
   * another thing takes nothing over (moonglass-384). Left out, their value is written in over the letters.
   */
  thing?: string;
}

function Title({ value, label, onDone, placeholder, size = 'larger', spellcheck = false, thing, at, alive }: TitleFieldProps & { at: { current: HTMLInputElement | null }; alive: () => boolean }) {
  // The words are the field's own while they are written (an uncontrolled field), so no draw in between puts back a
  // letter just typed; what the app holds is written into it as it changes, and on Esc or a refusal. News of what the
  // box itself sent leaves the letters typed since (moonglass-383).
  const says = (words: string) => title.ref.current?.value.trim() === words;
  const sent = useSentText(value, says);
  const before = useRef(value);
  const [refused, setRefused] = useState<string | null>(null);
  const title = useTextChange<HTMLInputElement>(value, true, (next) => {
    const was = before.current;
    before.current = next;
    if (thing === undefined) return sent.hear(next).write;
    const news = sent.meet(was, next);
    if (!news.own) setRefused(null);
    return news.write;
  });
  const box = title.ref;
  useLayoutEffect(() => void (at.current = box.current));
  // With their value said under it, Esc is the box's own, not a dialog's round it.
  useKeptEsc(box, () => sent.theirs() !== null);
  const theirs = sent.theirs();
  const lineId = useRef('');
  if (!lineId.current) lineId.current = `mg-theirs-title-${++made}`;
  const putBack = useRef(false);
  const fit = (element: HTMLInputElement) => (element.size = Math.max(4, (element.value || placeholder || '').length));
  const show = (words: string) => {
    const element = box.current;
    if (!element) return;
    element.value = words;
    fit(element);
  };
  useLayoutEffect(() => void (box.current && fit(box.current)));
  const keep = async (words: string) => {
    // A box taken away with its thing sends nothing.
    if (!alive()) return;
    if (words === sent.latest()) return (show(words), setRefused(null), sent.agree());
    // Words sent over theirs stay where they are refused.
    const over = sent.theirs() !== null;
    const answered = sent.send(words);
    const { why } = await ask(async () => (await onDone(words)) || undefined);
    const done = answered(why !== undefined);
    if (done.write !== null) show(done.write);
    if (!done.newest || sent.theirs() !== null) return;
    setRefused(why ?? null);
    // A refused title goes back, but not over what was typed since.
    if (why !== undefined && !over && says(words)) show(sent.latest());
  };
  return (
    <div class="mg-titlefield" data-problem={refused ? '' : undefined} data-size={size === 'place' ? 'place' : undefined}>
      <input
        {...title}
        class="mg-titlefield-words"
        spellcheck={spellcheck}
        aria-label={label}
        aria-invalid={refused ? true : undefined}
        aria-describedby={theirs === null ? undefined : lineId.current}
        placeholder={placeholder}
        onInput={(event) => (fit(event.currentTarget), refused && setRefused(null))}
        onKeyDown={(event) => {
          if (event.isComposing) return;
          if (event.key === 'Enter') (event.preventDefault(), event.currentTarget.blur());
          if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            putBack.current = true;
            show(sent.latest());
            setRefused(null);
            sent.agree();
            event.currentTarget.blur();
          }
        }}
        onBlur={(event) => {
          if (putBack.current) return void (putBack.current = false);
          void keep(event.currentTarget.value.trim() || sent.latest());
        }}
      />
      {refused && (
        <p class="mg-field-problem" role="alert">
          {refused}
        </p>
      )}
      {thing !== undefined && (
        // Always there, empty until somebody else writes, so that what comes into it is read out.
        <p id={lineId.current} class="mg-field-hint mg-theirs" role="status">
          {theirs === null ? '' : theirsSaid(theirs)}
        </p>
      )}
    </div>
  );
}

/**
 * A form's fields kept together under a heading, and turned off together. Fields kept together, and turned off
 * together (a reader who may not change them): a fieldset with its legend, in a box (`look="boxed"`, the usual) or
 * with no box, its legend a heading over its fields (`look="heading"`, gap 96).
 * @also form, section of a form, fieldset
 */
export function FieldGroup({ legend, disabled = false, look = 'boxed', children }: { legend: string; disabled?: boolean; look?: 'boxed' | 'heading'; children: ComponentChildren }) {
  return (
    <fieldset class="mg-fieldset" data-look={look === 'heading' ? 'heading' : undefined} disabled={disabled}>
      <legend>{legend}</legend>
      {children}
    </fieldset>
  );
}

/** Tells the app what stands typed in a box of tags, as it changes, and that nothing does once the box is gone (moonglass-230). */
export function useTyped(words: string, onTyped: ((typed: TypedWords | null) => void) | undefined, add: TypedWords['add']): void {
  // The tags and the words it adds are those of the last draw, however long the app has held it.
  const adding = useRef(add);
  adding.current = add;
  const tell = useRef(onTyped);
  tell.current = onTyped;
  const standing = words.trim();
  useLayoutEffect(() => tell.current?.(standing ? { words: standing, add: () => adding.current() } : null), [standing]);
  useEffect(() => () => tell.current?.(null), []);
}

/** What holds a fixed element in place of the window: the nearest element round it that makes a box for it. */
function holderOf(element: HTMLElement): HTMLElement | null {
  for (let at = element.parentElement; at; at = at.parentElement) {
    const css = getComputedStyle(at);
    const set = [css.backdropFilter, css.filter, css.transform, css.translate, css.rotate, css.scale, css.perspective].some((one) => one && one !== 'none');
    if (set || /paint|layout|strict|content/.test(css.contain) || /transform|translate|rotate|scale|perspective|filter/.test(css.willChange)) return at;
  }
  return null;
}

/**
 * What a popup is placed beside (moonglass-393): `at`'s box, reaching down to the foot of the sentence that says why its
 * field refused, where `at` is the field's own control, so that the pane never stands on it. Where the pane fits neither
 * under that nor over the box, its list (or the pane) is made shorter, while enough is left to use; `short` holds which.
 */
function clearOfRefusal(at: HTMLElement, pane: HTMLElement, short: { current: HTMLElement | null }, room: { top: number; bottom: number }): { left: number; top: number; width: number; height: number } {
  const box = at.getBoundingClientRect();
  const said = at.parentElement?.matches('.mg-field[data-problem]') ? at.parentElement.querySelector(':scope > .mg-field-problem') : null;
  const foot = said ? Math.max(box.bottom, said.getBoundingClientRect().bottom) : box.bottom;
  const scroller = pane.querySelector<HTMLElement>('.mg-listbox') ?? pane;
  const scrolled = scroller.scrollTop;
  const was = short.current?.style.maxHeight;
  // As long as its styles say, before it is measured anew.
  if (short.current) Object.assign(short.current.style, { maxHeight: '', overflowY: '', boxSizing: '' });
  // 2 px off what it stands beside and 6 inside the room, as `menuPlace` keeps them.
  const most = Math.max(room.bottom - foot, box.top - room.top) - 8;
  const shorten = Boolean(said) && pane.offsetHeight > most && most >= 80;
  if (shorten) Object.assign(scroller.style, { boxSizing: 'border-box', maxHeight: `${Math.floor(scroller.offsetHeight - (pane.offsetHeight - most))}px`, overflowY: 'auto' });
  if (shorten || short.current) scroller.scrollTop = scrolled;
  // The lit line stays in sight as the list is made shorter; only then, since a draw may be the pointer's doing.
  const lit = shorten && scroller.style.maxHeight !== was ? scroller.querySelector<HTMLElement>('[data-current]') : null;
  if (lit) showWhole(scroller, lit);
  short.current = shorten ? scroller : null;
  return { left: box.left, top: box.top, width: box.width, height: foot - box.top };
}

/**
 * Closes what is open as the keyboard goes to something outside all of `holders` (moonglass-393; more than one where
 * no element stands round them, moonglass-395); a press is `usePutAway`'s.
 */
export function useLeft(open: boolean, holders: readonly (() => Element | null | undefined)[], close: () => void): void {
  const closing = useRef(close);
  closing.current = close;
  useLayoutEffect(() => {
    if (!open) return;
    // Judged by where it goes: a press that takes it nowhere (the pane's edge) leaves the pane open.
    const went = (event: FocusEvent) => {
      const to = event.target;
      if (to instanceof Node && !holders.some((holder) => holder()?.contains(to))) closing.current();
    };
    window.addEventListener('focusin', went, true);
    return () => window.removeEventListener('focusin', went, true);
  }, [open]);
}

/**
 * A popup below `anchor`, by presence, closed by a press outside it, by one on the button that opened it (decision
 * 0174), or `close`; placed before it is painted.
 * @also popup, tooltip with content, dropdown panel
 */
export function Popover({ open, anchor, close, class: own, label, role = 'dialog', children }: { open: boolean; anchor: () => HTMLElement | null; close: () => void; class?: string; label: string; role?: string; children: ComponentChildren }) {
  const shown = usePresence(open, { kind: 'pop', origin: 'top left' });
  const pane = useRef<HTMLDivElement>(null);
  const short = useRef<HTMLElement | null>(null);
  // Opened again while it is still leaving, what it holds begins anew, as it does once it has left: a picker takes the
  // keyboard as it is first drawn, and one kept from the last opening left it on the button, where Esc closed nothing.
  const openings = useRef({ open: false, count: 0 });
  if (openings.current.open !== open) openings.current = { open, count: openings.current.count + (open ? 1 : 0) };
  useLayoutEffect(() => {
    const at = anchor();
    const element = pane.current;
    if (!at || !element) return;
    // Fixed, it is placed from the window, unless an element round it holds it (a group's backdrop filter at the full
    // tier does): where it stands at 0 says how far that one is from the window's corner. Held, it is kept inside what
    // holds it too where that clips it: a rule's box past a group's edge had its button out of reach.
    element.style.left = '0px';
    element.style.top = '0px';
    const origin = element.getBoundingClientRect();
    const holder = Math.abs(origin.left) > 0.5 || Math.abs(origin.top) > 0.5 ? holderOf(element) : null;
    const held = holder && getComputedStyle(holder).overflow !== 'visible' ? holder.getBoundingClientRect() : undefined;
    const room = held ? { left: Math.max(0, held.left), top: Math.max(0, held.top), right: Math.min(innerWidth, held.right), bottom: Math.min(innerHeight, held.bottom) } : { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
    const box = clearOfRefusal(at, element, short, room);
    const place = menuPlace({ left: box.left - room.left, top: box.top - room.top, width: box.width, height: box.height }, { width: element.offsetWidth, height: element.offsetHeight }, { width: room.right - room.left, height: room.bottom - room.top });
    // A popover keeps to the whole pixel, as it always has; a menu stands at the half pixel (gap 232).
    element.style.left = `${Math.round(place.x) + room.left - origin.left}px`;
    element.style.top = `${Math.round(place.y) + room.top - origin.top}px`;
  });
  usePutAway(open, () => pane.current, close, anchor);
  if (!shown.rendered) return null;
  return (
    <div {...presenceProps(shown, `mg-popup${own ? ` ${own}` : ''}`)} ref={pane} role={role as 'dialog'} aria-label={label}>
      <Fragment key={openings.current.count}>{children}</Fragment>
    </div>
  );
}

export interface Choice<T extends string> {
  value: T;
  label: string;
  /** The heading it stands under in the list; a heading is drawn where it changes, and the keys pass over it. */
  group?: string;
}

/**
 * One choice from a list that opens under a field. A select that looks like a field: a button showing the choice, a
 * list below it by the arrows, letters and Enter.
 * @also dropdown, combo box, options
 */
export function Select<T extends string>({ value, options, onChange, label, id, disabled, ...rest }: { value: T; options: readonly (T | Choice<T>)[]; onChange: (value: T) => void; label: string; id?: string; disabled?: boolean; 'aria-describedby'?: string; 'aria-invalid'?: boolean }) {
  const choices = options.map((one) => (typeof one === 'string' ? { value: one, label: one } : one));
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(-1);
  const button = useRef<HTMLButtonElement>(null);
  const typed = useRef({ word: '', at: 0 });
  const seen = useLitSeen(open);
  /** A line lit by a key, which the list shows. */
  const light = (index: number) => (setAt(index), seen.keys());
  const items = choices.map((one) => ({ id: one.value, label: one.label }));
  const labels = choices.map((one) => one.label);
  // On the choice made; where none is, on the first by the keys and on none by the pointer (moonglass-208).
  const show = (byKeys: boolean) => {
    const now = choices.findIndex((one) => one.value === value);
    setAt(now < 0 && byKeys ? 0 : now);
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
        show(true);
      }
      return;
    }
    event.stopPropagation();
    const step = menuStep(items, at, event.key);
    if (step !== null) return (event.preventDefault(), light(step));
    if (event.key === 'Enter' || event.key === ' ') return (event.preventDefault(), pick(at));
    if (event.key === 'Escape' || event.key === 'Tab') return (event.key === 'Escape' && event.preventDefault(), setOpen(false));
    if (event.key.length === 1) {
      const time = performance.now();
      typed.current = { word: time - typed.current.at < 700 ? typed.current.word + event.key : event.key, at: time };
      const to = typeahead(labels, items, at, typed.current.word);
      if (to !== null) light(to);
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
        onClick={() => (open ? setOpen(false) : show(false))}
        onKeyDown={onKeyDown}
      >
        <span class="mg-select-value">{choices.find((one) => one.value === value)?.label ?? ''}</span>
        <svg class="mg-select-chevron" viewBox="0 0 12 12" aria-hidden="true">
          <path d="M3 4.5l3 3 3-3" />
        </svg>
      </button>
      <Popover open={open} anchor={() => button.current} close={() => setOpen(false)} class="mg-listbox-pop" label={label} role="presentation">
        <ul ref={seen.list} class="mg-listbox" role="listbox" id={listId} aria-label={label} tabIndex={-1} onMouseDown={(event) => event.preventDefault()}>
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
 * Tags typed into a box, Enter adding one and Backspace taking the last away. A tag box: chips for the tags and a
 * line to type more, Enter or a comma adding, Backspace taking the last away. `look="people"` (gap 192) is a list
 * of whom something is to, as Mythwright's To: chips 24 px tall at 12.5 px, and what may be chosen always listed
 * under the box, each line 28 px with what it is (`kinds`) faint beside its name. With a `face` (moonglass-235) a tag is an id of
 * a card or any thing with a number, drawn as a `CardTag` and found by all it says; `onOpen` opens one, `most` is how many it
 * takes. Words typed that name none are handed over as they are, for the app to make one of. Where one box stands for one
 * thing after another, give it a `key` of the thing, so that nothing chosen or typed is carried over (moonglass-384).
 * @also labels, keywords, chips, recipients, parent and children, linked cards, subtasks
 */
export function TagBox({ tags, onChange, all = [], label, placeholder = 'Add a tag', id, look, kinds, none, face, onOpen, most, onTyped, ...rest }: { tags: readonly string[]; /** Told the tags there are now; a sentence answered refuses one typed or chosen, and its words stay (said in the `Field`'s `problem`). */ onChange: (tags: string[]) => string | null | void | Promise<string | null | void>; /** Told what stands typed and is no tag yet, so that it is not lost when a form is sent; null where nothing does. */ onTyped?: (typed: TypedWords | null) => void; all?: readonly string[]; label: string; placeholder?: string; id?: string; 'aria-describedby'?: string; 'aria-invalid'?: boolean; look?: 'people'; kinds?: (tag: string) => string | null | undefined; none?: string; face?: (tag: string) => TagFace | null | undefined; onOpen?: (tag: string) => void; most?: number }) {
  const [words, setWords] = useState('');
  const [at, setAt] = useState(-1);
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const people = look === 'people';
  const faceOf = face && ((tag: string) => face(tag) ?? null);
  // What was chosen last and not refused, shown until the app says something else, so that a next choice made before the
  // first has come back is made from it (moonglass-383).
  const holds = JSON.stringify(tags);
  const [shown, setShown] = useState<readonly string[]>(tags);
  const chosen = useRef(shown);
  const show = (next: readonly string[]) => setShown((chosen.current = next));
  const sent = useSentText(holds, (value) => JSON.stringify(chosen.current) === value, true);
  useLayoutEffect(() => {
    const { write } = sent.hear(holds);
    if (write !== null) show(JSON.parse(write));
  }, [holds]);
  /** The app told of the tags as chosen now: what it answers, a sentence where it refuses. */
  const put = (next: readonly string[]) => {
    const answered = sent.send(JSON.stringify(next));
    show(next);
    const taken = (answer: string | null | void) => {
      const done = answered(Boolean(answer));
      if (done.write !== null) show(JSON.parse(done.write));
      else if (answer && done.newest) show(JSON.parse(sent.latest()));
      return answer;
    };
    const result = onChange([...next]);
    if (!(result instanceof Promise)) return taken(result);
    return result.then(taken, (failed: unknown) => {
      taken(String(failed));
      throw failed;
    });
  };
  const offers = faceOf ? offeredFaces(all, shown, words, faceOf) : offered(all, shown, words, people ? Infinity : 8);
  // Its line comes back as soon as one is taken off, and goes once the app says it is full.
  const full = most !== undefined && Math.min(tags.length, shown.length) >= most;
  // Its line gone as it is full, the keyboard is on what takes the last off.
  const kept = (count: number) => void (most !== undefined && count >= most && focusLater(() => [...(box.current?.querySelectorAll<HTMLElement>('.mg-card-tag-off, .mg-tag button') ?? [])].at(-1)));
  const listId = `${id ?? label}-offers`;
  useLeft(open && !people, [() => box.current], () => (setOpen(false), setAt(-1)));
  const seen = useLitSeen(open && !people && !full && offers.length > 0);
  /** The tags as they would be with one more: kept by the app, or why not. */
  const choose = async (next: readonly string[], after = '') => {
    const had = chosen.current.length;
    if (most !== undefined && next.length > had && had >= most) return null;
    const result = next.length === had ? null : put(next);
    const answer = result instanceof Promise ? await result : result;
    if (answer) return answer;
    // An answer that came later must not erase the next word being typed.
    if (!input.current || input.current.value === words) {
      setWords(after);
      setAt(-1);
    }
    kept(next.length);
    return null;
  };
  const add = (tag: string) => {
    const next = tagKey(chosen.current, tag, 'Enter');
    if (next) void choose(next.tags);
  };
  /** What stands typed as Enter reads it: a title typed whole is the thing it names. */
  const meant = () => (faceOf && faceNamed(all, words, faceOf)) || words;
  useTyped(words, onTyped, async () => {
    const next = tagKey(chosen.current, meant(), 'Enter');
    const refused = next && await choose(next.tags);
    return { tags: [...(refused || !next ? chosen.current : next.tags)], refused: refused || null };
  });
  const onKeyDown = (event: KeyboardEvent) => {
    if (open && offers.length && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault();
      seen.keys();
      return setAt((was) => (event.key === 'ArrowDown' ? (was + 1) % offers.length : (was - 1 + offers.length) % offers.length));
    }
    if (event.key === 'Enter' && open && at >= 0 && offers[at]) return (event.preventDefault(), add(offers[at]));
    if (event.key === 'Escape' && open && !people) return (event.preventDefault(), event.stopPropagation(), setOpen(false));
    // A title may have a comma in it; and one typed whole is the thing it names, not another made beside it.
    if (faceOf && event.key === ',') return;
    const next = tagKey(chosen.current, event.key === 'Enter' ? meant() : words, event.key);
    if (!next) return;
    event.preventDefault();
    void choose(next.tags, next.words);
  };
  const lines = offers.map((one, index) => (
    <li key={one} id={`${listId}-${index}`} class={faceOf ? 'mg-tagbox-face' : undefined} role="option" aria-selected={index === at} data-current={index === at || undefined} onPointerDown={(event) => event.preventDefault()} onPointerMove={people ? () => setAt(index) : undefined} onClick={() => add(one)}>
      {people ? <span class="mg-tagbox-name">{one}</span> : faceOf ? <FaceParts face={faceOf(one) ?? { title: one }} /> : one}
      {people && kinds?.(one) && <span class="mg-tagbox-kind">{kinds(one)}</span>}
    </li>
  ));
  return (
    <>
    <div ref={box} class={`mg-tagbox${people ? ' is-people' : ''}${faceOf ? ' is-faced' : ''}`} role={faceOf ? 'group' : undefined} aria-label={faceOf ? label : undefined} onClick={() => input.current?.focus()}>
      {faceOf && shown.map((tag) => <CardTag key={tag} face={faceOf(tag) ?? { title: tag }} onOpen={onOpen && (() => onOpen(tag))} onRemove={() => (void put(chosen.current.filter((one) => one !== tag)), focusLater(() => input.current))} />)}
      {!faceOf && shown.map((tag) => (
        <span key={tag} class="mg-tag" data-tone={people ? undefined : toneOf(tag)}>
          {tag}
          <button type="button" aria-label={`Remove ${tag}`} onClick={() => void put(chosen.current.filter((one) => one !== tag))}>
            <svg viewBox="0 0 12 12" aria-hidden="true">
              <path d="M3 3l6 6M9 3l-6 6" />
            </svg>
          </button>
        </span>
      ))}
      {/* As many as it takes, it has no line to type in: one taken off brings it back. */}
      {!full && <input
        spellcheck={false}
        ref={input}
        id={id}
        class="mg-tagbox-input"
        value={words}
        placeholder={shown.length && !faceOf ? '' : placeholder}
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
      />}
      {!people && !full && (
        <Popover open={open && offers.length > 0} anchor={() => box.current} close={() => setOpen(false)} class="mg-listbox-pop" label={`${label}: offered`} role="presentation">
          <ul ref={seen.list} class="mg-listbox mg-tagbox-lines" role="listbox" id={listId} tabIndex={-1} onMouseDown={(event) => event.preventDefault()}>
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

const NOWHERE = { current: null };

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

/**
 * A date typed or chosen in a calendar below it. A date field: the date typed (2026-12-13, 13/12/2026, today) and
 * read as it is left or on Enter, or chosen in a calendar below it (Alt+↓ or the button): the arrows move a day or
 * a week, PageUp and PageDown a month (Shift a year), Enter chooses. Today and Clear are below the days. What cannot be read is said through `onProblem`, for the
 * field to show. Used for one thing after another in one place, it takes a `key` of the thing.
 * @also date picker, day, due date, range of time
 */
export function DateField({ atRest, takenBack, onTyped, onSays, value, onChange, onProblem, label, required, unavailable, today = new Date().toISOString().slice(0, 10), id, ...rest }: { atRest?: string; /** With a value put back after a refusal: the words sent, and what was typed for them. */ takenBack?: { said: string; typed: string }; onTyped?: (day: Day | null) => void; /** The box has come to say `value`, however it was written, or Esc has put it in: there is nothing to tell. */ onSays?: () => void; value: Day | null; onChange: (day: Day | null) => void; onProblem?: (problem: string | null) => void; label: string; required?: boolean; unavailable?: (day: Day) => string | null; 'aria-required'?: boolean; today?: Day; id?: string; 'aria-describedby'?: string; 'aria-invalid'?: boolean }) {
  const [words, setWords] = useState(value ?? '');
  const [editing, edit] = useState(false);
  const display = !editing && words === (value ?? '') ? atRest : undefined;
  // Tab chooses all there is in a box, so that typing replaces it. The words give way to the value just after, which would
  // leave the caret at its end: what was chosen whole is chosen whole again.
  const whole = useRef(false);
  useLayoutEffect(() => {
    if (editing && whole.current) input.current?.select();
    whole.current = false;
  }, [editing]);
  const [open, setOpen] = useState(false);
  // The calendar opens at the day it says, or today where it says none that can be read.
  const must = required ?? rest['aria-required'];
  const time = value?.match(/^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}.*)$/)?.[1] ?? '';
  const selected = time ? value!.slice(0, 10) : value;
  const begins = selected && 'day' in readDay(selected, today) ? selected : today;
  const why = unavailable?.(today);
  const [refusal, setRefusal] = useState<string | null>(null);
  const keepButton = useRef(false);
  const move = (day: Day) => {
    setRefusal(null);
    setAt(day);
  };
  const turn = (event: MouseEvent, key: 'PageUp' | 'PageDown', year = false) => {
    // Keyboard activation can repeat on the same button. A pointer turn resumes at the day.
    keepButton.current = event.detail === 0;
    move(dateStep(at, key, year)!);
  };
  const [at, setAt] = useState<Day>(begins);
  const input = useRef<HTMLInputElement>(null);
  const holder = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  // The words last read, so that leaving the box after Enter says the same thing no second time.
  const told = useRef<string | null>(null);
  // Used alone it has no answer, so a day told counts as answered, and its news leaves what was typed since
  // (moonglass-383). With `onTyped` whoever holds the field does that itself.
  const saying = useRef(words);
  saying.current = words;
  const sent = useSentText(value ?? '', (day) => saying.current === day);
  // Where whoever holds the field does that, Esc is theirs to keep too.
  useKeptEsc(onTyped ? NOWHERE : input, () => sent.differs(words));
  const tell = (day: Day | null) => {
    if (!onTyped) sent.send(day ?? '')();
    onChange(day);
  };
  // Apply Clear before the next keystroke. A passive effect can overwrite the first edit.
  // A day taken back after a refusal: where the box still says the day sent, it says what was typed for it again, and
  // leaving does not tell that a second time (moonglass-382).
  useLayoutEffect(() => {
    const write = onTyped ? value ?? '' : sent.hear(value ?? '').write;
    if (write === null) return;
    told.current = takenBack?.typed ?? null;
    setWords((now) => (!takenBack ? write : now === takenBack.said ? takenBack.typed : now));
  }, [value, takenBack]);
  // The keyboard on the day chosen, before the next key: at once where the calendar is drawn (a month moved under the
  // keyboard), else as it first opens.
  useLayoutEffect(() => {
    if (!open) return setRefusal(null);
    if (keepButton.current) {
      keepButton.current = false;
      return;
    }
    const now = grid.current?.querySelector<HTMLElement>('[data-at]');
    if (now) now.focus();
    else focusLater(() => grid.current?.querySelector<HTMLElement>('[data-at]'));
  }, [open, at]);
  const read = () => {
    if (words.trim() === (value ?? '').trim() && words.trim() === sent.latest().trim()) return (onSays?.(), onProblem?.(null));
    if (must && !words.trim()) return onProblem?.('Choose a day.');
    if (words === told.current) return;
    told.current = words;
    if (!words.trim()) return (onProblem?.(null), (onTyped ?? tell)(null));
    const got = readDay(time && words.endsWith(time) ? words.slice(0, -time.length) : words, today);
    if ('problem' in got) return onProblem?.(got.problem);
    if (got.day + time === value) onSays?.();
    onProblem?.(null);
    const reason = unavailable?.(got.day);
    if (reason) return onProblem?.(reason);
    const next = got.day + time;
    if (onTyped && next !== value) return onTyped(next);
    told.current = next;
    setWords(next);
    if (!onTyped) tell(next);
  };
  const choose = (day: Day | null) => {
    const reason = day && unavailable?.(day);
    if (reason) return setRefusal(reason);
    const next = day ? day + time : null;
    onProblem?.(null);
    told.current = next ?? '';
    setWords(next ?? '');
    tell(next);
    setOpen(false);
    input.current?.focus();
  };
  const { year, month } = partsOf(at);
  const calendarKey = (event: KeyboardEvent) => {
    if (!open) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      input.current?.focus();
    }
    if (event.key !== 'Tab') return;
    const stops = holder.current!.querySelectorAll<HTMLButtonElement>('.mg-calendar button:not(:disabled):not([tabindex="-1"])');
    const index = Array.from(stops).indexOf(event.target as HTMLButtonElement);
    if (index < 0) return;
    event.preventDefault();
    event.stopPropagation();
    stops[(index + (event.shiftKey ? -1 : 1) + stops.length) % stops.length]?.focus();
  };
  const onGridKey = (event: KeyboardEvent) => {
    event.stopPropagation();
    const step = dateStep(at, event.key, event.shiftKey);
    if (step) return (event.preventDefault(), move(step));
    if (event.key === 'Enter' || event.key === ' ') return (event.preventDefault(), choose(at));
  };
  return (
    <div ref={holder} class="mg-datefield" onKeyDownCapture={calendarKey}>
      <input
        spellcheck={false}
        ref={input}
        id={id}
        class="mg-input"
        value={display ?? words}
        {...(display && tooltip(display))}
        onFocus={(event) => {
          const { value: said, selectionStart, selectionEnd } = event.currentTarget;
          whole.current = !!display && selectionStart === 0 && selectionEnd === said.length;
          edit(true);
        }}
        aria-required={must || undefined}
        placeholder="2026-12-13"
        aria-label={label}
        aria-describedby={rest['aria-describedby']}
        aria-invalid={rest['aria-invalid']}
        onInput={(event) => ((told.current = null), setWords(event.currentTarget.value))}
        onBlur={() => { edit(false); read(); }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') (event.preventDefault(), read());
          if (event.key === 'ArrowDown' && event.altKey) (event.preventDefault(), setAt(begins), setOpen(true));
          // Esc puts back what it said; with nothing to put back it is left to whatever holds the field.
          const back = event.key === 'Escape' ? sent.back(words) : null; if (back !== null) (event.preventDefault(), event.stopPropagation(), (told.current = null), setWords(back), onSays?.(), onProblem?.(null));
        }}
      />
      <button type="button" class="mg-field-button" aria-label={`Choose ${label.toLowerCase()} in a calendar`} aria-haspopup="dialog" aria-expanded={open} onClick={() => (setAt(begins), setOpen(!open))}>
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d="M3 4h10v9H3zM3 7h10M6 2.5v3M10 2.5v3" />
        </svg>
      </button>
      <Popover open={open} anchor={() => holder.current} close={() => setOpen(false)} class="mg-calendar" label={`${label}: a calendar`}>
        <div class="mg-calendar-head">
          <button type="button" aria-label="Previous year" {...tooltip('Previous year', 'Shift+PageUp')} onClick={(event) => turn(event, 'PageUp', true)}>«</button>
          <button type="button" aria-label="The month before" onClick={(event) => turn(event, 'PageUp')}>
            ‹
          </button>
          <span aria-live="polite">
            {MONTHS[month - 1]} {year}
          </span>
          <button type="button" aria-label="The month after" onClick={(event) => turn(event, 'PageDown')}>
            ›
          </button>
          <button type="button" aria-label="Next year" {...tooltip('Next year', 'Shift+PageDown')} onClick={(event) => turn(event, 'PageDown', true)}>»</button>
        </div>
        <div ref={grid} class="mg-calendar-grid" role="grid" aria-label={`${MONTHS[month - 1]} ${year}`} onKeyDown={onGridKey}>
          <div role="row" class="mg-calendar-row">
            {WEEKDAYS.map((one) => (
              <span key={one} role="columnheader" class="mg-calendar-weekday">
                {one}
              </span>
            ))}
          </div>
          {monthGrid(year, month, 1, 6).map((week) => (
            <div key={week[0]} role="row" class="mg-calendar-row">
              {week.map((day) => {
                const reason = unavailable?.(day);
                return (
                  <button
                    key={day}
                    type="button"
                    role="gridcell"
                    class="mg-calendar-day"
                    tabIndex={day === at ? 0 : -1}
                    data-at={day === at || undefined}
                    data-outside={partsOf(day).month !== month || undefined}
                    data-today={day === today || undefined}
                    aria-selected={day === selected}
                    aria-disabled={reason ? true : undefined}
                    {...(reason && tooltip(reason))}
                    aria-current={day === today ? 'date' : undefined}
                    aria-label={day}
                    onClick={() => choose(day)}
                  >
                    {partsOf(day).date}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
        {refusal && <p class="mg-field-problem" role="alert">{refusal}</p>}
        <div class="mg-calendar-foot">
          <button type="button" aria-disabled={why ? true : undefined} {...(why && tooltip(why))} aria-description={why ?? undefined} onClick={() => choose(today)}>Today</button>
          {!must && <button type="button" onClick={() => choose(null)}>Clear</button>}
        </div>
      </Popover>
    </div>
  );
}

/**
 * A colour picked or typed: a swatch and the colour as hex, with a picker below. A colour picked or typed: a swatch
 * and the colour as hex, and a picker below (the swatch, or Alt+↓): a square of saturation and value moved by the
 * pointer or the arrows (Shift a tenth), a hue slider, the swatches offered. With `alpha` (moonglass-100) a
 * transparency strip too, the colour taken and given with it (`#rrggbbaa`, or `rgba()` where it was written so)
 * over a checkerboard where it is see-through; a colour with none stays as it is written. `opened` starts with the
 * picker open. An app's named colours among the `swatches` stand first, by name: one chosen is told by its id to `onNamed`,
 * and `named` is the id the colour is tied to, its name shown after it, until it is changed by hand (decision 0236).
 * @also color picker, swatch, hex, palette
 */
export function ColourField({ value, onChange, label, swatches = [], named, onNamed, alpha = false, opened = false, id, ...rest }: { value: string; onChange: (colour: string) => void; label: string; /** Colours offered, an app's named ones (`NamedColour`) first. */ swatches?: readonly OfferedColour[]; /** The id of the named colour it is tied to; the app lets go of it as `onChange` is told. */ named?: string | null; /** A named colour chosen, told instead of `onChange`. */ onNamed?: (id: string, colour: string) => void; alpha?: boolean; opened?: boolean; id?: string; 'aria-describedby'?: string; 'aria-invalid'?: boolean }) {
  const [open, setOpen] = useState(opened);
  const [words, setWords] = useState(value);
  const holder = useRef<HTMLDivElement>(null);
  const square = useRef<HTMLDivElement>(null);
  const picked = usePicked(value, onChange, alpha);
  // While the box has the keyboard, news of the colour it sent itself leaves the letters as typed (moonglass-383).
  const input = useRef<HTMLInputElement>(null);
  const saying = useRef(words);
  saying.current = words;
  const sent = useSentText(value, (colour) => saying.current === colour);
  useLayoutEffect(() => {
    const { write } = sent.hear(value);
    if (input.current !== document.activeElement) setWords(value);
    else if (write !== null) setWords(write);
  }, [value]);
  useLayoutEffect(() => {
    if (open) focusLater(() => square.current);
  }, [open]);
  const shut = () => (setOpen(false), holder.current?.querySelector<HTMLElement>('.mg-colour-swatch')?.focus());
  useLeft(open, [() => holder.current], () => setOpen(false));
  const tied = tiedTo(swatches, named);
  return (
    <div ref={holder} class="mg-colourfield">
      <button type="button" class="mg-colour-swatch" style={swatchGround(value)} aria-label={`Choose ${label.toLowerCase()}: ${tied ? `${tied.name}, ` : ''}${value}`} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(!open)} />
      <input
        ref={input}
        id={id}
        class="mg-input"
        value={words}
        aria-label={label}
        aria-describedby={rest['aria-describedby']}
        aria-invalid={rest['aria-invalid']}
        spellcheck={false}
        onInput={(event) => {
          setWords(event.currentTarget.value);
          const now = readColourAlpha(event.currentTarget.value);
          if (!now) return;
          const colour = alpha ? colourWritten(now.rgb, now.a, now.written) : hexOf(now.rgb);
          sent.send(colour)();
          onChange(colour);
        }}
        onBlur={() => setWords(value)}
        aria-description={tied?.name}
        onKeyDown={(event) => event.key === 'ArrowDown' && event.altKey && (event.preventDefault(), setOpen(true))}
      />
      {tied && (
        <span class="mg-colourfield-tie" aria-hidden="true" {...tooltip(tied.name)}>
          {tied.name}
        </span>
      )}
      <Popover open={open} anchor={() => holder.current} close={() => setOpen(false)} class="mg-colourpicker" label={`${label}: a picker`}>
        <ColourPicker picked={picked} value={value} alpha={alpha} swatches={swatches} named={tied?.id} square={square} onSwatch={(one) => (onChange(one), setOpen(false))} onNamed={onNamed && ((one, colour) => (onNamed(one, colour), shut()))} onLeave={shut} />
      </Popover>
    </div>
  );
}
