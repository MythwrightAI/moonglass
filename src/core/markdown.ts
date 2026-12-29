// Markdown read into plain values (decision 0062), for the kit's prose to draw: headings, paragraphs, quotes, lists
// with task items, code fenced and indented, rules, tables, footnotes and reference links. Nothing here makes HTML:
// HTML written in the text is kept as text, but for `<sub>` and `<sup>`, read into values as every mark is (decision
// 0219); a link's address is kept only where a page may follow it, and an image is only its address and words, which the
// app resolves or not. Pure, with its cases (`test/markdown.test.ts`).

import type { Inline, References } from './inline.ts';
import { DEEPEST, labelOf, parseInline, plainOf } from './inline.ts';

export type { Inline } from './inline.ts';
export { parseInline, plainOf, safeHref } from './inline.ts';

export type Align = 'left' | 'center' | 'right' | null;

/** A list's item: its blocks, and whether it is a task (`[ ]` or `[x]`) and done. */
export interface ListItem {
  task: boolean | null;
  children: Block[];
}

export type Block =
  | { kind: 'heading'; level: 1 | 2 | 3 | 4 | 5 | 6; id: string; children: Inline[] }
  | { kind: 'paragraph'; children: Inline[] }
  | { kind: 'quote'; children: Block[] }
  | { kind: 'list'; ordered: boolean; start: number; tight: boolean; items: ListItem[] }
  | { kind: 'code'; lang: string; text: string }
  | { kind: 'rule' }
  | { kind: 'table'; align: Align[]; head: Inline[][]; rows: Inline[][][] }
  | { kind: 'html'; text: string };

/** A footnote: its label as written, its number by first reference, and what it says. */
export interface Footnote {
  label: string;
  number: number;
  children: Block[];
}

export interface MarkdownDocument {
  blocks: Block[];
  /** The footnotes referred to, in the order of their numbers; one never referred to is left out. */
  footnotes: Footnote[];
}

/** A block before its inline parts are read: a paragraph's or a heading's text kept raw until the references are known. */
type Raw =
  | { kind: 'heading'; level: 1 | 2 | 3 | 4 | 5 | 6; text: string }
  | { kind: 'paragraph'; text: string }
  | { kind: 'quote'; children: Raw[] }
  | { kind: 'list'; ordered: boolean; start: number; tight: boolean; items: { task: boolean | null; offset?: number; children: Raw[] }[] }
  | { kind: 'code'; lang: string; text: string }
  | { kind: 'rule' }
  | { kind: 'table'; align: Align[]; head: string[]; rows: string[][] }
  | { kind: 'html'; text: string };

interface Gathered {
  refs: Map<string, { href: string; title?: string }>;
  notes: Map<string, Raw[]>;
  lineEnds?: number[];
}

const FENCE_OPEN = /^( {0,3})(`{3,}|~{3,})/;
const ATX_OPEN = /^ {0,3}(#{1,6})/;
const RULE = /^ {0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$/;
const QUOTE = /^ {0,3}> ?/;
// The spaces after the mark are taken all at once, so that a long run is not given back a space at a time.
const ITEM = /^( {0,3})([-+*]|\d{1,9}[.)])(?:([ \t]+)(?![ \t])(.*)|$)/;
const SETEXT = /^ {0,3}(=+|-+)[ \t]*$/;
const HTML = /^ {0,3}<(?:\/?[a-zA-Z][\w-]*(?:[\s/>]|$)|!--)/;
/** A line beginning with a lowered or raised letter's mark, which is a paragraph's words and no block of HTML. */
const SMALL = /^ {0,3}<\/?su[bp]>/;
const beginsHtml = (line: string) => HTML.test(line) && !SMALL.test(line);
const REF = /^ {0,3}\[([^\]^][^\]]*)\]:[ \t]*(<[^>]*>|\S+)(?:[ \t]+("[^"]*"|'[^']*'|\([^)]*\)))?[ \t]*$/;
const NOTE = /^ {0,3}\[\^([^\]\s]+)\]:[ \t]?(.*)$/;
// The spaces after a cell are one run, shared out between two patterns only where a last `|` parts them.
const DELIMITER = /^ {0,3}\|?[ \t]*:?-+:?[ \t]*(?:\|[ \t]*:?-+:?[ \t]*)*(?:\|[ \t]*)?$/;

const blank = (line: string) => /^[ \t]*$/.test(line);
/** A line with its tabs made spaces, to the next stop of four. */
const untab = (line: string) => line.replace(/^[ \t]+/, (lead) => lead.replace(/\t/g, '    '));
const indentOf = (line: string) => /^ */.exec(untab(line))![0].length;
/** A line with up to `n` spaces of indent taken off. */
const dedent = (line: string, n: number) => {
  const flat = untab(line);
  const lead = Math.min(n, indentOf(flat));
  return flat.slice(lead);
};

/**
 * Words without the spaces and tabs at their end, looked for from the end: a pattern for it looks again from every space
 * of a run that does not end the words (moonglass-379).
 */
function trimEndBlank(text: string): string {
  let end = text.length;
  while (end > 0 && (text[end - 1] === ' ' || text[end - 1] === '\t')) end -= 1;
  return text.slice(0, end);
}

/** A line that opens a code fence: its indent, its mark and its language. No backtick may follow the mark. */
function fenceOf(line: string): { lead: string; mark: string; lang: string } | null {
  const open = FENCE_OPEN.exec(line);
  if (!open) return null;
  const rest = line.slice(open[0].length);
  if (rest.includes('`')) return null;
  return { lead: open[1]!, mark: open[2]!, lang: /^\s*(\S*)/.exec(rest)![1]! };
}

