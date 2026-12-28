// What a box that sends does as the app answers (moonglass-389), one for the composer and the box of a reply: it changes
// the box's words at once or once no word is being put together (an input method), reads and writes the box as it stands
// then, and takes the keyboard only where nobody has gone elsewhere. What it keeps of what was typed meanwhile is
// `core/sentwhile.ts`'s.
//
// A phone's keyboard keeps the word being typed uncommitted until a space, and pressing Send need not end it. So only
// the change of words waits for it, and only where something was typed since; everything else an answer does is done as
// it comes, and Send pressed meanwhile makes the change first.

import { useEffect, useRef } from 'preact/hooks';
import { modalsKeepOut, modalsOpen } from '../core/keyboard.ts';
import type { Held } from '../core/sentwhile.ts';

/** `on` goes on the textarea. */
export function useSettling() {
  const composing = useRef(false);
  const ended = useRef<(() => void)[]>([]);
  // The change of words waiting for a word being put together, and whether a press that makes it goes on to send.
  const waiting = useRef<{ make: () => void; sends: boolean } | null>(null);
  // A box taken away while a change waits does nothing more.
  useEffect(() => () => void (waiting.current = null), []);

  return {
    on: {
      onCompositionStart: () => void (composing.current = true),
      onCompositionEnd: () => {
        composing.current = false;
        // A turn later: the word's last input is heard by then, and the next word's start where one follows at once.
        setTimeout(() => ended.current.splice(0).forEach((go) => go()));
      },
    },
    /** The box has been written over, which ends a word being put together whether or not that is said. */
    wrote: () => void (composing.current = false),
    waits: () => waiting.current !== null,
    /**
     * Makes `change` now, or where `wait` once no word is being put together. `sends`: whether a press of Send that finds
     * it waiting sends what is left, as after a message taken; after a refused one the words are first to be seen.
     */
    settle(wait: boolean, sends: boolean, change: () => void): void {
      const one = {
        sends,
        make: () => {
          if (waiting.current !== one) return;
          waiting.current = null;
          change();
        },
      };
      waiting.current = one;
      const go = () => {
        if (waiting.current !== one) return;
        if (composing.current) ended.current.push(go);
        else one.make();
      };
      if (wait) go();
      else one.make();
    },
    /** Send pressed: makes a change still waiting, at once. False where the press is to send nothing. */
    flush(): boolean {
      const one = waiting.current;
      one?.make();
      return one?.sends ?? true;
    },
  };
}

/** The box as it stands: `text` is what was last heard of it, which the box may not be drawn with yet. */
export function heldNow(area: HTMLTextAreaElement | null, text: string): Held {
  const drawn = area?.value === text;
  return { text, start: drawn ? area.selectionStart : text.length, end: drawn ? area.selectionEnd : text.length };
}

/** Writes into the box at once, so that the next key finds it so, without giving it the keyboard. */
export function putHeld(area: HTMLTextAreaElement | null, held: Held): void {
  if (!area) return;
  const direction = area.selectionDirection;
  area.value = held.text;
  area.setSelectionRange(held.start, held.end, direction);
}

/**
 * Whether the keyboard may be given back to the box inside `root`: it is in `root` still, or nowhere with no dialog open
 * that does not hold the box.
 */
export function mayTakeBack(root: HTMLElement | null): boolean {
  if (!root?.isConnected) return false;
  const at = document.activeElement;
  if (at && root.contains(at)) return true;
  const open = modalsOpen();
  return (!at || at === document.body) && !modalsKeepOut(open, open, (modal) => modal.contains(root), false);
}
