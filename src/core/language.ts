import { highlight } from './highlight.ts';
import type { CodeToken } from './highlight.ts';

export interface CodeOffer {
  name: string;
  detail?: string;
  insert: string;
  /** Replace [from, to), by default the word up to the caret. */
  from?: number;
  to?: number;
}

export interface CodeExplanation {
  title: string;
  detail: string;
}

interface StatefulLine {
  tokens: readonly CodeToken[];
  state: unknown;
}

/** All positions are UTF-16 offsets, as in a textarea. Return an array for independent lines,
 * or always a pair of tokens and immutable next state (initially undefined). On a state-only
 * pass over skipped lines the tokens may be empty. */
export interface CodeLanguage {
  names?: readonly string[];
  tokens?(line: string, state: unknown, stateOnly: boolean): readonly CodeToken[] | StatefulLine;
  offers?(text: string, at: number): readonly CodeOffer[];
  says?(text: string, at: number): CodeExplanation | null | undefined;
  goes?(text: string, at: number): number | null | undefined;
}

export function offerRange(text: string, at: number, offer: Pick<CodeOffer, 'from' | 'to'>): [number, number] {
  let from = offer.from ?? at;
  if (offer.from === undefined) while (from && /\w/.test(text[from - 1]!)) from--;
  return [from, offer.to ?? at];
}

/** Keep states, never a second coloured copy of the file. Independent rows need no prefix scan. */
export function languageLines(text: string, language: CodeLanguage,
  previous?: { language: CodeLanguage; rows: string[]; states: unknown[] }) {
  const rows = text.split('\n');
  const states: unknown[] = [undefined];
  // An edit leaves the state entering the first changed line intact.
  if (previous?.language === language) {
    for (let i = 0; i < previous.states.length - 1 && rows[i] === previous.rows[i]; i++) {
      states.push(previous.states[i + 1]);
    }
  }
  let carries = states.length > 1;
  function line(at: number): readonly CodeToken[] {
    const words = rows[at]!;
    const plain: CodeToken[] = [{ kind: 'plain', text: words }];
    if (!language.tokens) return plain;
    const scan = () => language.tokens!(words, states[at], false);
    let result = carries && at >= states.length ? undefined : scan();
    if (!result || 'state' in result) {
      carries = true;
      while (states.length <= at) {
        const i = states.length - 1;
        const next = language.tokens(rows[i]!, states[i], true);
        states.push('state' in next ? next.state : undefined);
        result = undefined;
      }
      result ??= scan();
      if ('state' in result) states[at + 1] = result.state;
    }
    const tokens = 'state' in result ? result.tokens : result;
    return tokens.map(t => t.text).join('') === words ? tokens : plain;
  }
  return { rows, line, language, states };
}

export function fenceTokens(text: string, lang: string, languages?: readonly CodeLanguage[]): readonly CodeToken[] {
  const language = languages?.find(one => one.names?.some(name => name.toLowerCase() === lang.toLowerCase()));
  if (!language) return highlight(text, lang);
  const lines = languageLines(text, language);
  const out: CodeToken[] = [];
  lines.rows.forEach((_, i) => {
    if (i) out.push({ kind: 'plain', text: '\n' });
    for (const token of lines.line(i)) out.push(token);
  });
  return out;
}
