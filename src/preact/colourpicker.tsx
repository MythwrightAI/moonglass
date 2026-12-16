// What picks a colour, inside a colour field's popover and a swatch's (decisions 0028 and 0159): a square of saturation
// and value moved by the pointer or the arrows (Shift a tenth), a hue strip, a transparency strip over a checkerboard
// where the colour may be see-through (moonglass-100), and the swatches offered. The colour is held as hue, saturation
// and value with its transparency, so a hue is kept where the colour has none (a grey), and given back in the form it
// was written in: hex, `#rrggbbaa` where it is see-through, or `rgb()` and `rgba()`.

import type { Ref } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { Hsv } from '../core/field.ts';
import { alphaKept, colourStep, colourWritten, hexOf, hsvOf, readColourAlpha, rgbOf } from '../core/field.ts';

/** The checkerboard drawn under a colour that is see-through, 8 px squares in two greys. */
export const CHECKER = 'repeating-conic-gradient(#cfcfcf 0% 25%, #f5f5f5 0% 50%) 0 0 / 8px 8px';

/** A swatch's ground for a colour: the colour alone where it is solid, laid over the checkerboard where it is not. */
export function swatchGround(value: string): Record<string, string> {
  const seen = readColourAlpha(value);
  if (!seen || seen.a >= 1) return { background: value };
  return { backgroundColor: value, background: `linear-gradient(${value}, ${value}), ${CHECKER}` };
}

export interface PickedColour {
  hsv: Hsv;
  /** Its transparency, 0 see-through to 1 solid. */
  a: number;
  /** Sets the colour, telling the app in the form it was written in. */
  set: (hsv: Hsv, a?: number) => void;
}

/**
 * A colour picked: held as hue, saturation, value and transparency, followed as the app's value changes, and given to
 * the app written as it came (`alpha` off: always six-digit hex, as before).
 */
export function usePicked(value: string, onChange: (colour: string) => void, alpha: boolean): PickedColour {
  const seen = readColourAlpha(value);
  const [hsv, setHsv] = useState<Hsv>(hsvOf(seen?.rgb ?? { r: 0, g: 0, b: 0 }));
  const [a, setA] = useState(alpha ? (seen?.a ?? 1) : 1);
  useEffect(() => {
    const now = readColourAlpha(value);
    if (!now) return;
    if (hexOf(rgbOf(hsv)) !== hexOf(now.rgb)) setHsv(hsvOf(now.rgb));
    if (alpha && alphaKept(now.a) !== alphaKept(a)) setA(now.a);
  }, [value]);
  const set = (next: Hsv, nextA = a) => {
    setHsv(next);
    setA(nextA);
    onChange(alpha ? colourWritten(rgbOf(next), nextA, readColourAlpha(value)?.written ?? 'hex') : hexOf(rgbOf(next)));
  };
  return { hsv, a, set };
}

export interface ColourPickerProps {
  picked: PickedColour;
  /** The colour as the app holds it, for which offered swatch is pressed. */
  value: string;
  alpha: boolean;
  swatches?: readonly string[];
  /** An offered swatch chosen. */
  onSwatch: (colour: string) => void;
  /** Enter or Esc in the square: Enter keeps the colour, Esc is the field's own to say. */
  onLeave: (key: 'Enter' | 'Escape') => void;
  square?: Ref<HTMLDivElement>;
}

/**
 * A colour picked from a square and a hue, with its transparency and swatches.
 * @also color picker, hue, palette
 */
export function ColourPicker({ picked, value, alpha, swatches = [], onSwatch, onLeave, square }: ColourPickerProps) {
  const { hsv, a, set } = picked;
  const fromPointer = (event: PointerEvent) => {
    const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
    set({ ...hsv, s: Math.max(0, Math.min(1, (event.clientX - box.left) / box.width)), v: Math.max(0, Math.min(1, 1 - (event.clientY - box.top) / box.height)) });
  };
  const { r, g, b } = rgbOf(hsv);
  // Esc from anywhere in the picker (the strips, the swatches) is the field's to say, as from the square.
  const escape = (event: KeyboardEvent) => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    onLeave('Escape');
  };
  return (
    <>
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
          if (event.key === 'Escape' || event.key === 'Enter') (event.preventDefault(), onLeave(event.key));
        }}
      >
        <span class="mg-colour-point" style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%` }} />
      </div>
      <input class="mg-colour-hue" type="range" min={0} max={359} value={Math.round(hsv.h)} aria-label="Hue" onKeyDown={escape} onInput={(event) => set({ ...hsv, h: Number(event.currentTarget.value) })} />
      {alpha && (
        <input
          class="mg-colour-alpha"
          type="range"
          min={0}
          max={255}
          value={Math.round(a * 255)}
          aria-label="Opacity"
          aria-valuetext={`${Math.round(a * 100)}%`}
          onKeyDown={escape}
          style={{ background: `linear-gradient(to right, rgba(${r}, ${g}, ${b}, 0), rgb(${r}, ${g}, ${b})), ${CHECKER}` }}
          onInput={(event) => set(hsv, Number(event.currentTarget.value) / 255)}
        />
      )}
      {swatches.length > 0 && (
        <div class="mg-colour-swatches" role="group" aria-label="Swatches" onKeyDown={escape}>
          {swatches.map((one) => (
            <button key={one} type="button" style={swatchGround(one)} aria-label={one} aria-pressed={one.toLowerCase() === value.toLowerCase()} onClick={() => onSwatch(one)} />
          ))}
        </div>
      )}
    </>
  );
}
