// What Enter and Backspace do in a box of code whose app says how far a step is (decision 0231), pure. A new line begins
// under the one before; in Python, after a line that opens a block, one step further in. Nothing here is coloured by the
// highlighter: it knows no text in three quotes.

/** The app's step as the box takes it: a whole number from 1 to 8, or 0 where none such is said. */
export function indentStep(said: number | undefined): number {
  return said !== undefined && Number.isInteger(said) && said >= 1 && said <= 8 ? said : 0;
}

const lineStart = (text: string, at: number): number => (at > 0 ? text.lastIndexOf('\n', at - 1) + 1 : 0);
const leading = (text: string): string => /^[ \t]*/.exec(text)![0];

/**
 * Whether Python's `before` ends in a colon that opens a block, outside comments, texts and brackets; and where the
 * statement it ends begins: after the last line end outside brackets and texts with no `\` before it.
 */
function blockOpened(before: string): { opens: boolean; start: number } {
  let start = 0;
  let depth = 0;
  let quote = '';
  let comment = false;
  let joined = false;
  /** The last sign of code on this line. */
  let last = '';
  for (let at = 0; at < before.length; at += 1) {
    const sign = before[at]!;
    if (sign === '\n') {
      comment = false;
      // A text in one quote ends with its line.
      if (quote.length === 1) quote = '';
      if (!quote && !depth && !joined) start = at + 1;
      joined = false;
      last = '';
    } else if (comment) continue;
    else if (quote) {
      if (sign === '\\') at += 1;
      else if (before.startsWith(quote, at)) {
        at += quote.length - 1;
        last = sign;
        quote = '';
      }
    } else if (sign === '\\' && before[at + 1] === '\n') joined = true;
    else if (sign === '#') comment = true;
    else if (sign === '"' || sign === "'") {
      quote = before.startsWith(sign.repeat(3), at) ? sign.repeat(3) : sign;
      at += quote.length - 1;
    } else if (sign !== ' ' && sign !== '\t') {
      if ('([{'.includes(sign)) depth += 1;
      else if (')]}'.includes(sign)) depth = Math.max(0, depth - 1);
      last = sign;
    }
  }
  return { opens: !quote && !depth && last === ':', start };
}

/**
 * What Enter puts in, with `from` to `to` marked, and in the place of what: a new line with the spaces and tabs its line
 * begins with, those before `from` alone. In Python, with nothing marked and after a colon that opens a block, one step
 * further in than the statement begins, and the spaces after the caret go.
 */
export function lineBroken(text: string, from: number, to: number, step: number, python: boolean): { from: number; to: number; insert: string } {
  const block = python && from === to ? blockOpened(text.slice(0, from)) : undefined;
  if (!block?.opens) return { from, to, insert: `\n${leading(text.slice(lineStart(text, from), from))}` };
  const own = leading(text.slice(block.start, from));
  // Python refuses tabs and spaces mixed, so a line that has a tab gets one more.
  const further = own.includes('\t') ? '\t' : ' '.repeat(step);
  let end = to;
  while (text[end] === ' ' || text[end] === '\t') end += 1;
  return { from, to: end, insert: `\n${own}${further}` };
}

/**
 * How many spaces Backspace takes at the caret to reach the whole step before it, where only spaces stand between the
 * line's start and the caret; 0 where it does what it does in any box.
 */
export function stepBack(text: string, at: number, step: number): number {
  const before = text.slice(lineStart(text, at), at);
  return /^ +$/.test(before) ? before.length % step || step : 0;
}
