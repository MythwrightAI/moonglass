import type { MoonGlass } from 'moonglass/core/app.ts';

export function answered(app: MoonGlass) {
  app.openView('files'); // asks opened-is-seen-over-a-panel: person; asks show-folded-view: person
  app.toggleView('files'); // asks show-folded-view: person; asks toggle-hidden-panel: person
}
