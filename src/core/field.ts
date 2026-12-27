// Fields and pickers (decision 0028), pure: a month laid out as weeks and the keys that move through it, a date read
// from what a person types, colours between their forms (hex, RGB, hue-saturation-value) and the keys that move a point
// in a colour's square, and the words of a tag box (what a key adds or takes away, what is offered as they type). The
// binding (`src/preact/fields.tsx`) draws `Field`, `Select`, `TagBox`, `DateField`, `ColourField` and `FieldGroup`.

/** A day as ISO writes it, `2026-12-13`. */
export type Day = string;

const pad = (n: number) => String(n).padStart(2, '0');

/** The ISO day of a year, a month (1 to 12) and a day of it. */
export function dayOf(year: number, month: number, date: number): Day {
  const at = new Date(Date.UTC(year, month - 1, date));
  return `${at.getUTCFullYear()}-${pad(at.getUTCMonth() + 1)}-${pad(at.getUTCDate())}`;
}

/** A day's year, month (1 to 12), date and weekday (0 Sunday to 6 Saturday). */
export function partsOf(day: Day): { year: number; month: number; date: number; weekday: number } {
  const [year, month, date] = day.split('-').map(Number) as [number, number, number];
  return { year, month, date, weekday: new Date(Date.UTC(year, month - 1, date)).getUTCDay() };
}

/** The day `count` days after (or before) `day`. */
export function addDays(day: Day, count: number): Day {
  const { year, month, date } = partsOf(day);
  return dayOf(year, month, date + count);
}

/** The same date `count` months on, held to the month's last day (31 January and one month is 28 or 29 February). */
export function addMonths(day: Day, count: number): Day {
  const { year, month, date } = partsOf(day);
  const first = partsOf(dayOf(year, month + count, 1));
  const last = partsOf(dayOf(first.year, first.month + 1, 0)).date;
  return dayOf(first.year, first.month, Math.min(date, last));
}

/**
 * A month as the weeks a calendar draws it: rows of seven days, starting on `weekStart` (1 Monday, 0 Sunday), with the
 * days of the months either side that fill the first and last weeks.
 */
export function monthGrid(year: number, month: number, weekStart = 1, minimumWeeks = 0): Day[][] {
  const first = dayOf(year, month, 1);
  const lead = (partsOf(first).weekday - weekStart + 7) % 7;
  const start = addDays(first, -lead);
  const days = partsOf(dayOf(year, month + 1, 0)).date;
  const weeks = Math.ceil((lead + days) / 7);
  return Array.from({ length: Math.max(weeks, minimumWeeks) }, (_, w) => Array.from({ length: 7 }, (_, d) => addDays(start, w * 7 + d)));
}

/**
 * Where a key moves the day chosen in a calendar: ← → a day, ↑ ↓ a week, PageUp and PageDown a month (Shift: a year),
 * Home and End the week's first and last day. Null for a key that does not move.
 */
export function dateStep(day: Day, key: string, shift = false, weekStart = 1): Day | null {
  if (key === 'ArrowLeft') return addDays(day, -1);
  if (key === 'ArrowRight') return addDays(day, 1);
  if (key === 'ArrowUp') return addDays(day, -7);
  if (key === 'ArrowDown') return addDays(day, 7);
  if (key === 'PageUp') return addMonths(day, shift ? -12 : -1);
  if (key === 'PageDown') return addMonths(day, shift ? 12 : 1);
  const back = (partsOf(day).weekday - weekStart + 7) % 7;
  if (key === 'Home') return addDays(day, -back);
  if (key === 'End') return addDays(day, 6 - back);
  return null;
}

/**
 * A day from what a person typed: `2026-12-13`, `13/12/2026` (day first), `today`, `tomorrow` or `yesterday` (from
 * `today`). Null with the reason for anything else, as a sentence that says what to type.
 */
