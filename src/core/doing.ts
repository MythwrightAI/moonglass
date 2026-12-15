// What an agent (or anything that works through a list) is doing, pure (moonglass-143): the app's lines as they are, each
// waiting, being done or done; which one it is at now, and the one short line that says it, as "Choosing the stack, 2 of
// 4". The lines are the app's, in its order: nothing here moves one, and an empty list is nothing.

/** How a line stands. */
export type DoingState = 'waiting' | 'doing' | 'done';

/** A line of what is to be done, as the app gives it. */
export interface DoingStep {
  id: string;
  text: string;
  state: DoingState;
  /** When it came to stand as it does (ms since the epoch): how long the one being done has been at it. */
  since?: number | null;
}

/** The line it is at now: the one being done, else the next to come, else (all done) the last; null where there is none. */
export function doingNow<T extends DoingStep>(steps: readonly T[]): { step: T; nth: number; of: number; all: boolean } | null {
  if (!steps.length) return null;
  const at = [steps.findIndex((one) => one.state === 'doing'), steps.findIndex((one) => one.state === 'waiting')].find((one) => one >= 0);
  const nth = at ?? steps.length - 1;
  return { step: steps[nth]!, nth: nth + 1, of: steps.length, all: at === undefined };
}

/** A state's word, said beside its mark and to a screen reader. */
export function doingStateSaid(state: DoingState): string {
  return { waiting: 'Waiting', doing: 'Doing', done: 'Done' }[state];
}

/** The short line, in two parts: what it is at, and how far: `Choosing the stack` and `2 of 4`; `All done` and `4 of 4`. */
export function doingSaid(steps: readonly DoingStep[]): { text: string; count: string } | null {
  const now = doingNow(steps);
  if (!now) return null;
  if (now.all) return { text: 'All done', count: `${now.of} of ${now.of}` };
  return { text: now.step.state === 'waiting' ? `Next: ${now.step.text}` : now.step.text, count: `${now.nth} of ${now.of}` };
}

/**
 * How long a line has been at it, in whole minutes (`for 2 min`, `for 1 h 05 min`), from `after` on; null before that, or
 * where it is not known. In minutes, so nothing on the page runs while nothing has been heard.
 */
export function doingFor(step: DoingStep | null | undefined, now: number, after: number | undefined): string | null {
  if (!step || step.state !== 'doing' || step.since == null || after === undefined) return null;
  const stood = now - step.since;
  if (stood < after) return null;
  const minutes = Math.floor(stood / 60_000);
  if (minutes < 1) return 'for less than a minute';
  return minutes < 60 ? `for ${minutes} min` : `for ${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')} min`;
}

/** When what `doingFor` says next changes, in ms from `now`; null where it will not. */
export function doingForNext(step: DoingStep | null | undefined, now: number, after: number | undefined): number | null {
  if (!step || step.state !== 'doing' || step.since == null || after === undefined) return null;
  const stood = now - step.since;
  if (stood < after) return after - stood;
  return 60_000 - (stood % 60_000);
}
