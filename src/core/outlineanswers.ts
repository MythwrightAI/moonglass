// When the answers for an outline's lazy things are put in (moonglass-454), pure. Each time some are put in the whole
// outline is drawn again, so where many things are opened at once, answers that come close together go in with one drawing.
//
// An answer that comes is held, and its thing is no longer awaited. If nothing is awaited any more, all that is held goes
// in now; otherwise it goes in `TOGETHER_MS` after the first one held, whatever came in between. So the only one awaited
// goes in at once, and a slow one does not hold up the others. A refusal is an answer like any other.
//
// An answer that never comes leaves its thing awaited, so that what is opened after it goes in up to `TOGETHER_MS` late.
// That is meant: nobody can tell one that never comes from a slow one.

/** How long an answer is held at most while others are awaited. */
export const TOGETHER_MS = 50;

export interface AnswersTogether<Answer> {
  /** These are asked for: all that are asked in one turn, before any of them can answer. */
  ask(ids: readonly string[]): void;
  /** The answer for `id`; nothing where it is not awaited. */
  came(id: string, answer: Answer): void;
  /** Lets go of all that is held and awaited: nothing more goes in. */
  stop(): void;
}

/** Puts answers in by `put`, those that come close together in one go, by their things' ids in the order they came. */
export function answersTogether<Answer>(
  put: (came: ReadonlyMap<string, Answer>) => void,
  // A timer and not a frame: a tab in the background gets no frames.
  clock: { later: (work: () => void, ms: number) => number; cancel: (id: number) => void } = { later: (work, ms) => setTimeout(work, ms) as unknown as number, cancel: (id) => clearTimeout(id) },
): AnswersTogether<Answer> {
  const awaited = new Set<string>();
  let held = new Map<string, Answer>();
  let waiting: number | null = null;
  const letGo = () => {
    if (waiting !== null) clock.cancel(waiting);
    waiting = null;
    const came = held;
    held = new Map();
    return came;
  };
  return {
    ask(ids) {
      for (const id of ids) awaited.add(id);
    },
    came(id, answer) {
      if (!awaited.delete(id)) return;
      held.set(id, answer);
      if (!awaited.size) put(letGo());
      else waiting ??= clock.later(() => put(letGo()), TOGETHER_MS);
    },
    stop() {
      awaited.clear();
      letGo();
    },
  };
}
