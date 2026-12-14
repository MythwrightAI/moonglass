// The demo's Design library (from the palette): a design canvas's frame whose Library and Site span the whole frame under
// its bar, with no layers column and no side, as Mythwright's Design page lays them (gap 129); Canvas, its third view,
// keeps the three columns. The switch is in the bar's middle.

import { useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import { CanvasFrame } from '../src/preact/index.ts';

type Shown = 'canvas' | 'library' | 'site';
const SHOWN: { id: Shown; name: string }[] = [
  { id: 'canvas', name: 'Canvas' },
  { id: 'library', name: 'Library' },
  { id: 'site', name: 'Site' },
];
const PARTS = ['Button', 'Card', 'Price', 'Badge', 'Header', 'Footer'];

function DesignWhole() {
  const [shown, setShown] = useState<Shown>('library');
  return (
    <div class="demo-design demo-design-whole">
      <CanvasFrame
        title="Shop"
        whole={shown !== 'canvas'}
        middle={
          <span class="demo-design-shown" role="group" aria-label="Show">
            {SHOWN.map((one) => (
              <button key={one.id} type="button" class="mg-control mg-button" data-shown={one.id} aria-pressed={shown === one.id} onClick={() => setShown(one.id)}>
                {one.name}
              </button>
            ))}
          </span>
        }
        side={<p class="demo-design-whole-says">Select a box on a frame to see and change it here.</p>}
      >
        {shown === 'library' ? (
          <div class="demo-design-library" aria-label="Library">
            {PARTS.map((one) => (
              <div key={one} class="demo-design-part">
                <span class="demo-design-part-face" />
                <span>{one}</span>
              </div>
            ))}
          </div>
        ) : shown === 'site' ? (
          <div class="demo-design-site" aria-label="Site">
            <h2>Shop</h2>
            <p>The pages of the site, each laid from the library's screens: Home, Catalogue, A product, Basket.</p>
          </div>
        ) : (
          <div class="demo-design-whole-board" aria-label="Board" />
        )}
      </CanvasFrame>
    </div>
  );
}

/** Registers the Design library, opened from the palette. */
export function addDesignWhole(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.design-library', name: 'Open view: Design library', paletteOnly: true, run: () => app.openView('design-library') });
  app.views.add({ id: 'design-library', title: 'Design library', glyph: 'gallery', home: 'main', body: { kind: 'custom', component: () => <DesignWhole /> } });
}
