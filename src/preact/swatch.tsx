// A colour swatch (moonglass-103, decision 0159): the one part every swatch in the kit and its templates is drawn
// with, so a colour shown is a colour that can be changed where it is. A single press is the app's (choosing which of
// a pair is the one in use); a double press, or Enter or Space with the keys on it, opens the colour field's picker
// beside it, the colour changing as it moves, Enter or a press outside keeping it, Esc putting back what it was.
// `pressOpens` is a swatch whose single press opens it too, where a press has no other job (a bar's colours, decision
// 0161); one given words is drawn as a small square of its colour with them after it, the whole of it pressed.
// `picker={false}` is a swatch that only shows. `SwatchPair` is two overlapping, as an image editor's brush and
// background colours, with a swap and a reset of the app's beside them.

import { focusLater } from '../core/keyboard.ts';
import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { colourWritten, hexOf, readColourAlpha } from '../core/field.ts';
import type { OfferedColour } from '../core/namedcolours.ts';
import { tiedTo } from '../core/namedcolours.ts';
import { ColourPicker, swatchGround, usePicked } from './colourpicker.tsx';
import { Popover, useLeft } from './fields.tsx';
import { useSentText } from './savedtext.ts';
import { tooltip } from '../core/tooltip.ts';

export interface SwatchProps {
  /** The colour, as the app holds it (any colour CSS reads; hex or `rgb()` to be changed). */
  value: string;
  /** The colour as it changes, live, in the form it was written in; and the one it was, given back on Esc. */
  onChange?: (colour: string) => void;
  /**
   * Told once as its picker closes, however it is closed: the colour it was left at, and the one it opened with (the same
   * after Esc). For an app that shows a colour as it moves and keeps it as one change. Not told where the last thing told was
   * a name (`onNamed`), which is a choice already made: an app that kept the bare colour now would let go of it again. A
   * colour moved by hand after that is told as ever.
   */
  onClosed?: (colour: string, before: string) => void;
  /**
   * A named colour chosen among `swatches`, by its id, told instead of `onChange`; and the one it was tied to as its picker
   * opened, given back on Esc. Without it a named one is told as `onChange`, its colour alone.
   */
  onNamed?: (id: string, colour: string) => void;
  /** The id of the named colour it is tied to: its name is said with the colour, and it is marked in the picker. The app lets go of it as `onChange` is told. */
  named?: string | null;
  /** What the colour is, said to the reader and over the picker. */
  label: string;
  /** A single press: the app's (a pair's choice of the one in use). */
  onPress?: () => void;
  /** Whether a double press, Enter or Space opens the picker; false for a swatch that only shows. */
  picker?: boolean;
  /** Whether the colour may be see-through (the picker's transparency strip). */
  alpha?: boolean;
  /** Colours offered under the picker, an app's named ones (`NamedColour`) first. */
  swatches?: readonly OfferedColour[];
  /** Marked as the one in use (a pair's). */
  chosen?: boolean;
  /** Whether a single press opens the picker too, where the app gives a press no other job (`onPress` is then not called). */
  pressOpens?: boolean;
  /** Words drawn after a small square of the colour, inside the swatch (a bar's colour and its name). */
  children?: ComponentChildren;
  /** Its side in pixels (its square's, where it has words); 20 where none is said. */
  size?: number;
  class?: string;
  /** The app's own marks on the swatch (`data-name`, `data-set`). */
  [data: `data-${string}`]: string | undefined;
}

/**
 * A colour shown as a swatch, its picker opened beside it. A swatch: its colour over a checkerboard where it is
 * see-through, its picker beside it by a double press or the keys.
 * @also color, palette
 */
