// Markdown's inline parts (decision 0062): what a paragraph, a heading or a table's cell says, read into a tree of plain
// values, never HTML. Code spans, emphasis and strong (`*` and `_`), struck text (`~~`), underlined (`++`, as
// Mythwright's composer writes it), links inline, by reference and written bare, images, footnote references, hard
// breaks and backslash escapes. HTML written in the text is kept as text. A link's address is kept only where it is one a page may follow (`safeHref`).

/** A piece of a line. */
export type Inline =
  | { kind: 'text'; text: string }
  | { kind: 'code'; text: string }
  | { kind: 'em'; children: Inline[] }
  | { kind: 'strong'; children: Inline[] }
  | { kind: 'del'; children: Inline[] }
  | { kind: 'ins'; children: Inline[] }
  | { kind: 'link'; href: string; title?: string; children: Inline[] }
  | { kind: 'image'; src: string; alt: string; title?: string }
  | { kind: 'footref'; label: string }
  | { kind: 'break' };

/** Where a reference link's label leads (`[label]: address "title"`), labels kept in lower case. */
export type References = ReadonlyMap<string, { href: string; title?: string }>;

/** The label a reference is kept under: case and runs of spaces do not matter. */
export const labelOf = (label: string): string => label.trim().replace(/\s+/g, ' ').toLowerCase();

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

/** Where the bracket opened at `from` closes, minding nesting, escapes and code spans; -1 where it does not. */
function closing(text: string, from: number, open = '[', close = ']'): number {
  let depth = 0;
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
    if (one === open) depth += 1;
    else if (one === close) {
      depth -= 1;
      if (depth === 0) return at;
    }
  }
  return -1;
}

/** `(address "title")` read from `at` (the opening parenthesis): the address, its title and where it ends. */
function destination(text: string, at: number): { href: string; title?: string; end: number } | null {
  const end = closing(text, at, '(', ')');
  if (end < 0) return null;
  const inside = text.slice(at + 1, end).trim();
  const said = /^(<[^>]*>|\S+)(?:\s+("[^"]*"|'[^']*'|\([^)]*\)))?$/.exec(inside);
  if (!said && inside !== '') return null;
  const href = said ? said[1]!.replace(/^<|>$/g, '') : '';
  const title = said?.[2] ? said[2].slice(1, -1) : undefined;
  return { href: unescape(href), ...(title !== undefined ? { title: unescape(title) } : {}), end };
}

/** Emphasis by `*` and `_`, strong by two, struck by `~~`, underlined by `++`, the inner text read again. */
function delimited(text: string, at: number, refs: References): { node: Inline; end: number } | null {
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
      if (end < 0) break;
      let run = 1;
      while (text[end + run] === char) run += 1;
      const close = end + run - mark.length;
      const fits = mark === '~~' || mark === '++' ? run === 2 : mark.length === 2 ? run >= 2 : run !== 2;
      const before = text[end - 1]!;
      const next = text[end + run];
      const inWord = char === '_' && next !== undefined && /[\p{L}\p{N}]/u.test(next);
      if (fits && close > at + mark.length && !/\s/.test(before) && before !== '\\' && !inWord) {
        const children = parseInline(text.slice(at + mark.length, close), refs);
        const kind = mark === '~~' ? 'del' : mark === '++' ? 'ins' : mark.length === 2 ? 'strong' : 'em';
        return { node: { kind, children }, end: close + mark.length };
      }
      from = end + run;
    }
  }
  return null;
}

/** A line's inline parts, with the reference links the document defines. */
export function parseInline(text: string, refs: References = new Map()): Inline[] {
  const out: Inline[] = [];
  let plain = '';
  const flush = () => {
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
        plain += next;
        at += 2;
        continue;
      }
    }
    if (one === '\n') {
      // Two spaces or more at a line's end break it; else the line goes on as a space.
      if (/ {2,}$/.test(plain)) {
        plain = plain.replace(/ +$/, '');
        push({ kind: 'break' });
      } else {
        plain = plain.replace(/ +$/, '');
        plain += ' ';
      }
      at += 1;
      continue;
    }
    if (one === '`') {
      const run = /^`+/.exec(rest)![0];
      const end = text.indexOf(run, at + run.length);
      if (end > 0 && text[end + run.length] !== '`') {
        let code = text.slice(at + run.length, end).replace(/\n/g, ' ');
        if (/^ .*[^ ].* $/.test(code)) code = code.slice(1, -1);
        push({ kind: 'code', text: code });
        at = end + run.length;
        continue;
      }
      plain += run;
      at += run.length;
      continue;
    }
    if (one === '<') {
      const auto = /^<((?:https?:\/\/|mailto:)[^\s<>]+)>/i.exec(rest) ?? /^<([^\s<>@]+@[^\s<>@]+\.[^\s<>@]+)>/.exec(rest);
      if (auto) {
        const href = auto[1]!.includes(':') ? auto[1]! : `mailto:${auto[1]}`;
        push({ kind: 'link', href, children: [{ kind: 'text', text: auto[1]! }] });
        at += auto[0].length;
        continue;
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
    if (one === '[' || (one === '!' && text[at + 1] === '[')) {
      const image = one === '!';
      const open = at + (image ? 1 : 0);
      const close = closing(text, open);
      if (close > 0) {
        const label = text.slice(open + 1, close);
        let target: { href: string; title?: string } | null = null;
        let end = close + 1;
        if (text[close + 1] === '(') {
          const said = destination(text, close + 1);
          if (said) {
            target = said;
            end = said.end + 1;
          }
        } else {
          const ref = /^\[([^\]]*)\]/.exec(text.slice(close + 1));
          const key = labelOf(ref && ref[1] ? ref[1] : label);
          const found = refs.get(key);
          if (found) {
            target = found;
            end = close + 1 + (ref ? ref[0].length : 0);
          }
        }
        if (target) {
          if (image) push({ kind: 'image', src: target.href, alt: unescape(label.replace(/[*_`~]/g, '')), ...(target.title !== undefined ? { title: target.title } : {}) });
          else {
            const children = parseInline(label, refs);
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
    if (one === '*' || one === '_' || one === '~' || (one === '+' && text[at + 1] === '+')) {
      const found = delimited(text, at, refs);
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
    plain += one;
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
