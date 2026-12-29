// Markdown's inline parts (decision 0062): what a paragraph, a heading or a table's cell says, read into a tree of plain
// values, never HTML. Code spans, emphasis and strong (`*` and `_`), struck text (`~~`), underlined (`++`, as
// Mythwright's composer writes it), links inline, by reference and written bare, images, footnote references, hard
// breaks and backslash escapes. A letter lower or higher is written `<sub>…</sub>` or `<sup>…</sup>` (decision 0219);
// all other HTML written in the text is kept as text. A link's address is kept only where it is one a page may follow
// (`safeHref`).

/** A piece of a line. */
export type Inline =
  | { kind: 'text'; text: string }
  | { kind: 'code'; text: string }
  | { kind: 'em'; children: Inline[] }
  | { kind: 'strong'; children: Inline[] }
  | { kind: 'del'; children: Inline[] }
  | { kind: 'ins'; children: Inline[] }
  | { kind: 'sub'; children: Inline[] }
  | { kind: 'sup'; children: Inline[] }
  | { kind: 'link'; href: string; title?: string; children: Inline[] }
  | { kind: 'image'; src: string; alt: string; title?: string }
  | { kind: 'footref'; label: string }
  | { kind: 'break' };

/** Where a reference link's label leads (`[label]: address "title"`), labels kept in lower case. */
export type References = ReadonlyMap<string, { href: string; title?: string }>;

/** The label a reference is kept under: case and runs of spaces do not matter. */
export const labelOf = (label: string): string => label.trim().replace(/\s+/g, ' ').toLowerCase();

/**
 * How deep things may stand in each other (moonglass-377): quotes, lists and footnotes together, and links and emphasis
 * together. A mark past it is words, so that nothing anybody writes is more than the reader or the page can hold.
 */
export const DEEPEST = 100;

/**
 * An address a link may lead to, or null: http, https and mailto, an address on the same site (`/a`, `./a`, `a/b`) or
 * a place on the page (`#a`). Anything that would run (`javascript:`, `data:`, `vbscript:`) or another scheme is not.
 */
