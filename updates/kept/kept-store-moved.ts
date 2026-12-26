import { keptStore } from 'moonglass/templates/kit.tsx'; // asks kept-store-moved: line

export const mine = keptStore();

import type { MoonGlass } from 'moonglass/core/app.ts';
import { wearAppearance, wearLooks } from 'moonglass/preact/index.ts';

declare const app: MoonGlass;
wearAppearance(app);
wearAppearance(app, { kept: mine }); // asks appearance-in-other-windows: person
wearLooks(app, { theme: () => 'moon', kept: mine }); // asks appearance-in-other-windows: person
