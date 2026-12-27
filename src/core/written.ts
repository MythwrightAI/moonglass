// A table written in somebody's words, read as numbers (moonglass-170): which of its columns are numbers, in what unit, and
// the chart it comes to. A cell is a number as people write one: `1,202 MiB`, `62.2`, `0.52%`, `$12.50`, `1.2k`, `5 min 28 s`,
// `20–100 µs` (its middle). A column is numbers where every cell that says something is one, in one unit or in units of one
// kind, brought to the one most of its cells use; columns in different units are panels of their own. Drawn by `WrittenTable`.

import type { PlotKind, Series } from './plot.ts';

/** How many columns are drawn: each has a colour of its own. */
const MOST = 8;

/** What says nothing in a cell: empty, a dash, or not applicable. */
const BLANK = /^(?:|[-–—?]|n\/?a|none|null|tbd)$/i;
/** A sign, a currency, digits grouped by commas or not, a fraction, and what follows. */
const NUMBER = /^([-+]?)([$€£¥]?)((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?|\.\d+)(.*)$/;
const MULTIPLES: Record<string, number> = { k: 1e3, K: 1e3, M: 1e6 };

/** Units of one kind, each by how many of one of them it is: a column in `ms` and `s` is one column of times. */
const KINDS: readonly Record<string, number>[] = [
  { ns: 1e-9, µs: 1e-6, us: 1e-6, ms: 1e-3, s: 1, sec: 1, secs: 1, min: 60, mins: 60, h: 3600, hr: 3600, hrs: 3600, d: 86400 },
  { B: 1, kB: 1e3, KB: 1e3, MB: 1e6, GB: 1e9, TB: 1e12, KiB: 1024, MiB: 1024 ** 2, GiB: 1024 ** 3, TiB: 1024 ** 4 },
];
const TIMES = KINDS[0]!;
const sizeOf = (unit: string): { kind: number; size: number } | null => {
  const kind = KINDS.findIndex((one) => Object.hasOwn(one, unit));
  return kind < 0 ? null : { kind, size: KINDS[kind]![unit]! };
};

/** A cell read as a number, and the unit written with it (none: `''`). */
export interface WrittenNumber {
  value: number;
  unit: string;
}

/** A length of time in parts, the longest first: `5 min 28 s`, `1h 05m`. In the unit of its first part. */
function timeInParts(said: string): WrittenNumber | null {
  // Part after part from the start, so that digits with no unit are looked at once and not again from each of them.
  const part = /(\d+(?:\.\d+)?)\s*([a-zµ]+)\s*/iy;
  const parts: RegExpExecArray[] = [];
  let read = 0;
  for (let found = part.exec(said); found; found = part.exec(said)) {
    parts.push(found);
    read = part.lastIndex;
  }
  if (parts.length < 2 || read !== said.length) return null;
  const sizes = parts.map(([, , unit]) => TIMES[unit === 'm' ? 'min' : unit!]);
  if (sizes.some((size, n) => size === undefined || (n > 0 && size >= sizes[n - 1]!))) return null;
  const whole = parts.reduce((sum, [, digits], n) => sum + Number(digits) * sizes[n]!, 0);
  return { value: whole / sizes[0]!, unit: parts[0]![2] === 'm' ? 'min' : parts[0]![2]! };
}

function single(text: string): WrittenNumber | null {
  const said = text.trim().replace(/^[~≈]\s*/, '').replace(/−/g, '-').replace(/(\d)[    ](?=\d{3}\b)/g, '$1');
  const timed = timeInParts(said);
  if (timed) return timed;
  const found = NUMBER.exec(said);
  if (!found) return null;
  const [, sign, currency, digits, after] = found as unknown as [string, string, string, string, string];
  const multiple = /^([kKM])(?![A-Za-z])/.exec(after)?.[1];
  const rest = (multiple ? after.slice(1) : after).trim().replace(/\s+/g, ' ');
  // Words that go on, or another number, make it no number: a date, a version, a sentence.
  if (/\d/.test(rest) || rest.length > 14 || /^[.,]/.test(rest)) return null;
  const value = Number(digits.replace(/,/g, '')) * (multiple ? MULTIPLES[multiple]! : 1) * (sign === '-' ? -1 : 1);
  return Number.isFinite(value) ? { value, unit: currency ? `${currency}${rest && ` ${rest}`}` : rest.replace(/\s*\/\s*/g, '/') } : null;
}

/** A cell as a number with its unit, a range as its middle (`10–20` is 15), or null where it is none (`2026-11-30`, `v1.2`, `three`). */
export function numberWritten(written: string): WrittenNumber | null {
  // A run of four spaces or more reads as its first and its last (and a line's end, where it holds one). The patterns
  // below would otherwise go back over a long run from each of its places.
  const text = written.replace(/\s{4,}/g, (run) => `${run[0]}${/[\n\r\u2028\u2029]/.exec(run.slice(1, -1))?.[0] ?? ''}${run.at(-1)}`);
  // By an en or em dash, a hyphen with room either side, or `to`. A hyphen between digits alone is a date or a version.
  const ranged = /^\s*[~≈]?\s*(.+?)\s*(?:[–—]|\s-\s|\sto\s)\s*(.+?)\s*$/.exec(text);
  if (ranged) {
    const high = single(ranged[2]!);
    const low = high && single(/^[-+]?[$€£¥]?[\d.,]+[kKM]?$/.test(ranged[1]!) ? `${ranged[1]} ${high.unit.replace(/^[$€£¥]\s?/, '')}` : ranged[1]!);
    if (low && high && low.unit.replace(/^[$€£¥]\s?/, '') === high.unit.replace(/^[$€£¥]\s?/, '')) return { value: (low.value + high.value) / 2, unit: low.unit.length > high.unit.length ? low.unit : high.unit };
  }
  return single(text);
}

/** The unit a heading says its numbers are in: `Latency (ms)`, `Size [MB]`, `Dropped %`. */
function headingUnit(heading: string): string {
  // A unit is twelve characters at most, so a longer run of spaces is cut to what no unit could hold either.
  const short = heading.replace(/\s{14,}/g, (run) => run.slice(0, 12) + run.at(-1));
  return /[([]\s*([^)\]]{1,12}?)\s*[)\]]\s*$/.exec(short)?.[1] ??(/(?:^|\s)%$/.test(heading.trim()) ? '%' : '');
}

