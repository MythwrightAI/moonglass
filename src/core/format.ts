// The composer's formatting tools (gap 16), pure: what each does to the words written (bold, italic, underlined,
// struck, code, a link, a list, numbered, a to-do list, a quote, a code block, the kind of line: gap 100), and which stay on a
// toolbar of a given room, the rest folded under "…" in the order a bar drops them.

export type FormatTool = 'bold' | 'italic' | 'underline' | 'strike' | 'code' | 'link' | 'bullets' | 'numbers' | 'quote' | 'codeblock' | 'todo' | LineKind;

/** What a line may be made by the kind of line's menu (gap 100): words, or a heading of three sizes. */
export type LineKind = 'text' | 'h1' | 'h2' | 'h3';

/** The kinds of line, in the order the menu offers them. */
export const LINE_KINDS: readonly LineKind[] = ['text', 'h1', 'h2', 'h3'];

/** Every tool, in the order the bar shows them. */
export const FORMAT_TOOLS: readonly FormatTool[] = ['bold', 'italic', 'strike', 'code', 'link', 'bullets', 'numbers', 'quote', 'codeblock'];

/** The order they leave a bar too narrow for them all, the least used first; those never named here never leave. */
export const FORMAT_DROPS: readonly FormatTool[] = ['codeblock', 'strike', 'quote', 'numbers', 'code', 'italic'];

/** Each tool's name, as its tip and its line under "…" say it, and its keys where it has them. */
export const FORMAT_SAID: Record<FormatTool, { name: string; keys?: string }> = {
  bold: { name: 'Bold', keys: 'mod+b' },
  italic: { name: 'Italic', keys: 'mod+i' },
  underline: { name: 'Underline', keys: 'mod+u' },
  strike: { name: 'Struck through', keys: 'mod+shift+x' },
  code: { name: 'Code', keys: 'mod+e' },
  link: { name: 'Link' },
  bullets: { name: 'Bulleted list' },
  numbers: { name: 'Numbered list' },
  todo: { name: 'To-do list' },
  quote: { name: 'Quote' },
  codeblock: { name: 'Code block' },
  text: { name: 'Text' },
  h1: { name: 'Heading 1' },
  h2: { name: 'Heading 2' },
  h3: { name: 'Heading 3' },
};

/** Words and what of them is chosen. */
export interface Written {
  text: string;
  start: number;
  end: number;
}

const WRAPS: Partial<Record<FormatTool, string>> = { bold: '**', italic: '_', underline: '++', strike: '~~', code: '`' };
const KIND_PREFIX: Record<LineKind, string> = { text: '', h1: '# ', h2: '## ', h3: '### ' };
const PREFIXES: Partial<Record<FormatTool, (line: number) => string>> = { bullets: () => '- ', numbers: (line) => `${line + 1}. `, quote: () => '> ', todo: () => '- [ ] ' };

/**
 * A tool used on the words: what is chosen wrapped (bold, italic, underlined as `++`, struck, code), unwrapped where it
 * is wrapped already; a link around it with its address chosen to be written; each line of it begun as a list, numbered
 * or quoted (each begun so already, ended so), or made a kind of line (words, a heading); a code block round it. With nothing chosen the marks are put in and the caret between.
 */
