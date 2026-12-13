// Vim in a text field (decision 0041), pure: a key at a time on the field's words and caret, as Vim takes it. Normal,
// Insert, Visual and Visual Line; counts; the operators d, c, y, > and <, over motions (h j k l w b e W B E 0 ^ $ gg G
// f t F T ; ,) and text objects (iw aw iW aW i" a" i' a' i( a( ib ab i[ a[ i{ a{ iB aB ip ap); x X s S D C Y p P J r ~;
// u and Ctrl+R; `.` for the last change; registers (the unnamed one, `"a` to `"z`, and `"0` for the last yank). Off
// unless a person turns it on; the binding (`src/preact/vim.ts`) gives it a field's keys and draws its status line.

export type VimMode = 'normal' | 'insert' | 'visual' | 'visual-line';

/** A field's words, and where its caret is (in Visual, where the selection's moving end is). */
export interface VimText {
  text: string;
  caret: number;
  /** How many lines half the box shows, for Ctrl+D and Ctrl+U: 10 where none is said. */
  half?: number;
}

interface Register {
  text: string;
  linewise: boolean;
}

export interface VimState {
  mode: VimMode;
  /** Keys pressed towards a command not yet whole (`2d`, `"a`, `f`). */
  pending: string;
  registers: Readonly<Record<string, Register>>;
  /** Where Visual began. */
  anchor: number | null;
  /** The column j and k keep to. */
  column: number | null;
  /** The last change, to do again with `.`: its keys, and what was typed after it in Insert. */
  last: { keys: string; typed: string } | null;
  /** Keys of the change under way (Insert begun by `c`, `o`…), and where its typing began. */
  changing: { keys: string; from: number } | null;
  undo: readonly VimText[];
  redo: readonly VimText[];
  /** The last f, t, F or T, for `;` and `,`. */
  find: { kind: string; char: string } | null;
  /** A search being typed after `/` or `?`. */
  searching: { forward: boolean; typed: string } | null;
  /** The last search, for `n` and `N`: what was looked for, which way, and whether as a whole word (`*`, `#`). */
  search: { pattern: string; forward: boolean; word: boolean } | null;
}

export const VIM_START: VimState = { mode: 'normal', pending: '', registers: {}, anchor: null, column: null, last: null, changing: null, undo: [], redo: [], find: null, searching: null, search: null };

/** Ctrl+D and Ctrl+U, and Delete, as one letter each in a run of keys (`d` and Ctrl+D must not run together). */
const HALF_DOWN = '\u0004';
const HALF_UP = '\u0015';
const DELETE = '\u007f';

export interface VimDone {
  state: VimState;
  field: VimText;
  /** Whether the key was Vim's (in Insert, only Esc is; the rest go to the field as typed). */
  handled: boolean;
}

const OPERATORS = 'dcy<>';
const isWord = (c: string | undefined) => c !== undefined && /[\p{L}\p{N}_]/u.test(c);
const isSpace = (c: string | undefined) => c === undefined || /\s/.test(c);
const kindOf = (c: string | undefined, big: boolean) => (isSpace(c) ? 0 : big || isWord(c) ? 1 : 2);

const lineStart = (text: string, at: number) => text.lastIndexOf('\n', at - 1) + 1;
const lineEnd = (text: string, at: number) => {
  const end = text.indexOf('\n', at);
  return end < 0 ? text.length : end;
};
/** The last place the caret may stand on a line in Normal: its last letter, or its start where it is empty. */
const lastOn = (text: string, at: number) => Math.max(lineStart(text, at), lineEnd(text, at) - 1);
const held = (text: string, at: number) => Math.max(lineStart(text, at), Math.min(at, lastOn(text, at)));
const lineOf = (text: string, at: number) => text.slice(0, at).split('\n').length - 1;
const startOfLine = (text: string, line: number) => {
  let at = 0;
  for (let i = 0; i < line; i += 1) {
    const next = text.indexOf('\n', at);
    if (next < 0) return at;
    at = next + 1;
  }
  return at;
};
const lineCount = (text: string) => text.split('\n').length;
const firstLetter = (text: string, at: number) => {
  let i = lineStart(text, at);
  while (i < lineEnd(text, at) && /[ \t]/.test(text[i]!)) i += 1;
  return i;
};

