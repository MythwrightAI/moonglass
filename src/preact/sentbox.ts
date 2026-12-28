// What a box that sends does as the app answers (moonglass-389), one for the composer and the box of a reply: it waits for
// a word being put together (an input method), reads and writes the box as it stands then, and takes the keyboard only
// where nobody has gone elsewhere. What it keeps of what was typed meanwhile is `core/sentwhile.ts`'s.

import { useRef } from 'preact/hooks';
import { modalsKeepOut, modalsOpen } from '../core/keyboard.ts';
import type { Held } from '../core/sentwhile.ts';

/** `on` goes on the textarea; `ended` resolves once no word is being put together. */
export function useComposing() {
  const composing = useRef(false);
  const waiting = useRef<(() => void)[]>([]);
  return {
    on: {
      onCompositionStart: () => void (composing.current = true),
      onCompositionEnd: () => {
        composing.current = false;
        // A turn later: the word's last input is heard by then, and the next word's start where one follows at once.
        setTimeout(() => waiting.current.splice(0).forEach((go) => go()));
      },
    },
    async ended(): Promise<void> {
      while (composing.current) await new Promise<void>((go) => waiting.current.push(go));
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
