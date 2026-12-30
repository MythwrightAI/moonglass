// A text of code shown and edited (decision 0087), its rules pure: its lines coloured by language (the plain
// highlighter, `highlight.ts`), where each line starts, the line and column of a place in it, what a search finds in
// it and the steps between, and what Tab and Shift+Tab do to the lines a selection covers.

import type { CodeToken } from './highlight.ts';
import { highlight, linesOf } from './highlight.ts';

/** The text's lines, each its tokens coloured by `lang` (plain where it knows none). */
export function codeLines(text: string, lang: string): CodeToken[][] {
  return linesOf(highlight(text, lang));
}

/** Where each line starts, as an offset into the text. */
export function lineStarts(text: string): number[] {
  const out = [0];
  for (let at = text.indexOf('\n'); at >= 0; at = text.indexOf('\n', at + 1)) out.push(at + 1);
  return out;
}

/** The line (from 0) and column of an offset, found by halves among the line starts. */
export function placeOf(starts: readonly number[], offset: number): { line: number; column: number } {
  let low = 0;
  let high = starts.length - 1;
  while (low < high) {
    const mid = (low + high + 1) >> 1;
    if (starts[mid]! <= offset) low = mid;
    else high = mid - 1;
  }
  return { line: low, column: offset - starts[low]! };
}

/** Where a search's words stand in the text, case ignored: each `[from, to)` offset. */
export function matchesIn(text: string, sought: string): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  if (!sought) return out;
  const hay = text.toLowerCase();
  const needle = sought.toLowerCase();
  for (let at = hay.indexOf(needle); at >= 0 && out.length < 100_000; at = hay.indexOf(needle, at + Math.max(1, needle.length))) out.push([at, at + needle.length]);
  return out;
}

/** The match after (or before) the offset `from`, round the ends: its place among the matches, or null where none. */
export function matchStep(matches: ReadonlyArray<readonly [number, number]>, from: number, way: 1 | -1): number | null {
  if (!matches.length) return null;
  if (way === 1) {
    const at = matches.findIndex(([start]) => start >= from);
    return at < 0 ? 0 : at;
  }
  for (let k = matches.length - 1; k >= 0; k -= 1) if (matches[k]![0] < from) return k;
  return matches.length - 1;
}

/** The matches that fall on the line `line` (its start and end offsets), as columns `[from, to)` within it. */
export function matchesOnLine(matches: ReadonlyArray<readonly [number, number]>, start: number, end: number): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  // The first that could reach the line, found by halves, then those that start before its end.
  let low = 0;
  let high = matches.length;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (matches[mid]![1] <= start) low = mid + 1;
    else high = mid;
  }
  for (let k = low; k < matches.length && matches[k]![0] < end; k += 1) out.push([Math.max(0, matches[k]![0] - start), Math.min(end - start, matches[k]![1] - start)]);
  return out;
}

/** What one indent is where the app says no step: two spaces. */
export const INDENT = '  ';

/**
 * What Tab (or Shift+Tab) does to the text with `from` to `to` chosen: with nothing chosen, Tab puts an indent where the
 * caret is; with lines chosen, each line is indented (or loses one indent). An indent is `step` spaces. Gives the text
 * and the new choice.
 */
export function indented(text: string, from: number, to: number, out: boolean, step = INDENT.length): { text: string; from: number; to: number } {
  const indent = ' '.repeat(step);
  if (from === to && !out) return { text: `${text.slice(0, from)}${indent}${text.slice(to)}`, from: from + step, to: from + step };
  const starts = lineStarts(text);
  const first = placeOf(starts, from).line;
  const last = placeOf(starts, Math.max(from, to - (to > from && text[to - 1] === '\n' ? 1 : 0))).line;
  let result = text;
  let shiftFrom = 0;
  let shiftTo = 0;
  for (let line = last; line >= first; line -= 1) {
    const start = starts[line]!;
    if (out) {
      const lead = new RegExp(`^ {1,${step}}|^\\t`).exec(result.slice(start))?.[0] ?? '';
      if (!lead) continue;
      result = `${result.slice(0, start)}${result.slice(start + lead.length)}`;
      shiftTo -= lead.length;
      if (line === first) shiftFrom -= Math.min(lead.length, from - start);
    } else {
      result = `${result.slice(0, start)}${indent}${result.slice(start)}`;
      shiftTo += step;
      if (line === first) shiftFrom += step;
    }
  }
  return { text: result, from: Math.max(0, from + shiftFrom), to: Math.max(0, to + shiftTo) };
}