/** Where a word motion goes from `at`: w (next word's start), e (this or next word's end), b (this or last word's start). */
function wordMotion(text: string, at: number, kind: 'w' | 'e' | 'b', big: boolean): number {
  let i = at;
  if (kind === 'w') {
    const was = kindOf(text[i], big);
    while (i < text.length && was !== 0 && kindOf(text[i], big) === was) i += 1;
    while (i < text.length && isSpace(text[i])) i += 1;
    return i;
  }
  if (kind === 'e') {
    i += 1;
    while (i < text.length && isSpace(text[i])) i += 1;
    const was = kindOf(text[i], big);
    while (i + 1 < text.length && kindOf(text[i + 1], big) === was) i += 1;
    return Math.min(i, Math.max(0, text.length - 1));
  }
  i -= 1;
  while (i > 0 && isSpace(text[i])) i -= 1;
  const was = kindOf(text[i], big);
  while (i > 0 && kindOf(text[i - 1], big) === was) i -= 1;
  return Math.max(0, i);
}

interface Span {
  from: number;
  to: number;
  linewise: boolean;
}

/** Where a motion goes, and the span an operator takes with it; null where it cannot go. */
function motion(text: string, at: number, keys: string, count: number, state: VimState & { half: number }): { to: number; span: Span; column?: number } | null {
  const col = at - lineStart(text, at);
  const lines = lineCount(text);
  const exclusive = (to: number) => ({ to, span: { from: Math.min(at, to), to: Math.max(at, to), linewise: false } });
  const inclusive = (to: number) => ({ to, span: { from: Math.min(at, to), to: Math.max(at, to) + 1, linewise: false } });
  const linewise = (to: number) => {
    const [a, b] = [Math.min(at, to), Math.max(at, to)];
    const end = lineEnd(text, b);
    return { to, span: { from: lineStart(text, a), to: end < text.length ? end + 1 : end, linewise: true } };
  };
  switch (keys) {
    case 'h':
    case 'ArrowLeft':
    case 'Backspace':
      return exclusive(Math.max(lineStart(text, at), at - count));
    case 'l':
    case 'ArrowRight':
    case ' ':
      return exclusive(Math.min(lineEnd(text, at), at + count));
    case 'j':
    case 'k':
    case 'ArrowDown':
    case 'ArrowUp': {
      const down = keys === 'j' || keys === 'ArrowDown';
      const line = lineOf(text, at) + (down ? count : -count);
      if (line < 0 || line >= lines) return null;
      const want = state.column ?? col;
      const start = startOfLine(text, line);
      const to = Math.min(start + want, lastOn(text, start));
      return { ...linewise(to), column: want };
    }
    case HALF_DOWN:
    case HALF_UP: {
      const half = Math.max(1, state.half) * count;
      const line = Math.max(0, Math.min(lines - 1, lineOf(text, at) + (keys === HALF_DOWN ? half : -half)));
      const start = startOfLine(text, line);
      return { ...linewise(Math.min(start + (state.column ?? col), lastOn(text, start))), column: state.column ?? col };
    }
    case '+':
    case '-': {
      const line = lineOf(text, at) + (keys === '+' ? count : -count);
      if (line < 0 || line >= lines) return null;
      return linewise(firstLetter(text, startOfLine(text, line)));
    }
    case '{':
    case '}': {
      // To the empty line before or after the paragraph (or the first or last letter where there is none).
      let to = at;
      for (let n = 0; n < count; n += 1) {
        const step = keys === '}' ? 1 : -1;
        let line = lineOf(text, to);
        const empty = (l: number) => startOfLine(text, l) === lineEnd(text, startOfLine(text, l));
        while (line + step >= 0 && line + step < lines && empty(line + step)) line += step;
        while (line + step >= 0 && line + step < lines && !empty(line + step)) line += step;
        line += step;
        to = line < 0 ? 0 : line >= lines ? text.length - (text.length > 0 ? 1 : 0) : startOfLine(text, line);
      }
      return exclusive(to);
    }
    case '0':
      return exclusive(lineStart(text, at));
    case '^':
      return exclusive(firstLetter(text, at));
    case '$': {
      const line = Math.min(lines - 1, lineOf(text, at) + count - 1);
      return inclusive(Math.max(startOfLine(text, line), lineEnd(text, startOfLine(text, line)) - 1));
    }
    case 'gg':
    case 'G': {
      const line = keys === 'G' && !state.pending.match(/\d/) && count === 1 ? lines - 1 : Math.min(lines - 1, count - 1);
      const line2 = keys === 'gg' && count === 1 ? 0 : line;
      const start = startOfLine(text, line2);
      return linewise(firstLetter(text, start));
    }
    case 'w':
    case 'W':
    case 'b':
    case 'B':
    case 'e':
    case 'E': {
      let to = at;
      for (let i = 0; i < count; i += 1) to = wordMotion(text, to, keys.toLowerCase() as 'w' | 'e' | 'b', keys === keys.toUpperCase());
      return keys.toLowerCase() === 'e' ? inclusive(to) : exclusive(to);
    }
  }
  const finding = /^([fFtT])(.)$/.exec(keys) ?? (keys === ';' || keys === ',' ? (state.find ? ['', keys === ';' ? state.find.kind : swap(state.find.kind), state.find.char] : null) : null);
  if (finding) {
    const [, kind, char] = finding as unknown as [string, string, string];
    const forward = kind === 'f' || kind === 't';
    let to = at;
    for (let i = 0; i < count; i += 1) {
      // Found again with ; or , from just before the letter, t and T step past it, as Vim does.
      const again = (keys === ';' || keys === ',') && i === 0;
      const from = forward ? to + 1 + (again && kind === 't' && text[to + 1] === char ? 1 : 0) : to - 1 - (again && kind === 'T' && text[to - 1] === char ? 1 : 0);
      const found = forward ? text.indexOf(char, from) : text.lastIndexOf(char, from);
      if (found < 0 || found >= lineEnd(text, at) || found < lineStart(text, at)) return null;
      to = found;
    }
    if (kind === 't') to -= 1;
    if (kind === 'T') to += 1;
    return forward ? inclusive(to) : exclusive(to);
  }
  return null;
}
const swap = (kind: string) => ({ f: 'F', F: 'f', t: 'T', T: 't' })[kind] ?? kind;

