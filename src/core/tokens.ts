// Layout tokens (decision 0052): the values an app tunes by eye (how long a slide takes, where a slide's first line
// stands, how wide the content goes, how a slide too tall for its stage is fitted, the largest display type, the
// backdrop's density, speed and pops), as data an app may load from a file and apply while it runs, with no reload.
// Each token has one default, one check and, where it is one, the CSS variable it sets on the page's root; the parts
// read the variables (or, for what is not CSS, the values). Pure: the table, the checks and the variables. The app's
// `tokens` (`Tokens`, in `src/core/app.ts`) keeps the values and puts them on the root.

import type { Named } from './registry.ts';

/** What a token's value is: pixels, milliseconds, a plain number, a whole number of lines, or a share (0 to 100). */
export type TokenKind = 'px' | 'ms' | 'number' | 'lines' | 'share';

export interface Token extends Named {
  kind: TokenKind;
  /** What it is, in a sentence, for a person tuning it (and a file that says every token, commented out). */
  says: string;
  init: number;
  least: number;
  most: number;
  /**
   * The CSS variable it sets on the page's root, where it is one; a share is said in the container's height
   * (`16cqh`), so a part that is a size container reads it against its own height.
   */
  css?: string;
}

/** The kit's own tokens; an app defines its own beside them (`app.tokens.define`). */
export const KIT_TOKENS: readonly Token[] = [
  { id: 'slide-ms', kind: 'ms', says: 'How long going from one slide to another takes, the crossfade and its drift (the slow motion)', init: 560, least: 0, most: 3000, css: '--mg-motion-slow' },
  { id: 'stage-first-gap', kind: 'px', says: "The least room above a slide's first line, under whatever stands over the stage", init: 0, least: 0, most: 400, css: '--mg-stage-first-gap' },
  { id: 'stage-first-share', kind: 'share', says: "How far down the stage a slide's first line stands, in hundredths of its height, where that is lower than the gap", init: 0, least: 0, most: 50, css: '--mg-stage-first-share' },
  { id: 'stage-field-gap', kind: 'px', says: 'The room between the bottom of the stage and what stands under it (a field, or Back)', init: 8, least: 0, most: 120, css: '--mg-stage-field-gap' },
  { id: 'nav-gap', kind: 'px', says: "How far the stage's ‹ and › stand outside the content column", init: 14, least: 0, most: 200, css: '--mg-stage-nav-gap' },
  { id: 'content-width', kind: 'px', says: "The widest a slide's content goes; ‹ and › stand outside it on every slide", init: 1080, least: 320, most: 2400, css: '--mg-content-width' },
  { id: 'fit-cramped', kind: 'number', says: "A slide too tall for the stage has its fitted text set this much of its size first (the first fit level)", init: 0.86, least: 0.5, most: 1, css: '--mg-fit-cramped' },
  { id: 'fit-lines', kind: 'lines', says: 'Past that, its fitted text is cut to this many lines, with "more" (the second fit level)', init: 3, least: 1, most: 12, css: '--mg-fit-lines' },
  { id: 'clamp-lines', kind: 'lines', says: 'A long text stands as this many lines, with "more"', init: 2, least: 1, most: 12, css: '--mg-clamp-lines' },
  { id: 'display-max', kind: 'px', says: 'The display type at its largest (smaller on a narrow window)', init: 28, least: 14, most: 64, css: '--mg-display-max' },
  { id: 'backdrop-density', kind: 'number', says: "How many bubbles or petals, as a share of the number the window's size is given", init: 1, least: 0, most: 4 },
  { id: 'backdrop-speed', kind: 'number', says: 'How fast the bubbles drift or the petals fall, as a share', init: 1, least: 0, most: 4 },
  { id: 'backdrop-pops', kind: 'number', says: 'How likely a bubble is to pop at the end of its life rather than fade, 0 to 1', init: 0.5, least: 0, most: 1 },
];

const UNITS: Record<TokenKind, string> = { px: 'a number of pixels', ms: 'a number of milliseconds', number: 'a number', lines: 'a whole number of lines', share: 'a share of the height, in hundredths' };

/** Why `value` is not one `token` takes, in a sentence naming it, what it takes and its default; null where it is one. */
export function tokenRefusal(token: Token, value: unknown): string | null {
  const wants = `"${token.id}" is ${UNITS[token.kind]} from ${token.least} to ${token.most} (by default ${token.init})`;
  if (typeof value !== 'number' || !Number.isFinite(value)) return `${wants}, not ${JSON.stringify(value) ?? String(value)}.`;
  if (token.kind === 'lines' && !Number.isInteger(value)) return `${wants}, not ${value}.`;
  if (value < token.least || value > token.most) return `${wants}; ${value} is outside that.`;
  return null;
}

export interface TokensChecked {
  /** The values taken, by token. */
  taken: Record<string, number>;
  /** A sentence for each value not taken: a token there is none of, or a value it does not take. */
  refused: string[];
}

/**
 * The values of `said` that `tokens` take, each checked on its own: a bad one is refused with a sentence and the others
 * are still taken, so one slip in a file never loses the rest.
 */
export function checkTokens(tokens: readonly Token[], said: Record<string, unknown>): TokensChecked {
  const taken: Record<string, number> = {};
  const refused: string[] = [];
  for (const [id, value] of Object.entries(said)) {
    const token = tokens.find((one) => one.id === id);
    if (!token) {
      const near = tokens.find((one) => one.id.replace(/-/g, '_') === id || one.id === id.replace(/_/g, '-'));
      refused.push(`There is no token "${id}"${near ? `; did you mean "${near.id}"?` : `: the tokens are ${tokens.map((one) => one.id).join(', ')}.`}`);
      continue;
    }
    const why = tokenRefusal(token, value);
    if (why) refused.push(why);
    else taken[id] = value as number;
  }
  return { taken, refused };
}

