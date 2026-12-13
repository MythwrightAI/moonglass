// A workbook's values: what each cell's text comes to (a number, text, TRUE or FALSE, or a formula evaluated), with
// the errors spreadsheets show (#DIV/0!, #REF!, #NAME?, #VALUE!, #CIRC!, #ERROR!), the functions a small sheet needs,
// and values shown in a number format. Pure; formulas are read by `formula.ts`.

import type { Node, Ref } from './formula.ts';
import { cellName, FormulaError, parseFormula } from './formula.ts';

export type ErrorCode = '#DIV/0!' | '#REF!' | '#NAME?' | '#VALUE!' | '#CIRC!' | '#ERROR!' | '#N/A';

export interface CellError {
  error: ErrorCode;
  /** Why, in a sentence, for the cell's tooltip. */
  why: string;
}

export type Value = number | string | boolean | null | CellError;

export const isError = (value: unknown): value is CellError => typeof value === 'object' && value !== null && 'error' in value;
const fail = (error: ErrorCode, why: string): CellError => ({ error, why });

/** Where a workbook's cells' texts are read from: each sheet's, by cell name (`B3`). */
export interface Book {
  sheets(): readonly string[];
  text(sheet: string, cell: string): string | undefined;
}

/** What a cell's text is, without a formula: a number (`1,200`, `-3.5`, `12%`), TRUE or FALSE, text, or nothing. */
export function literalOf(text: string | undefined): Value {
  if (text === undefined) return null;
  const trimmed = text.trim();
  if (!trimmed) return null;
  if (/^[-+]?(\d{1,3}(,\d{3})+|\d+)?(\.\d+)?%?$/.test(trimmed) && /\d/.test(trimmed)) {
    const n = Number(trimmed.replace(/[,%]/g, ''));
    return trimmed.endsWith('%') ? n / 100 : n;
  }
  if (/^(true|false)$/i.test(trimmed)) return trimmed.toLowerCase() === 'true';
  return text;
}

type Many = Value[];

/** A value as a number for arithmetic: nothing is 0, TRUE 1, text that reads as a number that number. */
function numberOf(value: Value): number | CellError {
  if (isError(value)) return value;
  if (value === null) return 0;
  if (typeof value === 'boolean') return value ? 1 : 0;
  if (typeof value === 'number') return value;
  const read = literalOf(value);
  return typeof read === 'number' ? read : fail('#VALUE!', `"${value}" is text, and a number was expected.`);
}

const textOf = (value: Value): string => (value === null ? '' : typeof value === 'boolean' ? (value ? 'TRUE' : 'FALSE') : typeof value === 'number' ? String(Number(value.toPrecision(15))) : isError(value) ? value.error : value);

/** The numbers among values from ranges and arguments, as SUM reads them: text and nothing in a range are passed over. */
function numbers(args: (Value | Many)[]): number[] | CellError {
  const out: number[] = [];
  for (const one of args) {
    if (Array.isArray(one)) {
      for (const value of one) {
        if (isError(value)) return value;
        if (typeof value === 'number') out.push(value);
      }
    } else {
      const n = numberOf(one);
      if (isError(n)) return n;
      out.push(n);
    }
  }
  return out;
}

const scalar = (one: Value | Many): Value => (Array.isArray(one) ? (one.length === 1 ? one[0]! : fail('#VALUE!', 'A range was given where one value was expected.')) : one);

type Fn = (args: (Value | Many)[]) => Value;

const over = (pick: (ns: number[]) => Value): Fn => (args) => {
  const ns = numbers(args);
  return isError(ns) ? ns : pick(ns);
};