/** A line that is a heading by its `#`: how many, and its words without a closing run of `#`. */
function atxOf(line: string): { level: number; text: string } | null {
  const open = ATX_OPEN.exec(line);
  if (!open) return null;
  const rest = line.slice(open[0].length);
  if (rest && rest[0] !== ' ' && rest[0] !== '\t') return null;
  let text = trimEndBlank(rest.replace(/^[ \t]+/, ''));
  let closing = text.length;
  while (closing > 0 && text[closing - 1] === '#') closing -= 1;
  if (closing < text.length && (text[closing - 1] === ' ' || text[closing - 1] === '\t')) text = trimEndBlank(text.slice(0, closing));
  // A line or paragraph separator, or a lone return, ends a heading's line: such a line is none.
  if (/[\r\u2028\u2029]/.test(text)) return null;
  return { level: open[1]!.length, text: text.trim() };
}

/** The cells of a table's row, an escaped `|` kept in its cell. */
function cells(line: string): string[] {
  let said = line.trim();
  if (said.startsWith('|')) said = said.slice(1);
  if (said.endsWith('|') && !said.endsWith('\\|')) said = said.slice(0, -1);
  const out: string[] = [];
  let cell = '';
  let code = false;
  for (let at = 0; at < said.length; at += 1) {
    const one = said[at]!;
    if (one === '\\' && said[at + 1] === '|') {
      cell += '|';
      at += 1;
    } else if (one === '`') {
      code = !code;
      cell += one;
    } else if (one === '|' && !code) {
      out.push(cell.trim());
      cell = '';
    } else cell += one;
  }
  out.push(cell.trim());
  return out;
}

/** Whether a line begins a block that ends a paragraph before it; where `full`, a quote's or a list's mark is words. */
function interrupts(line: string, full = false): boolean {
  if (fenceOf(line) || atxOf(line) ||RULE.test(line) || beginsHtml(line)) return true;
  if (full) return false;
  if (QUOTE.test(line)) return true;
  const item = ITEM.exec(line);
  // An ordered item interrupts a paragraph only from 1, and an empty item never does.
  return Boolean(item && item[4] && (!/\d/.test(item[2]!) || /^1[.)]$/.test(item[2]!)));
}

/**
 * The blocks of some lines, references and footnotes gathered as they are met. `depth` counts the quotes, lists and
 * footnotes these lines stand in: at `DEEPEST` no more of them begin, and their marks are words (moonglass-377).
 */
