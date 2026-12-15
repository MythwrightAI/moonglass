// A sketch canvas's commands and keys (moonglass-120, decision 0163; 0005): every way of working a `SketchCanvas`, a
// command each in the context `sketch` (the keyboard on its slate, not typing its words), bound in the built-in layer
// so a person rebinds them as any. Registered while any sketch canvas with an app is showing; a press acts on the one
// the keyboard is in, and one that does nothing there (Tab past the last shape, Esc with nothing to let go) is handed
// on, so Tab leaves the slate as it would anything else.

import type { MoonGlass } from './app.ts';
import type { Binding } from './commands.ts';
import { SKETCH_TOOLS } from './sketch.ts';

export const SKETCH_CONTEXT = 'sketch';

/** Each command of a sketch canvas: its id, what it does, and its keys. */
export const SKETCH_COMMANDS: readonly { id: string; name: string; keys: string[] }[] = [
  ...SKETCH_TOOLS.map((tool) => ({ id: `sketch.tool.${tool.id}`, name: tool.id === 'select' ? 'Select and move shapes' : `Draw a ${tool.name.toLowerCase()}`, keys: [tool.keys] })),
  { id: 'sketch.left', name: 'Move left a pixel (a square of the grid where it shows)', keys: ['left'] },
  { id: 'sketch.right', name: 'Move right a pixel (a square of the grid where it shows)', keys: ['right'] },
  { id: 'sketch.up', name: 'Move up a pixel (a square of the grid where it shows)', keys: ['up'] },
  { id: 'sketch.down', name: 'Move down a pixel (a square of the grid where it shows)', keys: ['down'] },
  { id: 'sketch.left-far', name: 'Move left ten pixels (five squares)', keys: ['shift+left'] },
  { id: 'sketch.right-far', name: 'Move right ten pixels (five squares)', keys: ['shift+right'] },
  { id: 'sketch.up-far', name: 'Move up ten pixels (five squares)', keys: ['shift+up'] },
  { id: 'sketch.down-far', name: 'Move down ten pixels (five squares)', keys: ['shift+down'] },
  { id: 'sketch.narrower', name: 'Make the shape chosen narrower', keys: ['alt+left'] },
  { id: 'sketch.wider', name: 'Make the shape chosen wider', keys: ['alt+right'] },
  { id: 'sketch.shorter', name: 'Make the shape chosen shorter', keys: ['alt+up'] },
  { id: 'sketch.taller', name: 'Make the shape chosen taller', keys: ['alt+down'] },
  { id: 'sketch.narrower-far', name: 'Make the shape chosen ten pixels narrower', keys: ['alt+shift+left'] },
  { id: 'sketch.wider-far', name: 'Make the shape chosen ten pixels wider', keys: ['alt+shift+right'] },
  { id: 'sketch.shorter-far', name: 'Make the shape chosen ten pixels shorter', keys: ['alt+shift+up'] },
  { id: 'sketch.taller-far', name: 'Make the shape chosen ten pixels taller', keys: ['alt+shift+down'] },
  { id: 'sketch.enter', name: 'Begin or end a shape being drawn, or write a text’s words', keys: ['enter'] },
  { id: 'sketch.cancel', name: 'Stop drawing, or let the shape chosen go', keys: ['escape'] },
  { id: 'sketch.next', name: 'Choose the next shape', keys: ['tab'] },
  { id: 'sketch.previous', name: 'Choose the shape before', keys: ['shift+tab'] },
  { id: 'sketch.delete', name: 'Delete the shape chosen', keys: ['delete', 'backspace'] },
  { id: 'sketch.forward', name: 'Bring the shape chosen forward', keys: [']'] },
  { id: 'sketch.backward', name: 'Send the shape chosen backward', keys: ['['] },
  { id: 'sketch.grid', name: 'Show or hide the grid', keys: ['g'] },
  { id: 'sketch.undo', name: 'Undo', keys: ['mod+z'] },
  { id: 'sketch.redo', name: 'Redo', keys: ['mod+shift+z', 'mod+y'] },
];

export const SKETCH_BINDINGS: readonly Binding[] = SKETCH_COMMANDS.flatMap((one) => one.keys.map((keys) => ({ keys, command: one.id, context: SKETCH_CONTEXT, layer: 'builtin' as const })));

/** Whether the keyboard at `at` is on a sketch's slate and not in a box of words. */
export const onSketch = (at: Element | null): boolean => Boolean(at?.closest('.mg-sketchcanvas-stage')) && !at?.closest('input, textarea, select, [contenteditable="true"]');

interface Held {
  count: number;
  remove: () => void;
  showing: Map<Element, (command: string) => boolean>;
}
const held = new WeakMap<MoonGlass, Held>();

/** Says the sketch canvas on `element` is showing and does its commands by `act`, until what is handed back is called. */
export function sketchKeys(app: MoonGlass, element: Element, act: (command: string) => boolean): () => void {
  let one = held.get(app);
  if (!one) {
    const showing = new Map<Element, (command: string) => boolean>();
    const acting = (command: string) => {
      const at = typeof document === 'undefined' ? null : document.activeElement;
      for (const [element, act] of showing) if (at && element.contains(at)) return act(command);
      return false;
    };
    const undo = [
      app.contexts.add({ id: SKETCH_CONTEXT, name: 'On a sketch', depth: 2, applies: onSketch }),
      ...SKETCH_COMMANDS.map((command) => app.commands.add({ id: command.id, name: `Sketch: ${command.name}`, context: SKETCH_CONTEXT, run: () => acting(command.id) })),
      app.keymaps.add({ id: 'moonglass.sketch', bindings: [...SKETCH_BINDINGS] }),
    ];
    one = { count: 0, showing, remove: () => undo.forEach((take) => take()) };
    held.set(app, one);
  }
  const mine = one;
  mine.count += 1;
  mine.showing.set(element, act);
  let released = false;
  return () => {
    if (released) return;
    released = true;
    if (mine.showing.get(element) === act) mine.showing.delete(element);
    mine.count -= 1;
    if (mine.count === 0) {
      mine.remove();
      held.delete(app);
    }
  };
}
