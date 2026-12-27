// Finding things (decision 0043), pure: the palette's commands, those used lately first; and the words of a search
// that looks through everything, read into its words, its "phrases" and the filters typed among them (`kind:card`,
// `after:2026-12-01`), with a sentence for a filter whose value cannot be, and what to offer while a filter is typed.
// The search itself is the app's: each searcher registered in `app.searches` is asked with what was read.

import type { Named } from './registry.ts';

/** The commands used lately, the one just used first, each once, at most `most`. */
export function used(recent: readonly string[], id: string, most = 8): string[] {
  return [id, ...recent.filter((one) => one !== id)].slice(0, most);
}

/**
 * The palette's commands in order: with nothing typed, those used lately first and then the rest as registered;
 * with words typed, those they fit, the better fit first, one used lately before another that fits as well.
 * When IDs are offered, a match by ID alone follows every name match.
 */
export function paletteOrder<T extends { id: string; name: string }>(commands: readonly T[], query: string, recent: readonly string[], fits: (name: string, query: string) => number, ids = false): { command: T; recent: boolean }[] {
  const rank = (id: string) => {
    const at = recent.indexOf(id);
    return at < 0 ? Infinity : at;
  };
  if (!query.trim()) {
    const lately = commands.filter((one) => rank(one.id) < Infinity).sort((a, b) => rank(a.id) - rank(b.id));
    return [...lately.map((command) => ({ command, recent: true })), ...commands.filter((one) => rank(one.id) === Infinity).map((command) => ({ command, recent: false }))];
  }
  return commands
    .map((command) => {
      const name = fits(command.name, query);
      const byId = ids && name < 0;
      return { command, byId, score: byId ? fits(command.id, query) : name };
    })
    .filter((each) => each.score >= 0)
    .sort((a, b) => Number(a.byId) - Number(b.byId) || a.score - b.score || rank(a.command.id) - rank(b.command.id))
    .map(({ command }) => ({ command, recent: rank(command.id) < Infinity }));
}

/** A filter a searcher understands: its key, what it is called, and the values it takes (or the kind of value). */
export interface FilterSpec {
  key: string;
  name: string;
  /** The values it takes; any word where none are said. */
  values?: readonly string[];
  /** A date (`2026-12-01`, `today`) rather than a word. */
  date?: boolean;
}

/** What was typed in the search, read. */
export interface Asked {
  /** Words to be found, in small letters. */
  words: string[];
  /** Words in double quotes, found together. */
  phrases: string[];
  filters: { key: string; value: string }[];
  /** A sentence for each filter that cannot be (a value it does not take, a date that is none). */
  problems: string[];
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** What was typed read into words, phrases and filters; `today` is the date `today:` and `after:today` mean. */
export function readSearch(typed: string, filters: readonly FilterSpec[], today: string): Asked {
  const asked: Asked = { words: [], phrases: [], filters: [], problems: [] };
  for (const found of typed.matchAll(/"([^"]*)"?|(\S+)/g)) {
    if (found[1] !== undefined) {
      if (found[1].trim()) asked.phrases.push(found[1].trim().toLowerCase());
      continue;
    }
    const word = found[2]!;
    const colon = word.indexOf(':');
    const spec = colon > 0 ? filters.find((one) => one.key === word.slice(0, colon).toLowerCase()) : undefined;
    if (!spec) {
      asked.words.push(word.toLowerCase());
      continue;
    }
    let value = word.slice(colon + 1);
    if (!value) continue;
    if (spec.date) {
      if (value.toLowerCase() === 'today') value = today;
      if (!DATE.test(value) || Number.isNaN(Date.parse(value))) {
        asked.problems.push(`${spec.name}: "${value}" is not a date; write it as ${today} or today.`);
        continue;
      }
    } else if (spec.values) {
      // A value of two words is typed with a dash between them (`state:on-hold`).
      const plain = (one: string) => one.toLowerCase().replace(/[-\s]+/g, ' ');
      const known = spec.values.find((one) => plain(one) === plain(value));
      if (!known) {
        asked.problems.push(`${spec.name}: "${value}" is none of ${spec.values.join(', ')}.`);
        continue;
      }
      value = known;
    }
    asked.filters.push({ key: spec.key, value });
  }
  return asked;
}

/** What to offer as the word at the caret is typed: filters whose key it begins, or a filter's values after its colon. */
export function filterOffers(typed: string, caret: number, filters: readonly FilterSpec[]): { label: string; insert: string; start: number }[] {
  const before = typed.slice(0, caret);
  const start = before.search(/\S*$/);
  const word = before.slice(start).toLowerCase();
  if (!word) return [];
  const colon = word.indexOf(':');
  if (colon < 0) return filters.filter((one) => one.key.startsWith(word)).map((one) => ({ label: `${one.key}: ${one.name}`, insert: `${one.key}:`, start }));
  const spec = filters.find((one) => one.key === word.slice(0, colon));
  const part = word.slice(colon + 1);
  return (spec?.values ?? []).filter((one) => one.toLowerCase().startsWith(part)).map((one) => ({ label: one, insert: `${spec!.key}:${/\s/.test(one) ? one.replace(/\s/g, '-') : one} `, start }));
}

/** Whether a thing's words hold every word and phrase asked. */
export function holds(said: string, asked: Pick<Asked, 'words' | 'phrases'>): boolean {
  const text = said.toLowerCase();
  return asked.words.every((one) => text.includes(one)) && asked.phrases.every((one) => text.includes(one));
}

/** A thing found: what it is called, a line about it, and how to open it. */
export interface Found {
  id: string;
  title: string;
  said?: string;
  /** What kind of thing it is (a page, a row), said beside its title where the search is placed in a page. */
  kind?: string;
  /** Where it is (its project), said quietly at the right. */
  where?: string;
  open(): void;
}

/** A piece of text, marked where it holds a word or a phrase asked for. */
export interface FoundPiece {
  text: string;
  marked: boolean;
}

/**
 * `text` in pieces, each word or phrase asked for marked wherever it stands, without regard to case; the pieces put
 * together are the text unchanged. The longest asked is marked where two would overlap.
 */
export function markedFound(text: string, asked: Pick<Asked, 'words' | 'phrases'>): FoundPiece[] {
  const sought = [...asked.phrases, ...asked.words].map((one) => one.toLowerCase()).filter(Boolean).sort((a, b) => b.length - a.length);
  if (!sought.length || !text) return text ? [{ text, marked: false }] : [];
  const lower = text.toLowerCase();
  const pieces: FoundPiece[] = [];
  let plain = '';
  let at = 0;
  while (at < text.length) {
    const hit = sought.find((one) => lower.startsWith(one, at));
    if (!hit) {
      plain += text[at];
      at += 1;
      continue;
    }
    if (plain) pieces.push({ text: plain, marked: false });
    plain = '';
    pieces.push({ text: text.slice(at, at + hit.length), marked: true });
    at += hit.length;
  }
  if (plain) pieces.push({ text: plain, marked: false });
  return pieces;
}

/** How many were found, as a line over them says it. */
export function foundCount(count: number): string {
  return count === 0 ? 'Nothing is found' : count === 1 ? '1 found' : `${count} found`;
}

/** Something that looks through the app's things: its name, the filters it takes, and what it finds. */
export interface Searcher extends Named {
  name: string;
  filters?: readonly FilterSpec[];
  find(asked: Asked): readonly Found[] | Promise<readonly Found[]>;
}
