// The demo's Framed colours page (from the palette, moonglass-102): a page loaded into a frame of no origin that says
// its palette, and the bar over it, a swatch each with its name; a press opens the colour field and the frame takes the
// colour as it moves; Reset puts the page's own back. Another page that says none: no bar.

import { useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import { PaletteBar, usePalette } from '../src/preact/index.ts';

const WORD = 'moonglass-demo';

function FramedColours() {
  const [page, setPage] = useState('./palettepage.html');
  const frame = useRef<HTMLIFrameElement>(null);
  const colours = usePalette(frame, WORD);
  return (
    <div class="demo-colours">
      <div class="demo-colours-acts">
        <button type="button" class="mg-button" onClick={() => setPage(page === './palettepage.html' ? './framedsim.html#colours' : './palettepage.html')}>
          {page === './palettepage.html' ? 'A page that says none' : 'A page that says its colours'}
        </button>
      </div>
      <div class="demo-colours-box">
        <PaletteBar palette={colours.palette} colours={colours.set} onChange={colours.change} onReset={colours.reset} label="The framed page's tools" />
        <iframe key={page} ref={frame} class="demo-colours-frame" title="A framed page" sandbox="allow-scripts" src={page} />
      </div>
    </div>
  );
}

export function addFramedColours(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.framed-colours', name: 'Open view: Framed colours', paletteOnly: true, run: () => app.openView('framed-colours') });
  app.views.add({ id: 'framed-colours', title: 'Framed colours', glyph: 'design', home: 'main', body: { kind: 'custom', component: () => <FramedColours /> } });
}
