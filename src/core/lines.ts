// A list of settings lines (gap 60), as plain values: groups under quiet headings, each line its icon, its words, a
// value at the right, a chevron where it opens something in the list's place, a switch where it turns something on and
// off, and the error ink for a line that removes. Which lines the keys stop on, and where each arrow goes, are here;
// `preact/lines.tsx` draws them.

/** A line of settings: what it says, what stands at its right, and what pressing it does. */
export interface SettingLine {
  id: string;
  label: string;
  /** The kit's glyph by name, or the app's drawing (in the binding). */
  icon?: unknown;
  /** What it is now, at the right in the words' type and the faint ink. */
  value?: unknown;
  /** Faint words under the line, saying more of it. */
  said?: string;
  /** A chevron at its right: pressing it opens something in the list's place. */
  opens?: boolean;
  /** A switch at its right, on or off: pressing it asks for the other. */
  on?: boolean;
  /** Said in the error ink (Remove). */
  tone?: 'error';
  /** Not to be pressed: drawn dim, and why where it says, as its tip. */
  disabled?: boolean | string;
  /** What pressing it does; a line with none is words only, which the keys pass over. */
  press?: () => void;
  /**
   * Choices of its own (gap 103): pressing it opens them as a menu under it, as wide as it, the one chosen checked at the
   * right; the line says the chosen one's words as its value, with a down chevron. Needs the list's `app`.
   */
  choices?: readonly { value: string; label: string }[];
  chosen?: string;
  choose?: (value: string) => void;
  /**
   * A box at its left that chooses the line (gap 107), as Mythwright's History chooses two revisions to compare, the
   * line itself still pressed for what it opens: whether it is chosen, and what a press on the box asks. ← on the line
   * goes to its box and → back.
   */
  picked?: boolean;
  pick?: (on: boolean) => void;
  /** What the box is called to a screen reader; "Choose" and the line's words unless said. */
  pickLabel?: string;
}

/** Lines under a heading; a group with no heading stands alone. */
export interface SettingGroup {
  id: string;
  heading?: string;
  lines: readonly SettingLine[];
}

/** Whether the keys stop on a line: it does something and may be pressed. */
export const pressable = (line: SettingLine): boolean => (Boolean(line.press) || Boolean(line.choices?.length)) && !line.disabled;

/** Every line of the groups in order, as the keys walk them. */
export const linesOf = (groups: readonly SettingGroup[]): SettingLine[] => groups.flatMap((group) => group.lines);

/**
 * Where a key goes from the line at `at` (an index into `linesOf`): the next or previous line that may be pressed, the
 * first or the last; where none is, it stays. Lines that are words only are passed over.
 */
export function lineStep(lines: readonly SettingLine[], at: number, key: 'up' | 'down' | 'home' | 'end'): number {
  const may = lines.map((line, index) => (pressable(line) ? index : -1)).filter((index) => index >= 0);
  if (!may.length) return at;
  if (key === 'home') return may[0]!;
  if (key === 'end') return may[may.length - 1]!;
  if (key === 'down') return may.find((index) => index > at) ?? at;
  return [...may].reverse().find((index) => index < at) ?? at;
}

/** The line the keys rest on first: the one given where it may be pressed, else the first that may. */
export function lineAtFirst(lines: readonly SettingLine[], wanted: string | null): number {
  const asked = wanted === null ? -1 : lines.findIndex((line) => line.id === wanted && pressable(line));
  return asked >= 0 ? asked : lines.findIndex(pressable);
}

/** What a line says to a screen reader beside its words: its value where it is words, and that it opens or is on. */
export function lineSaid(line: SettingLine): string {
  const parts = [line.label];
  if (typeof line.value === 'string' && line.value) parts.push(line.value);
  if (typeof line.disabled === 'string') parts.push(line.disabled);
  return parts.join(', ');
}
