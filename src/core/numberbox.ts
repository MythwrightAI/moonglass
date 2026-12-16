// A number written in a box and held to its limits (moonglass-165): what was typed read, or what is wrong with it in a
// sentence, and the number a step up or down from one. Pure.

export interface NumberLimits {
  min?: number;
  max?: number;
  /** What it goes up and down by, and lands on from `min` (or from nothing): 1 where none is said, 0 for any number at all. */
  step?: number;
}

/** How many decimals a number is written with. */
const placesOf = (n: number) => (Number.isInteger(n) ? 0 : (String(n).split('.')[1] ?? '').length);
/** With no dust of the adding left on it. */
const tidy = (n: number, like: number) => Number(n.toFixed(Math.min(10, placesOf(like))));

/** How a number is said in a sentence, with what it is counted in. */
const said = (n: number, unit?: string) => `${n.toLocaleString('en-GB', { maximumFractionDigits: 10 })}${unit ? ` ${unit}` : ''}`;

/**
 * What was typed, as a number within the limits; or what is wrong. Digits may be grouped by commas or spaces, and the unit
 * may be typed after them. An empty box is null, which the box's owner takes or not.
 */
export function numberRead(text: string, { min, max, step = 1 }: NumberLimits = {}, unit?: string): { value: number | null } | { problem: string } {
  let words = text.trim();
  if (unit && words.toLowerCase().endsWith(unit.toLowerCase())) words = words.slice(0, -unit.length).trim();
  if (!words) return { value: null };
  const plain = words.replace(/−/g, '-').replace(/(\d)[ ,  ](?=\d{3}(\D|$))/g, '$1');
  if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(plain)) return { problem: `“${words}” is not a number.` };
  const value = Number(plain);
  if (min !== undefined && max !== undefined && (value < min || value > max)) return { problem: `Between ${said(min)} and ${said(max, unit)}.` };
  if (min !== undefined && value < min) return { problem: `${said(min, unit)} is the least.` };
  if (max !== undefined && value > max) return { problem: `${said(max, unit)} is the most.` };
  if (step > 0) {
    const from = min ?? 0;
    const steps = (value - from) / step;
    if (Math.abs(steps - Math.round(steps)) > 1e-6) return { problem: step === 1 ? 'A whole number.' : `In steps of ${said(step, unit)}${from ? ` from ${said(from)}` : ''}.` };
  }
  return { value };
}

/** The number a step up or down (ten with `far`), held to the limits and landing on a step; from none, the nearest limit to nothing. */
export function numberStep(value: number | null, way: 1 | -1, far = false, { min, max, step = 1 }: NumberLimits = {}): number {
  const held = (n: number) => Math.min(max ?? Infinity, Math.max(min ?? -Infinity, n));
  if (value === null) return held(0);
  const by = step > 0 ? step : 1;
  const from = min ?? 0;
  // From between two steps, to the next one that way.
  const steps = (value - from) / by;
  const on = Math.abs(steps - Math.round(steps)) < 1e-6;
  const to = on ? Math.round(steps) + way * (far ? 10 : 1) : way > 0 ? Math.ceil(steps) : Math.floor(steps);
  const like = [by, from].sort((a, b) => placesOf(b) - placesOf(a))[0]!;
  return held(tidy(from + to * by, like));
}
