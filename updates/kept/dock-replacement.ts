import type { MoonGlass } from 'moonglass/core/app.ts';
declare const app: MoonGlass;
const saved = app.dock;
app.setDock(() => saved); // asks dock-replacement: person
