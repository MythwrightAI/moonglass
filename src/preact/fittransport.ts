import { fitTransport } from '../core/fittransport.ts';

// Keep the inline choices and the words measurable even when put away. TopBar has its own fitBar.
export function watchTransport(bar: HTMLElement, show: (folded: boolean) => void) {
  if (bar.closest('.mg-topbar:not([data-fold-playback])')) return;
  bar.dataset.transport = 'all';
  const parent = bar.parentElement!;
  const length = bar.nextElementSibling instanceof HTMLElement && bar.nextElementSibling.matches('.vp-length') ? bar.nextElementSibling : null;
  const speeds = bar.querySelector<HTMLElement>('.mg-speeds')!;
  const button = bar.querySelector<HTMLButtonElement>('.mg-speed-now')!;
  const place = bar.querySelector<HTMLElement>('.mg-scrub-at');
  const scrub = place?.parentElement;
  const input = scrub?.querySelector('input');
  const width = (el: HTMLElement) => el.getBoundingClientRect().width;
  const edges = (el: HTMLElement) => {
    const s = getComputedStyle(el);
    return parseFloat(s.paddingLeft) + parseFloat(s.paddingRight) + parseFloat(s.borderLeftWidth) + parseFloat(s.borderRightWidth);
  };
  const gap = (el: HTMLElement) => parseFloat(getComputedStyle(el).columnGap) || 0;
  let dragging = false;
  const fit = () => {
    if (dragging) return;
    const active = document.activeElement;
    const restore = active === button || bar.querySelector('.mg-speed-popup')?.contains(active);
    // Probe the full row. Wrapping during measurement lets a fit-content ancestor
    // shrink below the combined minimum widths without losing its preferred width.
    bar.dataset.transport = 'all';
    if (input) input.style.width = '';
    bar.style.flexWrap = 'wrap';
    bar.style.minWidth = '';
    const keys = [...bar.querySelectorAll<HTMLElement>('.mg-tbtn')];
    const range = input && scrub ? 80 + edges(scrub) + parseFloat(getComputedStyle(input).marginLeft) +
      parseFloat(getComputedStyle(input).marginRight) + gap(bar) : 0;
    const room = length ? width(parent) - edges(parent) : width(bar);
    const controls = edges(bar) + keys.reduce((sum, key) => sum + parseFloat(getComputedStyle(key).flexBasis) + gap(bar), 0);
    const parts = {
      fixed: controls + range,
      speeds: width(speeds), button: width(button),
      place: place && scrub ? width(place) + gap(scrub) : 0,
      length: length ? width(length) + gap(parent) : 0,
    };
    bar.style.flexWrap = '';
    const form = fitTransport(room, parts);
    const folded = form === 'one' || form === 'bare';
    if (input) {
      const other = parts.fixed - 80 + (folded ? parts.button : parts.speeds) + (form === 'bare' ? 0 : parts.place);
      input.style.width = form === 'all' ? '' : Math.max(80, Math.min(140, room - other)) + 'px';
    }
    // The video monitor normally reserves a wider scrub area, even where the range itself is shorter.
    if (length) {
      const available = room - (form === 'all' ? width(length) + gap(parent) : 0);
      const preferred = controls + width(speeds) + gap(bar) + 220;
      bar.style.minWidth = folded ? '' : Math.min(available, preferred) + 'px';
    }
    bar.dataset.transport = form;
    show(folded);
    if (folded && speeds.contains(active)) button.focus({ preventScroll: true });
    if (!folded && restore) {
      speeds.querySelector<HTMLElement>('[aria-checked=true]')?.focus({ preventScroll: true });
    }
  };
  const start = () => {
    dragging = true;
    bar.dataset.seeking = '';
  };
  // A finger may only be passing by: it begins to seek where it goes along (decision 0226).
  const press = (event: PointerEvent) => {
    if (event.pointerType !== 'touch') start();
  };
  const finish = () => {
    if (!dragging) return;
    dragging = false;
    delete bar.dataset.seeking;
    fit();
  };
  input?.addEventListener('pointerdown', press);
  input?.addEventListener('mg-seekstart', start);
  window.addEventListener('pointerup', finish, true);
  window.addEventListener('pointercancel', finish, true);
  // Apply changes outside observer delivery. A folded fit-content host may
  // keep the same size across a window resize, so listen to the window too.
  let frame = 0;
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(() => {
      frame = 0;
      fit();
    });
  };
  window.addEventListener('resize', schedule);
  const watch = new ResizeObserver(schedule);
  for (const part of [parent, bar, speeds, button, place, length]) if (part) watch.observe(part);
  fit();
  return () => {
    watch.disconnect();
    window.removeEventListener('resize', schedule);
    cancelAnimationFrame(frame);
    delete bar.dataset.seeking;
    input?.removeEventListener('pointerdown', press);
    input?.removeEventListener('mg-seekstart', start);
    window.removeEventListener('pointerup', finish, true);
    window.removeEventListener('pointercancel', finish, true);
  };
}
