// Try whole controls in priority order. Always start with the full row, including the
// measured names even when the menus are together. A smaller result cannot buy back
// the room that caused it, so a bar at rest never alternates between two layouts.
export function fitBar(bar: HTMLElement, menus?: { names: HTMLElement; fold: (one: boolean) => void }) {
  const end = bar.querySelector<HTMLElement>('.mg-topbar-end')!;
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
    for (const step of menus ? ['words', 'icon', 'brand', 'chip'] : ['words', 'icon']) {
      if (fits()) break;
      bar.dataset.fit = step;
    }
    menus?.fold(!fits());
    if (row) row.style.width = '';
  };
  const watch = new ResizeObserver(fit);
  for (const el of [bar, ...bar.children, ...end.children, menus?.names]) if (el) watch.observe(el);
  fit();
  return () => watch.disconnect();
}
