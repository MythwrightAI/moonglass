// Hears every key pressed on the page and runs what the layered keymap binds it to where the keyboard is. A press
// that something on the page already answered is left alone, and while something is being typed in a box, only
// presses held with Ctrl, Alt or Command are heard, so letters and the space bar go to the box. Keys may be held.

import type { MoonGlass } from '../core/app.ts';
import { Holds, keysSaid, pressOf, takenKeys } from '../core/commands.ts';
import { tellOnce } from './developing.ts';
import { mac } from './palette.tsx';

/** Whether what has the keyboard is typed in. */
export const typingIn = (at: EventTarget | null): boolean => at instanceof HTMLElement && (at.isContentEditable || at.tagName === 'TEXTAREA' || (at.tagName === 'INPUT' && !['range', 'checkbox', 'radio', 'button'].includes((at as HTMLInputElement).type)));

/** Says, in a build for working on, which of the kit's keys an app has bound to something of its own without saying so. */
function tellTaken(app: MoonGlass): void {
  const bindings = app.bindings();
  const named = (id: string | null) => (id ? `${id} (${app.commands.get(id)?.name ?? 'no such command'})` : 'nothing');
  for (const { keys, kits, yours } of takenKeys(bindings)) {
    tellOnce(`${keysSaid(keys, mac)} is a key of the kit's, ${named(kits.command)}, and you bind it to ${named(yours.command)}. Choose another, or take it on purpose: bind({ '${keys}': '${yours.command}' }, '${yours.context}', { takes: true }).`);
  }
}

/**
 * Has the keymap hear keys until the function handed back is called. A binding with `up` is a held key: its command
 * runs as it goes down, `up` as it is let go or as the window loses the keyboard, and its repeats run nothing.
 */
export function hearKeys(app: MoonGlass): () => void {
  const holds = new Holds();
  // Once whoever draws the app has bound its keys.
  const taken = setTimeout(() => tellTaken(app), 0);
  const down = (event: KeyboardEvent) => {
    if (event.defaultPrevented || event.isComposing) return;
    if (event.repeat && holds.isHeld(event.code)) return event.preventDefault();
    const press = pressOf(event);
    if (!press) return;
    if (typingIn(event.target) && !(event.ctrlKey || event.metaKey || event.altKey)) return;
    const ran = app.pressed(press, document.activeElement, mac);
    if (!ran) return;
    event.preventDefault();
    if (ran.up) holds.down(event.code, ran.up);
  };
  const up = (event: KeyboardEvent) => {
    const then = holds.up(event.code);
    if (then) app.run(then);
  };
  const leave = () => {
    for (const then of holds.leave()) app.run(then);
  };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', leave);
  return () => {
    clearTimeout(taken);
    window.removeEventListener('keydown', down);
    window.removeEventListener('keyup', up);
    window.removeEventListener('blur', leave);
  };
}
