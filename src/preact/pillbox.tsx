// A box of pills put in order (gap 119, decision 0114), as Mythwright's client draws a board's columns (its `select.tsx`
// with `many makes ordered`, `style.css`'s `.select` and `.tag`): what is chosen sits in the box as tags in their order,
// each with its ×, and a word typed after them. While the box has the keyboard the options lie under it: a press chooses
// one or lets it go, typing narrows them, and a word that is none of them is offered to be made. Where the order
// matters, an option is dragged by its grip, or moved with Alt and an arrow, and what is chosen follows. ↑ ↓ mark an
// option, Enter chooses it (or, with nothing marked or typed, is the form's), Backspace in an empty box lets the last
// go, Esc closes the options. Every change is the app's: a sentence refusing it is said under the box.
//
//   <PillBox label="Columns" chosen={columns} makes ordered hint="Left to right. Type to add one; drag one by its grip."
//     onChange={(next) => setColumns(next)} />

import { useEffect, useRef, useState } from 'preact/hooks';
import { useSentText } from './savedtext.ts';
import type { Pills } from '../core/pillbox.ts';
import type { TypedWords } from '../core/field.ts';
import { pillAdded, pillMaking, pillMoved, pillsBegun, pillsChosen, pillsMatching, pillsOffered, pillsTyped, pillToggled } from '../core/pillbox.ts';
import { reorderKey } from '../core/drag.ts';
import { keptInSight } from '../core/outline.ts';
import { sightOf } from './sight.ts';
import { offerStep } from '../core/offers.ts';
import { tagTone } from '../core/tone.ts';
import { tooltip } from '../core/tooltip.ts';
import { Popover, useTyped } from './fields.tsx';
import { useLitSeen } from './litseen.ts';
import { OnBody } from './onbody.tsx';

/** What a change is answered with: a sentence refusing it, or nothing. */
type Answer = string | null | void;

export interface PillBoxProps {
  /** What is chosen, said to a screen reader as the box's name. */
  label: string;
  /** What is chosen, in its order. */
  chosen: readonly string[];
  /** What else there is to choose from. */
  options?: readonly string[];
  /** More may be made by typing them. */
  makes?: boolean;
  /** Their order matters, and can be changed by a grip or Alt and an arrow. */
  ordered?: boolean;
  /** Words over the box, as a field's label is drawn ("Left to right. Type to add one…"). */
  hint?: string;
  /** Faint words under it. */
  note?: string;
  /** What the box says while nothing is chosen. */
  placeholder?: string;
  /** Has the keyboard as it is first drawn, its options open. */
  focused?: boolean;
  /** What is chosen now, in order: the app keeps it, or answers with a sentence why not. */
  onChange: (chosen: string[]) => Answer | Promise<Answer>;
  /**
   * Told what stands typed and is not chosen yet, null where nothing does (moonglass-230): with it the words stay as the box is left, for
   * the app's Apply to add (`add`) or ask about. Without it they go as the box is left, as ever.
   */
  onTyped?: (typed: TypedWords | null) => void;
}

let made = 0;

function Tag({ word, onRemove }: { word: string; onRemove?: () => void }) {
  return (
    <span class="mg-pillbox-tag" data-tone={tagTone(word)}>
      <span class="mg-pillbox-words">{word}</span>
      {onRemove && (
        // A press keeps the keyboard in the box, which would close its options as it left.
        <button type="button" class="mg-pillbox-x" aria-label={`Remove ${word}`} tabIndex={-1} onMouseDown={(event) => event.preventDefault()} onClick={onRemove}>
          ×
        </button>
      )}
    </span>
  );
}

/**
 * Several things chosen in a box as tags and put in order, others found or made by typing. Where one box stands for one
 * thing after another, give it a `key` of the thing, so that nothing chosen or typed is carried over (moonglass-384).
 * @also reorder, put in order by dragging, columns chosen, multi select, ranking
 */
