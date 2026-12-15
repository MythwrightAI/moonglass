// The demo's Sketch canvas (from the palette; moonglass-120, decision 0163): a blank slate 640 by 400 with its row of
// tools, as ArgoFab's Design your own puts one before its interview; the shapes it gives written out under it, for its
// check to read; a layout put in as a seed; and the slate rendered as a picture beside it, painted here, fetched from
// nowhere.

import { useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { SketchControl, SketchShape } from '../src/preact/index.ts';
import { SketchCanvas } from '../src/preact/index.ts';

/** A small layout of a page's head, a picture and its words, put in by the seed. */
const EXAMPLE: SketchShape[] = [
  { id: 'head', kind: 'box', x: 24, y: 24, w: 592, h: 48, fill: '#1a2340', stroke: '#8b96b9', order: 0 },
  { id: 'title', kind: 'text', x: 36, y: 32, w: 220, h: 32, text: 'Design your own', fill: '#00000000', stroke: '#e7ecfb', order: 1 },
  { id: 'picture', kind: 'picture', x: 24, y: 96, w: 280, h: 200, fill: '#0d1324', stroke: '#5a6488', order: 2 },
  { id: 'words', kind: 'text', x: 328, y: 96, w: 288, h: 64, text: 'A short line of what it is, and what it is for.', fill: '#00000000', stroke: '#e7ecfb', order: 3 },
  { id: 'rule', kind: 'line', x: 328, y: 176, w: 288, h: 0, fill: '#1a2340', stroke: '#46e3ff', order: 4 },
];

function Sketching({ app }: { app: MoonGlass }) {
  const [shapes, setShapes] = useState<SketchShape[]>([]);
  const [control, setControl] = useState<SketchControl | null>(null);
  const [picture, setPicture] = useState('');
  const [refused, setRefused] = useState('');
  return (
    <div class="demo-sketch">
      <SketchCanvas app={app} width={640} height={400} onChange={setShapes} onRefused={setRefused} control={setControl} swatches={['#1a2340', '#0d1324', '#e7ecfb', '#46e3ff', '#ff8a3d', '#00000000']} label="Design your own: sketch" />
      <div class="demo-sketch-side">
        <div class="demo-sketch-acts">
          <button type="button" class="mg-button" data-act="seed" onClick={() => setRefused(control?.seed(EXAMPLE) ?? '')}>
            Put in an example
          </button>
          <button type="button" class="mg-button" data-act="refused" onClick={() => setRefused(control?.seed([{ kind: 'circle', x: 0, y: 0, w: 10, h: 10 }]) ?? '')}>
            Put in a wrong one
          </button>
          <button type="button" class="mg-button" data-act="picture" onClick={() => setPicture(control?.picture() ?? '')}>
            Render a picture
          </button>
        </div>
        {refused && (
          <p class="demo-sketch-refused" data-said="refused">
            {refused}
          </p>
        )}
        {picture && <img class="demo-sketch-picture" data-said="picture" src={picture} alt="The sketch as a picture" width={320} height={200} />}
        <pre class="demo-sketch-shapes" data-said="shapes">
          {JSON.stringify(shapes)}
        </pre>
      </div>
    </div>
  );
}

export function addSketchCanvas(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.sketchcanvas', name: 'Open view: Sketch canvas', paletteOnly: true, run: () => app.openView('sketchcanvas') });
  app.views.add({ id: 'sketchcanvas', title: 'Sketch canvas', glyph: 'select', home: 'main', body: { kind: 'custom', component: () => <Sketching app={app} /> } });
}
