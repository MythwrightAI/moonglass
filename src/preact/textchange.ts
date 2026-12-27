// Only outside changes replace the value. Echoes of typing leave the browser's undo and selection alone.
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { selectionAfter } from '../core/textchange.ts';

type TextControl = HTMLTextAreaElement | HTMLInputElement;

/** A code page scrolls its surrounding box. Markdown scrolls the textarea itself. */
export function replaceText(area: TextControl, text: string, scroll: HTMLElement = area) {
  const next = area instanceof HTMLInputElement ? text.replace(/[\r\n]/g, '') : text.replace(/\r\n?/g, '\n');
  if (next === area.value) return;
  const { start, end, direction } = selectionAfter(area.value, next, area.selectionStart!, area.selectionEnd!, area.selectionDirection!);
  const { scrollLeft, scrollTop } = scroll;
  // Direct assignment clears undo. Undo must never remove another writer's change.
  area.value = next;
  area.setSelectionRange(start, end, direction);
  scroll.scrollLeft = scrollLeft;
  scroll.scrollTop = scrollTop;
}

/** Leave the browser in charge between draws. A draft belongs to the writer until the app sends new words. */
export function useTextChange<T extends TextControl>(value: string, draft = false, /** What to write of a new value: a box that saves by itself leaves its own news out (null). */ hears?: (value: string) => string | null) {
  const ref = useRef<T>(null);
  const initial = useRef(value);
  const previous = useRef<string | undefined>(value);
  const [composing, setComposing] = useState(false);
  useLayoutEffect(() => {
    if (!ref.current) {
      previous.current = undefined;
      if (composing) setComposing(false);
      return;
    }
    if (composing || (draft && previous.current === value)) return;
    previous.current = value;
    const write = hears ? hears(value) : value;
    if (write !== null) replaceText(ref.current, write);
  });
  return {
    ref,
    defaultValue: initial.current,
    onCompositionStart: () => setComposing(true),
    onCompositionEnd: () => setComposing(false),
  };
}
