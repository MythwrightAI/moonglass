// A spreadsheet's formulas, read: cell names (`B3`, `$B$3`, `Costs!B3`, `'Q1 plan'!B3`), ranges (`A1:C4`), numbers,
// text, TRUE and FALSE, the operators (+ - * / ^ & % and the comparisons) and calls (`SUM(A1:A9)`), into a tree the
// workbook evaluates (`workbook.ts`). Also: moving a formula's relative references when it is pasted elsewhere.
//
// Pure, with no screen; the spreadsheet template draws it (src/templates/sheet/).

/** A column's letters from its number, 0 being A. */
export function columnName(index: number): string {
  let name = '';
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
  return name;
}

/** A column's number from its letters, A being 0; -1 where they are not letters. */
export function columnIndex(letters: string): number {
  if (!/^[A-Za-z]+$/.test(letters)) return -1;
  return [...letters.toUpperCase()].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
}

export interface CellAt {
  col: number;
  row: number;
}

/** A cell's name, `B3` for column 1, row 2. */
export const cellName = (at: CellAt) => `${columnName(at.col)}${at.row + 1}`;

/** A cell from its name (`B3`, `$B$3`), or `null`. */
export function cellOf(name: string): CellAt | null {
  const found = /^\$?([A-Za-z]{1,3})\$?(\d{1,7})$/.exec(name.trim());
  if (!found) return null;
  const row = Number(found[2]) - 1;
  return row < 0 ? null : { col: columnIndex(found[1]!), row };
}

export interface Ref {
  sheet?: string;
  col: number;
  row: number;
  /** `$` before the column, the row. */
  fixedCol: boolean;
  fixedRow: boolean;
}

export type Node =
  | { kind: 'number'; value: number }
  | { kind: 'text'; value: string }
  | { kind: 'bool'; value: boolean }
  | { kind: 'ref'; ref: Ref }
  | { kind: 'range'; from: Ref; to: Ref }
  | { kind: 'call'; name: string; args: Node[] }
  | { kind: 'unary'; op: '-' | '+'; of: Node }
  | { kind: 'percent'; of: Node }
  | { kind: 'binary'; op: string; left: Node; right: Node };

type Token =
  | { kind: 'number'; value: number; at: number; end: number }
  | { kind: 'text'; value: string; at: number; end: number }
  | { kind: 'ref'; ref: Ref; at: number; end: number }
  | { kind: 'name'; value: string; at: number; end: number }
  | { kind: 'op'; value: string; at: number; end: number };

/** A formula's mistake, said as a sentence. */
export class FormulaError extends Error {}

const REF = /^(?:(?:'((?:[^']|'')+)'|([A-Za-z_][A-Za-z0-9_]*))!)?(\$?)([A-Za-z]{1,3})(\$?)(\d{1,7})(?![A-Za-z0-9_(])/;

/** The tokens of a formula's text (without its `=`). */
export function tokens(text: string): Token[] {
  const out: Token[] = [];
  let i = 0;
  while (i < text.length) {
    const c = text[i]!;
    if (/\s/.test(c)) {
      i += 1;
      continue;
    }
    const rest = text.slice(i);
    const number = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i.exec(rest);
    if (number) {
      out.push({ kind: 'number', value: Number(number[0]), at: i, end: i + number[0].length });
      i += number[0].length;
      continue;
    }
    if (c === '"') {
      let j = i + 1;
      let value = '';
      for (; j < text.length; j += 1) {
        if (text[j] === '"' && text[j + 1] === '"') {
          value += '"';
          j += 1;
        } else if (text[j] === '"') break;
        else value += text[j];
      }
      if (j >= text.length) throw new FormulaError('A text in quotes is not closed: end it with a ".');
      out.push({ kind: 'text', value, at: i, end: j + 1 });
      i = j + 1;
      continue;
    }
    const ref = REF.exec(rest);
    if (ref) {
      const sheet = ref[1]?.replace(/''/g, "'") ?? ref[2];
      const row = Number(ref[6]) - 1;
      if (row >= 0) {
        out.push({ kind: 'ref', ref: { ...(sheet ? { sheet } : {}), col: columnIndex(ref[4]!), row, fixedCol: ref[3] === '$', fixedRow: ref[5] === '$' }, at: i, end: i + ref[0].length });
        i += ref[0].length;
        continue;
      }
    }
    const name = /^[A-Za-z_][A-Za-z0-9_.]*/.exec(rest);
    if (name) {
      out.push({ kind: 'name', value: name[0].toUpperCase(), at: i, end: i + name[0].length });
      i += name[0].length;
      continue;
    }
    const op = /^(<>|<=|>=|[-+*/^&%=<>(),:])/.exec(rest);
    if (op) {
      out.push({ kind: 'op', value: op[0], at: i, end: i + op[0].length });
      i += op[0].length;
      continue;
    }
    throw new FormulaError(`"${c}" has no meaning in a formula.`);
  }
  return out;
}

