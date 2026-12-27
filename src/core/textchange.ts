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

// What a box has sent to the app and may still hear of (moonglass-382). A change is listed before the app is asked, so that
// the app's news of it is known for the box's own however soon it comes, and never written over what is being typed.

/** One change sent: whether it was answered, whether its value has come from the app, and whether the answer refused it. */
export interface Sent {
  id: number;
  value: string;
  answered: boolean;
  seen: boolean;
  refused: boolean;
}

/** The changes under way, oldest first, beside the value the app had before the first of them. `null` where there are none. */
export type Sending = { before: string; sent: readonly Sent[] } | null;

let ids = 0;

/** The list with one more change on it, and that change. `holds` is what the app says now. */
export function sending(list: Sending, holds: string, value: string): [NonNullable<Sending>, Sent] {
  const one = { id: ++ids, value, answered: false, seen: false, refused: false };
  return [{ before: list ? list.before : holds, sent: [...(list?.sent ?? []), one] }, one];
}

/** What the box sent last and was not refused: what Enter compares with and Esc puts back. */
export function sentLast(list: Sending, holds: string): string {
  if (!list) return holds;
  return list.sent.findLast((one) => !one.refused)?.value ?? list.before;
}

// A change is done with once it is answered and its value has come. It leaves from the front alone: a newer one waits for
// an older one, whose late news is then still the box's own. The value of the one that leaves is the one from before.
function settled(before: string, sent: readonly Sent[]): Sending {
  let from = 0;
  while (from < sent.length && sent[from]!.answered && sent[from]!.seen && !sent[from]!.refused) before = sent[from++]!.value;
  return from < sent.length ? { before, sent: sent.slice(from) } : null;
}

/** An answer. A refused change whose value never came, or has gone back since, is off at once. */
export function answeredSent(list: Sending, asked: Sent, refused: boolean, holds: string): Sending {
  const now = list?.sent.find((one) => one.id === asked.id);
  if (!list || !now) return list;
  const off = refused && (!now.seen || holds !== now.value);
  return settled(list.before, list.sent.flatMap((one) => (one !== now ? [one] : off ? [] : [{ ...one, answered: true, refused }])));
}

/**
 * A new value from the app: the box's own news where it is one that was sent, or the one from before. Any other is
 * somebody else's, and empties the list.
 */
export function heardValue(list: Sending, value: string): { own: boolean; list: Sending } {
  if (!list || (value !== list.before && !list.sent.some((one) => one.value === value))) return { own: false, list: null };
  const heard = list.sent.find((one) => !one.seen && one.value === value);
  // A refused change that had come has gone back once the app says anything else.
  const sent = list.sent.filter((one) => !(one.refused && one.value !== value)).map((one) => (one === heard ? { ...one, seen: true } : one));
  return { own: true, list: settled(list.before, sent) };
}
