// A number in a box, held to its limits (moonglass-165): typed, or stepped by the arrows, the wheel's keys or its − and +,
// which go on while they are held. What is typed is taken by Enter or as the box is left; one past the limits is not taken, the
// box says why and keeps what was written, and the app has the number it had.
//
//   <Field label="Threads" problem={wrong}><NumberBox value={threads} onChange={setThreads} onProblem={setWrong} min={1} max={64} /></Field>

import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { useKeptEsc, useSentText } from './savedtext.ts';
import type { NumberLimits } from '../core/numberbox.ts';
import { numberRead, numberStep } from '../core/numberbox.ts';

/** How long a button is held before it goes on by itself, and how often it does. */
const HOLD_MS = 400;
const AGAIN_MS = 70;

export interface NumberBoxProps extends NumberLimits {
  /** The number; null for none, where the box may be left empty. */
  value: number | null;
  onChange: (value: number) => void;
  /** Told the box was emptied; with none, an empty box goes back to the number it had. */
  onEmpty?: () => void;
  /** What is wrong with what is written, in a sentence, or null: for `Field`'s `problem`. */
  onProblem?: (problem: string | null) => void;
  /** What it is counted in, said after it (`steps`, `°C`). */
  unit?: string;
  /** Its − and + (drawn where nothing is said). */
  buttons?: boolean;
  label?: string;
  id?: string;
  disabled?: boolean;
  'aria-describedby'?: string;
  'aria-invalid'?: boolean;
}

/**
 * A number in a box held to its limits: typed, or a step up and down by the arrows or its − and +. Used for one thing
 * after another in one place, it takes a `key` of the thing.
 * @also number field, number box with limits, stepper, spin box, how many, quantity, amount, set a temperature, least and most
 * @not a slider: that is `ImmediateView`'s.
 */
export function NumberBox({ value, onChange, onEmpty, onProblem, min, max, step, unit, buttons = true, label, id, disabled, ...rest }: NumberBoxProps) {
  const limits = { min, max, step };
  const written = value === null ? '' : String(value);
  const [words, setWords] = useState(written);
  const [problem, setProblem] = useState<string | null>(null);
  const now = useRef({ value, onChange });
  now.current = { value, onChange };
  const tell = (why: string | null) => {
    setProblem(why);
    onProblem?.(why);
  };
  // It has no answer, so a number told counts as answered (moonglass-383).
  const saying = useRef(words);
  saying.current = words;
  const sent = useSentText(written, (number) => saying.current === number);
  const input = useRef<HTMLInputElement>(null);
  useKeptEsc(input, () => sent.differs(words));
  const give = (number: number) => {
    sent.send(String(number))();
    now.current.onChange(number);
  };
  // The app's number is written whenever it is another, over what was wrong; news of the box's own leaves what was typed
  // since.
  useLayoutEffect(() => {
    const { write } = sent.hear(written);
    if (write === null) return;
    setWords(write);
    if (problem) tell(null);
  }, [written]);

  const take = () => {
    const read = numberRead(words, limits, unit);
    if ('problem' in read) return tell(read.problem);
    tell(null);
    if (read.value === null) {
      if (!sent.latest()) return;
      if (!onEmpty) return setWords(sent.latest());
      sent.send('')();
      return onEmpty();
    }
    setWords(String(read.value));
    if (read.value !== value || String(read.value) !== sent.latest()) give(read.value);
  };
  const by = (way: 1 | -1, far = false) => {
    const read = numberRead(words, limits, unit);
    // From what is written where it is a number, else from the one the app has.
    const from = 'value' in read ? read.value : now.current.value;
    const to = numberStep(from, way, far, limits);
    tell(null);
    setWords(String(to));
    if (to !== now.current.value || String(to) !== sent.latest()) {
      now.current.value = to;
      give(to);
    }
  };
  const going = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stop = () => {
    if (going.current) clearTimeout(going.current);
    going.current = null;
  };
  useEffect(() => stop, []);
  // Held, it goes on from what it came to, read anew each time.
  const step1 = useRef(by);
  step1.current = by;
  const hold = (way: 1 | -1, far: boolean) => {
    step1.current(way, far);
    const again = () => {
      step1.current(way, far);
      going.current = setTimeout(again, AGAIN_MS);
    };
    going.current = setTimeout(again, HOLD_MS);
  };
  const ended = (way: 1 | -1) => value !== null && (way > 0 ? max !== undefined && value >= max : min !== undefined && value <= min);
  const button = (way: 1 | -1) => (
    <button
      type="button"
      class="mg-numberbox-step"
      tabIndex={-1}
      aria-hidden="true"
      disabled={disabled || ended(way)}
      onPointerDown={(event) => event.button === 0 && (event.preventDefault(), hold(way, event.shiftKey))}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
    >
      {way > 0 ? '+' : '−'}
    </button>
  );
  return (
    <span class="mg-numberbox" data-problem={problem ? '' : undefined} data-disabled={disabled || undefined}>
      {buttons && button(-1)}
      <input
        ref={input}
        spellcheck={false}
        id={id}
        class="mg-input mg-numberbox-input"
        role="spinbutton"
        inputMode="decimal"
        autoComplete="off"
        value={words}
        disabled={disabled}
        aria-label={label}
        aria-valuenow={value ?? undefined}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuetext={value !== null && unit ? `${value} ${unit}` : undefined}
        {...rest}
        aria-invalid={problem || rest['aria-invalid'] ? true : undefined}
        onInput={(event) => setWords(event.currentTarget.value)}
        onBlur={take}
        onKeyDown={(event) => {
          const back = event.key === 'Escape' ? sent.back(words) : null;
          if (event.key === 'ArrowUp' || event.key === 'ArrowDown') by(event.key === 'ArrowUp' ? 1 : -1, event.shiftKey);
          else if (event.key === 'PageUp' || event.key === 'PageDown') by(event.key === 'PageUp' ? 1 : -1, true);
          else if (event.key === 'Enter') take();
          else if (back !== null) {
            setWords(back);
            tell(null);
          } else return;
          // Enter sends a form still; Esc closes nothing while it puts a number back.
          if (event.key !== 'Enter') (event.preventDefault(), event.stopPropagation());
        }}
      />
      {unit && (
        <span class="mg-numberbox-unit" aria-hidden="true">
          {unit}
        </span>
      )}
      {buttons && button(1)}
    </span>
  );
}
