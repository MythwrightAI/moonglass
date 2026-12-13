// Vim mode as the page hears it (decision 0041): off until a person turns it on (the setting `vim`, or the command
// "Turn Vim mode on or off"), then every box written in (a textarea, or anything marked `data-vim`) takes keys as Vim
// does, starting in Normal. What Vim takes is kept from the app's keymap; what it leaves (Ctrl and a letter, Esc in
// Normal with nothing typed, Tab) goes on as ever. The registers are the page's: what is yanked in one box is put in
// another. A status line at the foot of the page says the mode of the box with the keyboard. The rules are
// `src/core/vim.ts`.
//
//   const stop = hearVim(app);

import type { MoonGlass } from '../core/app.ts';
import type { VimState } from '../core/vim.ts';
import { VIM_START, vimKey, vimKeyOf, vimSaid, vimSelection } from '../core/vim.ts';

export const VIM_SETTING = 'vim';

type Box = HTMLTextAreaElement | HTMLInputElement;
const isBox = (at: EventTarget | null): at is Box => (at instanceof HTMLTextAreaElement || (at instanceof HTMLInputElement && at.closest('[data-vim]') !== null)) && !at.readOnly && !at.disabled;

/** Has Vim hear the boxes written in while the setting is on, until the function handed back is called. */
export function hearVim(app: MoonGlass): () => void {
  const undoSetting = app.settings.has(VIM_SETTING) ? () => {} : app.settings.add({ id: VIM_SETTING, name: 'Vim mode in text fields', init: false, hint: 'Boxes written in take keys as Vim does, starting in Normal: i to write, Esc to stop.' });
  const undoCommand = app.commands.add({ id: 'vim.toggle', name: 'Turn Vim mode on or off', paletteOnly: true, run: () => app.settingValues.set(VIM_SETTING, !on()) });
  const on = () => app.settingValues.get<boolean>(VIM_SETTING) === true;
  const states = new WeakMap<Element, VimState & { caret: number }>();
  const letGo = new WeakSet<Element>();
  let registers: VimState['registers'] = {};
  const status = document.createElement('div');
  status.className = 'mg-vim-status';
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  status.hidden = true;
  document.body.append(status);

  const stateOf = (box: Box) => states.get(box) ?? { ...VIM_START, caret: box.selectionStart ?? 0 };
  const show = (box: Box | null) => {
    const state = box && on() ? stateOf(box) : null;
    status.hidden = !state;
    if (state) status.textContent = vimSaid(state);
    if (box) box.dataset.vimMode = state ? state.mode : '';
  };
  const draw = (box: Box, state: VimState & { caret: number }) => {
    const chosen = vimSelection(state, { text: box.value, caret: state.caret });
    box.setSelectionRange(chosen.start, chosen.end, state.mode === 'visual' || state.mode === 'visual-line' ? (state.caret < (state.anchor ?? 0) ? 'backward' : 'forward') : 'forward');
  };

  /** A box met again after Vim was turned off lets go of the letter under its caret (the selection Vim drew). */
  const release = (box: Box) => {
    if (letGo.delete(box) && box.selectionStart !== box.selectionEnd) box.setSelectionRange(box.selectionEnd, box.selectionEnd);
  };
  const onKey = (event: KeyboardEvent) => {
    // Turned off: a key that comes before the frame the box lets go in is typed after the letter, never over it.
    if (!on() && isBox(event.target)) release(event.target);
    if (!on() || event.isComposing || !isBox(event.target)) return;
    const box = event.target;
    const key = vimKeyOf(event);
    if (!key) return;
    const was = stateOf(box);
    // Where the caret is now, if the person moved it by the pointer since.
    const mine = vimSelection(was, { text: box.value, caret: was.caret });
    const caret = was.mode === 'insert' || box.selectionStart !== mine.start || box.selectionEnd !== mine.end ? (box.selectionStart ?? 0) : was.caret;
    // Half the lines the box shows, for Ctrl+D and Ctrl+U.
    const line = parseFloat(getComputedStyle(box).lineHeight) || 20;
    const half = Math.max(1, Math.floor(box.clientHeight / line / 2));
    const done = vimKey({ ...was, registers }, { text: box.value, caret, half }, key);
    registers = done.state.registers;
    const next = { ...done.state, caret: done.field.caret };
    states.set(box, next);
    if (done.handled) {
      event.preventDefault();
      event.stopPropagation();
      if (done.field.text !== box.value) {
        box.value = done.field.text;
        box.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertReplacementText' }));
      }
      if (next.mode === 'insert') box.setSelectionRange(next.caret, next.caret);
      else draw(box, next);
    }
    show(box);
  };
  // In Insert, the caret moves as the person types; Normal's place is read from the box when a key comes.
  const onFocus = (event: FocusEvent) => {
    if (!isBox(event.target)) return show(null);
    const box = event.target;
    if (!on()) {
      // Met again after Vim was turned off: a box may put back the selection it had as it is focused, so the letter
      // under the caret is let go once that is done.
      if (letGo.has(box)) requestAnimationFrame(() => release(box));
      return show(null);
    }
    const state = stateOf(box);
    const caret = Math.min(box.value.length, box.selectionStart ?? 0);
    states.set(box, { ...state, caret });
    if (state.mode !== 'insert') draw(box, { ...state, caret });
    show(box);
  };
  const onBlur = () => (status.hidden = true);
  const onSetting = (id: string) => {
    if (id !== VIM_SETTING) return;
    // Turned off: every box Vim had lets go of the letter under its caret, so what is typed next goes after it.
    if (!on()) {
      for (const box of document.querySelectorAll<Box>('textarea[data-vim-mode], input[data-vim-mode]')) {
        if (box.dataset.vimMode && box.dataset.vimMode !== 'insert') {
          box.setSelectionRange(box.selectionEnd ?? 0, box.selectionEnd ?? 0);
          letGo.add(box);
        }
        delete box.dataset.vimMode;
        states.delete(box);
      }
    }
    const at = document.activeElement;
    if (isBox(at)) {
      at.dataset.vimMode = on() ? stateOf(at).mode : '';
      show(at);
    } else show(null);
  };
  window.addEventListener('keydown', onKey, true);
  document.addEventListener('focusin', onFocus);
  document.addEventListener('focusout', onBlur);
  const unlisten = app.settingValues.listen(onSetting);
  return () => {
    window.removeEventListener('keydown', onKey, true);
    document.removeEventListener('focusin', onFocus);
    document.removeEventListener('focusout', onBlur);
    unlisten();
    status.remove();
    undoCommand();
    undoSetting();
  };
}
