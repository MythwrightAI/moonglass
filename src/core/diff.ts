// What changed between two texts (decision 0087), its rules pure: the fewest changes by Myers' way, over lines and then
// over the words of each run of lines that changed, so a line taken out and the line put in its place mark the words
// that changed inside them; kept runs folded round the changes; the lines side by side or in one column; and the steps
// from change to change. The texts are the app's; nothing here fetches one.

/** A run of a line's words: the same in both, only in the older (`removed`), or only in the newer (`added`). */
export interface Piece {
  kind: 'same' | 'added' | 'removed';
  text: string;
}

/** A line of the difference: kept, taken out or put in, its number on each side it is on, its words. */
export interface DiffLine {
  kind: 'same' | 'removed' | 'added';
  older: number | null;
  newer: number | null;
  pieces: Piece[];
}

/** Kept lines folded away, opened by a press. */
export interface Folded {
  kind: 'fold';
  /** Where the fold stands, so it is opened by its place. */
  at: number;
  lines: DiffLine[];
}

/** Past this many steps between two runs, they are said as taken out whole and put in whole. */
export const MOST_STEPS = 1000;

type Step = '=' | '-' | '+';

/**
 * The fewest steps from `a` to `b` (Myers): `=` kept, `-` taken out of `a`, `+` put in from `b`. Past `most` changes it
 * gives up and says all of `a` taken out and all of `b` put in, so a long text unlike another stays quick.
 */
export function steps<T>(a: readonly T[], b: readonly T[], same: (x: T, y: T) => boolean = (x, y) => x === y, most = MOST_STEPS): Step[] {
  // The same at the start and the end are kept without searching.
  let start = 0;
  while (start < a.length && start < b.length && same(a[start]!, b[start]!)) start += 1;
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && same(a[endA - 1]!, b[endB - 1]!)) {
    endA -= 1;
    endB -= 1;
  }
  const n = endA - start;
  const m = endB - start;
  const middle: Step[] = [];
  if (n === 0) for (let k = 0; k < m; k += 1) middle.push('+');
  else if (m === 0) for (let k = 0; k < n; k += 1) middle.push('-');
  else {
    const max = Math.min(n + m, most);
    const offset = max + 1;
    const v = new Int32Array(2 * max + 3);
    const trace: Int32Array[] = [];
    let found = -1;
    for (let d = 0; d <= max && found < 0; d += 1) {
      trace.push(v.slice());
      for (let k = -d; k <= d; k += 2) {
        let x = k === -d || (k !== d && v[offset + k - 1]! < v[offset + k + 1]!) ? v[offset + k + 1]! : v[offset + k - 1]! + 1;
        let y = x - k;
        while (x < n && y < m && same(a[start + x]!, b[start + y]!)) {
          x += 1;
          y += 1;
        }
        v[offset + k] = x;
        if (x >= n && y >= m) {
          found = d;
          break;
        }
      }
    }
    if (found < 0) {
      for (let k = 0; k < n; k += 1) middle.push('-');
      for (let k = 0; k < m; k += 1) middle.push('+');
    } else {
      // Walked back from the end, each step the one that reached it.
      let x = n;
      let y = m;
      for (let d = found; d > 0; d -= 1) {
        const was = trace[d]!;
        const k = x - y;
        const down = k === -d || (k !== d && was[offset + k - 1]! < was[offset + k + 1]!);
        const prevK = down ? k + 1 : k - 1;
        const prevX = was[offset + prevK]!;
        const prevY = prevX - prevK;
        while (x > prevX && y > prevY) {
          middle.push('=');
          x -= 1;
          y -= 1;
        }
        middle.push(down ? '+' : '-');
        x = prevX;
        y = prevY;
      }
      while (x > 0 && y > 0) {
        middle.push('=');
        x -= 1;
        y -= 1;
      }
      middle.reverse();
    }
  }
  return [...new Array<Step>(start).fill('='), ...middle, ...new Array<Step>(a.length - endA).fill('=')];
}

/** A text's lines, without their ends; an empty text has none, and a last line's end makes no empty line after it. */
export function linesIn(text: string): string[] {
  if (text === '') return [];
  const lines = text.split('\n');
  if (lines.at(-1) === '') lines.pop();
  return lines;
}

/** A line's words, numbers and the room between them, each a piece of its own, so marks fall on whole words. */
export function wordsOf(line: string): string[] {
  // A number with its decimals is one word: `3.0` to `3.2` is the number changed, not its last digit.
  return line.match(/\s+|\d+(?:\.\d+)+|[\p{L}\p{N}_]+|[^\s\p{L}\p{N}_]/gu) ?? [];
}