/** A token's value as its CSS variable says it: `560ms`, `14px`, `16cqh`, or the number. */
export function cssValueOf(token: Token, value: number): string {
  return token.kind === 'px' ? `${value}px` : token.kind === 'ms' ? `${value}ms` : token.kind === 'share' ? `${value}cqh` : String(value);
}

/** Every CSS variable the tokens set, from their values (each token's `init` where it has none). */
export function tokensCss(tokens: readonly Token[], values: Record<string, number>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const one of tokens) if (one.css) out[one.css] = cssValueOf(one, values[one.id] ?? one.init);
  return out;
}

/**
 * A backdrop scene's options with the backdrop tokens an app set laid over them (density, speed, and pops where the
 * scene has them); a token never set leaves the scene's own value.
 */
export function backdropOptions<T extends object>(options: T, set: Record<string, number>, pops: boolean): T {
  const out: Record<string, unknown> = { ...(options as Record<string, unknown>) };
  if (set['backdrop-density'] !== undefined) out.density = set['backdrop-density'];
  if (set['backdrop-speed'] !== undefined) out.speed = set['backdrop-speed'];
  if (pops && set['backdrop-pops'] !== undefined) out.pops = set['backdrop-pops'];
  return out as T;
}

export interface TokensApplied extends TokensChecked {
  /** The tokens whose value changed. */
  changed: string[];
}

type Heard = (changed: readonly string[]) => void;
/** Where the CSS variables go (the page's root; a stand-in in a test). */
type Root = { style: { setProperty(name: string, value: string): void; removeProperty(name: string): void } };

/**
 * The tokens an app has and the values it gave them (`app.tokens`). `apply` takes what it is given while the app runs:
 * the CSS variables on the page's root change at once and whoever listens is told, so a part drawn from the values
 * (the backdrop) takes them too, with no reload. A value refused keeps the last good one, said in a sentence.
 */
export class Tokens {
  private table = new Map<string, Token>(KIT_TOKENS.map((one) => [one.id, one]));
  private said: Record<string, number> = {};
  private heard = new Set<Heard>();
  private root: () => Root | null;

  constructor(root?: () => Root | null) {
    this.root = root ?? (() => (typeof document === 'undefined' ? null : document.documentElement));
  }

  /** Adds a token of the app's own beside the kit's (or replaces one of its name); the function handed back takes it away. */
  define(token: Token): () => void {
    if (token.init < token.least || token.init > token.most) throw new Error(`The token "${token.id}" starts at ${token.init}, outside its own ${token.least} to ${token.most}.`);
    this.table.set(token.id, token);
    return () => {
      if (this.table.get(token.id) !== token) return;
      if (this.said[token.id] !== undefined) {
        if (token.css) this.root()?.style.removeProperty(token.css);
        delete this.said[token.id];
        for (const one of this.heard) one([token.id]);
      }
      this.table.delete(token.id);
    };
  }

  list(): Token[] {
    return [...this.table.values()];
  }

  /** A token's value: what was applied, else its default. */
  get(id: string): number {
    const token = this.table.get(id);
    if (!token) throw new Error(`There is no token "${id}": the tokens are ${this.list().map((one) => one.id).join(', ')}.`);
    return this.said[id] ?? token.init;
  }

  /** The values applied (not the defaults), for an app to keep or a part to lay over its own. */
  set(): Record<string, number> {
    return { ...this.said };
  }

  /** Every token's value. */
  values(): Record<string, number> {
    return Object.fromEntries(this.list().map((one) => [one.id, this.get(one.id)]));
  }

  /**
   * Applies values: each checked on its own, a refused one keeping its last good value. `whole` says the values given
   * are the whole look (a file read again): a token they do not name goes back to its default.
   */
  apply(values: Record<string, unknown>, ask: { whole?: boolean } = {}): TokensApplied {
    const { taken, refused } = checkTokens(this.list(), values);
    const next: Record<string, number> = ask.whole ? {} : { ...this.said };
    // Read whole, a value refused keeps its last good one rather than going back to the default.
    if (ask.whole) for (const id of Object.keys(values)) if (!(id in taken) && this.said[id] !== undefined) next[id] = this.said[id]!;
    Object.assign(next, taken);
    const changed = [...new Set([...Object.keys(this.said), ...Object.keys(next)])].filter((id) => this.said[id] !== next[id]);
    this.said = next;
    if (changed.length) {
      this.put(changed);
      for (const one of this.heard) one(changed);
    }
    return { taken, refused, changed };
  }

  /** Every token back to its default. */
  reset(): TokensApplied {
    return this.apply({}, { whole: true });
  }

  /** Hears each change, with the tokens it changed; the function handed back stops hearing. */
  listen(heard: Heard): () => void {
    this.heard.add(heard);
    return () => this.heard.delete(heard);
  }

  /** The CSS variables of the tokens changed, set on the root, or taken off where back to the default. */
  private put(changed: readonly string[]): void {
    const root = this.root();
    if (!root) return;
    for (const id of changed) {
      const token = this.table.get(id);
      if (!token?.css) continue;
      const value = this.said[id];
      if (value === undefined) root.style.removeProperty(token.css);
      else root.style.setProperty(token.css, cssValueOf(token, value));
    }
  }
}
