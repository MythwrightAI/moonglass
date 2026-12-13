// The composer's formatting tools (gap 16), pure: what each does to the words written (bold, italic, struck, code,
// a link, a list, numbered, a quote, a code block), and which stay on a toolbar of a given room, the rest folded under
// "…" in the order a bar drops them.

export type FormatTool = 'bold' | 'italic' | 'strike' | 'code' | 'link' | 'bullets' | 'numbers' | 'quote' | 'codeblock';

/** Every tool, in the order the bar shows them. */
export const FORMAT_TOOLS: readonly FormatTool[] = ['bold', 'italic', 'strike', 'code', 'link', 'bullets', 'numbers', 'quote', 'codeblock'];

/** The order they leave a bar too narrow for them all, the least used first; those never named here never leave. */
export const FORMAT_DROPS: readonly FormatTool[] = ['codeblock', 'strike', 'quote', 'numbers', 'code', 'italic'];

/** Each tool's name, as its tip and its line under "…" say it, and its keys where it has them. */
export const FORMAT_SAID: Record<FormatTool, { name: string; keys?: string }> = {
  bold: { name: 'Bold', keys: 'mod+b' },
  italic: { name: 'Italic', keys: 'mod+i' },
  strike: { name: 'Struck through', keys: 'mod+shift+x' },
  code: { name: 'Code', keys: 'mod+e' },
  link: { name: 'Link' },
  bullets: { name: 'Bulleted list' },
  numbers: { name: 'Numbered list' },
  quote: { name: 'Quote' },
  codeblock: { name: 'Code block' },
};

/** Words and what of them is chosen. */
export interface Written {
  text: string;
  start: number;
  end: number;
}

const WRAPS: Partial<Record<FormatTool, string>> = { bold: '**', italic: '_', strike: '~~', code: '`' };
const PREFIXES: Partial<Record<FormatTool, (line: number) => string>> = { bullets: () => '- ', numbers: (line) => `${line + 1}. `, quote: () => '> ' };

/**
 * A tool used on the words: what is chosen wrapped (bold, italic, struck, code), unwrapped where it is wrapped already;
 * a link around it with its address chosen to be written; each line of it begun as a list, numbered or quoted (each
 * begun so already, ended so); a code block round it. With nothing chosen the marks are put in and the caret between.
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
  const prefix = PREFIXES[tool]!;
  // Whole lines: from the start of the line the choice begins on to the end of the one it ends on.
  const from = text.lastIndexOf('\n', start - 1) + 1;
  const next = text.indexOf('\n', end);
  const to = next === -1 ? text.length : next;
  const lines = text.slice(from, to).split('\n');
  const begun = lines.every((line, at) => line.startsWith(prefix(at)));
  const made = lines.map((line, at) => (begun ? line.slice(prefix(at).length) : prefix(at) + line)).join('\n');
  const moved = made.length - (to - from);
  return { text: text.slice(0, from) + made + text.slice(to), start: lines.length === 1 ? Math.max(from, start + moved) : from, end: to + moved };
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
