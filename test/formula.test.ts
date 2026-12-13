import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cellName, cellOf, columnIndex, columnName, FormulaError, parseFormula, shiftFormula } from '../src/core/formula.ts';
import type { Book } from '../src/core/workbook.ts';
import { isError, literalOf, shown, Workbook } from '../src/core/workbook.ts';

const bookOf = (sheets: Record<string, Record<string, string>>): Book => ({ sheets: () => Object.keys(sheets), text: (sheet, cell) => sheets[sheet]?.[cell] });
const sheet = (cells: Record<string, string>, more: Record<string, Record<string, string>> = {}) => new Workbook(bookOf({ Sheet1: cells, ...more }));
const errorOf = (value: unknown) => (isError(value) ? value.error : value);

test('columns are lettered A to Z, then AA, and back', () => {
  assert.deepEqual([0, 25, 26, 27, 701, 702].map(columnName), ['A', 'Z', 'AA', 'AB', 'ZZ', 'AAA']);
  assert.deepEqual(['A', 'Z', 'AA', 'zz', 'AAA'].map(columnIndex), [0, 25, 26, 701, 702]);
  assert.deepEqual(cellOf('$C$12'), { col: 2, row: 11 });
  assert.equal(cellOf('C0'), null);
  assert.equal(cellName({ col: 27, row: 4 }), 'AB5');
});

test('a cell without a formula is a number, TRUE or FALSE, text, or nothing', () => {
  assert.deepEqual(['42', '-3.5', '1,200', '12%', 'true', 'North', '  ', undefined].map(literalOf), [42, -3.5, 1200, 0.12, true, 'North', null, null]);
});

test('arithmetic follows the order of operations, with brackets, powers, percent and unary minus', () => {
  const book = sheet({});
  assert.equal(book.formula('Sheet1', '=1+2*3'), 7);
  assert.equal(book.formula('Sheet1', '=(1+2)*3'), 9);
  assert.equal(book.formula('Sheet1', '=2^3^2'), 64);
  assert.equal(book.formula('Sheet1', '=-2^2'), 4);
  assert.equal(book.formula('Sheet1', '=50%*10'), 5);
  assert.equal(book.formula('Sheet1', '="a"&1+1'), 'a2');
  assert.equal(book.formula('Sheet1', '=3>2'), true);
  assert.equal(book.formula('Sheet1', '="abc"="ABC"'), true);
});

test('references read other cells, and a cell left empty counts as zero', () => {
  const book = sheet({ A1: '10', A2: '=A1*2', A3: '=A2+A1+B9' });
  assert.equal(book.value('Sheet1', 'A3'), 30);
});

test('SUM, AVERAGE, MIN, MAX and COUNT read ranges, passing over text and empty cells', () => {
  const book = sheet({ A1: '4', A2: '8', A3: 'n/a', A4: '', B1: '=SUM(A1:A4)', B2: '=AVERAGE(A1:A4)', B3: '=MIN(A1:A4,1)', B4: '=MAX(A1:A2)*COUNT(A1:A4)', B5: '=COUNTA(A1:A4)' });
  assert.deepEqual(['B1', 'B2', 'B3', 'B4', 'B5'].map((one) => book.value('Sheet1', one)), [12, 6, 1, 16, 3]);
});

test('IF, ROUND, AND, OR, NOT and the text functions work as spreadsheets do', () => {
  const book = sheet({ A1: '7', B1: '=IF(A1>5,"big","small")', B2: '=ROUND(2/3,2)', B3: '=AND(A1>1,OR(FALSE,A1=7),NOT(FALSE))', B4: '=UPPER(CONCAT("ab",A1))', B5: '=LEN("four")', B6: '=MEDIAN(1,9,3,4)' });
  assert.deepEqual(['B1', 'B2', 'B3', 'B4', 'B5', 'B6'].map((one) => book.value('Sheet1', one)), ['big', 0.67, true, 'AB7', 4, 3.5]);
});

test('a reference to another sheet reads it, by its name or in quotes', () => {
  const book = sheet({ A1: '=Rates!B1*100', A2: "='Q1 plan'!A1+1", A3: '=Nope!A1' }, { Rates: { B1: '0.05' }, 'Q1 plan': { A1: '41' } });
  assert.equal(book.value('Sheet1', 'A1'), 5);
  assert.equal(book.value('Sheet1', 'A2'), 42);
  assert.equal(errorOf(book.value('Sheet1', 'A3')), '#REF!');
});

test('errors are what spreadsheets show, and they carry through formulas', () => {
  const book = sheet({ A1: '=1/0', A2: '=A1+1', A3: '=NOPE(1)', A4: '="x"*2', A5: '=1+', A6: '=SUM(A1:A2)' });
  assert.deepEqual(['A1', 'A2', 'A3', 'A4', 'A5', 'A6'].map((one) => errorOf(book.value('Sheet1', one))), ['#DIV/0!', '#DIV/0!', '#NAME?', '#VALUE!', '#ERROR!', '#DIV/0!']);
});

test('a cell that comes back to itself is #CIRC!, and so is every cell in the loop', () => {
  const book = sheet({ A1: '=B1+1', B1: '=A1', C1: '=C1' });
  assert.equal(errorOf(book.value('Sheet1', 'A1')), '#CIRC!');
  assert.equal(errorOf(book.value('Sheet1', 'B1')), '#CIRC!');
  assert.equal(errorOf(book.value('Sheet1', 'C1')), '#CIRC!');
});

test('a changed cell is read again once the workbook forgets', () => {
  const cells: Record<string, string> = { A1: '1', A2: '=A1+1' };
  const book = sheet(cells);
  assert.equal(book.value('Sheet1', 'A2'), 2);
  cells.A1 = '5';
  assert.equal(book.value('Sheet1', 'A2'), 2);
  book.forget();
  assert.equal(book.value('Sheet1', 'A2'), 6);
});

test('a formula with a mistake says what the mistake is', () => {
  assert.throws(() => parseFormula('SUM(A1'), (error: Error) => error instanceof FormulaError && /not closed/.test(error.message));
  assert.throws(() => parseFormula('1 2'), /left over/);
  assert.throws(() => parseFormula('"open'), /not closed/);
});

test("a pasted formula's relative references move with it, and fixed ones stay", () => {
  assert.equal(shiftFormula('=SUM(B2:E2)*$G$1+Rates!B1', 0, 1), '=SUM(B3:E3)*$G$1+Rates!B2');
  assert.equal(shiftFormula('=A$1+$A2', 2, 3), '=C$1+$A5');
  assert.equal(shiftFormula('=A1', -1, 0), '=#REF!');
  assert.equal(shiftFormula('plain', 1, 1), 'plain');
});

test('values are shown in their number format', () => {
  assert.equal(shown(1234.5, 'currency'), '$1,234.50');
  assert.equal(shown(-3, 'currency', 0), '-$3');
  assert.equal(shown(0.125, 'percent', 1), '12.5%');
  assert.equal(shown(1 / 3), '0.3333333333');
  assert.equal(shown(true), 'TRUE');
  assert.equal(shown({ error: '#REF!', why: '' }), '#REF!');
});