/** The functions a formula may call. */
export const FUNCTIONS: Record<string, Fn> = {
  SUM: over((ns) => ns.reduce((a, b) => a + b, 0)),
  PRODUCT: over((ns) => ns.reduce((a, b) => a * b, 1)),
  AVERAGE: over((ns) => (ns.length ? ns.reduce((a, b) => a + b, 0) / ns.length : fail('#DIV/0!', 'AVERAGE of no numbers.'))),
  MIN: over((ns) => (ns.length ? Math.min(...ns) : 0)),
  MAX: over((ns) => (ns.length ? Math.max(...ns) : 0)),
  MEDIAN: over((ns) => {
    if (!ns.length) return fail('#N/A', 'MEDIAN of no numbers.');
    const s = [...ns].sort((a, b) => a - b);
    const m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
  }),
  COUNT: (args) => args.flat().filter((one) => typeof one === 'number').length,
  COUNTA: (args) => args.flat().filter((one) => one !== null && one !== '').length,
  ROUND: (args) => {
    const [n, d] = [numberOf(scalar(args[0] ?? null)), numberOf(scalar(args[1] ?? 0))];
    if (isError(n)) return n;
    if (isError(d)) return d;
    const k = 10 ** Math.trunc(d);
    return Math.round(n * k) / k;
  },
  ABS: (args) => {
    const n = numberOf(scalar(args[0] ?? null));
    return isError(n) ? n : Math.abs(n);
  },
  SQRT: (args) => {
    const n = numberOf(scalar(args[0] ?? null));
    return isError(n) ? n : n < 0 ? fail('#VALUE!', 'SQRT of a number below 0.') : Math.sqrt(n);
  },
  IF: (args) => {
    const test = scalar(args[0] ?? null);
    if (isError(test)) return test;
    const yes = typeof test === 'string' ? test.length > 0 : Boolean(test);
    return scalar(yes ? (args[1] ?? true) : (args[2] ?? false));
  },
  AND: (args) => {
    const all = args.flat();
    const bad = all.find(isError);
    return bad ?? all.every((one) => Boolean(one));
  },
  OR: (args) => {
    const all = args.flat();
    const bad = all.find(isError);
    return bad ?? all.some((one) => Boolean(one));
  },
  NOT: (args) => {
    const one = scalar(args[0] ?? null);
    return isError(one) ? one : !one;
  },
  CONCAT: (args) => {
    const all = args.flat();
    return all.find(isError) ?? all.map(textOf).join('');
  },
  LEN: (args) => {
    const one = scalar(args[0] ?? null);
    return isError(one) ? one : textOf(one).length;
  },
  UPPER: (args) => {
    const one = scalar(args[0] ?? null);
    return isError(one) ? one : textOf(one).toUpperCase();
  },
  LOWER: (args) => {
    const one = scalar(args[0] ?? null);
    return isError(one) ? one : textOf(one).toLowerCase();
  },
};
FUNCTIONS.CONCATENATE = FUNCTIONS.CONCAT!;

/**
 * Evaluates a workbook's cells, each once until told that something changed (`forget`): a formula's references read
 * the cells they name, a cell that comes back to itself is `#CIRC!`, a sheet that is not there `#REF!`.
 */
export class Workbook {
  private known = new Map<string, Value>();
  private going = new Set<string>();
  private readonly book: Book;

  constructor(book: Book) {
    this.book = book;
  }

  /** Forgets every value worked out, after any cell changed. */
  forget(): void {
    this.known.clear();
  }

  /** The value of a cell, by its sheet and name. */
  value(sheet: string, cell: string): Value {
    const key = `${sheet}!${cell}`;
    if (this.known.has(key)) return this.known.get(key)!;
    if (this.going.has(key)) return fail('#CIRC!', `${cell} depends on itself.`);
    const text = this.book.text(sheet, cell);
    if (!text?.startsWith('=') || text.length < 2) {
      const value = literalOf(text);
      this.known.set(key, value);
      return value;
    }
    this.going.add(key);
    let value: Value;
    try {
      const got = this.evaluate(parseFormula(text.slice(1)), sheet);
      value = scalar(got);
    } catch (error) {
      value = fail('#ERROR!', error instanceof FormulaError ? error.message : String(error));
    }
    this.going.delete(key);
    // A cycle seen deeper down makes this cell part of it too.
    if (isError(value) && value.error === '#CIRC!') value = fail('#CIRC!', value.why);
    this.known.set(key, value);
    return value;
  }

  /** A formula on a sheet, evaluated without being a cell's (the formula bar's preview). */
  formula(sheet: string, text: string): Value {
    try {
      return scalar(this.evaluate(parseFormula(text.replace(/^=/, '')), sheet));
    } catch (error) {
      return fail('#ERROR!', error instanceof FormulaError ? error.message : String(error));
    }
  }