function blocksOf(lines: readonly string[], gathered: Gathered, firstLine = 0, depth = 0): Raw[] {
  const full = depth >= DEEPEST;
  // Once a search for --> reaches the end, later openers in this container cannot close either.
  let noCloser = false;
  const out: Raw[] = [];
  let at = 0;
  while (at < lines.length) {
    const line = lines[at]!;
    if (blank(line)) {
      at += 1;
      continue;
    }
    const fence = fenceOf(line);
    if (fence) {
      const { lead, mark } = fence;
      const body: string[] = [];
      at += 1;
      const closes = new RegExp(`^ {0,3}${mark[0] === '`' ? '`' : '~'}{${mark.length},}[ \\t]*$`);
      while (at < lines.length && !closes.test(lines[at]!)) body.push(dedent(lines[at++]!, lead.length));
      at += 1;
      out.push({ kind: 'code', lang: fence.lang.toLowerCase(), text: body.join('\n') });
      continue;
    }
    const atx = atxOf(line);
    if (atx) {
      out.push({ kind: 'heading', level: atx.level as 1, text: atx.text });
      at += 1;
      continue;
    }
    if (RULE.test(line)) {
      out.push({ kind: 'rule' });
      at += 1;
      continue;
    }
    if (!full && QUOTE.test(line)) {
      const inner: string[] = [];
      while (at < lines.length && !blank(lines[at]!) && (QUOTE.test(lines[at]!) || !interrupts(lines[at]!))) {
        inner.push(lines[at]!.replace(QUOTE, ''));
        at += 1;
      }
      out.push({ kind: 'quote', children: blocksOf(inner, gathered, firstLine + at - inner.length, depth + 1) });
      continue;
    }
    if (!full && ITEM.test(line)) {
      const [list, next] = listFrom(lines, at, gathered, firstLine, depth);
      out.push(list);
      at = next;
      continue;
    }
    if (indentOf(line) >= 4) {
      const body: string[] = [];
      while (at < lines.length && (blank(lines[at]!) || indentOf(lines[at]!) >= 4)) body.push(dedent(lines[at++]!, 4));
      while (body.length && blank(body.at(-1)!)) body.pop();
      out.push({ kind: 'code', lang: '', text: body.join('\n') });
      continue;
    }
    const note = full ? null : NOTE.exec(line);
    if (note) {
      const body = [note[2]!];
      at += 1;
      while (at < lines.length && (indentOf(lines[at]!) >= 4 || (blank(lines[at]!) && at + 1 < lines.length && indentOf(lines[at + 1]!) >= 4) || (!blank(lines[at]!) && !blank(lines[at - 1]!) && !interrupts(lines[at]!) && !NOTE.test(lines[at]!)))) {
        body.push(dedent(lines[at]!, 4));
        at += 1;
      }
      const label = labelOf(note[1]!);
      if (!gathered.notes.has(label)) gathered.notes.set(label, blocksOf(body, gathered, firstLine + at - body.length, depth + 1));
      continue;
    }
    const ref = REF.exec(line);
    if (ref) {
      const label = labelOf(ref[1]!);
      const href = ref[2]!.replace(/^<|>$/g, '');
      if (!gathered.refs.has(label)) gathered.refs.set(label, { href, ...(ref[3] ? { title: ref[3].slice(1, -1) } : {}) });
      at += 1;
      continue;
    }
    if (beginsHtml(line)) {
      const from = at;
      if (!noCloser && line.trimStart().startsWith('<!--')) {
        let end = at;
        while (end < lines.length && lines[end]!.indexOf('-->', end === from ? line.indexOf('<!--') + 4 : 0) < 0) end += 1;
        if (end < lines.length) at = end + 1;
        else noCloser = true;
      }
      // Other HTML and unfinished comments keep their old boundary.
      if (at === from) while (at < lines.length && !blank(lines[at]!)) at += 1;
      out.push({ kind: 'html', text: lines.slice(from, at).join('\n') });
      continue;
    }
    if (line.includes('|') && at + 1 < lines.length && DELIMITER.test(lines[at + 1]!)) {
      const head = cells(line);
      const align = cells(lines[at + 1]!).map((one): Align => (one.startsWith(':') && one.endsWith(':') ? 'center' : one.endsWith(':') ? 'right' : one.startsWith(':') ? 'left' : null));
      if (align.length === head.length) {
        at += 2;
        const rows: string[][] = [];
        while (at < lines.length && !blank(lines[at]!) && lines[at]!.includes('|') && !interrupts(lines[at]!, full)) {
          const row = cells(lines[at++]!);
          rows.push(head.map((_, column) => row[column] ?? ''));
        }
        out.push({ kind: 'table', align, head, rows });
        continue;
      }
    }
    // A paragraph: lines until a blank one or a block that interrupts it; a line of = or - under it makes it a heading.
    const text: string[] = [line];
    at += 1;
    let heading: 1 | 2 | null = null;
    while (at < lines.length && !blank(lines[at]!)) {
      const setext = SETEXT.exec(lines[at]!);
      if (setext) {
        heading = setext[1]![0] === '=' ? 1 : 2;
        at += 1;
        break;
      }
      if (interrupts(lines[at]!, full)) break;
      text.push(lines[at]!);
      at += 1;
    }
    const said = trimEndBlank(text.map((one) => one.replace(/^[ \t]+/, '')).join('\n'));
    out.push(heading ? { kind: 'heading', level: heading, text: said } : { kind: 'paragraph', text: said });
  }
  return out;
}