export function readDay(typed: string, today: Day): { day: Day } | { problem: string } {
  const words = typed.trim().toLowerCase();
  if (words === 'today') return { day: today };
  if (words === 'tomorrow') return { day: addDays(today, 1) };
  if (words === 'yesterday') return { day: addDays(today, -1) };
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(words);
  const dmy = /^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/.exec(words);
  const [year, month, date] = iso ? [Number(iso[1]), Number(iso[2]), Number(iso[3])] : dmy ? [Number(dmy[3]), Number(dmy[2]), Number(dmy[1])] : [0, 0, 0];
  if (!year) return { problem: `"${typed.trim()}" is not a date: write it as 2026-12-13, 13/12/2026, or today.` };
  const day = dayOf(year, month, date);
  const back = partsOf(day);
  if (back.month !== month || back.date !== date) return { problem: `There is no ${date} in month ${month} of ${year}.` };
  return { day };
}

/** A colour as red, green and blue, 0 to 255. */
export interface Rgb {
  r: number;
  g: number;
  b: number;
}

/** A colour as hue (0 to 360), saturation and value (0 to 1). */
export interface Hsv {
  h: number;
  s: number;
  v: number;
}

export function hexOf({ r, g, b }: Rgb): string {
  return `#${[r, g, b].map((one) => Math.round(Math.max(0, Math.min(255, one))).toString(16).padStart(2, '0')).join('')}`;
}

/**
 * A colour with its transparency (moonglass-100): from `#abc`, `#abcd`, `#aabbcc`, `#aabbccdd`, `rgb(1, 2, 3)`,
 * `rgba(1, 2, 3, 0.5)` or `rgb(1 2 3 / 50%)`; `a` from 0 (see-through) to 1, and `written` the form it came in, so it
 * is given back the same way. Null for anything else.
 */
export interface SeenColour {
  rgb: Rgb;
  a: number;
  written: 'hex' | 'rgb';
}

export function readColourAlpha(text: string): SeenColour | null {
  const words = text.trim().toLowerCase();
  const short = /^#?([0-9a-f])([0-9a-f])([0-9a-f])([0-9a-f])?$/.exec(words);
  const twice = (one: string) => parseInt(one + one, 16);
  if (short) return { rgb: { r: twice(short[1]!), g: twice(short[2]!), b: twice(short[3]!) }, a: short[4] ? twice(short[4]) / 255 : 1, written: 'hex' };
  const long = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})?$/.exec(words);
  if (long) return { rgb: { r: parseInt(long[1]!, 16), g: parseInt(long[2]!, 16), b: parseInt(long[3]!, 16) }, a: long[4] ? parseInt(long[4], 16) / 255 : 1, written: 'hex' };
  const rgb = /^rgba?\(\s*(\d+)\s*[, ]\s*(\d+)\s*[, ]\s*(\d+)\s*(?:[,/]\s*([\d.]+)(%?)\s*)?\)$/.exec(words);
  if (rgb) {
    const [r, g, b] = [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])];
    const said = rgb[4] === undefined ? 1 : Number(rgb[4]) / (rgb[5] ? 100 : 1);
    if (r > 255 || g > 255 || b > 255 || !Number.isFinite(said) || said < 0 || said > 1) return null;
    return { rgb: { r, g, b }, a: said, written: 'rgb' };
  }
  return null;
}

/** A transparency kept to what eight bits hold, as hex gives it back: a whole number of 255ths. */
export const alphaKept = (a: number): number => Math.round(Math.max(0, Math.min(1, a)) * 255) / 255;

/**
 * A colour written with its transparency in the form given: hex as `#aabbcc` where it is solid and `#aabbccdd` where
 * it is not, its transparency kept to eight bits; `rgb(1, 2, 3)` or `rgba(1, 2, 3, 0.5)`, the transparency to three places.
 */
