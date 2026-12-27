import type { MoonGlass } from 'moonglass/core/app.ts';

export function keys(app: MoonGlass): void {
  app.keymaps.add({ id: 'player', bindings: [{ keys: 'space', command: 'player.play', context: 'not-typing', layer: 'package' }] }); // asks a-button-keeps-its-keys: person, asks dialog-shortcuts: person
  app.keymaps.add({ id: 'render', bindings: [{ keys: 'mod+enter', command: 'player.render', context: 'global', layer: 'package' }] });
}
