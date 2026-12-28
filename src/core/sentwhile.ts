// What a box holds once the app answers what it sent (moonglass-389). The box is not locked while a message is on its
// way, so what it holds by then may not be what was sent: only what was sent leaves it, and what was typed or attached
// since stays. Read `now` as the answer comes, never as the message was sent.

/** A box's words and where its caret is, or what is chosen in it. */
export interface Held {
  text: string;
  start: number;
  end: number;
}

const moved = (text: string, now: Held, by: number): Held => ({ text, start: Math.max(0, now.start + by), end: Math.max(0, now.end + by) });

/**
 * The words once `sent` is taken: empty where the box says just what was sent; without it, and the white space after it,
 * where the box begins with it and goes on. Null where the box is to be left as it is: what was sent has been changed, or
 * nothing was written in what was sent. Better a word twice than a word lost.
 */
export function wordsTaken(sent: string, now: Held): Held | null {
  if (now.text === sent) return { text: '', start: 0, end: 0 };
  if (!sent || !now.text.startsWith(sent)) return null;
  const rest = now.text.slice(sent.length).trimStart();
  return moved(rest, now, rest.length - now.text.length);
}

/**
 * The words of a box that was emptied as it sent, once `sent` is refused: the refused words, then on a new line what was
 * typed since, the caret where it was among the newer letters. Null where there are no words to put back.
 */
export function wordsRefused(sent: string, now: Held): Held | null {
  if (!sent) return null;
  if (!now.text) return { text: sent, start: sent.length, end: sent.length };
  return moved(`${sent}\n${now.text}`, now, sent.length + 1);
}

/** The files once those sent are taken: the ones added since. */
export function filesTaken<T extends { id: number }>(sent: readonly T[], now: readonly T[]): T[] {
  return now.filter((one) => !sent.some((other) => other.id === one.id));
}

/** The files once those sent are refused: they come back, before the ones added since. */
export function filesRefused<T extends { id: number }>(sent: readonly T[], now: readonly T[]): T[] {
  return [...sent, ...filesTaken(sent, now)];
}