export function PillBox({ label, chosen, options = [], makes = false, ordered = false, hint, note, placeholder, focused = false, onChange, onTyped }: PillBoxProps) {
  const id = useRef(`mg-pillbox-${++made}`).current;
  const [pills, setPills] = useState<Pills>(() => pillsBegun(chosen, options));
  const [typed, setTyped] = useState('');
  const [open, setOpen] = useState(false);
  const [marked, setMarked] = useState(0);
  // Whether the mark was moved since the options opened: until it is, Enter with nothing typed is the form's.
  const [aimed, setAimed] = useState(false);
  // Whether one was pointed at or just chosen: with that, a move or a word typed one is lit, and none before (moonglass-208).
  const [pointed, setPointed] = useState(false);
  const [dragged, setDragged] = useState<number | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [wide, setWide] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  // The marked option stays in sight as the keys move it (moonglass-395).
  const seen = useLitSeen<HTMLDivElement>(open, '.is-marked');
  const list = seen.list;

  useEffect(() => {
    if (focused) input.current?.focus();
  }, []);
  // What was chosen last and not refused stays until the app says something else, so that a next choice made before the
  // first has come back is made from it (moonglass-383).
  const latest = useRef(pills);
  latest.current = pills;
  const holds = JSON.stringify(chosen);
  const sent = useSentText(holds, (value) => JSON.stringify(pillsChosen(latest.current)) === value, true);
  /** These shown as chosen: their order first, the rest kept after it. */
  const showing = (now: Pills, value: string) => (JSON.stringify(pillsChosen(now)) === value ? now : pillsBegun(JSON.parse(value), now.options));
  // What the app offers may change while it is open; what it says is chosen, when it says another.
  const offered = options.join('\u0000');
  const was = useRef({ offered, holds });
  useEffect(() => {
    const before = was.current;
    was.current = { offered, holds };
    const write = before.holds === holds ? null : sent.hear(holds).write;
    setPills((now) => {
      const kept = write === null ? now : showing(now, write);
      return before.offered === offered ? kept : pillsOffered(kept, options);
    });
  }, [offered, holds]);

  /** Asks the app: null where it keeps the change, or its sentence, what was chosen back as it was. */
  const change = async (next: Pills): Promise<string | null> => {
    const before = latest.current;
    const answered = sent.send(JSON.stringify(pillsChosen(next)));
    latest.current = next;
    setPills(next);
    setSaid(null);
    const answer = await onChange(pillsChosen(next));
    const refused = typeof answer === 'string' && answer ? answer : null;
    const done = answered(refused !== null);
    const to = done.write ?? (refused && done.newest ? sent.latest() : null);
    if (to !== null) setPills((now) => showing(JSON.stringify(pillsChosen(before)) === to ? before : now, to));
    if (refused) setSaid(refused);
    return refused;
  };
  useTyped(typed, onTyped, async () => {
    const next = pillsTyped(pills, typed, makes);
    const refused = !next ? `Nothing here is called “${typed.trim()}”.` : next === pills ? null : await change(next);
    if (!next) setSaid(refused);
    if (!refused) (setTyped(''), setMarked(0));
    return { tags: pillsChosen(refused || !next ? pills : next), refused };
  });
  const shown = pillsMatching(pills, typed);
  const making = makes ? pillMaking(pills, typed) : null;
  const rows = shown.length + (making ? 1 : 0);
  const at = Math.min(marked, Math.max(rows - 1, 0));
  const lit = aimed || pointed || typed.trim() !== '';
  // The order is changed among all of them, so not while only some are shown.
  const sortable = ordered && typed.trim() === '';
  const show = () => {
    setWide(box.current?.offsetWidth ?? 0);
    setOpen(true);
  };
  const choose = (word: string) => {
    void change(pillToggled(pills, word));
    setPointed(true);
    setTyped('');
  };
  const make = () => {
    // Refused, the words are back to be put right, unless others were typed meanwhile.
    void change(pillAdded(pills, typed)).then((refused) => refused && setTyped((now) => now || typed));
    setPointed(true);
    setTyped('');
    setMarked(pills.options.length);
  };
  const shift = (from: number, to: number) => {
    if (to < 0 || to >= pills.options.length) return;
    void change(pillMoved(pills, from, to));
    setMarked(to);
  };

  // An option dragged by its grip goes where the pointer is among the rows, the order asked for once it is let go.
  const drag = (event: PointerEvent, from: number) => {
    const grip = event.currentTarget as HTMLElement;
    const rowsOf = list.current;
    if (!rowsOf) return;
    event.preventDefault();
    grip.setPointerCapture(event.pointerId);
    const begun = pills;
    let now = pills;
    let current = from;
    setDragged(from);
    let y = event.clientY;
    const follow = () => {
      const row = rowsOf.querySelector<HTMLElement>('.mg-pillbox-option');
      const height = row?.getBoundingClientRect().height || 1;
      const to = Math.max(0, Math.min(now.options.length - 1, Math.floor((keptInSight(y, sightOf(rowsOf)) - rowsOf.getBoundingClientRect().top + rowsOf.scrollTop) / height)));
      if (to === current) return;
      now = pillMoved(now, current, to);
      current = to;
      setPills(now);
      setDragged(to);
      setMarked(to);
    };
    const onMove = (moved: PointerEvent) => {
      y = moved.clientY;
      follow();
    };
    const onUp = (ended: PointerEvent) => {
      if (ended.type === 'pointerup') onMove(ended);
      window.removeEventListener('scroll', follow, true);
      grip.removeEventListener('pointermove', onMove);
      grip.removeEventListener('pointerup', onUp);
      grip.removeEventListener('pointercancel', onUp);
      setDragged(null);
      if (now !== begun) {
        latest.current = begun;
        void change(now);
      }
    };
    window.addEventListener('scroll', follow, true);
    grip.addEventListener('pointermove', onMove);
    grip.addEventListener('pointerup', onUp);
    grip.addEventListener('pointercancel', onUp);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && open) {
      // The dialog it is in closes on Esc too: this one is for the options.
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      setAimed(false);
      setPointed(false);
      return;
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) return show();
      setAimed(true);
      seen.keys();
      const to = event.altKey && sortable && at < shown.length ? reorderKey(at, pills.options.length, event.key) : null;
      if (event.altKey && sortable) return void (to !== null && shift(at, to));
      if (rows > 0) setMarked(offerStep(rows, lit ? at : -1, event.key === 'ArrowDown' ? 1 : -1));
      return;
    }
    if (event.key === 'Enter' && open && (typed.trim() !== '' || aimed)) {
      if (rows === 0) return;
      event.preventDefault();
      if (at < shown.length) choose(shown[at]!);
      else make();
      return;
    }
    if (event.key === 'Backspace' && typed === '') {
      const last = pillsChosen(pills).at(-1);
      if (last !== undefined) void change(pillToggled(pills, last));
    }
  };

  const now = pillsChosen(pills);
  return (
    <div class="mg-pillbox-field">
      {hint && <span class="mg-pillbox-hint">{hint}</span>}
      <div
        ref={box}
        class="mg-pillbox"
        data-open={open || undefined}
        onMouseDown={(event) => event.target === event.currentTarget && (event.preventDefault(), input.current?.focus())}
      >
        {now.map((word) => (
          <Tag key={word} word={word} onRemove={() => void change(pillToggled(pills, word))} />
        ))}
        <input
          ref={input}
          class="mg-pillbox-input"
          role="combobox"
          aria-label={label}
          aria-expanded={open}
          aria-controls={`${id}-options`}
          aria-activedescendant={open && aimed && rows > 0 ? `${id}-${at}` : undefined}
          aria-describedby={said ? `${id}-said` : undefined}
          value={typed}
          placeholder={now.length === 0 ? (placeholder ?? (makes ? 'Choose, or type to add' : 'Choose')) : ''}
          spellcheck={false}
          autocomplete="off"
          onFocus={show}
          onBlur={() => (setOpen(false), onTyped || setTyped(''), setAimed(false), setPointed(false))}
          onInput={(event) => (setTyped(event.currentTarget.value), setSaid(null), setMarked(0), seen.keys(), open || show())}
          onKeyDown={onKeyDown}
        />
      </div>
      {said && (
        <p id={`${id}-said`} class="mg-pillbox-said" role="alert">
          {said}
        </p>
      )}
      {note && <span class="mg-pillbox-note">{note}</span>}
      <OnBody>
        <Popover open={open} anchor={() => box.current} close={() => setOpen(false)} label={`${label}: options`} role="presentation" class="mg-pillbox-pop">
          <div class="mg-pillbox-menu" style={{ width: `${Math.max(0, wide - 2)}px` }}>
            <div class="mg-pillbox-menuhint">{makes ? 'Select an option or create one' : 'Select an option'}</div>
            <div ref={list} id={`${id}-options`} role="listbox" aria-label={`${label}: options`} aria-multiselectable="true">
              {shown.map((word, index) => (
                <div
                  key={word}
                  id={`${id}-${index}`}
                  class={`mg-pillbox-option${lit && index === at ? ' is-marked' : ''}${index === dragged ? ' is-dragged' : ''}`}
                  role="option"
                  aria-label={word}
                  aria-selected={now.includes(word)}
                  onMouseDown={(event) => event.preventDefault()}
                  onMouseMove={() => dragged === null && (setMarked(index), setPointed(true))}
                  onClick={() => choose(word)}
                >
                  {ordered && (
                    <span
                      class={`mg-pillbox-grip${sortable ? '' : ' is-still'}`}
                      aria-hidden="true"
                      {...tooltip('Drag to put it somewhere else in the order; or Alt and an arrow')}
                      onPointerDown={(event) => sortable && drag(event, index)}
                      onClick={(event) => event.stopPropagation()}
                    >
                      ⠿
                    </span>
                  )}
                  <Tag word={word} />
                  {now.includes(word) && <span class="mg-pillbox-check">✓</span>}
                </div>
              ))}
              {making && (
                <div
                  id={`${id}-${shown.length}`}
                  class={`mg-pillbox-option${lit && at === shown.length ? ' is-marked' : ''}`}
                  role="option"
                  aria-selected="false"
                  onMouseDown={(event) => event.preventDefault()}
                  onMouseMove={() => (setMarked(shown.length), setPointed(true))}
                  onClick={make}
                >
                  <span class="mg-pillbox-create">Create</span>
                  <Tag word={making} />
                </div>
              )}
              {rows === 0 && <div class="mg-pillbox-none">Nothing matches.</div>}
            </div>
          </div>
        </Popover>
      </OnBody>
    </div>
  );
}
