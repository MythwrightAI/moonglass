// More beside what is seen (moonglass-169): a box scrolled sideways whose last column is cut off looks like one that ends
// there, since a browser may draw its scrollbar only while it scrolls. Where there is more to the right, the edge fades
// (`data-more`, in table.css), and not once the end is in sight.

/** Says on a box whether there is more of it to the right, and how wide its own scrollbar is, which does not fade. */
export function moreBeside(box: HTMLElement): void {
  // Scrolled at all, what stays at its left has something under it (`data-scrolled`).
  if ((Math.abs(box.scrollLeft) > 0) !== (box.dataset.scrolled !== undefined)) box.toggleAttribute('data-scrolled');
  const more = box.scrollWidth - box.clientWidth - Math.abs(box.scrollLeft) > 1;
  if (more === (box.dataset.more !== undefined)) return;
  if (!more) return void delete box.dataset.more;
  box.style.setProperty('--mg-bar', `${box.offsetWidth - box.clientWidth}px`);
  box.dataset.more = '';
}
