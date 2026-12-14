// The demo's colours of one's own (from the palette, gap 146): a theme somebody made of eight colours, Moss, worn over
// the look in use as Mythwright's client wears one, and taken off again; one whose text is too near its ground refused
// in its sentence.

import type { MoonGlass } from '../src/core/app.ts';
import type { OwnColours } from '../src/core/owncolours.ts';
import { wearOwnColours } from '../src/preact/index.ts';

export const MOSS: OwnColours = { ground: '#101a14', text: '#dfeadf', accent: '#7fbf6a', ok: '#58c08a', bad: '#e5646a', info: '#6fb3d9', agent: '#a3b8a0', card: '#e0c060' };
const MURK: OwnColours = { ...MOSS, text: '#1c281f' };

export function addOwnColours(app: MoonGlass): void {
  let off: (() => void) | null = null;
  const wear = (colours: OwnColours | null) => {
    const worn = wearOwnColours(colours);
    if (worn.refused) return void app.toasts.add(worn.refused, { kind: 'error' });
    off = colours ? worn.off : null;
  };
  app.commands.add({ id: 'demo.own-colours.moss', name: 'Look: colours of my own, Moss', paletteOnly: true, run: () => wear(MOSS) });
  app.commands.add({ id: 'demo.own-colours.murk', name: 'Look: colours of my own, Murk', paletteOnly: true, run: () => wear(MURK) });
  app.commands.add({ id: 'demo.own-colours.off', name: 'Look: the look’s own colours', paletteOnly: true, run: () => {
      off?.();
      off = null;
    },
  });
}
