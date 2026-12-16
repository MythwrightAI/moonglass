// How the panel stands in an app: its tab, and what of the app's it is given. `panel.mjs build` writes this as one module an
// app takes as it runs (`takePart`), in place of the one before. Here it holds its sample; give it the app's own data.

import type { PartView } from '__KIT__/src/preact/index.ts';
import * as panel from './panel.tsx';
import { Sample } from './states.tsx';

export const view: PartView = { id: '__name__', title: '__Title__', glyph: 'list', component: () => <Sample /> };

/** What keeps its state as its code is changed: every part of the panel's. */
export const parts = { ...panel, Sample };
