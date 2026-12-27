import type { MoonGlass } from 'moonglass/core/app.ts';
declare const app: MoonGlass;
app.openView('notes'); // asks show-folded-view: person
app.toggleView('notes'); // asks show-folded-view: person asks toggle-hidden-panel: person
app.closeTab('notes');