/** Steps over words, put back together into runs of one kind. */
function piecesOf(older: readonly string[], newer: readonly string[], by: Step[]): { removed: Piece[]; added: Piece[] } {
  const removed: Piece[] = [];
  const added: Piece[] = [];
  const push = (into: Piece[], kind: Piece['kind'], text: string) => {
    const last = into.at(-1);
    if (last && last.kind === kind) last.text += text;
    else into.push({ kind, text });
  };
  let i = 0;
  let j = 0;
  for (const step of by) {
    if (step === '=') {
      push(removed, 'same', older[i++]!);
      push(added, 'same', newer[j++]!);
    } else if (step === '-') push(removed, 'removed', older[i++]!);
    else push(added, 'added', newer[j++]!);
  }
  return { removed, added };
}

/** The number a text's first line has: the one said, or 1 where it is not a whole number of 1 or more. */
export const firstNumber = (said: number): number => (Number.isInteger(said) && said >= 1 ? said : 1);

/**
 * Two texts' lines as a review shows them: each line kept, taken out or put in, with its numbers; where lines were
 * taken out and others put in their place, paired in turn, the words that changed in each marked. Where the texts are a
 * piece of a file, `olderFrom` and `newerFrom` say the line each begins at.
 */
export function diffLines(older: string, newer: string, olderFrom = 1, newerFrom = 1): DiffLine[] {
  const fromA = firstNumber(olderFrom);
  const fromB = firstNumber(newerFrom);
  const a = linesIn(older);
  const b = linesIn(newer);
  const by = steps(a, b);
  const out: DiffLine[] = [];
  let i = 0;
  let j = 0;
  let k = 0;
  while (k < by.length) {
    if (by[k] === '=') {
      out.push({ kind: 'same', older: fromA + i, newer: fromB + j, pieces: [{ kind: 'same', text: a[i]! }] });
      i += 1;
      j += 1;
      k += 1;
      continue;
    }
    // A run of changes: what was taken out, then what was put in, paired line by line for their words.
    const gone: number[] = [];
    const come: number[] = [];
    while (k < by.length && by[k] !== '=') {
      if (by[k] === '-') gone.push(i++);
      else come.push(j++);
      k += 1;
    }
    const paired = Math.min(gone.length, come.length);
    const removed: DiffLine[] = [];
    const added: DiffLine[] = [];
    for (let p = 0; p < gone.length; p += 1) removed.push({ kind: 'removed', older: fromA + gone[p]!, newer: null, pieces: [{ kind: 'removed', text: a[gone[p]!]! }] });
    for (let p = 0; p < come.length; p += 1) added.push({ kind: 'added', older: null, newer: fromB + come[p]!, pieces: [{ kind: 'added', text: b[come[p]!]! }] });
    for (let p = 0; p < paired; p += 1) {
      const was = wordsOf(a[gone[p]!]!);
      const now = wordsOf(b[come[p]!]!);
      const words = piecesOf(was, now, steps(was, now, undefined, 400));
      // A line that kept almost nothing is said as changed whole, not as scattered words.
      const kept = words.removed.filter((one) => one.kind === 'same').reduce((sum, one) => sum + one.text.trim().length, 0);
      if (kept >= Math.min(a[gone[p]!]!.trim().length, b[come[p]!]!.trim().length) * 0.3) {
        removed[p]!.pieces = words.removed;
        added[p]!.pieces = words.added;
      }
    }
    out.push(...removed, ...added);
  }
  return out;
}

/** A line of a change as it is spoken of: its number in the older text, or in the newer, which a kept line is known by too. */
export interface DiffPlace {
  side: 'older' | 'newer';
  line: number;
}

/** What an app has to say of a line (moonglass-236): words for its mark ("2 comments"), and what stands under it. */
export interface DiffNote<T = unknown> extends DiffPlace {
  says?: string;
  under?: T;
}

/** A place in one word, to find it by. */
export const placeKey = ({ side, line }: DiffPlace): string => `${side}:${line}`;

/** Where a line stands. */
export const placeOfLine = (line: DiffLine): DiffPlace => (line.newer !== null ? { side: 'newer', line: line.newer } : { side: 'older', line: line.older! });

/** The places a row holds: a line's one, a pair's one or two, a fold's none. */
export function placesOf(row: DiffLine | Folded | SideRow): DiffPlace[] {
  if (row.kind === 'fold') return [];
  if (row.kind !== 'pair') return [placeOfLine(row)];
  const all = [row.left, row.right].flatMap((one) => (one ? [placeOfLine(one)] : []));
  return all.length === 2 && placeKey(all[0]!) === placeKey(all[1]!) ? [all[0]!] : all;
}

interface ThreadIdentity {
  lines: readonly DiffLine[];
  row: string;
  revision: number;
}

