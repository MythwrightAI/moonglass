// The demo's Effects view: the example effect chain (`examples/effects/`) on a src/gpu surface, with its parameters
// in an immediate panel. It shows how an app composes its own engine from moon glass's GPU primitives: acquire a
// device on the ladder, build on it, draw in the app's frame scheduler only when something changed.
//
// For the browser check (`test/effects.mjs`) it hands the page `moonglassDemo.effects`: the device's rung and reason,
// the source's pixels, the chain run with given parameters and read back, and the WebGL2 context lost and restored;
// and for `test/onedevice.mjs`, canvases among the page's HTML configured from one device (`layers`).

import type { MoonGlass } from '../src/core/app.ts';
import { panel } from '../src/core/immediate.ts';
import type { Tier } from '../src/core/tiers.ts';
import { gpuSurface } from '../src/gpu/index.ts';
import type { Device, Rung } from '../src/gpu/index.ts';
import type { Chain, Params } from '../examples/effects/chain.ts';
import { CHAIN_SHADERS, effectChain } from '../examples/effects/chain.ts';
import { testCard } from '../examples/effects/source.ts';
import { layersHook } from './layers.ts';
import type { LayersHook } from './layers.ts';

/** The screen's background behind the fitted picture, by look. */
const BACKGROUND: Record<string, [number, number, number]> = { moon: [0.03, 0.04, 0.08], neutral: [0.12, 0.12, 0.13], calm: [0.08, 0.1, 0.12] };

export interface EffectsHook {
  info(): { rung: string; reason: string; line: string; tier: Tier | null; cannot: readonly string[]; lost: string; builds: number; draws: number; colorSpace?: string } | null;
  source(): { width: number; height: number; data: number[] };
  render(params: Params, tier: Tier): Promise<{ width: number; height: number; data: number[] }>;
  lose(): boolean;
  restore(): boolean;
  /** Canvases among the page's HTML configured from one device (`demo/layers.ts`, decision 0142). */
  layers: LayersHook;
}

export function effectsViews(app: MoonGlass, tierFor: (rung: Rung) => Tier, theme: () => string): EffectsHook {
  const card = testCard();
  let device: Device | null = null;
  let chain: Chain | null = null;
  let lostWhy = '';
  let builds = 0;
  let draws = 0;
  let loser: { loseContext(): void; restoreContext(): void } | null = null;

  const controls = panel('Effect chain', (ui) => {
    ui.heading('Effects');
    ui.slider('exposure', -3, 3, { step: 0.1, init: 0.4 });
    ui.slider('blur', 0, 12, { step: 0.5, init: 1.5 });
    ui.slider('vignette', 0, 1, { step: 0.05, init: 0.55 });
    ui.heading('Graphics');
    ui.readout('rung', device ? device.name : lostWhy ? 'lost' : 'opening…');
    ui.readout('why', device ? device.reason : lostWhy || '…');
    if (device?.cannot.length) ui.readout('cannot', `${device.cannot.length}, in the badge's title`);
    ui.readout('tier', device ? tierFor(device.rung) : '…');
  });
  const params = (): Params => ({
    ev: controls.state.get('exposure', 0.4),
    blur: controls.state.get('blur', 1.5),
    vignette: controls.state.get('vignette', 0.55),
  });

  let invalidate = () => {};
  const surface = gpuSurface(
    {
      frames: app.frames,
      // Each surface's tier from its own rung: the 2D canvas draws flat, WebGL2 reduced, unless the person chose.
      tier: tierFor,
      // The app's shaders: a rung any of them cannot run on is passed, said so.
      // In the screen's colour space: display-p3 where the screen shows that gamut (moonglass-174).
      ask: { shaders: CHAIN_SHADERS, colorSpace: 'screen' },
      build(made) {
        device = made;
        lostWhy = '';
        builds += 1;
        chain = effectChain(made, card);
        loser = made.rung === 'webgl2' ? (made.raw.gl.getExtension('WEBGL_lose_context') as typeof loser) : null;
        controls.state.refresh();
        return {
          draw(width, height, drawnTier) {
            draws += 1;
            chain!.run(params(), drawnTier);
            chain!.present(width, height, BACKGROUND[theme()] ?? BACKGROUND.moon!);
          },
          dispose() {
            chain?.dispose();
            chain = null;
          },
        };
      },
      report(made, why) {
        if (!made) {
          device = null;
          lostWhy = why;
        }
        controls.state.refresh();
      },
    },
    (handle) => (invalidate = handle ? handle.invalidate : () => {}),
  );
  controls.state.listen(() => invalidate());

  app.views.add({ id: 'effects', title: 'Effects', glyph: 'viewport', home: 'main', body: { kind: 'surface', mount: surface } });
  app.views.add({ id: 'effect-chain', title: 'Effect chain', glyph: 'line', home: 'drawer', body: { kind: 'immediate', panel: controls } });

  return {
    info: () =>
      device
        ? { rung: device.rung, reason: device.reason, line: document.querySelector('.mg-gpu-badge')?.textContent ?? '', tier: tierFor(device.rung), cannot: device.cannot, lost: lostWhy, builds, draws, colorSpace: device.colorSpace }
        : lostWhy
          ? { rung: 'lost', reason: '', line: '', tier: null, cannot: [], lost: lostWhy, builds, draws }
          : null,
    source() {
      const image = card.getContext('2d')!.getImageData(0, 0, card.width, card.height);
      return { width: image.width, height: image.height, data: Array.from(image.data) };
    },
    async render(asked, at) {
      if (!chain) throw new Error('The Effects view has no device yet: open it first.');
      chain.run(asked, at);
      const read = await chain.read();
      invalidate();
      return { width: read.width, height: read.height, data: Array.from(read.data) };
    },
    lose: () => (loser ? (loser.loseContext(), true) : false),
    restore: () => (loser ? (loser.restoreContext(), true) : false),
    layers: layersHook(),
  };
}
