// A plain highlighter for code in prose (decision 0062): comments, strings, numbers, keywords, types and punctuation,
// by a few rules for each family of languages, never a grammar. A language it does not know is drawn as plain text.
// Pure, with its cases (`test/markdown.test.ts`).

import type { CodeLanguage } from './language.ts';

export type TokenKind = 'instruction' | 'jump' | 'register' | 'label' | 'name' | 'plain' | 'comment' | 'string' | 'number' | 'keyword' | 'type' | 'punct' | 'tag' | 'attr';

export interface CodeToken {
  kind: TokenKind;
  text: string;
}

interface Rules {
  line?: readonly string[];
  block?: readonly (readonly [string, string])[];
  quotes: string;
  keywords: ReadonlySet<string>;
  /** Words that are types where they stand capitalised, as most of these languages write them. */
  types?: boolean;
}

const words = (said: string): ReadonlySet<string> => new Set(said.split(/\s+/).filter(Boolean));

const C_LIKE = words(`
  as async await break case catch class const continue default delete do else enum export extends false finally for
  from function if implements import in instanceof interface let new null of private protected public readonly return
  static super switch this throw true try type typeof undefined var void while with yield fn impl mod mut pub struct
  trait use where match loop crate self Self dyn ref move unsafe package func go chan defer select map range int long
  short char float double bool boolean string void unsigned signed sizeof template typename namespace using virtual
  override auto nil`);
const PYTHON = words(`and as assert async await break class continue def del elif else except False finally for from
  global if import in is lambda None nonlocal not or pass raise return True try while with yield match case self`);
const SHELL = words(`if then else elif fi for while until do done case esac in function return local export set unset
  echo exit cd source alias read shift true false`);
const SQL = words(`select from where and or not insert into values update set delete create table index view drop alter
  join left right inner outer full on group by order having limit offset as distinct union all null is in like between
  primary key foreign references default case when then else end asc desc count sum avg min max with returning`);
const CSS = words(`important media import supports keyframes font-face from to and not only`);

const RULES: Readonly<Record<string, Rules>> = {
  c: { line: ['//'], block: [['/*', '*/']], quotes: `"'\``, keywords: C_LIKE, types: true },
  python: { line: ['#'], quotes: `"'`, keywords: PYTHON, types: true },
  shell: { line: ['#'], quotes: `"'`, keywords: SHELL },
  sql: { line: ['--'], block: [['/*', '*/']], quotes: `'"`, keywords: SQL },
  css: { block: [['/*', '*/']], quotes: `"'`, keywords: CSS },
  json: { quotes: '"', keywords: words('true false null') },
  toml: { line: ['#'], quotes: `"'`, keywords: words('true false') },
};

/** Each name a code block may say, to its family's rules. */
const LANGUAGES: Readonly<Record<string, string>> = {
  js: 'c', javascript: 'c', mjs: 'c', jsx: 'c', ts: 'c', typescript: 'c', tsx: 'c', rust: 'c', rs: 'c', go: 'c',
  c: 'c', h: 'c', cpp: 'c', 'c++': 'c', java: 'c', kotlin: 'c', swift: 'c', cs: 'c', csharp: 'c', zig: 'c', wgsl: 'c',
  glsl: 'c', py: 'python', python: 'python', sh: 'shell', bash: 'shell', zsh: 'shell', shell: 'shell', console: 'shell',
  sql: 'sql', css: 'css', scss: 'css', json: 'json', jsonc: 'c', toml: 'toml', yaml: 'toml', yml: 'toml', ini: 'toml',
  asm: 'asm', html: 'markup', xml: 'markup', svg: 'markup',
};

/** Whether the highlighter knows a language by this name. */
export function knowsLanguage(lang: string): boolean {
  return lang.toLowerCase() in LANGUAGES;
}

