// The bubbles demo (decision 0010): the backdrop layer with the bubbles scene behind a front screen whose field is a
// pane of glass, as an app's first screen would have it, and a small panel to change the density, the speed, the hue
// and the tier. The address sets any of them to start (`?density=0.6&speed=1.5&hue=40&tier=reduced`), with `?gpu=` for
// the rung, `?clear=0` to let bubbles pass behind the field at full strength, `?fps=` for the most frames a second, `?restafter=` for the milliseconds
// without the keyboard before it rests, and `?measure=1` to measure the device's time a frame (for the check).

import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { BackdropHandle } from '../../src/backdrop/layer.ts';
import { bubbles } from '../../src/backdrop/bubbles/index.ts';
import type { Rect } from '../../src/backdrop/bubbles/index.ts';
import type { Tier } from '../../src/core/tiers.ts';
import { applyTier, TIERS } from '../../src/core/tiers.ts';
import { Backdrop, Composer } from '../../src/preact/index.ts';

const address = new URLSearchParams(location.search);
const number = (key: string, fallback: number) => {
  const said = Number(address.get(key));
  return address.has(key) && Number.isFinite(said) ? said : fallback;
};
const calmQuery = matchMedia('(prefers-reduced-motion: reduce)');
let tier: Tier = (TIERS as readonly string[]).includes(address.get('tier') ?? '') ? (address.get('tier') as Tier) : 'full';
const retier = () => applyTier(document.documentElement, tier, calmQuery.matches);
calmQuery.addEventListener('change', retier);
retier();

/** The field's place, which bubbles behind it fade in front of: read by the scene about once a second. */
const keepClear = (): Rect[] => {
  if (address.get('clear') === '0') return [];
  const row = document.querySelector('.glass .mg-composer-row')?.getBoundingClientRect();
  return row ? [{ x: row.x, y: row.y, width: row.width, height: row.height }] : [];
};

let layer: BackdropHandle | null = null;

function Knobs(props: { density: number; speed: number; hue: number; set: (key: 'density' | 'speed' | 'hue', value: number) => void }) {
  const [shownTier, setTier] = useState(tier);
  const [info, setInfo] = useState('opening…');
  useEffect(() => {
    // The panel's line is read twice a second, apart from the frames.
    const every = setInterval(() => {
      setTier(tier); // set from outside too (the check's `tier`)
      const stats = layer?.stats();
      if (!stats) return;
      const scene = stats.sceneStats;
      setInfo(`${stats.rung} · ${stats.tier}${stats.calm ? ' · calm' : ''} · ${stats.state} · ${stats.rate} fps · ${stats.cpuMs.toFixed(2)} ms · ${scene ? scene.bubbles : 0} bubbles`);
    }, 500);
    return () => clearInterval(every);
  }, []);
  const slider = (key: 'density' | 'speed' | 'hue', low: number, high: number, step: number) => (
    <>
      <label for={key}>{key}</label>
      <input id={key} type="range" min={low} max={high} step={step} value={props[key]} onInput={(event) => props.set(key, Number((event.target as HTMLInputElement).value))} />
      <output>{props[key]}</output>
    </>
  );
  return (
    <div class="knobs" aria-label="Bubbles">
      {slider('density', 0, 3, 0.1)}
      {slider('speed', 0, 3, 0.1)}
      {slider('hue', 0, 360, 5)}
      <label for="tier">tier</label>
      <select
        id="tier"
        value={shownTier}
        onChange={(event) => {
          tier = (event.target as HTMLSelectElement).value as Tier;
          setTier(tier);
          retier();
        }}
      >
        {TIERS.map((one) => (
          <option value={one}>{one}</option>
        ))}
      </select>
      <div class="info" data-info>
        {info}
      </div>
    </div>
  );
}

function Page() {
  const [knobs, setKnobs] = useState({ density: number('density', 1), speed: number('speed', 1), hue: number('hue', 0) });
  return (
    <>
      <Backdrop
        scene={bubbles({ ...knobs, keepClear, seed: number('seed', 7) })}
        fps={number('fps', 30)}
        restAfterBlur={number('restafter', 15_000)}
        measure={address.get('measure') === '1'}
        handle={(made) => (layer = made)}
      />
      <main class="front">
        <h1>What shall we make?</h1>
        <div class="glass">
          <Composer placeholder="Describe it" label="Describe it" onSend={() => {}} />
        </div>
      </main>
      <Knobs {...knobs} set={(key, value) => setKnobs((was) => ({ ...was, [key]: value }))} />
    </>
  );
}

// For the browser check: the layer, and the tier set from outside.
(window as unknown as { moonglassBubbles: unknown }).moonglassBubbles = {
  stats: () => layer?.stats() ?? null,
  probe: () => layer?.probe() ?? null,
  tier: (next: Tier) => {
    tier = next;
    retier();
  },
};
render(<Page />, document.getElementById('root')!);
