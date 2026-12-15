// The demo's tour of the image editor (moonglass-122), as plain data: read by `readTour`, so a mistake is a sentence.

import type { Tour } from '../src/core/tour.ts';
import { readTour } from '../src/core/tour.ts';

/** The tour of the image editor, as plain data. */
export const IMAGE_TOUR: Tour = readTour({
  pace: 3200,
  steps: [
    { title: 'The image editor', says: 'A minute through its workspace. → or Enter goes on, ← back, Space pauses, Esc leaves.' },
    { target: '.tpl-tools', title: 'Tools down the left', says: 'Each has its key: B the brush, L the lasso, W the magic wand.' },
    { target: '.mg-tool[aria-label="Lasso"]', do: 'press', title: 'Choose a tool', says: 'A press chooses it, and its options show in the bar above.' },
    { target: '.tpl-options', title: "The tool's options", says: 'What the chosen tool does, and how.' },
    { target: '.ic-host', title: 'The canvas', says: 'The panels lie over it: moving one never moves the picture.' },
    { target: '#tab-history', do: 'press', title: 'History', says: 'Every change is a step here.' },
    { do: 'wait', until: '#view-history:not([hidden])', title: 'Every change is a step', says: 'Press → when you have looked.', hold: true },
    { target: '#tab-layers', do: 'press', title: 'Layers', says: 'The picture is made of layers, the top one drawn last.' },
    { target: '[data-split="s-main"] > .mg-edge', do: 'drag', to: '.tpl-tools', title: 'Panels move over the canvas', says: 'Their edge dragged: the picture stays where it is, under them.' },
    { target: '.mg-search', do: 'press', title: 'Every command', says: 'Search commands finds any of them, with its key: Ctrl+K.' },
    { target: '.mg-palette-field', do: 'type', words: 'zoom', title: 'Found by its words', says: 'Type what it does; Enter runs it, Esc closes the list.' },
  ],
});