export function safeHref(href: string): string | null {
  const said = href.trim();
  if (!said) return null;
  // Spaces and controls hidden inside a scheme are what browsers forgive; take them out before reading it.
  const bare = said.replace(/[\u0000-\u0020]/g, '').toLowerCase();
  // A colon before any slash, question mark or hash says a scheme, however it is spelled: only three are let through.
  const head = bare.split(/[/?#]/)[0]!;
  if (!head.includes(':')) return said;
  return /^(https?|mailto):/.test(bare) ? said : null;
}

/** An image's address the page may load: the app's own, a `blob:` or a picture's `data:`; anything else is null. */
export function loadableImage(src: string | null): string | null {
  if (src === null) return null;
  const bare = src.trim().toLowerCase();
  if (bare.startsWith('blob:') || bare.startsWith('data:image/')) return src;
  return safeHref(src) !== null && !bare.startsWith('mailto:') ? src : null;
}

const ESCAPABLE = '\\`*_{}[]()#+-.!|~<>"\'';

/** Text with its backslash escapes undone. */
function unescape(text: string): string {
  return text.replace(/\\(.)/g, (all, one: string) => (ESCAPABLE.includes(one) ? one : all));
}

/**
 * Where the bracket of one kind opened at a place closes, minding nesting, escapes and code spans; -1 where it does not.
 * One look answers for every opener it passes, and they are kept, so that none is looked from again.
 */
function bracketsIn(text: string, open: string, close: string): (from: number) => number {
  const found = new Map<number, number>();
  return (from) => {
    const kept = found.get(from);
    if (kept !== undefined) return kept;
    const opened: number[] = [];
    for (let at = from; at < text.length; at += 1) {
      const one = text[at];
      if (one === '\\') {
        at += 1;
        continue;
      }
      if (one === '`') {
        const run = /^`+/.exec(text.slice(at))![0];
        const end = text.indexOf(run, at + run.length);
        if (end > 0) at = end + run.length - 1;
        continue;
      }
      if (one === open) {
        const known = found.get(at);
        if (known === undefined) opened.push(at);
        // One that never closes keeps those round it open; one that does is passed over whole.
        else if (known < 0) break;
        else at = known;
      } else if (one === close) {
        found.set(opened.pop()!, at);
        if (!opened.length) return at;
      }
    }
    for (const one of opened) found.set(one, -1);
    return -1;
  };
}

/** What one text's marks have been found to have, kept so that no opener looks for it again. */
function lookedIn(text: string) {
  return {
    bracket: bracketsIn(text, '[', ']'),
    parenthesis: bracketsIn(text, '(', ')'),
    /** The marks an opener has found no closer for. */
    spent: new Set<string>(),
    /** The last run of each mark's character that was counted. */
    runs: new Map<string, { from: number; to: number }>(),
  };
}
type Looked = ReturnType<typeof lookedIn>;

/** `(address "title")` read from `at` (the opening parenthesis): the address, its title and where it ends. */
function destination(text: string, at: number, looked: Looked): { href: string; title?: string; end: number } | null {
  const end = looked.parenthesis(at);
  if (end < 0) return null;
  const inside = text.slice(at + 1, end).trim();
  const said = /^(<[^>]*>|\S+)(?:\s+("[^"]*"|'[^']*'|\([^)]*\)))?$/.exec(inside);
  if (!said && inside !== '') return null;
  const href = said ? said[1]!.replace(/^<|>$/g, '') : '';
  const title = said?.[2] ? said[2].slice(1, -1) : undefined;
  return { href: unescape(href), ...(title !== undefined ? { title: unescape(title) } : {}), end };
}

/** Emphasis by `*` and `_`, strong by two, struck by `~~`, underlined by `++`, the inner text read again. */
function delimited(text: string, at: number, refs: References, depth: number, looked: Looked): { node: Inline; end: number } | null {
  const marks = ['**', '__', '~~', '++', '*', '_'] as const;
  for (const mark of marks) {
    if (!text.startsWith(mark, at)) continue;
    const after = text[at + mark.length];
    if (after === undefined || /\s/.test(after)) continue;
    // `_` inside a word is part of the word (snake_case).
    if (mark[0] === '_' && at > 0 && /[\p{L}\p{N}]/u.test(text[at - 1]!)) continue;
    // The closer is the last of a run of the mark's character: `**bold *em***` closes the strong after the em.
    const char = mark[0]!;
    let from = at + mark.length;
    while (from < text.length) {
      const end = text.indexOf(char, from);
      // A run further on fits or not whoever opened before it. Where an earlier opener found none, only the run this
      // opener's own mark begins, which is cut short and so may yet fit, is left to try.
      if (end < 0 || (looked.spent.has(mark) && end !== from)) break;
      let counted = looked.runs.get(char);
      if (!counted || end < counted.from || end >= counted.to) {
        let stop = end + 1;
        while (text[stop] === char) stop += 1;
        counted = { from: end, to: stop };
        looked.runs.set(char, counted);
      }
      const run = counted.to - end;
      const close = end + run - mark.length;
      const fits = mark === '~~' || mark === '++' ? run === 2 : mark.length === 2 ? run >= 2 : run !== 2;
      const before = text[end - 1]!;
      const next = text[end + run];
      const inWord = char === '_' && next !== undefined && /[\p{L}\p{N}]/u.test(next);
      if (fits && close > at + mark.length && !/\s/.test(before) && before !== '\\' && !inWord) {
        const children = read(text.slice(at + mark.length, close), refs, depth + 1);
        const kind = mark === '~~' ? 'del' : mark === '++' ? 'ins' : mark.length === 2 ? 'strong' : 'em';
        return { node: { kind, children }, end: close + mark.length };
      }
      from = end + run;
    }
    looked.spent.add(mark);
  }
  return null;
}

/** A line's inline parts, with the reference links the document defines. */
export function parseInline(text: string, refs: References = new Map()): Inline[] {
  return read(text, refs, 0);
}

/**
 * Whether a code span's words have a space at both ends to take off, and more than spaces between. A line or paragraph
 * separator may stand there once. Read once, where a pattern went back over a long run of spaces (moonglass-379).
 */
function paddedCode(code: string): boolean {
  if (code.length < 3 || !code.startsWith(' ') || !code.endsWith(' ')) return false;
  const inner = code.slice(1, -1);
  const ends = inner.match(/[\r\u2028\u2029]/g);
  return ends ? ends.length === 1 : /[^ ]/.test(inner);
}

/** `<name@host.tld>` at the start: the host's dot is looked for once the host is read whole, not from each place. */
function mailIn(rest: string): RegExpExecArray | null {
  const found = /^<([^\s<>@]+@([^\s<>@]+))>/.exec(rest);
  return found && found[2]!.slice(1, -1).includes('.') ? found : null;
}

/** `<sub>` or `<sup>` at the start, written exactly so. */
const SMALL = /^<(su[bp])>/;

/**
 * Where the closer of a `<sub>` or `<sup>` begins, looked for from the end of its opener; -1 where there is none, or
 * where another of either opener comes first. A closer in a code span or after a backslash is none. It never looks past
 * the next opener, so all the openers of a text together read it once.
 */
function smallCloser(text: string, from: number, kind: string): number {
  for (let at = from; at < text.length; at += 1) {
    const one = text[at]!;
    if (one === '\\') {
      if (ESCAPABLE.includes(text[at + 1]!)) at += 1;
    } else if (one === '`') {
      let stop = at + 1;
      while (text[stop] === '`') stop += 1;
      const run = text.slice(at, stop);
      const end = text.indexOf(run, stop);
      at = (end > 0 && text[end + run.length] !== '`' ? end + run.length : stop) - 1;
    } else if (one === '<') {
      if (text.startsWith(`</${kind}>`, at)) return at;
      if (text.startsWith('<sub>', at) || text.startsWith('<sup>', at)) return -1;
    }
  }
  return -1;
}

/** Whether there is what a lowered or raised letter may not hold: an image, a footnote's number or a line break. */
const unfitSmall = (nodes: readonly Inline[]): boolean =>
  nodes.some((one) => one.kind === 'image' || one.kind === 'footref' || one.kind === 'break' || ('children' in one && unfitSmall(one.children)));

/** `parseInline`, for words that stand in `depth` links and emphasis. */
function read(text: string, refs: References, depth: number): Inline[] {
  const looked = lookedIn(text);
  const out: Inline[] = [];
  // The words so far, and the spaces at their end, counted apart: a line's end asks about them without reading the words
  // again, which made many short lines take time about the square of their length (moonglass-379).
  let plain = '';
  let spaces = 0;
  const say = (words: string) => {
    if (words === ' ') spaces += 1;
    else {
      plain += ' '.repeat(spaces) + words;
      spaces = 0;
    }
  };
  const flush = () => {
    plain += ' '.repeat(spaces);
    spaces = 0;
    if (plain) out.push({ kind: 'text', text: plain });
    plain = '';
  };
  const push = (node: Inline) => {
    flush();
    out.push(node);
  };
  let at = 0;
  while (at < text.length) {
    const one = text[at]!;
    const rest = text.slice(at);
    if (one === '\\') {
      const next = text[at + 1];
      if (next === '\n') {
        push({ kind: 'break' });
        at += 2;
        continue;
      }
      if (next !== undefined && ESCAPABLE.includes(next)) {
        say(next);
        at += 2;
        continue;
      }
    }
    if (one === '\n') {
      // Two spaces or more at a line's end break it; else the line goes on as a space.
      if (spaces >= 2) {
        spaces = 0;
        push({ kind: 'break' });
      } else spaces = 1;
      at += 1;
      continue;
    }
    if (one === '`') {
      const run = /^`+/.exec(rest)![0];
      const end = text.indexOf(run, at + run.length);
      if (end > 0 && text[end + run.length] !== '`') {
        let code = text.slice(at + run.length, end).replace(/\n/g, ' ');
        if (paddedCode(code)) code = code.slice(1, -1);
        push({ kind: 'code', text: code });
        at = end + run.length;
        continue;
      }
      say(run);
      at += run.length;
      continue;
    }
    if (one === '<') {
      const auto = /^<((?:https?:\/\/|mailto:)[^\s<>]+)>/i.exec(rest) ?? mailIn(rest);
      if (auto) {
        const href = auto[1]!.includes(':') ? auto[1]! : `mailto:${auto[1]}`;
        push({ kind: 'link', href, children: [{ kind: 'text', text: auto[1]! }] });
        at += auto[0].length;
        continue;
      }
      const small = depth < DEEPEST ? SMALL.exec(rest) : null;
      if (small) {
        const kind = small[1] as 'sub' | 'sup';
        const from = at + small[0].length;
        const close = smallCloser(text, from, kind);
        const inner = close < 0 ? '' : text.slice(from, close);
        if (inner.trim() !== '') {
          const children = read(inner, refs, depth + 1);
          if (!unfitSmall(children)) {
            push({ kind, children });
            at = close + kind.length + 3;
            continue;
          }
        }
      }
    }
    if (one === '[' && text[at + 1] === '^') {
      const end = text.indexOf(']', at);
      const label = end > 0 ? text.slice(at + 2, end) : '';
      if (label && !/[\s\]]/.test(label)) {
        push({ kind: 'footref', label });
        at = end + 1;
        continue;
      }
    }
    if ((one === '[' && depth < DEEPEST) || (one === '!' && text[at + 1] === '[')) {
      const image = one === '!';
      const open = at + (image ? 1 : 0);
      const close = looked.bracket(open);
      if (close > 0) {
        const label = text.slice(open + 1, close);
        let target: { href: string; title?: string } | null = null;
        let end = close + 1;
        if (text[close + 1] === '(') {
          const said = destination(text, close + 1, looked);
          if (said) {
            target = said;
            end = said.end + 1;
          }
        } else {
          const ref = /^\[([^\]]*)\]/.exec(text.slice(close + 1));
          const name = ref && ref[1] ? ref[1] : label;
          // No reference's label has a `]` in it, so words that do are not made into one, however long they are.
          const found = name.lastIndexOf(']') < 0 ? refs.get(labelOf(name)) : undefined;
          if (found) {
            target = found;
            end = close + 1 + (ref ? ref[0].length : 0);
          }
        }
        if (target) {
          if (image) push({ kind: 'image', src: target.href, alt: unescape(label.replace(/[*_`~]/g, '')), ...(target.title !== undefined ? { title: target.title } : {}) });
          else {
            const children = read(label, refs, depth + 1);
            const href = safeHref(target.href);
            // A link to an address a page may not follow keeps its words, and nothing more.
            if (href === null) {
              flush();
              out.push(...children);
            } else push({ kind: 'link', href, ...(target.title !== undefined ? { title: target.title } : {}), children });
          }
          at = end;
          continue;
        }
      }
    }
    if (depth < DEEPEST && (one === '*' || one === '_' || one === '~' || (one === '+' && text[at + 1] === '+'))) {
      const found = delimited(text, at, refs, depth, looked);
      if (found) {
        push(found.node);
        at = found.end;
        continue;
      }
    }
    // An address written bare, at a word's start: linked, without what ends a sentence after it.
    if ((one === 'h' || one === 'w') && (at === 0 || /[\s(]/.test(text[at - 1]!))) {
      const bare = /^(?:https?:\/\/|www\.)[^\s<]*[^\s<.,:;"')\]!?*_~]/i.exec(rest);
      if (bare) {
        const href = bare[0].startsWith('www.') ? `https://${bare[0]}` : bare[0];
        push({ kind: 'link', href, children: [{ kind: 'text', text: bare[0] }] });
        at += bare[0].length;
        continue;
      }
    }
    say(one);
    at += 1;
  }
  flush();
  return out;
}

/** The words of inline parts, as plain text (a heading's anchor, an image's alt). */
export function plainOf(nodes: readonly Inline[]): string {
  return nodes
    .map((one) => {
      if (one.kind === 'text' || one.kind === 'code') return one.text;
      if (one.kind === 'image') return one.alt;
      if (one.kind === 'break') return ' ';
      if (one.kind === 'footref') return '';
      return plainOf(one.children);
    })
    .join('');
}
