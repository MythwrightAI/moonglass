// The demo's Page columns (from the palette, moonglass-126 M8): a page's blocks in columns as Mythwright's page lays them,
// two the person resizes by the handle between them (the shares kept here and said under them), three even with no
// handle, and two in a narrow box standing one over another.

import { useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import { LayoutColumns, Prose } from '../src/preact/index.ts';

const LEFT = '### Frame\n\nThe ladder rail is laid and squared.\n\nEach rail is checked twice.';
const RIGHT = '### Paint\n\nPrimer, base coat and clear, each in its own booth.';

function PageColumns() {
  const [shares, setShares] = useState<number[] | null>(null);
  const [told, setTold] = useState(0);
  return (
    <div class="demo-pagecolumns">
      <LayoutColumns
        label="Frame and paint"
        shares={shares}
        onShares={(next) => {
          setShares(next);
          setTold((n) => n + 1);
        }}
      >
        {[<Prose key="l" source={LEFT} id="col-left" />, <Prose key="r" source={RIGHT} id="col-right" />]}
      </LayoutColumns>
      <p class="demo-pagecolumns-said" data-shares={shares ? shares.map((one) => one.toFixed(3)).join(' ') : ''} data-told={told}>
        {shares ? `Kept: ${shares.map((one) => `${Math.round(one * 100)}%`).join(', ')}` : 'Even'}
      </p>
      <LayoutColumns label="Three stations">
        {[<p key="a">Wheels</p>, <p key="b">Body</p>, <p key="c">Drivetrain</p>]}
      </LayoutColumns>
      <div class="demo-pagecolumns-narrow">
        <LayoutColumns label="Narrow" onShares={() => {}}>
          {[<p key="a">One</p>, <p key="b">Two</p>]}
        </LayoutColumns>
      </div>
    </div>
  );
}

export function addPageColumns(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.page-columns', name: 'Open view: Page columns', paletteOnly: true, run: () => app.openView('page-columns') });
  app.views.add({ id: 'page-columns', title: 'Page columns', glyph: 'page', home: 'main', body: { kind: 'custom', component: () => <PageColumns /> } });
}
