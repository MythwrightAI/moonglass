// A table of figures, pure (gaps 78 and 82): heads grouped over the columns they span, and each value's share of the
// longest in its column, for the bar beside it. The binding is `src/preact/figures.tsx`.

/** A run of columns under one head: its name (empty where none spans them), where it starts and how many it spans. */
export interface HeadGroup {
  name: string;
  from: number;
  span: number;
}

/** The heads over the columns: one for each run of columns of the same group in a row, an empty one over the rest. */
export function headGroups(groups: readonly (string | undefined)[]): HeadGroup[] {
  const out: HeadGroup[] = [];
  groups.forEach((group, i) => {
    const name = group ?? '';
    const last = out.at(-1);
    if (last && last.name === name && name !== '') last.span += 1;
    else out.push({ name, from: i, span: 1 });
  });
  return out;
}

/** Each value's share of the most in its column, from 0 to 1; nothing where a value is not a number above nothing. */
export function sharesOf(values: readonly unknown[]): (number | null)[] {
  const numbers = values.map((one) => (typeof one === 'number' && Number.isFinite(one) ? one : null));
  const most = Math.max(0, ...numbers.map((one) => one ?? 0));
  return numbers.map((one) => (one === null || most <= 0 ? null : Math.max(0, one) / most));
}