const LEVELS: string[][] = [['=', '<>', '<', '>', '<=', '>='], ['&'], ['+', '-'], ['*', '/'], ['^']];

/** A formula's text (without its `=`) read into a tree; a mistake is thrown as a `FormulaError`. */
export function parseFormula(text: string): Node {
  const list = tokens(text);
  let at = 0;
  const peek = () => list[at];
  const isOp = (value: string) => {
    const one = peek();
    return one?.kind === 'op' && one.value === value;
  };
  const expect = (value: string, why: string) => {
    if (!isOp(value)) throw new FormulaError(why);
    at += 1;
  };
  const level = (n: number): Node => {
    if (n >= LEVELS.length) return unary();
    let left = level(n + 1);
    for (let one = peek(); one?.kind === 'op' && LEVELS[n]!.includes(one.value); one = peek()) {
      at += 1;
      left = { kind: 'binary', op: one.value, left, right: level(n + 1) };
    }
    return left;
  };
  const unary = (): Node => {
    if (isOp('-') || isOp('+')) {
      const op = (peek() as { value: '-' | '+' }).value;
      at += 1;
      return { kind: 'unary', op, of: unary() };
    }
    let node = primary();
    while (isOp('%')) {
      at += 1;
      node = { kind: 'percent', of: node };
    }
    return node;
  };
  const primary = (): Node => {
    const one = peek();
    if (!one) throw new FormulaError('The formula ends where a value was expected.');
    at += 1;
    if (one.kind === 'number') return { kind: 'number', value: one.value };
    if (one.kind === 'text') return { kind: 'text', value: one.value };
    if (one.kind === 'ref') {
      if (!isOp(':')) return { kind: 'ref', ref: one.ref };
      at += 1;
      const to = peek();
      if (to?.kind !== 'ref') throw new FormulaError('A range is two cells with a colon between them, as A1:B4.');
      at += 1;
      return { kind: 'range', from: one.ref, to: { ...to.ref, ...(one.ref.sheet ? { sheet: one.ref.sheet } : {}) } };
    }
    if (one.kind === 'name') {
      if (isOp('(')) {
        at += 1;
        const args: Node[] = [];
        if (!isOp(')')) {
          args.push(level(0));
          while (isOp(',')) {
            at += 1;
            args.push(level(0));
          }
        }
        expect(')', `${one.value}( is not closed: end it with a ).`);
        return { kind: 'call', name: one.value, args };
      }
      if (one.value === 'TRUE' || one.value === 'FALSE') return { kind: 'bool', value: one.value === 'TRUE' };
      throw new FormulaError(`"${one.value}" is not a cell, a function or a value.`);
    }
    if (one.value === '(') {
      const inner = level(0);
      expect(')', 'A bracket is opened and not closed.');
      return inner;
    }
    throw new FormulaError(`"${one.value}" cannot come there.`);
  };
  const tree = level(0);
  if (at < list.length) throw new FormulaError(`"${text.slice(list[at]!.at)}" is left over after the formula.`);
  return tree;
}

/**
 * A formula moved `cols` across and `rows` down, as it is when copied and pasted: each reference without a `$` moves
 * with it. One moved off the sheet's top or left becomes `#REF!`.
 */
export function shiftFormula(formula: string, cols: number, rows: number): string {
  if (!formula.startsWith('=')) return formula;
  const text = formula.slice(1);
  let list: Token[];
  try {
    list = tokens(text);
  } catch {
    return formula;
  }
  let out = '';
  let from = 0;
  for (const one of list) {
    if (one.kind !== 'ref') continue;
    const col = one.ref.fixedCol ? one.ref.col : one.ref.col + cols;
    const row = one.ref.fixedRow ? one.ref.row : one.ref.row + rows;
    const sheet = text.slice(one.at, one.end).match(/^(.*!)/)?.[1] ?? '';
    out += text.slice(from, one.at) + (col < 0 || row < 0 ? '#REF!' : `${sheet}${one.ref.fixedCol ? '$' : ''}${columnName(col)}${one.ref.fixedRow ? '$' : ''}${row + 1}`);
    from = one.end;
  }
  return `=${out}${text.slice(from)}`;
}
