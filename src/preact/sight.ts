// What of a list is in sight, for a drag over it (moonglass-371): cut by every box from the list up that scrolls, the list
// itself among them, and by a head or foot that sticks over what scrolls.

export function sightOf(list: HTMLElement): { top: number; bottom: number } {
  const across = list.getBoundingClientRect();
  let top = -Infinity;
  let bottom = Infinity;
  for (let one: HTMLElement | null = list; one && one !== document.body; one = one.parentElement) {
    if (one.scrollHeight > one.clientHeight && /auto|scroll/.test(getComputedStyle(one).overflowY)) {
      const edge = one.getBoundingClientRect().top + one.clientTop;
      top = Math.max(top, edge);
      bottom = Math.min(bottom, edge + one.clientHeight);
    }
    for (const beside of one.parentElement?.children ?? []) {
      // What is not drawn covers nothing: an outline's refusal while a line is carried (moonglass-404).
      const style = getComputedStyle(beside);
      if (beside === one || style.position !== 'sticky' || style.visibility === 'hidden') continue;
      const box = beside.getBoundingClientRect();
      if (box.right <= across.left || box.left >= across.right) continue;
      if (beside.compareDocumentPosition(one) & Node.DOCUMENT_POSITION_FOLLOWING) top = Math.max(top, box.bottom);
      else bottom = Math.min(bottom, box.top);
    }
  }
  return { top, bottom };
}
