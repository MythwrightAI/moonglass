// A textarea counts UTF-16 code units. Neither edge of a change may split a surrogate pair.
function splits(text: string, at: number): boolean {
  return at > 0 && at < text.length && text.codePointAt(at - 1)! > 0xffff;
}

/** The least span of the old text replaced, and the text that took its place. */
export function changedPart(was: string, now: string): { from: number; to: number; text: string } {
  let from = 0;
  while (from < was.length && from < now.length && was[from] === now[from]) from += 1;
  if (splits(was, from) || splits(now, from)) from -= 1;
  let tail = 0;
  while (tail < was.length - from && tail < now.length - from && was[was.length - 1 - tail] === now[now.length - 1 - tail]) tail += 1;
  if (splits(was, was.length - tail) || splits(now, now.length - tail)) tail -= 1;
  return { from, to: was.length - tail, text: now.slice(from, now.length - tail) };
}

/** Where both ends stand after an outside change. At an insertion the writer stays before the new words. */
export function selectionAfter(was: string, now: string, start: number, end: number, direction: 'forward' | 'backward' | 'none') {
  const { from, to, text } = changedPart(was, now);
  function moved(at: number): number {
    const next = at <= from ? at : at < to ? from + text.length : at + now.length - was.length;
    return splits(now, next) ? next - 1 : next;
  }
  return { start: moved(start), end: moved(end), direction };
}
