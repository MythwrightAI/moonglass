// What a box has sent to its app and may still hear of, kept for a part that saves by itself (moonglass-383). The rule is
// moonglass-382's in `core/textchange.ts`; this is its wiring, one for every such box. A box whose change gets no answer
// counts it as answered as it is told.
import type { RefObject } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { answeredSent, goesBy, heardValue, rested, sending, type Sending, type Step } from '../core/textchange.ts';

/** `holds` is what the app says now; `says` whether the box's words are a value's; a `choice` has no letters to lose. */
export function useSentText(holds: string, says: (value: string) => boolean, choice = false) {
  const list = useRef<Sending>(null);
  const now = useRef(holds);
  now.current = holds;
  const said = useRef(says);
  said.current = says;
  const turn = useRef(0);
  // What the box writes in after an answer or its own news, or null to leave its words.
  const settle = (step: Step) => {
    const rest = rested(step, now.current, said.current, choice);
    list.current = rest.list;
    return rest.write ? now.current : null;
  };
  return {
    /** What the box goes by, for Enter, Esc and a next choice: what was sent last, and what the app holds once all is in. */
    latest: () => goesBy(list.current, now.current),
    forget: () => void (list.current = null),
    /** Whether Esc has anything to put back in a box that says `words`. */
    differs: (words: string) => words !== goesBy(list.current, now.current) || words !== now.current,
    /**
     * What Esc puts in a box that says `words`: what was sent last, or where it says that already, what the app holds,
     * what was sent then forgotten. Null where it says both.
     */
    back(words: string): string | null {
      const last = goesBy(list.current, now.current);
      if (words !== last) return last;
      if (last === now.current) return null;
      list.current = null;
      return now.current;
    },
    /** A new value from the app: whether it is the box's own news, and what to write in (null: nothing). */
    hear(value: string): { own: boolean; write: string | null } {
      const news = heardValue(list.current, value);
      list.current = news.list;
      return { own: news.own, write: news.own ? settle(news) : value };
    },
    /** A change listed before the app is asked, and how its answer is told: `newest` where no later one was sent. */
    send(value: string) {
      const [listed, one] = sending(list.current, now.current, value);
      list.current = listed;
      const mine = ++turn.current;
      return (refused = false) => ({ write: settle(answeredSent(list.current, one, refused, now.current)), newest: mine === turn.current });
    },
  };
}

// A dialog hears Esc before what is in it. A box with something of its own for Esc to do says so, and the dialog leaves
// the press to it.
const keepers = new WeakMap<EventTarget, () => boolean>();

export const keptEsc = (at: EventTarget | null) => Boolean(at && keepers.get(at)?.());

export function useKeptEsc(box: RefObject<HTMLElement | null>, keeps: () => boolean) {
  useLayoutEffect(() => void (box.current && keepers.set(box.current, keeps)));
}
