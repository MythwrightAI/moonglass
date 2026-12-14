// The loading screen's going (gap 147, `src/core/booting.ts`): the screen in the page before any script runs is faded
// out from where it stands once the first view is drawn whole, in as much of the fade's time as it had come, taking no
// press as it goes; one never seen is taken away at once. Where the app could not start it goes at once.
//
//   <div id="mg-booting" class="mg-booting" role="status" aria-label="Loading"><svg …>…</svg></div>   (in the page)
//   booted();                                                                                   (after the first view)

import { goesIn } from '../core/booting.ts';

const lessMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Has `screen` go: faded from where it stands (`goesIn`), then taken off the page where `remove`, then `gone`. */
export function bootingGoes(screen: HTMLElement | null, gone?: () => void, remove = true): void {
  if (!screen?.isConnected) return gone?.();
  const now = Number(getComputedStyle(screen).opacity);
  const off = () => {
    if (remove) screen.remove();
    gone?.();
  };
  if (now < 0.01) return off();
  screen.style.animation = 'none';
  screen.style.opacity = String(now);
  screen.classList.add('mg-booting-going');
  screen.animate([{ opacity: now }, { opacity: 0 }], { duration: goesIn(now, lessMotion()), easing: 'ease-out', fill: 'forwards' }).finished.then(off, off);
}

/** The first view is drawn whole, or the app could not start (`failed`): the screen `id` goes, and its own sheets with it. */
export function booted({ id = 'mg-booting', failed = false, sheets = [] }: { id?: string; failed?: boolean; sheets?: readonly string[] } = {}): void {
  if (typeof document === 'undefined') return;
  const screen = document.getElementById(id);
  const unworn = () => sheets.forEach((one) => document.getElementById(one)?.remove());
  if (failed) return (screen?.remove(), unworn());
  bootingGoes(screen, unworn);
}
