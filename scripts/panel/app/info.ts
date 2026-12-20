// The app as data: its panels and how they lie to begin with. The frame round them is the kit's: the menus, each panel by
// Alt and its number, the palette, `?`, dark and light, and the layout as the person left it.

import { dock, group, split } from '__KIT__/src/core/dock.ts';
import type { TemplateInfo } from '__KIT__/src/core/templates.ts';

export const info: TemplateInfo = {
  id: '__name__',
  name: 'what is there, and what runs low', // a few words, small under the title
  description: 'What is in a store room, how many of each, and what runs low.',
  words: ['stock', 'store room'],
  // `home` is the group a panel opens into once it was closed.
  panels: [
    { id: 'items', title: 'Items', kind: 'grid', home: 'main' },
    { id: 'one', title: 'One item', kind: 'props', home: 'side' },
    { id: 'levels', title: 'Levels', kind: 'chart', home: 'side' },
  ],
  chrome: { bar: true },
  defaults: { title: '__Title__', label: '', viewport: 'beside' },
  // Side by side (`row`) or one over the other (`column`), by a share (`ratio`) or so many pixels (`firstPx`, `secondPx`).
  dock: () => dock(split('whole', 'row', { secondPx: 380 }, group('main', ['items']), split('stack', 'column', { ratio: 0.5 }, group('side', ['one']), group('low', ['levels'])))),
};
