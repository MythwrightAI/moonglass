// The demo's Project file (from the palette): a project's file as Mythwright opens one (gap 159), its head where it is and its
// name on one line at 15 px (`PageHead look="path"`), how many lines and how large beside it in the faint ink, View and
// Edit after the name with the gear at the right (gap 200); the file filling the page under it (`CodeView look="page"`), 12.5 px on 1.55, the search floating
// at the top right once Ctrl+F asks for it.

import { useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import { CodeView, IconButton, PageHead, Segmented } from '../src/preact/index.ts';

const PRICES = [
  '# What the shop sells, and for how much.',
  '[tea]',
  'green = 3',
  'black = 3',
  'smoked = 4',
  '',
  '[coffee]',
  'filter = 4',
  'espresso = 3',
  'cold = 5',
  '',
  '[cake]',
  'lemon = 4',
  'carrot = 4',
  'chocolate = 5',
  '',
  '[opening]',
  'days = ["mon", "tue", "wed", "thu", "fri", "sat"]',
  'from = "08:00"',
  'until = "17:30"',
].join('\n');

function FilePage() {
  const [mode, setMode] = useState<'view' | 'edit'>('view');
  const [text, setText] = useState(PRICES);
  const lines = text.split('\n').length;
  return (
    <div class="demo-file">
      <PageHead
        look="path"
        sep="/"
        label="prices.toml"
        title="prices.toml"
        where={[{ title: 'shop', link: { href: '#shop' } }, { title: 'menu', link: { href: '#menu' } }]}
        said={`${lines} lines · ${new Blob([text]).size} B`}
        beside={<Segmented label="Read or change it" options={['view', 'edit'] as const} names={{ view: 'View', edit: 'Edit' }} value={mode} onChange={setMode} height={24} />}
        actions={<IconButton label="More for this file" icon="gear" onPress={() => undefined} />}
      >
        <CodeView key={mode} look="page" text={text} lang="toml" label="The words of prices.toml" editable={mode === 'edit'} onChange={setText} />
      </PageHead>
    </div>
  );
}

export function addFilePage(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.file-page', name: 'Open view: Project file', paletteOnly: true, run: () => app.openView('file-page') });
  app.views.add({ id: 'file-page', title: 'Project file', glyph: 'page', home: 'main', body: { kind: 'custom', component: () => <FilePage /> } });
}