export function Swatch({ value, onChange, onClosed, onNamed, named, label, onPress, picker = true, alpha = false, swatches, chosen, pressOpens = false, children, size, class: own, ...marks }: SwatchProps) {
  const [open, setOpen] = useState(false);
  const [words, setWords] = useState(value);
  const button = useRef<HTMLButtonElement>(null);
  const square = useRef<HTMLDivElement>(null);
  const tied = tiedTo(swatches, named);
  /** What the picker opened with: the colour, and the named one it was tied to. */
  const before = useRef<{ value: string; tie: string | null }>({ value, tie: null });
  // The colour told last while the picker is open, and null while it is not: what `onClosed` is told, once. A picker
  // still fading away changes nothing any more.
  const left = useRef<string | null>(null);
  /** How it was told: as a colour, as a named one, or nothing yet. */
  const told = useRef<'colour' | 'named' | null>(null);
  const change = (colour: string) => {
    if (left.current === null) return;
    left.current = colour;
    told.current = 'colour';
    onChange?.(colour);
  };
  const choose = (id: string, colour: string) => {
    if (left.current === null) return;
    left.current = colour;
    told.current = 'named';
    onNamed?.(id, colour);
  };
  const closed = () => {
    const colour = left.current;
    left.current = null;
    if (colour !== null && told.current !== 'named') onClosed?.(colour, before.current.value);
  };
  // Taken off the page with its picker open, it has closed too.
  const closing = useRef(closed);
  closing.current = closed;
  useLayoutEffect(() => () => closing.current(), []);
  const picked = usePicked(value, change, alpha);
  const opens = picker && Boolean(onChange);
  // While its written colour has the keyboard, news of what it sent itself leaves the letters (moonglass-383).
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
  const worded = children !== undefined && children !== null && children !== false;
  const says = `${label}: ${tied ? `${tied.name}, ` : ''}${value}`;
  const sized = size ? { width: `${size}px`, height: `${size}px` } : {};
  const begin = () => {
    if (!opens || open) return;
    before.current = { value, tie: onNamed && tied ? tied.id : null };
    left.current = value;
    told.current = null;
    sent.forget();
    setWords(value);
    setOpen(true);
  };
  const shut = () => {
    setOpen(false);
    closed();
  };
  const end = (keep: boolean) => {
    if (left.current === null) return;
    // Esc puts back what it opened with, where anything was told since: asked of what was told last as well as of the
    // value, which an app that draws a frame later still gives as it was.
    if (!keep && told.current) {
      const was = before.current;
      const tie = tiedTo(swatches, was.tie);
      if (tie) choose(tie.id, tie.value);
      else if (told.current === 'named' || was.value !== value || was.value !== left.current) change(was.value);
    }
    shut();
    focusLater(() => button.current);
  };
  // Left by the keyboard, it closes with the colour kept, and the keyboard stays where it went (moonglass-395).
  const picking = useRef<HTMLDivElement>(null);
  useLeft(open, [() => button.current, () => picking.current?.parentElement], shut);
  return (
    <>
      <button
        ref={button}
        type="button"
        class={`mg-swatch${worded ? ' mg-swatch-named' : ''}${own ? ` ${own}` : ''}`}
        style={worded ? undefined : { ...swatchGround(value), ...sized }}
        aria-label={says}
        aria-pressed={chosen}
        aria-haspopup={opens ? 'dialog' : undefined}
        aria-expanded={opens ? open : undefined}
        data-swatch=""
        {...marks}
        // Open, a press on it closes the picker, whose own rule it is (decision 0174).
        onClick={() => (open ? undefined : pressOpens && opens ? begin() : onPress?.())}
        onDblClick={pressOpens ? undefined : begin}
        onKeyUp={(event) => opens && event.key === ' ' && event.preventDefault()}
        onKeyDown={(event) => {
          // The keys back on the swatch with its picker open (a second press put them there): Esc still puts it back.
          if (open && event.key === 'Escape') return (event.preventDefault(), event.stopPropagation(), end(false));
          if (!opens || (event.key !== 'Enter' && event.key !== ' ')) return;
          event.preventDefault();
          event.stopPropagation();
          if (open) end(true);
          else begin();
        }}
        {...tooltip(opens ? `${says}. ${pressOpens ? 'Press' : 'Double press'}, Enter or Space to change it` : says)}
      >
        {worded && (
          <>
            <span class="mg-swatch-chip" style={{ ...swatchGround(value), ...sized }} />
            {children}
          </>
        )}
      </button>
      {opens && (
        <Popover open={open} anchor={() => button.current} close={() => end(true)} class="mg-colourpicker mg-swatch-picker" label={`${label}: a picker`}>
          <div
            ref={picking}
            class="mg-swatch-picked"
            onKeyDown={(event) => {
              if (event.key !== 'Escape' || event.defaultPrevented) return;
              event.preventDefault();
              event.stopPropagation();
              end(false);
            }}
          >
            <div class="mg-swatch-head">
              <span class="mg-swatch-name">{label}</span>
              <input
                ref={input}
                class="mg-input"
                value={words}
                aria-label={`${label}, as written`}
                spellcheck={false}
                onInput={(event) => {
                  setWords(event.currentTarget.value);
                  const now = readColourAlpha(event.currentTarget.value);
                  if (!now) return;
                  const colour = alpha ? colourWritten(now.rgb, now.a, now.written) : hexOf(now.rgb);
                  sent.send(colour)();
                  change(colour);
                }}
                onBlur={() => setWords(value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') (event.preventDefault(), end(true));
                  // The picker's first stop: Shift+Tab leaves it for the square, which `useLeft` counts as inside.
                  if (event.key === 'Tab' && event.shiftKey) shut();
                }}
              />
            </div>
            <ColourPicker picked={picked} value={value} alpha={alpha} swatches={swatches} named={tied?.id} square={square} onSwatch={change} onNamed={onNamed && choose} onLeave={(key) => end(key === 'Enter')} />
          </div>
        </Popover>
      )}
    </>
  );
}