/** A list from the item at `from`: its items, how they are spaced, and the line after it. */
function listFrom(lines: readonly string[], from: number, gathered: Gathered, firstLine: number, depth: number): [Raw, number] {
  const first = ITEM.exec(lines[from]!)!;
  const ordered = /\d/.test(first[2]!);
  const mark = ordered ? first[2]!.slice(-1) : first[2]!;
  const items: { task: boolean | null; offset?: number; children: Raw[] }[] = [];
  let tight = true;
  let at = from;
  while (at < lines.length) {
    const item = ITEM.exec(lines[at]!);
    if (!item || (ordered ? !/\d/.test(item[2]!) || item[2]!.slice(-1) !== mark : item[2] !== mark)) break;
    // What the item says stands at its content's indent: its marker and the spaces after (one, where there are five or more).
    const gap = item[3] ? untab(item[3]).length : 1;
    const width = item[1]!.length + item[2]!.length + (gap > 4 || !item[4] ? 1 : gap);
    const lineNumber = firstLine + at;
    const body: string[] = [item[4] ?? ''];
    at += 1;
    let sawBlank = false;
    while (at < lines.length) {
      const line = lines[at]!;
      if (blank(line)) {
        body.push('');
        sawBlank = true;
        at += 1;
        continue;
      }
      if (indentOf(line) >= width) {
        if (sawBlank && body.some((one) => !blank(one))) tight = false;
        body.push(dedent(line, width));
        sawBlank = false;
        at += 1;
        continue;
      }
      // A lazy line goes on the paragraph before it.
      if (!sawBlank && !interrupts(line) && !ITEM.test(line)) {
        body.push(line.trim());
        at += 1;
        continue;
      }
      break;
    }
    while (body.length && blank(body.at(-1)!)) body.pop();
    let task: boolean | null = null;
    const checked = /^\[([ xX])\](?:[ \t]+|$)/.exec(body[0] ?? '');
    if (checked) {
      task = checked[1] !== ' ';
      body[0] = body[0]!.slice(checked[0].length);
    }
    // Containers strip prefixes. Count back from the untouched end of the line to the mark in [ ].
    const offset = checked && gathered.lineEnds ? gathered.lineEnds[lineNumber]! - item[4]!.length + 1 : undefined;
    items.push({ task, offset, children: blocksOf(body, gathered, lineNumber, depth + 1) });
    // A blank line between two items makes the list loose.
    if (sawBlank && at < lines.length && ITEM.test(lines[at]!)) tight = false;
  }
  return [{ kind: 'list', ordered, start: ordered ? Number.parseInt(first[2]!, 10) : 1, tight, items }, at];
}

/** A heading's anchor: its words in lower case, joined by hyphens, a second of the same name numbered. */
export function slugOf(text: string, taken: Map<string, number>): string {
  const base = text.toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, '').trim().replace(/\s+/g, '-') || 'section';
  const seen = taken.get(base) ?? 0;
  taken.set(base, seen + 1);
  return seen ? `${base}-${seen + 1}` : base;
}

/** Markdown read into blocks and footnotes. */
export function parseMarkdown(source: string): MarkdownDocument {
  return readMarkdown(source);
}

/** Offsets of the marks inside task boxes in the order Prose gives tasks their numbers, including nested items and notes. */
export function taskOffsetsOf(source: string): number[] {
  const offsets: number[] = [];
  readMarkdown(source, offsets);
  return offsets;
}

