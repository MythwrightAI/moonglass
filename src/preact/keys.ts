// Hears every key pressed on the page and runs what the layered keymap binds it to where the keyboard is. A press
// that something on the page already answered is left alone, and while something is being typed in a box, only
// presses held with Ctrl, Alt or Command are heard, so letters and the space bar go to the box.

import type { MoonGlass } from '../core/app.ts';
import { pressOf } from '../core/commands.ts';
import { mac } from './palette.tsx';

const typingIn = (at: EventTarget | null) => at instanceof HTMLElement && (at.isContentEditable || at.tagName === 'TEXTAREA' || (at.tagName === 'INPUT' && !['range', 'checkbox', 'radio', 'button'].includes((at as HTMLInputElement).type)));

/** Has the keymap hear keys until the function handed back is called. */
export function hearKeys(app: MoonGlass): () => void {
  const heard = (event: KeyboardEvent) => {
    if (event.defaultPrevented || event.isComposing) return;
    const press = pressOf(event);
    if (!press) return;
    if (typingIn(event.target) && !(event.ctrlKey || event.metaKey || event.altKey)) return;
    if (app.press(press, document.activeElement, mac)) event.preventDefault();
  };
  window.addEventListener('keydown', heard);
  return () => window.removeEventListener('keydown', heard);
}
