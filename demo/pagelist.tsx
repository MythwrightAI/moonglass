// The demo's Page list (from the palette): parts of Mythwright's page list (gaps 202 and 213). Pages as blocks with New
// page after everything the page says as a quiet button written "+ New page" (gap 236), and a project's menu as wide as its lines with a mark before each, from 168 px.

import { useEffect, useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import { IconButton, Prose } from '../src/preact/index.ts';

function PageList({ app }: { app: MoonGlass }) {
  const [titles, setTitles] = useState<Record<string, string>>({ '#/plant/paint': 'Paint shop', '#/plant/body': 'Body line' });
  useEffect(() => {
    const menu = app.menus.add({
      id: 'demo.page-list.project',
      title: 'Plant',
      look: 'row',
      items: () => [
        { id: 'open', label: 'Open', mark: 'page', run: () => app.toasts.add('Plant: opened') },
        { id: 'rename', label: 'Rename…', mark: 'pencil', run: () => app.toasts.add('Plant: renamed') },
        { id: 'trash', label: 'Move to Trash', mark: 'bin', danger: true, run: () => app.toasts.add('Plant: moved to the Trash') },
      ],
    });
    return () => menu();
  }, []);
  const source = Object.keys(titles)
    .map((href) => `[${titles[href]}](${href})`)
    .join('\n\n')
    .concat("\n\nEach shop's page holds its stations and who works them.");
  return (
    <div class="demo-pagelist">
      <div class="demo-pagelist-head">
        <strong>Plant</strong>
        <IconButton label="More for Plant" icon="more" menu="demo.page-list.project" />
      </div>
      <Prose
        id="page-list"
        source={source}
        pageBlock={(href) => (titles[href] ? { title: titles[href]! } : null)}
        onLink={(href) => (titles[href] ? (app.toasts.add(`Open ${titles[href]}`), true) : false)}
        newPageLook="button"
        newPageAt="end"
        onNewPage={() => setTitles({ ...titles, [`#/plant/new-${Object.keys(titles).length}`]: 'Untitled' })}
      />
    </div>
  );
}

export function addPageList(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.page-list', name: 'Open view: Page list', paletteOnly: true, run: () => app.openView('page-list') });
  app.views.add({ id: 'page-list', title: 'Page list', glyph: 'page', home: 'main', body: { kind: 'custom', component: () => <PageList app={app} /> } });
}