function readMarkdown(source: string, tasks?: number[]): MarkdownDocument {
  const gathered: Gathered = { refs: new Map(), notes: new Map() };
  if (tasks) gathered.lineEnds = [...source.matchAll(/\r\n?|\n|$/g)].map((end) => end.index);
  const raw = blocksOf(source.replace(/\r\n?/g, '\n').split('\n'), gathered);
  const refs: References = gathered.refs;
  const slugs = new Map<string, number>();
  const numbered = new Map<string, number>();
  const footnotes: Footnote[] = [];

  /** A footnote reference numbered as it is met; one to a note that is not there is kept as its words. */
  const footref = (one: Extract<Inline, { kind: 'footref' }>): Inline => {
    const label = labelOf(one.label);
    if (!gathered.notes.has(label)) return { kind: 'text', text: `[^${one.label}]` };
    if (!numbered.has(label)) {
      numbered.set(label, numbered.size + 1);
      footnotes.push({ label: one.label, number: numbered.size, children: [] });
    }
    return one;
  };
  const walk = (one: Inline): Inline => (one.kind === 'footref' ? footref(one) : 'children' in one ? { ...one, children: one.children.map(walk) } : one);
  const inline = (text: string): Inline[] => parseInline(text, refs).map(walk);

  const resolve = (one: Raw): Block => {
    switch (one.kind) {
      case 'heading': {
        const children = inline(one.text);
        return { kind: 'heading', level: one.level, id: slugOf(plainOf(children), slugs), children };
      }
      case 'paragraph':
        return { kind: 'paragraph', children: inline(one.text) };
      case 'quote':
        return { kind: 'quote', children: one.children.map(resolve) };
      case 'list':
        return {
          ...one,
          items: one.items.map((item) => {
            if (item.offset !== undefined) tasks?.push(item.offset);
            return { task: item.task, children: item.children.map(resolve) };
          }),
        };
      case 'table':
        return { kind: 'table', align: one.align, head: one.head.map(inline), rows: one.rows.map((row) => row.map(inline)) };
      default:
        return one;
    }
  };
  const blocks = raw.map(resolve);
  // A note's own words may refer to a note not yet numbered: they are read in turn until none is left.
  for (let at = 0; at < footnotes.length; at += 1) {
    const note = footnotes[at]!;
    note.children = gathered.notes.get(labelOf(note.label))!.map(resolve);
  }
  return { blocks, footnotes };
}

/** A mark an app draws in prose's words (decision 0071): what it matches, by name. */
export interface MarkMatcher {
  id: string;
  /** What it matches in words (a mention, a card's id); its flags are kept, and it is read from each place on. */
  pattern: RegExp;
}

/** A piece of words: plain, or a mark's match with its groups. */
export type MarkedPiece = string | { mark: string; match: readonly string[] };

/**
 * Words cut where the app's marks match: the earliest match first, the first mark given winning a tie, a match of
 * nothing passed over. Pure; the marks are drawn by the app as elements, never as HTML.
 */
export function marked(text: string, marks: readonly MarkMatcher[]): MarkedPiece[] {
  if (!marks.length || !text) return text ? [text] : [];
  const out: MarkedPiece[] = [];
  const sticky = marks.map((one) => ({ id: one.id, re: new RegExp(one.pattern.source, one.pattern.flags.replace(/[gy]/g, '') + 'g') }));
  let at = 0;
  while (at < text.length) {
    let best: { id: string; found: RegExpExecArray } | null = null;
    for (const one of sticky) {
      one.re.lastIndex = at;
      const found = one.re.exec(text);
      if (found && found[0] && (!best || found.index < best.found.index)) best = { id: one.id, found };
    }
    if (!best) break;
    if (best.found.index > at) out.push(text.slice(at, best.found.index));
    out.push({ mark: best.id, match: [...best.found].map((one) => one ?? '') });
    at = best.found.index + best.found[0].length;
  }
  if (at < text.length) out.push(text.slice(at));
  return out;
}

/** A heading in a document's contents: its level, anchor, words and number (`2.1`). */
export interface ContentsLine {
  level: number;
  id: string;
  text: string;
  number: string;
}

/**
 * A document's contents (decision 0071): its headings from the shallowest level it has, numbered as a person reads
 * them (`1`, `1.1`, `2`); a heading deeper than three below the first left out.
 */
export function contentsOf(doc: MarkdownDocument, deepest = 3): ContentsLine[] {
  const headings = doc.blocks.filter((one): one is Extract<Block, { kind: 'heading' }> => one.kind === 'heading');
  if (!headings.length) return [];
  const top = Math.min(...headings.map((one) => one.level));
  const counts: number[] = [];
  return headings.flatMap((one) => {
    const depth = one.level - top;
    if (depth >= deepest) return [];
    counts.length = depth + 1;
    counts[depth] = (counts[depth] ?? 0) + 1;
    for (let at = 0; at < depth; at += 1) counts[at] ??= 1;
    return [{ level: depth + 1, id: one.id, text: plainOf(one.children), number: counts.join('.') }];
  });
}