/** A column's cells as numbers of one unit, null for one that says nothing; or null where it is a column of words. */
export function numbersWritten(heading: string, cells: readonly string[]): { values: (number | null)[]; unit: string } | null {
  const reads = cells.map((cell) => (BLANK.test(cell.trim()) ? undefined : numberWritten(cell)));
  const said = reads.filter((one) => one !== undefined);
  if (!said.length || said.some((one) => one === null)) return null;
  const units = new Map<string, number>();
  for (const one of said as WrittenNumber[]) if (one.unit) units.set(one.unit, (units.get(one.unit) ?? 0) + 1);
  const unit = [...units].sort((a, b) => b[1] - a[1])[0]?.[0] ?? headingUnit(heading);
  if (units.size < 2) return { values: reads.map((one) => one?.value ?? null), unit };
  // Units of one kind are brought to the one most cells use; units of different kinds are words, not one measure.
  const to = sizeOf(unit);
  if (!to || [...units.keys()].some((one) => sizeOf(one)?.kind !== to.kind)) return null;
  return { values: reads.map((one) => (one ? (one.unit ? (one.value * sizeOf(one.unit)!.size) / to.size : one.value) : null)), unit };
}

export interface WrittenChart {
  /** What it is of: `Cars by Day`. */
  title: string;
  labels: string[];
  series: Series[];
  /** How it is drawn until its reader says otherwise: lines along numbers that go up, else bars. */
  kind: Extract<PlotKind, 'bars' | 'line'>;
}

/**
 * The chart a written table comes to: its first column of words along the bottom (its first column where all are numbers),
 * and every column of numbers a series, eight at the most. Null where it has none.
 */
export function chartWritten(head: readonly string[], rows: readonly (readonly string[])[]): WrittenChart | null {
  if (!rows.length) return null;
  const columns = head.map((name, at) => ({ name: name.trim() || `Column ${at + 1}`, cells: rows.map((row) => (row[at] ?? '').trim()) })).map((one) => ({ ...one, numbers: numbersWritten(one.name, one.cells) }));
  const along = columns.find((one) => !one.numbers) ?? columns[0];
  const series = columns.filter((one) => one !== along && one.numbers).slice(0, MOST).map((one): Series => ({ name: one.name, values: one.numbers!.values, ...(one.numbers!.unit ? { unit: one.numbers!.unit } : {}) }));
  if (!along || !series.length) return null;
  const steps = along.numbers?.values ?? [];
  const up = steps.length > 1 && steps.every((one, n) => one !== null && (n === 0 || one > steps[n - 1]!));
  return { title: `${series.length > 2 ? `${series.length} columns` : series.map((one) => one.name).join(' and ')} by ${along.name}`, labels: along.cells, series, kind: up ? 'line' : 'bars' };
}

/** What is remembered of a table by its reader. */
export interface WrittenKept {
  shown?: boolean;
  kind?: WrittenChart['kind'];
}

/** The name a table is remembered by: its headings, so that the same table a row longer is the same one. */
export function writtenKey(head: readonly string[]): string {
  let hash = 5381;
  for (const char of head.join('\u0001')) hash = ((hash * 33) ^ char.codePointAt(0)!) >>> 0;
  return `moonglass.chart.${hash.toString(36)}`;
}

/** What was kept, as far as it is what was asked for. */
export function keptWritten(said: string | null): WrittenKept {
  try {
    const was = JSON.parse(said ?? '{}') as WrittenKept | null;
    return { shown: was?.shown === true, ...(was?.kind === 'bars' || was?.kind === 'line' ? { kind: was.kind } : {}) };
  } catch {
    return {};
  }
}