/** A layout switch keeps a line's editor. For different texts retain the original row
 * matching rule: a pair was identified by its newer line where it had one. */
export function threadIdentity(previous: ThreadIdentity | null, lines: readonly DiffLine[], one: DiffLine | Folded | SideRow): ThreadIdentity {
  const row = rowKeyOf(one.kind === 'pair' && one.right ? one.right : one);
  const reset = previous && previous.lines !== lines && previous.row !== row;
  return { lines, row, revision: (previous?.revision ?? 0) + (reset ? 1 : 0) };
}

/** Threads in reading order under each row. Only these rows stay drawn outside the window. */
export function threadsByRow(rows: readonly (DiffLine | Folded | SideRow)[], keys: ReadonlySet<string>): Map<number, DiffPlace[]> {
  const map = new Map<number, DiffPlace[]>();
  if (keys.size) rows.forEach((one, index) => {
    const places = placesOf(one).filter(place => keys.has(placeKey(place)));
    if (places.length) map.set(index, places);
  });
  return map;
}

/** A row by what it holds, independent of its position as folds open. */
export const rowKeyOf = (row: DiffLine | Folded | SideRow): string => (row.kind === 'fold' ? `fold:${row.at}` : placesOf(row).map(placeKey).join(' '));

/**
 * Where a key goes among the lines from `at`: ↑ and ↓ to the next row that holds one, on the side it was on where that row has
 * it, Home and End to the first and the last; ← and → to the other side of a pair. Null where the key moves nothing, and from
 * nowhere the first that `from` or a row after it holds.
 */
export function lineStep(rows: ReadonlyArray<DiffLine | Folded | SideRow>, at: DiffPlace | null, key: string, from = 0): DiffPlace | null {
  const held = rows.map(placesOf);
  const here = at ? held.findIndex((places) => places.some((one) => placeKey(one) === placeKey(at))) : -1;
  const on = (row: number) => held[row]!.find((one) => one.side === at?.side) ?? held[row]!.at(-1)!;
  const first = (row: number, by: 1 | -1) => {
    for (let k = row; k >= 0 && k < held.length; k += by) if (held[k]!.length) return on(k);
    return null;
  };
  if (key === 'Home') return first(0, 1);
  if (key === 'End') return first(held.length - 1, -1);
  if (key === 'ArrowDown') return here < 0 ? first(Math.max(0, from), 1) : first(here + 1, 1);
  if (key === 'ArrowUp') return here < 0 ? first(Math.max(0, from), 1) : first(here - 1, -1);
  if ((key === 'ArrowLeft' || key === 'ArrowRight') && here >= 0) return held[here]!.find((one) => one.side === (key === 'ArrowLeft' ? 'older' : 'newer') && placeKey(one) !== placeKey(at!)) ?? null;
  return null;
}

/**
 * The lines with runs of kept lines longer than twice `around` folded, `around` kept either side of each change. A run that
 * would hide a line of `noted` is never folded: what is said of it would be out of sight with nothing to say so. One of the lines
 * kept in sight beside a fold leaves it folded, so that a line chosen there stays where it was pressed.
 */
export function foldedLines(lines: readonly DiffLine[], around = 3, opened: ReadonlySet<number> = new Set(), noted: ReadonlySet<string> = new Set()): Array<DiffLine | Folded> {
  const out: Array<DiffLine | Folded> = [];
  let k = 0;
  while (k < lines.length) {
    if (lines[k]!.kind !== 'same') {
      out.push(lines[k]!);
      k += 1;
      continue;
    }
    let end = k;
    while (end < lines.length && lines[end]!.kind === 'same') end += 1;
    const keepBefore = k === 0 ? 0 : around;
    const keepAfter = end === lines.length ? 0 : around;
    if (end - k > keepBefore + keepAfter + 1 && !opened.has(k) && !(noted.size && lines.slice(k + keepBefore, end - keepAfter).some((one) => noted.has(placeKey(placeOfLine(one)))))) {
      out.push(...lines.slice(k, k + keepBefore));
      out.push({ kind: 'fold', at: k, lines: lines.slice(k + keepBefore, end - keepAfter) });
      out.push(...lines.slice(end - keepAfter, end));
    } else out.push(...lines.slice(k, end));
    k = end;
  }
  return out;
}

/** What a fold says: `12 lines the same`. */
export const foldSaid = (fold: Folded): string => (fold.lines.length === 1 ? '1 line the same' : `${fold.lines.length.toLocaleString('en-GB')} lines the same`);

/** A row side by side: the older line at the left and the newer at the right, either missing where none stands there. */
export interface SideRow {
  kind: 'pair';
  left: DiffLine | null;
  right: DiffLine | null;
}

