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

/** One change sent: whether it was answered, whether the answer refused it, and what has come of its value. */
export interface Sent {
  id: number;
  value: string;
  answered: boolean;
  refused: boolean;
  /** Its value has come from the app, matched to this change alone: with the answer, what takes it off the list. */
  seen: boolean;
  /** The app has held its value since it was sent: seen at all, or there as the change was answered. */
  came: boolean;
  /** Somebody else's value has come over it: it is kept only so that its own late news is known (moonglass-384). */
  over?: boolean;
}

/** The changes under way, oldest first, beside the value the app had before the first of them. `null` where there are none. */
export type Sending = { before: string; sent: readonly Sent[] } | null;

/** The list after an answer or a value, and what was sent last and not refused as it stood before any was done with. */
export interface Step {
  list: Sending;
  last: string | null;
}

let ids = 0;

/** The list with one more change on it, and that change. `holds` is what the app says now. */
export function sending(list: Sending, holds: string, value: string): [NonNullable<Sending>, Sent] {
  const one = { id: ++ids, value, answered: false, refused: false, seen: false, came: false };
  return [{ before: list && live(list) ? list.before : holds, sent: [...(list?.sent ?? []), one] }, one];
}

const live = (list: NonNullable<Sending>) => list.sent.some((one) => !one.over);
const newest = (list: NonNullable<Sending>) => list.sent.findLast((one) => !one.refused && !one.over);

// All is in once every change is answered and the newest has come: nothing the box sent is still on its way.
const allIn = (list: NonNullable<Sending>) => !!newest(list)?.came && list.sent.every((one) => one.over || one.answered);

/** What the box goes by, for Enter and Esc: what was sent last, and what the app holds once all is in. */
export function goesBy(list: Sending, holds: string): string {
  if (!list || !live(list) || allIn(list)) return holds;
  return newest(list)?.value ?? list.before;
}

// A change is done with once it is answered and its value has come. It leaves from the front alone: a newer one waits for
// an older one, whose late news is then still the box's own. The value of the one that leaves is the one from before. One
// that somebody else's value came over holds back no newer one.
function settled(before: string, sent: readonly Sent[]): Step {
  const last = sent.findLast((one) => !one.refused && !one.over)?.value ?? before;
  const kept: Sent[] = [];
  let waiting = false;
  for (const one of sent) {
    const done = one.answered && one.seen && !one.refused;
    if (one.over) {
      if (!done) kept.push(one);
    } else if (done && !waiting) before = one.value;
    else {
      waiting = true;
      kept.push(one);
    }
  }
  return { list: kept.length ? { before, sent: kept } : null, last };
}

/** An answer. A refused change whose value never came, or has gone back since, is off at once. */
export function answeredSent(list: Sending, asked: Sent, refused: boolean, holds: string): Step {
  const now = list?.sent.find((one) => one.id === asked.id);
  if (!list || !now) return { list, last: null };
  // An answer to a change that somebody else's value came over writes nothing.
  if (now.over) {
    const sent = list.sent.flatMap((one) => (one !== now ? [one] : refused || one.seen ? [] : [{ ...one, answered: true }]));
    return { list: sent.length ? { before: list.before, sent } : null, last: null };
  }
  const off = refused && (!now.seen || holds !== now.value);
  const answered = { ...now, answered: true, refused, came: now.came || (!refused && holds === now.value) };
  return settled(list.before, list.sent.flatMap((one) => (one !== now ? [one] : off ? [] : [answered])));
}

/**
 * A new value from the app: the box's own news where it is one that was sent, or the one from before. Any other is
 * somebody else's, and empties the list.
 */
export function heardValue(list: Sending, value: string): Step & { own: boolean } {
  if (!list || (value !== list.before && !list.sent.some((one) => one.value === value))) return { own: false, list: null, last: null };
  const first = list.sent.find((one) => !one.seen && one.value === value);
  // A refused change that had come has gone back once the app says anything else.
  const sent = list.sent
    .filter((one) => !(one.refused && one.value !== value))
    .map((one) => (one.value === value ? { ...one, seen: one.seen || one === first, came: true } : one));
  return { own: true, ...settled(list.before, sent) };
}

/**
 * Whether a box writes in what the app holds, after an answer or its own news, and the list it keeps. `says` tells whether
 * the box's words are a value's. A box at rest, its words still those sent last, shows what the app holds once all is in.
 * A choice has no letters to lose: it shows it as soon as the newest change has come. What is written in empties the list.
 */
export function rested({ list, last }: Step, holds: string, says: (value: string) => boolean, choice: boolean): { list: Sending; write: boolean } {
  const due = last !== null && !says(holds) && (!list || (choice ? !!newest(list)?.came : allIn(list)));
  return due && (choice || says(last!)) ? { list: null, write: true } : { list, write: false };
}

/** What somebody else wrote while letters stand typed, and what the app held before the first such change. */
export type Theirs = { value: string; was: string } | null;

/**
 * A new value from the app for a box that says which thing it shows (moonglass-384). Letters typed, which are neither what
 * was sent last nor what the app held before (`before`), stay, and somebody else's value is given back as `theirs` for the
 * box to say; it goes once they write what is typed, put their change back, or the box's own value comes. With nothing
 * typed, and for a choice, which has no letters, the value is written in. A change still under way is kept known, so that
 * its value coming later is the box's own. `write`: whether the box is to write `value` in.
 */
export function heardOver(list: Sending, theirs: Theirs, before: string, value: string, says: (value: string) => boolean, choice: boolean): { list: Sending; theirs: Theirs; own: boolean; write: boolean } {
  if (list && live(list)) {
    const news = heardValue(list, value);
    if (news.own) return { own: true, theirs: null, ...rested(news, value, says, choice) };
  } else if (list?.sent.some((one) => !one.seen && one.value === value)) {
    // The box's own news, late: somebody else's value had come over it.
    const sent = list.sent.flatMap((one) => (one.value !== value || one.seen ? [one] : one.answered ? [] : [{ ...one, seen: true, came: true }]));
    return { own: true, theirs: null, list: sent.length ? { before: list.before, sent } : null, write: says(before) };
  }
  const last = list ? newest(list)?.value : undefined;
  const over: Sending = list && { before: list.before, sent: list.sent.map((one) => ({ ...one, over: true })) };
  const done = { own: false, list: over, theirs: null };
  if (says(value) || (theirs && value === theirs.was)) return { ...done, write: false };
  const typed = !choice && !says(before) && !(last !== undefined && says(last));
  return typed ? { ...done, theirs: { value, was: theirs?.was ?? before }, write: false } : { ...done, write: true };
}

/** The line under a box that somebody else's value has come to: what they wrote, cut short, and what the keys do. */
export function theirsSaid(value: string, keeps = 'Enter'): string {
  const line = value.split(/\r?\n/)[0]!;
  const letters = Array.from(line);
  const cut = letters.length > 60 || line !== value ? `${letters.slice(0, 60).join('')}…` : value;
  return `${value ? `Changed to “${cut}”` : 'Emptied'} meanwhile. ${keeps} keeps yours, Esc takes theirs.`;
}