/** The span a text object takes around `at` (or the Visual selection), or null where there is none. */
function textObject(text: string, at: number, keys: string, count: number): Span | null {
  const around = keys[0] === 'a';
  const what = keys[1]!;
  if (what === 'w' || what === 'W') {
    const big = what === 'W';
    let from = at;
    let to = at;
    const was = kindOf(text[at], big);
    while (from > lineStart(text, at) && kindOf(text[from - 1], big) === was) from -= 1;
    while (to < lineEnd(text, at) && kindOf(text[to], big) === was) to += 1;
    for (let i = 1; i < count; i += 1) {
      const more = wordMotion(text, to, 'w', big);
      to = Math.max(to, more);
    }
    if (around) {
      let after = to;
      while (after < lineEnd(text, at) && /[ \t]/.test(text[after]!)) after += 1;
      if (after > to) to = after;
      else while (from > lineStart(text, at) && /[ \t]/.test(text[from - 1]!)) from -= 1;
    }
    return { from, to, linewise: false };
  }
  if (what === 'p') {
    let first = lineOf(text, at);
    let last = first;
    const blank = (line: number) => /^\s*$/.test(text.slice(startOfLine(text, line), lineEnd(text, startOfLine(text, line))));
    const lines = lineCount(text);
    const kind = blank(first);
    while (first > 0 && blank(first - 1) === kind) first -= 1;
    while (last + 1 < lines && blank(last + 1) === kind) last += 1;
    if (around) while (last + 1 < lines && blank(last + 1) !== kind) last += 1;
    const end = lineEnd(text, startOfLine(text, last));
    return { from: startOfLine(text, first), to: end < text.length ? end + 1 : end, linewise: true };
  }
  const pairs: Record<string, [string, string]> = { '(': ['(', ')'], ')': ['(', ')'], b: ['(', ')'], '[': ['[', ']'], ']': ['[', ']'], '{': ['{', '}'], '}': ['{', '}'], B: ['{', '}'], '<': ['<', '>'], '>': ['<', '>'] };
  const pair = pairs[what];
  if (pair) {
    const [open, close] = pair;
    let depth = 0;
    let from = -1;
    for (let i = at; i >= 0; i -= 1) {
      if (text[i] === close && i !== at) depth += 1;
      else if (text[i] === open) {
        if (depth === 0) {
          from = i;
          break;
        }
        depth -= 1;
      }
    }
    if (from < 0) return null;
    depth = 0;
    for (let i = from + 1; i < text.length; i += 1) {
      if (text[i] === open) depth += 1;
      else if (text[i] === close) {
        if (depth === 0) return around ? { from, to: i + 1, linewise: false } : { from: from + 1, to: i, linewise: false };
        depth -= 1;
      }
    }
    return null;
  }
  if (what === '"' || what === "'" || what === '`') {
    const start = lineStart(text, at);
    const line = text.slice(start, lineEnd(text, at));
    const marks = [...line].map((c, i) => (c === what ? i : -1)).filter((i) => i >= 0);
    const here = at - start;
    for (let i = 0; i + 1 < marks.length; i += 2) {
      if (marks[i]! <= here && here <= marks[i + 1]!) return around ? { from: start + marks[i]!, to: start + marks[i + 1]! + 1, linewise: false } : { from: start + marks[i]! + 1, to: start + marks[i + 1]!, linewise: false };
    }
    return null;
  }
  return null;
}

