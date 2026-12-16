// Tables in somebody's words (moonglass-170): a page's and a message's, each with its Chart where it has a column of numbers,
// and one of words alone, with none. What the reader chose of each is kept in the browser.

import type { MoonGlass } from '../src/core/app.ts';
import { keptStore } from '../src/core/kept.ts';
import { Prose } from '../src/preact/index.ts';

const PAGE = `The line this week, as each builder measured it.

| Builder | Disk | Cars a day | Took |
|---|---:|---:|---:|
| North hall | 1,202 MiB | 62.2 | 5 min 28 s |
| South hall | **980 MiB** | 58.9 | 6 min 4 s |
| Paint shop | 1.5 GiB | 41 | 48 s |
| Outside yard | – | 12.5 | 1 h 10 min |

What each hall is for has no numbers, and stays a table.

| Hall | What is built there |
|---|---|
| North | Doors and roofs |
| South | Frames |
`;

const MESSAGE = `Doors hung each hour, so far:

| Hour | Left | Right |
|---:|---:|---:|
| 6 | 12 | 11 |
| 7 | 18 | 15 |
| 8 | 17 | 19 |
| 9 | 21 | 20 |
`;

const kept = keptStore();

function Written() {
  return (
    <div class="demo-fences">
      <Prose source={PAGE} id="written" charts={kept} />
      <Prose source={MESSAGE} id="written-message" compact charts />
    </div>
  );
}

export function addWritten(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.written', name: 'Open view: Written tables', paletteOnly: true, run: () => app.openView('written') });
  app.views.add({ id: 'written', title: 'Written tables', glyph: 'page', home: 'main', body: { kind: 'custom', component: Written } });
}
