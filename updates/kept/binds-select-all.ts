import type { MoonGlass } from 'moonglass/core/app.ts';

export function keys(app: MoonGlass): void {
  app.keymaps.add({ id: 'notes', bindings: [{ keys: 'mod+a', command: 'notes.all', context: 'anywhere', layer: 'package' }] }); // asks ctrl-a-marks-words-read: person
  app.keymaps.add({ id: 'arrange', bindings: [{ keys: 'mod+alt+a', command: 'notes.arrange', context: 'anywhere', layer: 'package' }] });
}