/** The lines side by side: a kept line on both, a run taken out beside the run put in its place, row for row. */
export function sideBySide(lines: ReadonlyArray<DiffLine | Folded>): Array<SideRow | Folded> {
  const out: Array<SideRow | Folded> = [];
  let k = 0;
  while (k < lines.length) {
    const one = lines[k]!;
    if (one.kind === 'fold') {
      out.push(one);
      k += 1;
    } else if (one.kind === 'same') {
      out.push({ kind: 'pair', left: one, right: one });
      k += 1;
    } else {
      const gone: DiffLine[] = [];
      const come: DiffLine[] = [];
      while (k < lines.length && lines[k]!.kind === 'removed') gone.push(lines[k++] as DiffLine);
      while (k < lines.length && lines[k]!.kind === 'added') come.push(lines[k++] as DiffLine);
      for (let p = 0; p < Math.max(gone.length, come.length); p += 1) out.push({ kind: 'pair', left: gone[p] ?? null, right: come[p] ?? null });
    }
  }
  return out;
}

type Row = { kind: string; left?: DiffLine | null; right?: DiffLine | null };

const changed = (row: Row) => (row.kind === 'pair' ? row.left?.kind !== 'same' || row.right?.kind !== 'same' : row.kind === 'removed' || row.kind === 'added');

/** The places of the rows where each change begins (a run of changed rows is one change). */
export function changesIn(rows: ReadonlyArray<Row>): number[] {
  const out: number[] = [];
  rows.forEach((row, at) => {
    if (changed(row) && (at === 0 || !changed(rows[at - 1]!))) out.push(at);
  });
  return out;
}

/** The first row of the run of changed rows that the row at `at` stands in. */
export function changeStart(rows: ReadonlyArray<Row>, at: number): number {
  let start = at;
  while (start > 0 && changed(rows[start - 1]!)) start -= 1;
  return start;
}

/**
 * The row that has to stand whole in the room for the change marked at `at`: that row, where its words are; but two
 * rows or more past the change's beginning, as where many old lines stand over the new ones, the change's first line
 * (moonglass-400). One row past it, one line put for another, the marked words stay the ones to keep (moonglass-334).
 */
export function wholeRow(rows: ReadonlyArray<Row>, at: number): number {
  const start = changeStart(rows, at);
  return at - start >= 2 ? start : at;
}

/**
 * Where a comparison's own box, `tall` high, is scrolled to for a change whose marked words are at `mark`: they stand a
 * third of the way down, where what comes before is still read. Where that would leave `begins`, two rows over the first
 * line of the change, over the top, it goes no further than to there, so long as the line that has to stand whole
 * (`wholeRow`), ending at `bottom`, still does so in the box (moonglass-399). A mark on the first line of its change
 * gives no `begins`.
 */
export function changeTop(mark: number, bottom: number, tall: number, begins?: number): number {
  const third = mark - tall / 3;
  return begins !== undefined && begins < third && bottom - begins <= tall ? begins : third;
}

/** The last row of the run of changed rows that the row at `at` stands in. */
export function changeEnd(rows: ReadonlyArray<Row>, at: number): number {
  let end = at;
  while (end + 1 < rows.length && changed(rows[end + 1]!)) end += 1;
  return end;
}

/** The next change from the row at `at` going `way`, without going round; null where there is none that way. */
export function changeStep(changes: readonly number[], at: number | null, way: 1 | -1): number | null {
  if (!changes.length) return null;
  if (at === null) return way === 1 ? changes[0]! : changes.at(-1)!;
  if (way === 1) return changes.find((one) => one > at) ?? null;
  for (let k = changes.length - 1; k >= 0; k -= 1) if (changes[k]! < at) return changes[k]!;
  return null;
}

/** A piece of a file among its others: its changes, the one marked in it, and whether it is on the page to be seen. */
export interface PieceState {
  changes: readonly number[];
  at: number | null;
  shown: boolean;
}

/**
 * Where a step goes among the pieces of one file, given in the page's order, from the piece at `from`: on within it (with
 * nothing marked there, to its first change, or its last going back), else into the next piece that way that is shown and
 * has a change. Null where there is none: the steps do not go round.
 */
export function pieceStep(pieces: readonly PieceState[], from: number, way: 1 | -1): { piece: number; at: number } | null {
  for (let k = from; k >= 0 && k < pieces.length; k += way) {
    const one = pieces[k]!;
    if (!one.shown) continue;
    const at = changeStep(one.changes, k === from ? one.at : null, way);
    if (at !== null) return { piece: k, at };
  }
  return null;
}

/** How many lines were put in and taken out: `+12 −4`. */
export function diffSaid(lines: readonly DiffLine[]): { added: number; removed: number } {
  return { added: lines.filter((one) => one.kind === 'added').length, removed: lines.filter((one) => one.kind === 'removed').length };
}
