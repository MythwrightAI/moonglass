// A property grid: controls bound to a model, written the immediate way but keeping nothing.
//
//   propertyGrid('Station', (g) => {
//     g.section('Crew');
//     g.number('Crew', () => station.crew, (v) => (station.crew = v), { min: 1, max: 6, step: 1 });
//     g.toggle('Lamp', () => station.lamp, (on) => (station.lamp = on));
//     g.read('Parts used', () => station.used);
//   }, { listen: (heard) => model.listen(heard) });
//
// Each row reads its value from the model every time it is drawn and says a change through `set`, so what it shows
// is always the model's, never a copy: a rewind or an edit elsewhere shows at once. `panel()` (immediate.ts) keeps its
// values by label, which is right for view options and wrong for an inspector.

export interface NumberOptions {
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  /** Shown and typed as a percentage of a value from 0 to 1. */
  percent?: boolean;
  hint?: string;
  /** Told the value once a change is done (a drag let go, a value typed, an arrow key): one undo step a change. */
  released?: (value: number) => void;
}

export type PropRow =
  | { kind: 'section'; label: string }
  | { kind: 'number'; label: string; value: number; set: (value: number) => void; options: Required<Pick<NumberOptions, 'min' | 'max' | 'step'>> & NumberOptions }
  | { kind: 'toggle'; label: string; value: boolean; set: (on: boolean) => void; hint?: string; refused?: string | null; as?: 'switch' | 'check' }
  | { kind: 'choice'; label: string; value: string; set: (value: string) => void; options: readonly string[]; hint?: string }
  | { kind: 'text'; label: string; value: string; set: (value: string) => void; hint?: string }
  | { kind: 'read'; label: string; value: string; tone?: string; hint?: string }
  | { kind: 'empty'; label: string };

export interface Grid {
  section(title: string): void;
  number(label: string, get: () => number, set: (value: number) => void, options?: NumberOptions): void;
  /** A switch; `refused` says why it may not be turned, where it may not (gap 215), and it is drawn turned off. */
  /** `as: 'check'` draws a checkbox before its words, as Mythwright's System has for Views (gap 281); a switch otherwise. */
  toggle(label: string, get: () => boolean, set: (on: boolean) => void, hint?: string, refused?: () => string | null | undefined, as?: 'switch' | 'check'): void;
  choice<T extends string>(label: string, options: readonly T[], get: () => T, set: (value: T) => void, hint?: string): void;
  text(label: string, get: () => string, set: (value: string) => void, hint?: string): void;
  read(label: string, get: () => string | number, tone?: string, hint?: string): void;
  /** A line saying there is nothing to show (nothing selected). */
  empty(text: string): void;
}

export interface PropertyGrid {
  id: string;
  title: string;
  build: (grid: Grid) => void;
  /** Hears the model change, so the grid is drawn again; the function handed back stops hearing. */
  listen?: (heard: () => void) => () => void;
}

export function propertyGrid(title: string, build: (grid: Grid) => void, options: { id?: string; listen?: (heard: () => void) => () => void } = {}): PropertyGrid {
  return { id: options.id ?? title.toLowerCase().replace(/\W+/g, '-'), title, build, listen: options.listen };
}

const decimalsOf = (step: number) => Math.min(10, (String(step).split('.')[1] ?? '').length);

/** `value` held to its range and rounded to its step. */
export function fitted(value: number, min: number, max: number, step: number): number {
  const within = Math.max(min, Math.min(max, value));
  if (!(step > 0)) return within;
  const stepped = Math.round((within - min) / step) * step + min;
  return Number(Math.max(min, Math.min(max, stepped)).toFixed(decimalsOf(step)));
}

/** A number as a row shows it: scaled for a percentage, with the decimals its step has. */
export function shownNumber(value: number, step: number, percent = false): string {
  const scale = percent ? 100 : 1;
  return (value * scale).toFixed(decimalsOf(step * scale > 0 ? Number((step * scale).toPrecision(6)) : 1));
}

/** A number typed into a row, or `null` where it is none; a comma is taken as a decimal point. */
export function typedNumber(text: string, percent = false): number | null {
  const parsed = Number(text.trim().replace(',', '.').replace(/%$/, ''));
  return text.trim() && Number.isFinite(parsed) ? parsed / (percent ? 100 : 1) : null;
}

/** The value a label dragged `dx` pixels from where it was taken comes to: a step for every four pixels. */
export function scrubbed(start: number, dx: number, min: number, max: number, step: number, fine = false): number {
  const steps = Math.round(dx / (fine ? 16 : 4));
  return fitted(start + steps * step, min, max, step);
}

/** The value after an arrow key: a step, or ten with Shift. */
export function stepped(value: number, up: boolean, min: number, max: number, step: number, big = false): number {
  return fitted(value + (up ? 1 : -1) * step * (big ? 10 : 1), min, max, step);
}

/** Runs a grid's build and hands back its rows, each with its value read now. */
export function rowsOf(grid: PropertyGrid): PropRow[] {
  const rows: PropRow[] = [];
  grid.build({
    section: (label) => rows.push({ kind: 'section', label }),
    number(label, get, set, options = {}) {
      const min = options.min ?? -Infinity;
      const max = options.max ?? Infinity;
      const step = options.step ?? 1;
      rows.push({ kind: 'number', label, value: get(), set: (value) => set(fitted(value, min, max, step)), options: { ...options, min, max, step } });
    },
    toggle: (label, get, set, hint, refused, as) => rows.push({ kind: 'toggle', label, value: get(), set, hint, refused: refused?.() ?? null, ...(as ? { as } : {}) }),
    choice: (label, options, get, set, hint) => rows.push({ kind: 'choice', label, value: get(), set: set as (value: string) => void, options, hint }),
    text: (label, get, set, hint) => rows.push({ kind: 'text', label, value: get(), set, hint }),
    read: (label, get, tone, hint) => rows.push({ kind: 'read', label, value: String(get()), tone, hint }),
    empty: (label) => rows.push({ kind: 'empty', label }),
  });
  return rows;
}
