// Try whole controls in priority order. Always start with the full row, including the
// measured names even when the menus are together. A smaller result cannot buy back
// the room that caused it, so a bar at rest never alternates between two layouts.
export function fitBar(bar: HTMLElement, menus?: { names: HTMLElement; fold: (one: boolean) => void }) {
  const end = bar.querySelector<HTMLElement>('.mg-topbar-end')!;
  const playback = bar.hasAttribute('data-fold-playback') && bar.querySelector<HTMLElement>('.mg-transport');
  const steps = menus ? ['words', 'icon', 'brand', 'chip'] : playback ? ['words', 'icon', 'figures', 'compact'] : ['words', 'icon'];
  const fit = () => {
    const row = menus?.names.parentElement;
    if (row) row.style.width = menus!.names.getBoundingClientRect().width + 'px';
    const style = getComputedStyle(bar);
    const right = bar.getBoundingClientRect().right - parseFloat(style.paddingRight);
    const fits = () => [...bar.children].every(child => {
      const box = child.getBoundingClientRect();
      return !box.width || box.right + parseFloat(getComputedStyle(child).marginRight) <= right;
    });
    delete bar.dataset.fit;
    // Probe with all speeds in line, even if playback folded them at the last width.
    const form = playback && playback.dataset.transport;
    if (playback && form) playback.dataset.transport = 'all';
    for (const step of steps) {
      if (fits()) break;
      bar.dataset.fit = step;
    }
    if (playback && form) playback.dataset.transport = form;
    menus?.fold(!fits());
    if (row) row.style.width = '';
  };
  const watch = new ResizeObserver(fit);
  for (const el of [bar, ...bar.children, ...end.children, menus?.names]) if (el) watch.observe(el);
  // A hidden key can get shorter without changing the button's measured width.
  const changes = new MutationObserver(fit);
  const search = end.querySelector('.mg-search');
  if (search) changes.observe(search, { childList: true, characterData: true, subtree: true });
  fit();
  return () => { watch.disconnect(); changes.disconnect(); };
}