  private sheetOf(ref: Ref, here: string): string | CellError {
    if (!ref.sheet) return here;
    const found = this.book.sheets().find((one) => one.toLowerCase() === ref.sheet!.toLowerCase());
    return found ?? fail('#REF!', `There is no sheet called "${ref.sheet}".`);
  }

  private evaluate(node: Node, sheet: string): Value | Many {
    switch (node.kind) {
      case 'number':
      case 'text':
      case 'bool':
        return node.value;
      case 'ref': {
        const on = this.sheetOf(node.ref, sheet);
        return isError(on) ? on : this.value(on, cellName(node.ref));
      }
      case 'range': {
        const on = this.sheetOf(node.from, sheet);
        if (isError(on)) return on;
        const out: Value[] = [];
        const [c0, c1] = [Math.min(node.from.col, node.to.col), Math.max(node.from.col, node.to.col)];
        const [r0, r1] = [Math.min(node.from.row, node.to.row), Math.max(node.from.row, node.to.row)];
        if ((c1 - c0 + 1) * (r1 - r0 + 1) > 100_000) return fail('#VALUE!', 'That range is larger than a formula here reads.');
        for (let row = r0; row <= r1; row += 1) for (let col = c0; col <= c1; col += 1) out.push(this.value(on, cellName({ col, row })));
        return out;
      }
      case 'call': {
        const fn = FUNCTIONS[node.name];
        if (!fn) return fail('#NAME?', `There is no function called ${node.name}.`);
        return fn(node.args.map((one) => this.evaluate(one, sheet)));
      }
      case 'unary': {
        const n = numberOf(scalar(this.evaluate(node.of, sheet)));
        return isError(n) ? n : node.op === '-' ? -n : n;
      }
      case 'percent': {
        const n = numberOf(scalar(this.evaluate(node.of, sheet)));
        return isError(n) ? n : n / 100;
      }
      case 'binary': {
        const left = scalar(this.evaluate(node.left, sheet));
        const right = scalar(this.evaluate(node.right, sheet));
        if (isError(left)) return left;
        if (isError(right)) return right;
        if (node.op === '&') return textOf(left) + textOf(right);
        if (['=', '<>', '<', '>', '<=', '>='].includes(node.op)) return compare(node.op, left, right);
        const [a, b] = [numberOf(left), numberOf(right)];
        if (isError(a)) return a;
        if (isError(b)) return b;
        switch (node.op) {
          case '+':
            return a + b;
          case '-':
            return a - b;
          case '*':
            return a * b;
          case '/':
            return b === 0 ? fail('#DIV/0!', 'A division by zero.') : a / b;
          case '^':
            return a ** b;
        }
        return fail('#ERROR!', `${node.op} is not an operator here.`);
      }
    }
  }
}

function compare(op: string, a: Value, b: Value): boolean {
  const both = typeof a === 'number' || typeof b === 'number' || a === null || b === null;
  const [x, y] = both && typeof a !== 'string' && typeof b !== 'string' ? [Number(a ?? 0), Number(b ?? 0)] : [textOf(a).toLowerCase(), textOf(b).toLowerCase()];
  switch (op) {
    case '=':
      return x === y;
    case '<>':
      return x !== y;
    case '<':
      return x < y;
    case '>':
      return x > y;
    case '<=':
      return x <= y;
    default:
      return x >= y;
  }
}

export type NumberFormat = 'general' | 'number' | 'currency' | 'percent';

/** A value as a cell shows it, in a format; `decimals` for the number, currency and percent formats. */
export function shown(value: Value, format: NumberFormat = 'general', decimals = 2): string {
  if (isError(value)) return value.error;
  if (value === null) return '';
  if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE';
  if (typeof value === 'string') return value;
  const grouped = (n: number, d: number) => n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  switch (format) {
    case 'number':
      return grouped(value, decimals);
    case 'currency':
      return `${value < 0 ? '-' : ''}$${grouped(Math.abs(value), decimals)}`;
    case 'percent':
      return `${grouped(value * 100, decimals)}%`;
    default:
      return Number.isInteger(value) ? String(value) : String(Number(value.toPrecision(10)));
  }
}
