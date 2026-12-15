// The demo's Framed colours page (from the palette, moonglass-102): a page loaded into a frame of no origin that says
// its palette, and the bar over it, a swatch each with its name; a press opens its picker over it and the frame takes the
// colour as it moves; Reset puts the page's own back; a tool of the app's own after the colours. Another page that says
// none: no bar.

import { useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import { PaletteBar, usePalette } from '../src/preact/index.ts';

const WORD = 'moonglass-demo';

function FramedColours() {
  const [page, setPage] = useState('./palettepage.html');
  const frame = useRef<HTMLIFrameElement>(null);
  const colours = usePalette(frame, WORD);
  const [told, setTold] = useState('');
  return (
    <div class="demo-colours">
      <div class="demo-colours-acts">
        <button type="button" class="mg-button" onClick={() => setPage(page === './palettepage.html' ? './framedsim.html#colours' : './palettepage.html')}>
          {page === './palettepage.html' ? 'A page that says none' : 'A page that says its colours'}
        </button>
      </div>
      <div class="demo-colours-box">
        <PaletteBar palette={colours.palette} colours={colours.set} onChange={colours.change} onReset={colours.reset} label="The framed page's tools" said={told || undefined}>
          {/* The app's own tool, there while the page says a palette, so a page that says none still has no bar. */}
          {colours.palette?.length ? (
            <button type="button" class="mg-button quiet demo-colours-tool" onClick={() => setTold(Object.entries(colours.set).map(([name, value]) => `${name} ${value}`).join(' · ') || 'Nothing set')}>
              Say what is set
            </button>
          ) : null}
        </PaletteBar>
        <iframe key={page} ref={frame} class="demo-colours-frame" title="A framed page" sandbox="allow-scripts" src={page} />
      </div>
    </div>
  );
}

export function addFramedColours(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.framed-colours', name: 'Open view: Framed colours', paletteOnly: true, run: () => app.openView('framed-colours') });
  app.views.add({ id: 'framed-colours', title: 'Framed colours', glyph: 'design', home: 'main', body: { kind: 'custom', component: () => <FramedColours /> } });
}
