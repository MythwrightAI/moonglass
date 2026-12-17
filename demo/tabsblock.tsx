// The demo's Tabs block (from the palette, gap 309): a page's tabs as Mythwright's page draws a tabs block, the line's plan
// under Notes, News and Markets, each tab's words its own. Its tabs are renamed, added, moved and removed where they stand,
// each change the page's (here, the demo's state); Markets holds nothing, so it goes without being asked of. A tab's menu
// has the demo's own line, Edit as text, which shows the block's words whole as an app would write them.

import { useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import { moveItem } from '../src/core/drag.ts';
import { Prose, TabsBlock } from '../src/preact/index.ts';

interface Kept {
  title: string;
  words: string;
}

const FIRST: readonly Kept[] = [
  { title: 'Notes', words: 'The paint shop is two cars behind: station 4 waits on base coat until the second booth is back.' },
  { title: 'News', words: 'The night shift built **41 cars**, and the coupe takes the wider rim from Monday.' },
  { title: 'Markets', words: '' },
];

function TabsPage({ app }: { app: MoonGlass }) {
  const [tabs, setTabs] = useState<readonly Kept[]>(FIRST);
  const [open, setOpen] = useState(0);
  const [asText, setAsText] = useState(false);
  return (
    <div class="demo-tabsblock">
      <h2 class="demo-tabsblock-head">The line's plan</h2>
      <TabsBlock
        app={app}
        label="The line's plan"
        open={open}
        onOpen={setOpen}
        tabs={tabs.map((tab) => ({ title: tab.title, holds: Boolean(tab.words), body: tab.words ? <Prose source={tab.words} id={`plan-${tab.title}`} compact /> : <p class="demo-tabsblock-empty">Nothing here yet.</p> }))}
        edit={{
          rename: (nth, name) => setTabs((all) => all.map((one, at) => (at === nth ? { ...one, title: name } : one))),
          add: (name) => setTabs((all) => [...all, { title: name, words: '' }]),
          move: (from, to) => setTabs((all) => moveItem(all, from, to)),
          remove: (nth) => setTabs((all) => all.filter((_one, at) => at !== nth)),
          lines: () => [{ id: 'text', label: 'Edit as text', run: () => setAsText(true) }],
        }}
      />
      {asText && (
        <div class="demo-tabsblock-whole">
          <pre class="demo-tabsblock-text">{tabs.map((tab) => `## ${tab.title}\n\n${tab.words}`.trim()).join('\n\n')}</pre>
          <button type="button" class="mg-button" onClick={() => setAsText(false)}>
            Done
          </button>
        </div>
      )}
    </div>
  );
}

export function addTabsBlock(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.tabs-block', name: 'Open view: Tabs block', paletteOnly: true, run: () => app.openView('tabs-block') });
  app.views.add({ id: 'tabs-block', title: 'Tabs block', glyph: 'page', home: 'main', body: { kind: 'custom', component: () => <TabsPage app={app} /> } });
}