const PUNCT = /^[{}()[\];,.:=<>+\-*/%!&|^~?@]+/;
const NUMBER = /^(?:0[xX][\da-fA-F_]+|0[bB][01_]+|(?:\d[\d_]*\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)[a-zA-Z]*/;
// In the family of C the kind written after a number takes digits too: 1u8, 2.5f64.
const KINDED_NUMBER = /^(?:0[xX][\da-fA-F_]+|0[bB][01_]+|(?:\d[\d_]*\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)(?:[a-zA-Z][a-zA-Z\d]*)?/;
// C and C++ also take a ' between two digits, as in 100'000 or 0xFF'FF.
const SPACED_NUMBER = /^(?:0[xX](?:[\da-fA-F_]|(?<=[\da-fA-F])'(?=[\da-fA-F]))+|0[bB](?:[01_]|(?<=[01])'(?=[01]))+|(?:\d(?:[\d_]|(?<=\d)'(?=\d))*\.?(?:\d|(?<=\d)'(?=\d))*|\.\d(?:\d|(?<=\d)'(?=\d))*)(?:[eE][+-]?\d(?:\d|(?<=\d)'(?=\d))*)?)(?:[a-zA-Z][a-zA-Z\d]*)?/;
const SPACED = new Set(['c', 'h', 'cpp', 'c++']);
// A Rust lifetime or label: a ' and a name, the ' not closed after its first character as a letter's is.
const LIFETIME = /^'(?=[\p{ID_Start}_])(?!.')\p{ID_Continue}+/u;
const WORD = /^[A-Za-z_$][\w$-]*/;

/** Markup: tags, their attributes and quoted values, comments; the words between plain. */
function markup(code: string): CodeToken[] {
  const out: CodeToken[] = [];
  let at = 0;
  while (at < code.length) {
    const rest = code.slice(at);
    if (rest.startsWith('<!--')) {
      const end = code.indexOf('-->', at + 4);
      const to = end < 0 ? code.length : end + 3;
      out.push({ kind: 'comment', text: code.slice(at, to) });
      at = to;
      continue;
    }
    const tag = /^<\/?[A-Za-z][\w:-]*/.exec(rest);
    if (tag) {
      out.push({ kind: 'tag', text: tag[0] });
      at += tag[0].length;
      while (at < code.length && code[at] !== '>') {
        const inner = code.slice(at);
        const attr = /^[A-Za-z_:][\w:.-]*/.exec(inner);
        const quoted = /^("[^"]*"|'[^']*')/.exec(inner);
        if (attr) out.push({ kind: 'attr', text: attr[0] });
        else if (quoted) out.push({ kind: 'string', text: quoted[0] });
        else out.push({ kind: 'plain', text: inner[0]! });
        at += (attr ?? quoted)?.[0].length ?? 1;
      }
      if (code[at] === '>') {
        out.push({ kind: 'tag', text: '>' });
        at += 1;
      }
      continue;
    }
    const text = /^[^<]+/.exec(rest)?.[0] ?? rest[0]!;
    out.push({ kind: 'plain', text });
    at += text.length;
  }
  return out;
}

/** Processor names for CodeView's language and Prose's languages. Each list replaces its RISC-V defaults.
 * @part Assembly syntax highlighting with custom instruction and register names.
 * @use assemblyLanguage({ instructions: ['mov'], registers: ['r0', 'r1'] })
 */
export function assemblyLanguage(options: { instructions?: readonly string[]; registers?: readonly string[] } = {}): CodeLanguage {
  const instructions = options.instructions && new Set(options.instructions.map(name => name.toLowerCase()));
  const registers = options.registers && new Set(options.registers.map(name => name.toLowerCase()));
  return { names: ['asm'], tokens: line => assembly(line, instructions, registers) };
}

const RISCV = words(`
  lui auipc jal jalr beq bne blt bge bltu bgeu lb lh lw lbu lhu lwu ld sb sh sw sd
  addi slti sltiu xori ori andi slli srli srai add sub sll slt sltu xor srl sra or and
  addiw slliw srliw sraiw addw subw sllw srlw sraw fence fence.i ecall ebreak
  mul mulh mulhsu mulhu div divu rem remu mulw divw divuw remw remuw
  nop li la lla mv not neg negw sext.w seqz snez sltz sgtz beqz bnez blez bgez bltz bgtz
  bgt ble bgtu bleu j jr ret call tail csrr csrw csrrw csrrs csrrc flw fsw fld fsd`);
const REGISTER = /^(?:[xfv](?:[12]?\d|3[01])|zero|ra|sp|gp|tp|fp|f?a[0-7]|f?s(?:\d|1[01])|t[0-6]|ft(?:\d|1[01]))$/;

// Match comments before punctuation and consume strings whole, including any comment signs inside.
const ASM = /#[^\n]*|\/\/[^\n]*|;[^\n]*|"(?:\\[^\n]|[^"\\\n])*"?|'(?:\\[^\n]|[^'\\\n])*'?|\d+[bf]\b|\d+(?=:)|[+-]?(?:0[xX][\da-fA-F_]+|0[bB][01_]+|\d[\d_]*(?:\.\d+)?)|[%$A-Za-z_.][\w.$]*|\s+|./g;

function assembly(code: string, instructions = RISCV, registers?: ReadonlySet<string>): CodeToken[] {
  const tokens: CodeToken[] = [];
  let head = true;
  for (const match of code.matchAll(ASM)) {
    const text = match[0];
    const name = text.toLowerCase();
    const definition = code[match.index + text.length] === ':';
    let kind: TokenKind;
    if (/^\s/.test(text)) {
      if (text.includes('\n')) head = true;
      kind = 'plain';
    } else if (/^(?:#|;|\/\/)/.test(text)) kind = 'comment';
    else if (/^["']/.test(text)) kind = 'string';
    else if (/^[\w.%$]/.test(text) && definition) kind = 'label';
    else if (/^\d+[bf]$/.test(text)) kind = 'label';
    else if (/^[+-]?\d/.test(text)) kind = 'number';
    else if (/^[\w.%$]/.test(text)) {
      if (head && text.startsWith('.')) kind = 'keyword';
      else if (head && instructions.has(name)) kind = 'instruction';
      else if (registers ? registers.has(name) : REGISTER.test(name)) kind = 'register';
      else kind = head ? 'plain' : 'label';
      head = false;
    } else kind = 'punct';
    tokens.push({ text, kind });
  }
  return tokens;
}

// An escaped space or operator still belongs to the current shell word.
function shellBoundary(code: string, at: number): boolean {
  if (!at) return true;
  if (!/[ \t\n;|&()<>]/.test(code[at - 1]!)) return false;
  let before = at - 1;
  while (before && code[before - 1] === '\\') before--;
  return (at - 1 - before) % 2 === 0;
}

/** Code read into tokens by its language's rules; a language not known is one plain token. */
export function highlight(code: string, lang: string): CodeToken[] {
  const name = lang.toLowerCase();
  const family = LANGUAGES[name];
  if (!family) return code ? [{ kind: 'plain', text: code }] : [];
  if (family === 'asm') return assembly(code);
  if (family === 'markup') return merged(markup(code));
  const rules = RULES[family]!;
  // Said by the language's name: the others of its family share the rules but not these two ways of writing.
  const rust = name === 'rust' || name === 'rs';
  const numbered = SPACED.has(name) ? SPACED_NUMBER : family === 'c' ? KINDED_NUMBER : NUMBER;
  const out: CodeToken[] = [];
  let at = 0;
  while (at < code.length) {
    const rest = code.slice(at);
    const line = rules.line?.find((one) => rest.startsWith(one));
    if (line && (family !== 'shell' || shellBoundary(code, at))) {
      const end = code.indexOf('\n', at);
      const to = end < 0 ? code.length : end;
      out.push({ kind: 'comment', text: code.slice(at, to) });
      at = to;
      continue;
    }
    const block = rules.block?.find(([open]) => rest.startsWith(open));
    if (block) {
      const end = code.indexOf(block[1], at + block[0].length);
      const to = end < 0 ? code.length : end + block[1].length;
      out.push({ kind: 'comment', text: code.slice(at, to) });
      at = to;
      continue;
    }
    const quote = rest[0]!;
    const lifetime = rust && quote === "'" ? LIFETIME.exec(rest) : null;
    if (lifetime) {
      out.push({ kind: 'plain', text: lifetime[0] });
      at += lifetime[0].length;
      continue;
    }
    if (rules.quotes.includes(quote)) {
      let to = at + 1;
      while (to < code.length && code[to] !== quote && (quote === '`' || code[to] !== '\n')) to += code[to] === '\\' ? 2 : 1;
      to = Math.min(code.length, to + 1);
      // A JSON key is a string standing before a colon; drawn as an attribute, its value as a string.
      const key = family === 'json' && /^\s*:/.test(code.slice(to));
      out.push({ kind: key ? 'attr' : 'string', text: code.slice(at, to) });
      at = to;
      continue;
    }
    const number = /[\d.]/.test(quote) && (at === 0 || !/[\w$]/.test(code[at - 1]!)) ? numbered.exec(rest) : null;
    if (number && /\d/.test(number[0])) {
      out.push({ kind: 'number', text: number[0] });
      at += number[0].length;
      continue;
    }
    const word = WORD.exec(rest);
    if (word) {
      // A hyphen joins words only in CSS and the shell; elsewhere it is an operator.
      const said = family === 'css' || family === 'shell' ? word[0] : word[0].replace(/-.*$/, '');
      const kind: TokenKind = rules.keywords.has(said) || (family === 'sql' && rules.keywords.has(said.toLowerCase())) ? 'keyword' : rules.types && /^[A-Z][a-z]\w*$/.test(said) ? 'type' : 'plain';
      out.push({ kind, text: said });
      at += said.length;
      continue;
    }
    const punct = PUNCT.exec(rest);
    if (punct) {
      out.push({ kind: 'punct', text: punct[0] });
      at += punct[0].length;
      continue;
    }
    out.push({ kind: 'plain', text: quote });
    at += 1;
  }
  return merged(out);
}

/** Tokens with plain neighbours joined, so a line of plain words is one. */
function merged(tokens: CodeToken[]): CodeToken[] {
  const out: CodeToken[] = [];
  for (const one of tokens) {
    const last = out.at(-1);
    if (last && last.kind === one.kind && one.kind === 'plain') last.text += one.text;
    else out.push({ ...one });
  }
  return out;
}

/** Tokens split at line breaks: a line each, for numbered lines. */
export function linesOf(tokens: readonly CodeToken[]): CodeToken[][] {
  const lines: CodeToken[][] = [[]];
  for (const one of tokens) {
    one.text.split('\n').forEach((part, index) => {
      if (index > 0) lines.push([]);
      if (part) lines.at(-1)!.push({ kind: one.kind, text: part });
    });
  }
  return lines;
}