/** What a search says of what it found: `3 of 41`, `41 matches`, `None found`. */
export function matchesSaid(count: number, at: number | null): string {
  if (!count) return 'None found';
  if (at === null) return count === 1 ? '1 match' : `${count.toLocaleString('en-GB')} matches`;
  return `${at + 1} of ${count.toLocaleString('en-GB')}`;
}

/** What is wrong, or worth saying, of a line of code: where it stands, and the sentence (moonglass-165). */
export interface CodeProblem {
  /** Its line, the first being 1, and the letters of it from and up to, the first being 1; the line's words where none are said. */
  line: number;
  from?: number;
  to?: number;
  kind?: 'error' | 'warn' | 'note';
  says: string;
}

/** A mark of the app's own on a line: the one being run, one to stop at. Nothing is wrong with it. */
export interface CodeMark {
  /** Its line, the first being 1. */
  line: number;
  /** What it is, for those who cannot see it (`Being run`). */
  says: string;
  /** One of the look's eight colours, 1 to 8; the accent where none is said. */
  tone?: number;
}

/** The letters of a line a problem is under, from 0 and up to but not including the end: its own, or the line's words without their indent. */
export function problemSpan(words: string, { from, to }: Pick<CodeProblem, 'from' | 'to'>): [number, number] {
  const indent = words.length - words.trimStart().length;
  const end = words.trimEnd().length;
  const a = from === undefined ? (end > indent ? indent : 0) : Math.min(Math.max(0, from - 1), words.length);
  const b = to === undefined ? (from === undefined ? end : (/^\w+/.exec(words.slice(a))?.[0].length ?? 1) + a) : Math.max(a + 1, to - 1);
  // At least a letter wide, past the end of the words where they end too soon.
  return [a, Math.max(a + 1, b)];
}

/** How far across a place in a line stands, in letters: a tab goes on to the next even one, as it is drawn (`tab-size: 2`). */
export function columnOf(words: string, at: number): number {
  let column = 0;
  for (let i = 0; i < at; i += 1) column += words[i] === '\t' ? 2 - (column % 2) : 1;
  return column;
}

/** The problem after a line, or before it, going round; null where there are none. By line, then by letter. */
export function problemStep(problems: readonly CodeProblem[], line: number, way: 1 | -1): CodeProblem | null {
  const all = [...problems].sort((a, b) => a.line - b.line || (a.from ?? 0) - (b.from ?? 0));
  if (!all.length) return null;
  return way > 0 ? (all.find((one) => one.line > line) ?? all[0]!) : ([...all].reverse().find((one) => one.line < line) ?? all.at(-1)!);
}

/** The text with `room` empty lines under its last (decision 0210): what an editable box holds where the app asks for room below. */
export function withRoom(text: string, room: number): string {
  return text + '\n'.repeat(Math.max(0, Math.floor(room)));
}

/**
 * What a box with room below holds, told back as the text and how many newlines it lacks of its room (decision 0210).
 * The room is the last `room` newlines; where some of them were taken away, as many as are left are the room's, and the
 * box is short of the rest. Lines written in the room become the text's, with the empty lines over them.
 */
export function outOfRoom(held: string, room: number): { text: string; short: number } {
  const want = Math.max(0, Math.floor(room));
  let trailing = 0;
  while (trailing < held.length && held[held.length - 1 - trailing] === '\n') trailing += 1;
  const taken = Math.min(want, trailing);
  return { text: held.slice(0, held.length - taken), short: want - taken };
}
