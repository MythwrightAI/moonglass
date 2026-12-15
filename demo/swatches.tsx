// The demo's Swatches (from the palette): colour fields that take a colour's transparency (moonglass-100), written as
// hex of eight digits, as rgba, and solid as it was written; and the swatch every swatch of the kit is drawn with
// (moonglass-103): one with its picker by a double press or the keys, one that only shows, and a pair with a swap and
// a reset. Each says the colour it holds, for its check to read.

import { useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import { ColourField, Field, Swatch, SwatchPair } from '../src/preact/index.ts';

function Colours({ app }: { app: MoonGlass }) {
  const [overlay, setOverlay] = useState('#1e90ff80');
  const [shade, setShade] = useState('rgba(220, 80, 60, 0.5)');
  const [trim, setTrim] = useState('#c8641e');
  const [accent, setAccent] = useState('#4f8f6a');
  const [front, setFront] = useState('#202020');
  const [back, setBack] = useState('#f4f4f4');
  const [chosen, setChosen] = useState<'front' | 'back'>('front');
  return (
    <div class="demo-smallparts demo-swatches">
      <section class="demo-smallparts-part demo-swatches-fields mg-fields-small" data-part="alpha" aria-label="Colours with their transparency">
        <Field label="Overlay">
          <ColourField label="Overlay" alpha value={overlay} onChange={setOverlay} swatches={['#1e90ff80', '#00000040', '#ffffff']} />
        </Field>
        <Field label="Shade">
          <ColourField label="Shade" alpha value={shade} onChange={setShade} />
        </Field>
        <Field label="Trim">
          <ColourField label="Trim" alpha value={trim} onChange={setTrim} />
        </Field>
        <p class="demo-swatches-said" data-said="fields">
          {overlay} · {shade} · {trim}
        </p>
      </section>
      <section class="demo-smallparts-part demo-swatches-row" data-part="swatches" aria-label="Swatches">
        <Swatch label="Accent" value={accent} onChange={setAccent} onPress={() => app.toasts.add('Accent pressed once')} />
        <Swatch label="Shown only" value="#8a5cd8" picker={false} />
        <SwatchPair
          front={front}
          back={back}
          labels={{ front: 'Ink', back: 'Paper' }}
          chosen={chosen}
          onChoose={setChosen}
          onChange={(which, colour) => (which === 'front' ? setFront(colour) : setBack(colour))}
          onSwap={() => (setFront(back), setBack(front))}
          onReset={() => (setFront('#000000'), setBack('#ffffff'))}
        />
        <p class="demo-swatches-said" data-said="swatches">
          {accent} · {front} · {back} · {chosen}
        </p>
      </section>
    </div>
  );
}

export function addSwatches(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.swatches', name: 'Open view: Swatches', paletteOnly: true, run: () => app.openView('swatches') });
  app.views.add({ id: 'swatches', title: 'Swatches', glyph: 'grid', home: 'main', body: { kind: 'custom', component: () => <Colours app={app} /> } });
}