export function formatWritten(written: Written, tool: FormatTool): Written {
  const { text, start, end } = written;
  const chosen = text.slice(start, end);
  const wrap = WRAPS[tool];
  if (wrap) {
    const before = text.slice(start - wrap.length, start);
    const after = text.slice(end, end + wrap.length);
    if (before === wrap && after === wrap) return { text: text.slice(0, start - wrap.length) + chosen + text.slice(end + wrap.length), start: start - wrap.length, end: end - wrap.length };
    return { text: text.slice(0, start) + wrap + chosen + wrap + text.slice(end), start: start + wrap.length, end: end + wrap.length };
  }
  if (tool === 'link') {
    const words = chosen || 'link';
    const made = `[${words}](https://)`;
    const at = start + words.length + 3;
    return { text: text.slice(0, start) + made + text.slice(end), start: at, end: at + 'https://'.length };
  }
  if (tool === 'codeblock') {
    const made = `\`\`\`\n${chosen}\n\`\`\``;
    return { text: text.slice(0, start) + made + text.slice(end), start: start + 4, end: start + 4 + chosen.length };
  }
  // Whole lines, for a list, a quote or a kind of line.
  const from = text.lastIndexOf('\n', start - 1) + 1;
  const next = text.indexOf('\n', end);
  const to = next === -1 ? text.length : next;
  const lines = text.slice(from, to).split('\n');
  if (tool in KIND_PREFIX) {
    // Each line made the kind: a heading's marks it had taken off first, the kind's put on (none for words).
    const put = KIND_PREFIX[tool as LineKind];
    const made = lines.map((line) => put + line.replace(/^#{1,6} +/, ''));
    const caretMoved = made[0]!.length - lines[0]!.length;
    const moved = made.join('\n').length - (to - from);
    return { text: text.slice(0, from) + made.join('\n') + text.slice(to), start: lines.length === 1 ? Math.max(from, start + caretMoved) : from, end: lines.length === 1 ? Math.max(from, end + caretMoved) : to + moved };
  }
  return lined(text, start, from, to, lines, PREFIXES[tool]!);
}

/** Each line from `from` to `to` begun by `prefix` (or, where every one is, ended so), and what is chosen after. */
function lined(text: string, start: number, from: number, to: number, lines: string[], prefix: (line: number) => string): Written {
  // Whole lines: from the start of the line the choice begins on to the end of the one it ends on.
  const begun = lines.every((line, at) => line.startsWith(prefix(at)));
  const made = lines.map((line, at) => (begun ? line.slice(prefix(at).length) : prefix(at) + line)).join('\n');
  const moved = made.length - (to - from);
  return { text: text.slice(0, from) + made + text.slice(to), start: lines.length === 1 ? Math.max(from, start + moved) : from, end: to + moved };
}

/** The tools of the box a card is described in, in their runs, as the classic client has them (moonglass-210): ¶ after the first. */
export const CARD_TOOLS: readonly (readonly FormatTool[])[] = [
  ['bold', 'italic'],
  ['link', 'numbers', 'bullets'],
  ['quote', 'code', 'codeblock'],
];

/** How much narrower a tool is drawn where a row is short of room: 22 px of 26. */
export const SNUG_TOOL = 22 / 26;

/**
 * A row that draws its tools closer before any goes (moonglass-210): `width` a tool's with the 1 px after it, `extra` what else
 * stands in the row. Only where they do not fit closer do the first in `drops` leave.
 */
export function foldRow<T extends string>(tools: readonly T[], drops: readonly T[], room: number, width: number, extra: number): { snug: boolean; kept: T[]; dropped: T[] } {
  if (tools.length * width + extra <= room) return { snug: false, kept: [...tools], dropped: [] };
  const near = (width - 1) * SNUG_TOOL + 1;
  return { snug: true, ...foldTools(tools, drops, room - extra, near, near) };
}

/**
 * The tools a bar of `room` keeps, each `width` wide, with "…" (`more` wide) once any must go: the bar's order, the
 * first in `drops` leaving first. Those dropped are the rest, in the bar's order.
 */
export function foldTools<T extends string>(tools: readonly T[], drops: readonly T[], room: number, width: number, more: number): { kept: T[]; dropped: T[] } {
  if (tools.length * width <= room) return { kept: [...tools], dropped: [] };
  const going = new Set<T>();
  const fits = () => (tools.length - going.size) * width + more <= room;
  for (const one of drops) {
    if (fits()) break;
    if (tools.includes(one)) going.add(one);
  }
  return { kept: tools.filter((one) => !going.has(one)), dropped: tools.filter((one) => going.has(one)) };
}
