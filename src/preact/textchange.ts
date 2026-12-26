// Only outside changes replace the value. Echoes of typing leave the browser's undo and selection alone.
import { selectionAfter } from '../core/textchange.ts';

/** A code page scrolls its surrounding box. Markdown scrolls the textarea itself. */
export function replaceText(area: HTMLTextAreaElement, text: string, scroll: HTMLElement = area) {
  const next = text.replace(/\r\n?/g, '\n');
  if (next === area.value) return;
  const { start, end, direction } = selectionAfter(area.value, next, area.selectionStart, area.selectionEnd, area.selectionDirection);
  const { scrollLeft, scrollTop } = scroll;
  // Direct assignment clears undo. Undo must never remove another writer's change.
  area.value = next;
  area.setSelectionRange(start, end, direction);
  scroll.scrollLeft = scrollLeft;
  scroll.scrollTop = scrollTop;
}
