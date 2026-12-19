// A tone on its own and a choice of the nine (gap 128), as Mythwright's card types draw them: `ToneMark`, a ring with a
// dot in it in a tone's colour, 16 px, as a code host marks an issue's type; `ToneChoice`, the nine tones as round
// swatches 22 px wide and 6 px apart, the one chosen ringed in the text's ink, a radio group the arrows go along.
//
//   <ToneMark tone={type.tone} />
//   <ToneChoice value={tone} onChange={setTone} label="Colour" />

import { focusLater } from '../core/keyboard.ts';
import { useRef } from 'preact/hooks';
import { tintCalled } from '../core/iconpick.ts';
import { TONE_NAMES, toneOf, toneStep } from '../core/tone.ts';
import { tooltip } from '../core/tooltip.ts';

export interface ToneMarkProps {
  /** A tone, 0 to 8, or a name it comes to (`tagTone`). */
  tone: number | string;
  /** Its size in pixels: 16 by default. */
  size?: number;
  /** What it says to a screen reader; nothing where the words beside it say it. */
  label?: string;
}

/**
 * A tone's mark alone: a ring with a dot in it, in the tone's colour.
 * @also status dot, coloured label
 */
export function ToneMark({ tone, size = 16, label }: ToneMarkProps) {
  return (
    <span class="mg-tone-mark" data-tone={toneOf(tone)} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : 'true'}>
      <svg width={size} height={size} viewBox="0 0 16 16">
        <circle cx="8" cy="8" r="6.25" fill="none" stroke="currentColor" stroke-width="1.5" />
        <circle cx="8" cy="8" r="2" fill="currentColor" />
      </svg>
    </span>
  );
}

export interface ToneChoiceProps {
  /** The tone chosen, 0 to 8. */
  value: number;
  onChange: (tone: number) => void;
  /** What the choice is called, said to a screen reader. */
  label?: string;
  /** Each tone's name, in their order; the kit's nine by default. */
  names?: readonly string[];
}

/** A choice of the nine tones as round swatches: a press or the arrows choose, the one chosen the group's one stop of Tab. */
export function ToneChoice({ value, onChange, label = 'Colour', names = TONE_NAMES }: ToneChoiceProps) {
  const group = useRef<HTMLSpanElement>(null);
  const choose = (tone: number) => {
    onChange(tone);
    focusLater(() => group.current?.querySelector<HTMLElement>(`[data-tone="${tone}"]`));
  };
  return (
    <span
      ref={group}
      class="mg-tone-choice"
      role="radiogroup"
      aria-label={label}
      onKeyDown={(event) => {
        const next = toneStep(value, event.key, names.length);
        if (next === null) return;
        event.preventDefault();
        choose(next);
      }}
    >
      {names.map((name, tone) => (
        <button
          key={name}
          type="button"
          role="radio"
          class="mg-tone-swatch"
          data-tone={tone}
          aria-checked={tone === value}
          aria-label={tintCalled(name)}
          tabIndex={tone === value ? 0 : -1}
          {...tooltip(tintCalled(name))}
          onClick={() => choose(tone)}
        />
      ))}
    </span>
  );
}
