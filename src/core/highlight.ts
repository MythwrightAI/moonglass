// A plain highlighter for code in prose (decision 0062): comments, strings, numbers, keywords, types and punctuation,
// by a few rules for each family of languages, never a grammar. A language it does not know is drawn as plain text.
// Pure, with its cases (`test/markdown.test.ts`).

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
  html: 'markup', xml: 'markup', svg: 'markup',
};

/** Whether the highlighter knows a language by this name. */
export function knowsLanguage(lang: string): boolean {
  return lang.toLowerCase() in LANGUAGES;
}

const PUNCT = /^[{}()[\];,.:=<>+\-*/%!&|^~?@]+/;
const NUMBER = /^(?:0[xX][\da-fA-F_]+|0[bB][01_]+|(?:\d[\d_]*\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)[a-zA-Z]*/;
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

/** Code read into tokens by its language's rules; a language not known is one plain token. */
export function highlight(code: string, lang: string): CodeToken[] {
  const family = LANGUAGES[lang.toLowerCase()];
  if (!family) return code ? [{ kind: 'plain', text: code }] : [];
  if (family === 'markup') return merged(markup(code));
  const rules = RULES[family]!;
  const out: CodeToken[] = [];
  let at = 0;
  while (at < code.length) {
    const rest = code.slice(at);
    const line = rules.line?.find((one) => rest.startsWith(one));
    if (line) {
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
    const number = /[\d.]/.test(quote) && (at === 0 || !/[\w$]/.test(code[at - 1]!)) ? NUMBER.exec(rest) : null;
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