export interface SwatchPairProps {
  front: string;
  back: string;
  onChange: (which: 'front' | 'back', colour: string) => void;
  labels?: { front: string; back: string };
  /** Which is in use, marked; a single press on one is `onChoose`. */
  chosen?: 'front' | 'back';
  onChoose?: (which: 'front' | 'back') => void;
  /** The app's swap and reset, drawn as small buttons beside the pair where given, with what says their keys. */
  onSwap?: () => void;
  onReset?: () => void;
  swapSaid?: string;
  resetSaid?: string;
  alpha?: boolean;
  swatches?: readonly OfferedColour[];
  /** The ids of the named colours the two are tied to, and one chosen for either, as a `Swatch` has them. */
  named?: { front?: string | null; back?: string | null };
  onNamed?: (which: 'front' | 'back', id: string, colour: string) => void;
}

/** Two swatches overlapping, the front over the back, each a `Swatch`; a swap and a reset of the app's beside them. */
export function SwatchPair({ front, back, onChange, labels = { front: 'Front colour', back: 'Back colour' }, chosen, onChoose, onSwap, onReset, swapSaid = 'Swap the colours', resetSaid = 'Put back the colours', alpha, swatches, named, onNamed }: SwatchPairProps) {
  return (
    <div class="mg-swatchpair" role="group" aria-label={`${labels.front} and ${labels.back.toLowerCase()}`}>
      <Swatch class="mg-swatchpair-back" value={back} label={labels.back} onChange={(one) => onChange('back', one)} named={named?.back} onNamed={onNamed && ((id, one) => onNamed('back', id, one))} onPress={onChoose && (() => onChoose('back'))} chosen={chosen ? chosen === 'back' : undefined} alpha={alpha} swatches={swatches} size={24} />
      <Swatch class="mg-swatchpair-front" value={front} label={labels.front} onChange={(one) => onChange('front', one)} named={named?.front} onNamed={onNamed && ((id, one) => onNamed('front', id, one))} onPress={onChoose && (() => onChoose('front'))} chosen={chosen ? chosen === 'front' : undefined} alpha={alpha} swatches={swatches} size={24} />
      {onSwap && (
        <button type="button" class="mg-swatchpair-swap" aria-label={swapSaid} onClick={onSwap} {...tooltip(swapSaid)}>
          <svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true">
            <path d="M2 3.5h5a2 2 0 0 1 2 2v5M7 8.5l2 2 2-2M3 1.5 1 3.5l2 2" fill="none" stroke="currentColor" stroke-width="1.2" />
          </svg>
        </button>
      )}
      {onReset && (
        <button type="button" class="mg-swatchpair-reset" aria-label={resetSaid} onClick={onReset} {...tooltip(resetSaid)}>
          <span />
          <span />
        </button>
      )}
    </div>
  );
}
