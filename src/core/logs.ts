// A log that follows a stream (decision 0084), its rules pure: lines kept and come merged by their number, a line's
// tone from its level, its time said quietly, the lines found by a search and the steps between them, and what a
// window of a long log draws. The lines and what came before them are the app's (a `LogSource`), read from what is
// kept first and then followed as they come.

import type { SaysStands } from './stands.ts';

/** A line of a log: its number in the stream (lines are kept and merged by it), its words, and what is said of it. */
export interface LogLine {
  n: number;
  text: string;
  /** When it was written (milliseconds); said quietly before it where given. */
  at?: number;
  /** A word of how much it matters (`error`, `warn`, `info`, `debug`, or the app's own), said quietly before it. */
  level?: string;
  /** How it is drawn, where the level does not say: `error` in the error ink, `warn`, or `quiet` (faint). */
  tone?: LogTone;
}

export type LogTone = 'error' | 'warn' | 'quiet' | 'plain';

/** What a log view is fed by: the lines it has, those come as they come, and those before them on asking. */
export interface LogSource extends SaysStands {
  lines(): readonly LogLine[];
  listen?(heard: () => void): () => void;
  /** Fetches the lines before the first had, as the view nears its top; it says whether any are left with `hasEarlier`. */
  earlier?(): void | Promise<void>;
  hasEarlier?(): boolean;
  /** Said over the first line where the log's beginning is no longer kept: `The first 2,000 lines were let go of.` */
  letGo?(): string | null;
}

/** The lines had and those come, once each by number (one come replacing one had), in order. */
export function mergeLines(had: readonly LogLine[], came: readonly LogLine[]): LogLine[] {
  if (!came.length) return [...had];
  // The common case, lines come after the last had, is joined without sorting.
  const last = had.at(-1)?.n ?? -Infinity;
  if (came.every((one, at) => one.n > last && (at === 0 || one.n > came[at - 1]!.n))) return [...had, ...came];
  const byN = new Map<number, LogLine>();
  for (const one of had) byN.set(one.n, one);
  for (const one of came) byN.set(one.n, one);
  return [...byN.values()].sort((a, b) => a.n - b.n);
}

/** A line's tone: its own, else its level's (error, fatal, panic; warn; debug, trace), else plain. */
export function logTone(line: Pick<LogLine, 'level' | 'tone'>): LogTone {
  if (line.tone) return line.tone;
  const level = line.level?.toLowerCase() ?? '';
  if (/^(err|error|fatal|panic|crit|critical|stderr)$/.test(level)) return 'error';
  if (/^(warn|warning)$/.test(level)) return 'warn';
  if (/^(debug|trace|verbose|system)$/.test(level)) return 'quiet';
  return 'plain';
}

/** A line's time as it is said before it: hours, minutes and seconds on the person's clock. */
export function logTime(at: number): string {
  return new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

/** Where a search's words stand in a line's text, case ignored: each `[from, to)`. */
export function foundIn(text: string, sought: string): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  if (!sought) return out;
  const hay = text.toLowerCase();
  const needle = sought.toLowerCase();
  for (let at = hay.indexOf(needle); at >= 0; at = hay.indexOf(needle, at + needle.length)) out.push([at, at + needle.length]);
  return out;
}

/** The places of the lines a search finds, in order (case ignored); none for no words. */
export function linesFound(lines: readonly LogLine[], sought: string): number[] {
  if (!sought) return [];
  const needle = sought.toLowerCase();
  const out: number[] = [];
  lines.forEach((one, at) => {
    if (one.text.toLowerCase().includes(needle)) out.push(at);
  });
  return out;
}

/** The next found line from `at` (a place among the lines) going `way`, round the ends; null where none is found. */
export function foundStep(found: readonly number[], at: number | null, way: 1 | -1): number | null {
  if (!found.length) return null;
  if (at === null) return way === 1 ? found[0]! : found.at(-1)!;
  if (way === 1) return found.find((one) => one > at) ?? found[0]!;
  for (let k = found.length - 1; k >= 0; k -= 1) if (found[k]! < at) return found[k]!;
  return found.at(-1)!;
}

/** What a search says of what it found: `3 of 41`, `41 lines`, `None found`. */
export function foundSaid(found: readonly number[], at: number | null): string {
  if (!found.length) return 'None found';
  const place = at === null ? -1 : found.indexOf(at);
  return place < 0 ? (found.length === 1 ? '1 line' : `${found.length.toLocaleString('en-GB')} lines`) : `${place + 1} of ${found.length.toLocaleString('en-GB')}`;
}

/** The log as text, one line a line: its time and level before it where `whole`, its words alone where not. */
export function logText(lines: readonly LogLine[], whole = false): string {
  return lines.map((one) => (whole ? [one.at !== undefined ? logTime(one.at) : '', one.level ?? '', one.text].filter(Boolean).join(' ') : one.text)).join('\n');
}

/** What the foot's button says of lines come while the person read above: `3 new lines`. */
export function cameSaid(count: number): string {
  return count === 1 ? '1 new line' : `${count.toLocaleString('en-GB')} new lines`;
}
