// Ctrl+A marks the words one is reading, and not the whole page behind them (moonglass-443). A part that is there to be
// read hears its own keys and hands the press here with the element its words are in. The innermost wins: it answers
// the press first, and one that was answered is left alone by every part round it and by the app's keys.
//
//   <div tabIndex={0} onKeyDown={(event) => markOwnWords(event, event.currentTarget)}>…words to read…</div>

import type { Pressed } from './commands.ts';
import { typesText } from './keyboard.ts';

const MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

/** Whether a press is the one that marks words: Ctrl+A, or Cmd+A on a Mac, with no Shift and no Alt. */
export function marksWords(press: Pressed, mac: boolean): boolean {
  if (press.shiftKey || press.altKey || press.ctrlKey === mac || press.metaKey !== mac) return false;
  const key = press.key.toLowerCase();
  // On a keyboard of another script the letter there is not Latin, and the key is known by where it is.
  return key === 'a' || (press.code === 'KeyA' && !/^[ -~]+$/.test(key));
}

/** Where the key is what is written in, or chooses among lines: a select, a grid, and a list or tree with several to choose. */
const HAS_THE_KEY = 'select, [role="grid"], [role="treegrid"], [aria-multiselectable="true"]';

/** What was marked last: only while it is, are its buttons' words, and the comments among a document's, left out of it. */
let own: Element | null = null;
const letGo = () => {
  own?.ownerDocument.removeEventListener('pointerdown', pressed, true);
  own?.removeAttribute('data-own-words');
  own = null;
};
/** A press that chooses words anew. One that opens the browser's menu, where Copy is, leaves what is marked. */
const pressed = (event: PointerEvent) => {
  if (event.button === 0 && !event.ctrlKey) letGo();
};

/**
 * On Ctrl+A (Cmd+A on a Mac), marks the words in an element of your own and not the whole page, leaving the keyboard
 * where it is. Hand it the press from the element's own `onKeyDown`, or from what has the keyboard while it is read.
 * It leaves a press already answered, one in a box that is written in, a select, or a table or list that chooses with
 * it. No button's own words are copied. With no element nothing is marked, the page neither. With `last`, the words
 * from the first element to that one. Returns whether it answered the press.
 * @part
 * @also select all, Ctrl+A, Cmd+A, mark the words, copy the text of a pane, not the whole page
 * @use onKeyDown={(event) => markOwnWords(event, event.currentTarget)}
 */
export function markOwnWords(event: KeyboardEvent, element: Element | null, last: Element | null = element): boolean {
  if (event.defaultPrevented || event.isComposing || !marksWords(event, MAC)) return false;
  const at = event.target as Element | null;
  if (at && typesText(at)) return false;
  const list = at?.closest?.(HAS_THE_KEY);
  if (list && (!element || element.contains(list))) return false;
  event.preventDefault();
  if (!element || !last) return true;
  // What is marked is drawn and copied without the words of its buttons (`styles/ownwords.css`).
  letGo();
  own = element;
  element.setAttribute('data-own-words', '');
  element.ownerDocument.addEventListener('pointerdown', pressed, true);
  const words = element.ownerDocument.createRange();
  words.setStart(element, 0);
  words.setEnd(last, last.childNodes.length);
  const marked = element.ownerDocument.getSelection();
  marked?.removeAllRanges();
  marked?.addRange(words);
  return true;
}
