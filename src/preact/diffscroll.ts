// A single native scroll area carries both columns. Only the ink moves inside each column.
import type { DiffLine } from '../core/diff.ts';

/** Include lines outside the drawn window. Count plain monospace cells, measuring other runs at the box's font. */
export function diffWidth(box: HTMLElement, lines: readonly DiffLine[]): number {
  const pen = document.createElement('canvas').getContext('2d')!;
  const font = getComputedStyle(box);
  pen.font = font.fontSize + ' ' + font.fontFamily;
  const cell = pen.measureText('0').width;
  const tab = cell * 8;
  let widest = 0;
  for (const line of lines) {
    const text = line.pieces.map(piece => piece.text).join('');
    let width = 0;
    for (const [i, run] of text.split('\t').entries()) {
      if (i) width = (Math.floor(width / tab) + 1) * tab;
      width += /^[ -~]*$/.test(run) ? run.length * cell : pen.measureText(run).width;
    }
    widest = Math.max(widest, width);
  }
  return Math.ceil(widest);
}

const EDGE = 28;

/** Leave context before the first edit, keeping the whole word clear of the far edge where it fits. */
export function revealEdit(box: HTMLElement, row: Element) {
  const mark = row.querySelector('ins, del');
  if (!mark) {
    box.scrollLeft = 0;
    return;
  }
  const text = mark.closest('.mg-diff-text')!.getBoundingClientRect();
  const word = mark.getBoundingClientRect();
  const left = word.left - text.left + box.scrollLeft;
  const room = Math.max(0, text.width - word.width);
  box.scrollLeft = Math.max(0, left - Math.min(text.width / 3, room / 2));
}

/** Mask only ink that crosses an edge. Leave selections and the visible part of a changed word clear. */
export function slideDiff(box: HTMLElement) {
  box.style.setProperty('--mg-diff-left', -box.scrollLeft + 'px');
  const selection = document.getSelection();
  const own = ':scope > .mg-diff-space > .mg-diff-row > :is(.mg-diff-line, .mg-diff-pair) .mg-diff-text';
  const rows = [...box.querySelectorAll(own)].map(text => {
    const ink = text.firstElementChild!;
    const line = ink.getBoundingClientRect();
    const { left, right } = text.getBoundingClientRect();
    const selected = selection && !selection.isCollapsed && selection.containsNode(ink, true);
    let before = !selected && line.left < left && line.right > left;
    let after = !selected && line.right > right;
    for (const mark of ink.querySelectorAll('ins, del')) {
      const hit = mark.getBoundingClientRect();
      if (hit.left < left + EDGE && hit.right > left) before = false;
      if (hit.right > right - EDGE && hit.left < right) after = false;
    }
    return { text, before, after };
  });
  for (const { text, before, after } of rows) {
    text.toggleAttribute('data-before', before);
    text.toggleAttribute('data-after', after);
  }
}