/** What a pending run of keys is: not yet whole, not a command, or whole. */
type Parsed =
  | { whole: false; bad: boolean }
  | { whole: true; register: string | null; count: number; counted: boolean; op: string | null; rest: string };

function parse(keys: string, visual: boolean): Parsed {
  let i = 0;
  let register: string | null = null;
  if (keys[0] === '"') {
    if (keys.length < 2) return { whole: false, bad: false };
    if (!/^[a-z0-9"_]$/.test(keys[1]!)) return { whole: false, bad: true };
    register = keys[1]!;
    i = 2;
  }
  let digits = '';
  while (i < keys.length && /\d/.test(keys[i]!) && !(digits === '' && keys[i] === '0')) digits += keys[i++];
  let op: string | null = null;
  if (i < keys.length && OPERATORS.includes(keys[i]!) && !visual) {
    op = keys[i++]!;
    while (i < keys.length && /\d/.test(keys[i]!) && !(keys[i] === '0' && !/\d$/.test(digits))) digits += keys[i++];
  }
  const rest = keys.slice(i);
  if (!rest) return { whole: false, bad: false };
  const count = Math.max(1, Number(digits || 1));
  const needsMore = /^[fFtTr]$/.test(rest) || rest === 'g' || (/^[ia]$/.test(rest) && (op !== null || visual)) || (op !== null && /^[<>]$/.test(op) && rest === '');
  if (needsMore) return { whole: false, bad: false };
  return { whole: true, register, count, counted: digits !== '', op, rest };
}

const snapshot = (state: VimState, field: VimText): VimState => ({ ...state, undo: [...state.undo.slice(-99), { ...field }], redo: [] });

/** Text with `from`..`to` taken out and `put` put in. */
const spliced = (text: string, from: number, to: number, put = '') => text.slice(0, from) + put + text.slice(to);

function store(state: VimState, register: string | null, span: Span, text: string, yank: boolean): VimState {
  // `"_` is nothing: what goes to it is gone, and the other registers keep what they had.
  if (register === '_') return state;
  const taken = { text: text.slice(span.from, span.to), linewise: span.linewise };
  const registers: Record<string, Register> = { ...state.registers, '"': taken };
  if (register && register !== '"') registers[register] = taken;
  if (yank) registers['0'] = taken;
  return { ...state, registers };
}

/** Takes one key of a field in Vim, and hands back the field and Vim as they are after it. */
export function vimKey(state: VimState, field: VimText, key: string): VimDone {
  if (state.mode === 'insert') {
    if (key !== 'Escape' && key !== 'ctrl+[') return { state, field, handled: false };
    const typed = state.changing ? field.text.slice(state.changing.from, Math.max(state.changing.from, field.caret)) : '';
    const last = state.changing ? { keys: state.changing.keys, typed } : state.last;
    const caret = Math.max(lineStart(field.text, field.caret), field.caret - 1);
    return { state: { ...state, mode: 'normal', changing: null, last, column: null }, field: { text: field.text, caret }, handled: true };
  }
  if (state.searching) return searchKey(state, field, key);
  const visual = state.mode === 'visual' || state.mode === 'visual-line';
  if (key === 'Escape' || key === 'ctrl+[') {
    // Esc in Normal with nothing typed is not Vim's: it goes on to close what is over the page.
    if (!visual && !state.pending) return { state, field, handled: false };
    return { state: { ...state, mode: 'normal', pending: '', anchor: null }, field: { ...field, caret: held(field.text, field.caret) }, handled: true };
  }
  if (key === 'ctrl+r' && !state.pending) {
    const next = state.redo.at(-1);
    if (!next) return { state, field, handled: true };
    return { state: { ...state, redo: state.redo.slice(0, -1), undo: [...state.undo, field] }, field: next, handled: true };
  }
  const one = ({ 'ctrl+d': HALF_DOWN, 'ctrl+u': HALF_UP, Delete: DELETE, Enter: '+' } as Record<string, string>)[key] ?? key;
  // Ctrl and a letter, Tab, F keys: the app's (its keymap hears them), never Vim's.
  if (one.length > 1 && !/^(Arrow\w+|Backspace)$/.test(one)) return { state, field, handled: false };
  const keys = state.pending + one;
  const parsed = parse(keys, visual);
  if (!parsed.whole) return { state: { ...state, pending: parsed.bad ? '' : keys }, field, handled: true };
  const done = (visual ? visualCommand : normalCommand)({ ...state, pending: '' }, field, parsed, keys);
  return { ...done, handled: true };
}

function normalCommand(state: VimState, field: VimText, cmd: Extract<Parsed, { whole: true }>, keys: string): Omit<VimDone, 'handled'> {
  const { text } = field;
  const at = field.caret;
  const { count, op, rest, register } = cmd;
  const insert = (next: VimState, put: VimText, change: string): Omit<VimDone, 'handled'> => ({ state: { ...next, mode: 'insert', changing: { keys: change, from: put.caret } }, field: put });
  const changed = (next: VimState, put: VimText, change: string): Omit<VimDone, 'handled'> => ({ state: { ...next, last: { keys: change, typed: '' }, column: null }, field: { text: put.text, caret: held(put.text, put.caret) } });
  // An operator: over a motion, a text object, or doubled (the lines).
  if (op) {
    let span: Span | null = null;
    if (rest === op) {
      const first = lineStart(text, at);
      const lastLine = Math.min(lineCount(text) - 1, lineOf(text, at) + count - 1);
      const end = lineEnd(text, startOfLine(text, lastLine));
      span = { from: first, to: end < text.length ? end + 1 : end, linewise: true };
    } else if (/^[ia].$/.test(rest)) span = textObject(text, at, rest, count);
    else {
      // cw changes to the word's end, as Vim does.
      const moved = motion(text, at, op === 'c' && (rest === 'w' || rest === 'W') && !isSpace(text[at]) ? (rest === 'w' ? 'e' : 'E') : rest, count, { ...state, half: field.half ?? 10 });
      span = moved?.span ?? null;
    }
    if (!span) return { state, field };
    return operate(state, field, op, span, register, keys);
  }
  // A motion alone.
  const moved = motion(text, at, rest, count, { ...state, half: field.half ?? 10 });
  if (moved) {
    const find = /^[fFtT].$/.test(rest) ? { kind: rest[0]!, char: rest[1]! } : state.find;
    return { state: { ...state, column: moved.column ?? null, find }, field: { text, caret: held(text, moved.to) } };
  }
  const sought = seek(state, field, rest, count);
  if (sought) return sought;
  switch (rest) {
    case DELETE:
      return normalCommand(state, field, { ...cmd, op: 'd', rest: 'l' }, keys);
    case 'i':
      return insert(snapshot(state, field), field, keys);
    case 'a':
      return insert(snapshot(state, field), { text, caret: Math.min(lineEnd(text, at), at + (text[at] && text[at] !== '\n' ? 1 : 0)) }, keys);
    case 'I':
      return insert(snapshot(state, field), { text, caret: firstLetter(text, at) }, keys);
    case 'A':
      return insert(snapshot(state, field), { text, caret: lineEnd(text, at) }, keys);
    case 'o':
    case 'O': {
      const put = rest === 'o' ? lineEnd(text, at) : lineStart(text, at);
      const next = spliced(text, put, put, '\n');
      return insert(snapshot(state, field), { text: next, caret: rest === 'o' ? put + 1 : put }, keys);
    }
    case 'v':
    case 'V':
      return { state: { ...state, mode: rest === 'v' ? 'visual' : 'visual-line', anchor: at }, field };
    case 'x':
    case 'X':
    case 's':
    case 'D':
    case 'C':
    case 'S':
    case 'Y': {
      const as: Record<string, string> = { x: 'dl', X: 'dh', s: 'cl', D: 'd$', C: 'c$', S: 'cc', Y: 'yy' };
      return normalCommand(state, field, { ...cmd, op: as[rest]![0]!, rest: as[rest]!.slice(1) }, keys);
    }
    case 'p':
    case 'P': {
      const taken = state.registers[register ?? '"'];
      if (!taken) return { state, field };
      const put = taken.text.repeat(count);
      const next = snapshot(state, field);
      if (taken.linewise) {
        const where = rest === 'p' ? Math.min(text.length, lineEnd(text, at) + 1) : lineStart(text, at);
        const body = put.endsWith('\n') ? put : `${put}\n`;
        const joined = where >= text.length && !text.endsWith('\n') && rest === 'p' ? `\n${body.slice(0, -1)}` : body;
        const after = spliced(text, where, where, joined);
        return changed(next, { text: after, caret: firstLetter(after, where + (joined.startsWith('\n') ? 1 : 0)) }, keys);
      }
      const where = rest === 'p' && text[at] && text[at] !== '\n' ? at + 1 : at;
      return changed(next, { text: spliced(text, where, where, put), caret: where + put.length - 1 }, keys);
    }
    case 'J': {
      let now = text;
      for (let i = 0; i < Math.max(1, count - 1); i += 1) {
        const end = lineEnd(now, at);
        if (end >= now.length) break;
        let next = end + 1;
        while (next < now.length && /[ \t]/.test(now[next]!)) next += 1;
        now = spliced(now, end, next, ' ');
      }
      return changed(snapshot(state, field), { text: now, caret: lineEnd(now, at) - 1 }, keys);
    }
    case '~': {
      const to = Math.min(lineEnd(text, at), at + count);
      const flipped = [...text.slice(at, to)].map((c) => (c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase())).join('');
      return changed(snapshot(state, field), { text: spliced(text, at, to, flipped), caret: to }, keys);
    }
    case 'u': {
      const back = state.undo.at(-1);
      if (!back) return { state, field };
      return { state: { ...state, undo: state.undo.slice(0, -1), redo: [...state.redo, field] }, field: back };
    }
    case '.': {
      if (!state.last) return { state, field };
      let now: Omit<VimDone, 'handled'> = { state, field };
      for (const one of state.last.keys) now = vimKey(now.state, now.field, one);
      if (now.state.mode === 'insert') {
        const typed = state.last.typed;
        const put = { text: spliced(now.field.text, now.field.caret, now.field.caret, typed), caret: now.field.caret + typed.length };
        now = vimKey(now.state, put, 'Escape');
      }
      return { state: { ...now.state, last: state.last }, field: now.field };
    }
  }
  if (/^r.$/.test(rest)) {
    const to = at + count;
    if (to > lineEnd(text, at)) return { state, field };
    return changed(snapshot(state, field), { text: spliced(text, at, to, rest[1]!.repeat(count)), caret: to - 1 }, keys);
  }
  return { state, field };
}

/** An operator over a span: d and c take it (into a register), y copies it, > and < move its lines in and out. */
function operate(state: VimState, field: VimText, op: string, span: Span, register: string | null, keys: string): Omit<VimDone, 'handled'> {
  const { text } = field;
  if (op === 'y') {
    const caret = span.linewise ? Math.min(field.caret, span.from + (field.caret - lineStart(text, field.caret))) : span.from;
    return { state: { ...store(state, register, span, text, true), mode: 'normal', anchor: null }, field: { text, caret: held(text, Math.min(caret, field.caret)) } };
  }
  const next = snapshot(state, field);
  if (op === '>' || op === '<') {
    const lines = text.slice(span.from, span.to).split('\n');
    const moved = lines.map((one, i) => (i === lines.length - 1 && one === '' ? one : op === '>' ? `  ${one}` : one.replace(/^ {1,2}|^\t/, ''))).join('\n');
    const after = spliced(text, span.from, span.to, moved);
    return { state: { ...next, mode: 'normal', anchor: null, last: { keys, typed: '' } }, field: { text: after, caret: firstLetter(after, span.from) } };
  }
  const kept = store(next, register, span, text, false);
  if (op === 'c') {
    // Changing lines keeps one empty line to type on.
    const put = span.linewise ? (span.to > span.from && text[span.to - 1] === '\n' ? '\n' : '') : '';
    const after = spliced(text, span.from, span.to, put);
    return { state: { ...kept, mode: 'insert', anchor: null, changing: { keys, from: span.from } }, field: { text: after, caret: span.from } };
  }
  // Lines taken from the end take the line break before them, so no empty line is left.
  const lastLines = span.linewise && span.to === text.length && text[span.to - 1] !== '\n' && span.from > 0;
  const from = lastLines ? span.from - 1 : span.from;
  const after = spliced(text, from, span.to);
  const caret = span.linewise ? firstLetter(after, Math.min(lastLines ? lineStart(after, Math.max(0, from - 1)) : from, after.length)) : from;
  return { state: { ...kept, mode: 'normal', anchor: null, last: { keys, typed: '' }, column: null }, field: { text: after, caret: held(after, caret) } };
}

function visualCommand(state: VimState, field: VimText, cmd: Extract<Parsed, { whole: true }>, keys: string): Omit<VimDone, 'handled'> {
  const { text } = field;
  const anchor = state.anchor ?? field.caret;
  const line = state.mode === 'visual-line';
  const span = (): Span => {
    const [a, b] = [Math.min(anchor, field.caret), Math.max(anchor, field.caret)];
    if (!line) return { from: a, to: Math.min(text.length, b + 1), linewise: false };
    const end = lineEnd(text, b);
    return { from: lineStart(text, a), to: end < text.length ? end + 1 : end, linewise: true };
  };
  const { rest, count, register } = cmd;
  if (/^[ia].$/.test(rest)) {
    const object = textObject(text, field.caret, rest, count);
    if (!object) return { state, field };
    return { state: { ...state, anchor: object.from }, field: { text, caret: Math.max(object.from, object.to - 1) } };
  }
  if ('dcy<>'.includes(rest) || rest === 'x' || rest === 's') {
    const op = rest === 'x' ? 'd' : rest === 's' ? 'c' : rest;
    return operate(state, field, op, span(), register, keys);
  }
  const sought = seek(state, field, rest, count);
  if (sought) return { state: { ...sought.state, mode: state.mode, anchor }, field: sought.field };
  if (rest === DELETE) return operate(state, field, 'd', span(), register, keys);
  if (rest === 'o') return { state: { ...state, anchor: field.caret }, field: { text, caret: anchor } };
  if (rest === 'v' || rest === 'V') {
    const to = rest === 'v' ? 'visual' : 'visual-line';
    return { state: { ...state, mode: state.mode === to ? 'normal' : to, anchor: state.mode === to ? null : anchor }, field };
  }
  if (rest === 'p' || rest === 'P') {
    const taken = state.registers[register ?? '"'];
    if (!taken) return { state, field };
    const s = span();
    const after = spliced(text, s.from, s.to, taken.text);
    return { state: { ...store(snapshot(state, field), null, s, text, false), mode: 'normal', anchor: null }, field: { text: after, caret: held(after, s.from + Math.max(0, taken.text.length - 1)) } };
  }
  const moved = motion(text, field.caret, rest, count, { ...state, half: field.half ?? 10 });
  if (moved) return { state: { ...state, column: moved.column ?? null }, field: { text, caret: Math.min(text.length - 1, moved.to) } };
  return { state, field };
}

/** Where `search` is found from `at`, forward or back, round the ends; null where it is nowhere. */
export function searched(text: string, at: number, search: { pattern: string; word: boolean }, forward: boolean): number | null {
  if (!search.pattern) return null;
  const all: number[] = [];
  if (search.word) {
    const escaped = search.pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    for (const found of text.matchAll(new RegExp(`(?<![\\p{L}\\p{N}_])${escaped}(?![\\p{L}\\p{N}_])`, 'gu'))) all.push(found.index!);
  } else for (let i = text.indexOf(search.pattern); i >= 0; i = text.indexOf(search.pattern, i + 1)) all.push(i);
  if (!all.length) return null;
  return forward ? (all.find((one) => one > at) ?? all[0]!) : ([...all].reverse().find((one) => one < at) ?? all.at(-1)!);
}

/** `/`, `?`, `n`, `N`, `*` and `#`: a search begun, or found again, or the word under the caret looked for. */
function seek(state: VimState, field: VimText, rest: string, count: number): Omit<VimDone, 'handled'> | null {
  if (rest === '/' || rest === '?') return { state: { ...state, searching: { forward: rest === '/', typed: '' } }, field };
  if (rest === '*' || rest === '#') {
    const { text, caret } = field;
    let from = caret;
    let to = caret;
    while (from > 0 && isWord(text[from - 1])) from -= 1;
    while (to < text.length && isWord(text[to])) to += 1;
    if (to === from) return { state, field };
    const search = { pattern: text.slice(from, to), forward: rest === '*', word: true };
    return foundAgain({ ...state, search }, { ...field, caret: from }, false, count);
  }
  if (rest === 'n' || rest === 'N') return foundAgain(state, field, rest === 'N', count);
  return null;
}

function foundAgain(state: VimState, field: VimText, reverse: boolean, count: number): Omit<VimDone, 'handled'> {
  if (!state.search) return { state, field };
  let at: number | null = field.caret;
  for (let n = 0; n < count && at !== null; n += 1) at = searched(field.text, at, state.search, state.search.forward !== reverse);
  return { state, field: at === null ? field : { ...field, caret: at } };
}

/** A key while a search is typed: letters to it, Backspace off it (or out of it, empty), Enter looks, Esc lets it go. */
function searchKey(state: VimState, field: VimText, key: string): VimDone {
  const searching = state.searching!;
  if (key === 'Escape' || key === 'ctrl+[' || (key === 'Backspace' && searching.typed === '')) return { state: { ...state, searching: null }, field, handled: true };
  if (key === 'Backspace') return { state: { ...state, searching: { ...searching, typed: searching.typed.slice(0, -1) } }, field, handled: true };
  if (key === 'Enter') {
    const pattern = searching.typed || state.search?.pattern || '';
    if (!pattern) return { state: { ...state, searching: null }, field, handled: true };
    const search = { pattern, forward: searching.forward, word: !searching.typed && Boolean(state.search?.word) };
    const done = foundAgain({ ...state, searching: null, search }, field, false, 1);
    return { ...done, handled: true };
  }
  if ([...key].length === 1) return { state: { ...state, searching: { ...searching, typed: searching.typed + key } }, field, handled: true };
  return { state, field, handled: key !== 'Tab' };
}

/** The selection a field shows: in Normal a letter under the caret, in Visual what is chosen, in Insert the caret. */
export function vimSelection(state: VimState, field: VimText): { start: number; end: number } {
  const { text, caret } = field;
  if (state.mode === 'insert') return { start: caret, end: caret };
  if (state.mode === 'normal') return { start: caret, end: text[caret] && text[caret] !== '\n' ? caret + 1 : caret };
  const anchor = state.anchor ?? caret;
  const [a, b] = [Math.min(anchor, caret), Math.max(anchor, caret)];
  if (state.mode === 'visual') return { start: a, end: Math.min(text.length, b + 1) };
  return { start: lineStart(text, a), end: lineEnd(text, b) };
}

/** What the status line says: the mode, and the keys pressed towards a command not yet whole. */
export function vimSaid(state: VimState): string {
  if (state.searching) return `${state.searching.forward ? '/' : '?'}${state.searching.typed}`;
  const mode = { normal: 'NORMAL', insert: '-- INSERT --', visual: '-- VISUAL --', 'visual-line': '-- VISUAL LINE --' }[state.mode];
  return state.pending ? `${mode}  ${state.pending}` : mode;
}

/** A key as Vim names it, from a key pressed: the letter typed, Ctrl and a letter as `ctrl+r`, named keys as they are. */
export function vimKeyOf(event: { key: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean }): string | null {
  if (['Shift', 'Control', 'Alt', 'Meta', 'CapsLock'].includes(event.key)) return null;
  if (event.metaKey || event.altKey) return null;
  if (event.ctrlKey) return event.key.length === 1 ? `ctrl+${event.key.toLowerCase()}` : null;
  return event.key;
}