export function colourWritten(rgb: Rgb, a: number, written: 'hex' | 'rgb' = 'hex'): string {
  if (written === 'rgb') {
    const [r, g, b] = [rgb.r, rgb.g, rgb.b].map((one) => Math.round(Math.max(0, Math.min(255, one))));
    const said = Math.round(Math.max(0, Math.min(1, a)) * 1000) / 1000;
    return said >= 1 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${said})`;
  }
  const kept = alphaKept(a);
  const hex = hexOf(rgb);
  return kept >= 1 ? hex : `${hex}${Math.round(kept * 255).toString(16).padStart(2, '0')}`;
}

/** A colour from `#abc`, `#aabbcc` or `rgb(1, 2, 3)`; null for anything else. */
export function readColour(text: string): Rgb | null {
  const words = text.trim().toLowerCase();
  const short = /^#?([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(words);
  if (short) return { r: parseInt(short[1]! + short[1], 16), g: parseInt(short[2]! + short[2], 16), b: parseInt(short[3]! + short[3], 16) };
  const long = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/.exec(words);
  if (long) return { r: parseInt(long[1]!, 16), g: parseInt(long[2]!, 16), b: parseInt(long[3]!, 16) };
  const rgb = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/.exec(words);
  if (rgb) {
    const [r, g, b] = [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])];
    return r <= 255 && g <= 255 && b <= 255 ? { r, g, b } : null;
  }
  return null;
}

export function hsvOf({ r, g, b }: Rgb): Hsv {
  const [rr, gg, bb] = [r / 255, g / 255, b / 255];
  const most = Math.max(rr, gg, bb);
  const least = Math.min(rr, gg, bb);
  const d = most - least;
  let h = 0;
  if (d) h = most === rr ? ((gg - bb) / d) % 6 : most === gg ? (bb - rr) / d + 2 : (rr - gg) / d + 4;
  return { h: (h * 60 + 360) % 360, s: most ? d / most : 0, v: most };
}

export function rgbOf({ h, s, v }: Hsv): Rgb {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return { r: Math.round((r + m) * 255), g: Math.round((g + m) * 255), b: Math.round((b + m) * 255) };
}

/** Where a key moves a colour's point in its square (saturation across, value up): a hundredth, Shift a tenth. */
export function colourStep(colour: Hsv, key: string, shift = false): Hsv | null {
  const step = shift ? 0.1 : 0.01;
  const kept = (v: number) => Math.max(0, Math.min(1, Math.round(v * 1000) / 1000));
  if (key === 'ArrowLeft') return { ...colour, s: kept(colour.s - step) };
  if (key === 'ArrowRight') return { ...colour, s: kept(colour.s + step) };
  if (key === 'ArrowUp') return { ...colour, v: kept(colour.v + step) };
  if (key === 'ArrowDown') return { ...colour, v: kept(colour.v - step) };
  return null;
}

/**
 * Words that stand in a box of tags and are no tag yet (moonglass-230), told the app as they are typed, so that its Apply neither loses
 * them nor has to look for them. `add` makes a tag of them as Enter would: `tags` is all there are then, `refused` why they are none, and
 * the words refused stay in the box.
 */
export interface TypedWords {
  words: string;
  add: () => Promise<{ tags: string[]; refused: string | null }>;
}

/**
 * What a key does in a tag box with `words` typed after `tags`: Enter or a comma adds the words (trimmed, once only);
 * Backspace with nothing typed takes the last tag away. Null where the key is the field's own.
 */
export function tagKey(tags: readonly string[], words: string, key: string): { tags: string[]; words: string } | null {
  if (key === 'Enter' || key === ',') {
    const tag = words.trim().replace(/,$/, '').trim();
    if (!tag) return key === 'Enter' ? null : { tags: [...tags], words: '' };
    return { tags: tags.some((one) => one.toLowerCase() === tag.toLowerCase()) ? [...tags] : [...tags, tag], words: '' };
  }
  if (key === 'Backspace' && !words && tags.length) return { tags: tags.slice(0, -1), words: '' };
  return null;
}

/** The tags offered as words are typed: those not chosen yet that start with them first, then those that contain them. */
export function offered(all: readonly string[], chosen: readonly string[], words: string, most = 8): string[] {
  const typed = words.trim().toLowerCase();
  const left = all.filter((one) => !chosen.some((other) => other.toLowerCase() === one.toLowerCase()));
  if (!typed) return left.slice(0, most);
  const starts = left.filter((one) => one.toLowerCase().startsWith(typed));
  const contains = left.filter((one) => !one.toLowerCase().startsWith(typed) && one.toLowerCase().includes(typed));
  return [...starts, ...contains].slice(0, most);
}
