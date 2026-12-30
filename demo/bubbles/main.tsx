// The backdrop demo (decisions 0010, 0015, 0167): the backdrop layer with the bubbles scene, or the flowers
// (`?scene=flowers`, or /flowers/), the snow (`?scene=snow`), the rain (`?scene=rain`) or empty space (`?scene=space`,
// with `?quiet=` and `?onlight=faint`; what is sent there is said in the page, behind which the view rushes forward and
// turns quiet: decision 0233), behind a front screen whose field is a pane of glass, as an app's first screen would have it, and the
// kit's own controls of a backdrop open over it (`BackdropControls`, decision 0179; Alt+Shift+B). The address sets
// the scene and what it is drawn with to start (`?density=0.6&speed=1.5&hue=40&palette=autumn&wind=0.1&tier=reduced`), with `?gpu=` for the
// rung, `?ground=` for the colour the snow or the rain falls over, `?clear=0` to let them cross the content, `?fps=` for the most frames a second, `?passevery=` for the mean
// seconds between passers, `?restafter=` for the milliseconds without the keyboard before it rests, and `?measure=1`
// to measure the device's time a frame (for the check). Ctrl+, opens Settings, whose Background (bubbles, flowers, snow, rain or
// none) and Calm motion take the layer down and put it up again from inside a dialog, as an app's settings do.
// `moonglassBubbles.tokens.apply({ 'backdrop-density': 2 })` lays the layout tokens over the scene (decision 0052), and
// `{ backdrop: 'flowers', 'front-line': '…' }` changes the scene and the front screen's words (decision 0057).

import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { BackdropHandle } from '../../src/backdrop/layer.ts';
import { bubbles } from '../../src/backdrop/bubbles/index.ts';
import { flowers } from '../../src/backdrop/flowers/index.ts';
import { rain, snow } from '../../src/backdrop/weather/index.ts';
import { space } from '../../src/backdrop/weather/space.ts';
import type { Palette } from '../../src/core/flowers.ts';
import { PALETTES } from '../../src/core/flowers.ts';
import { MoonGlass } from '../../src/core/app.ts';
import { dock, group } from '../../src/core/dock.ts';
import type { Rect } from '../../src/backdrop/bubbles/index.ts';
import { rectsOf, watchClear } from '../../src/backdrop/clear.ts';
import type { Tier } from '../../src/core/tiers.ts';
import { applyTier, TIERS } from '../../src/core/tiers.ts';
import { Tokens } from '../../src/core/tokens.ts';
import { Backdrop, BackdropControls, Composer, Dialog, hearKeys, Tips } from '../../src/preact/index.ts';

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

/**
 * The page's content, which the bubbles flow round and never cross: the question, its choices, the field and the
 * backdrop's controls. Read by the scene about once a second, and at once when one changes size (`watchClear`).
 */
const content = () => (address.get('clear') === '0' ? [] : document.querySelectorAll('.front h1, .front .choices, .front .said p, .glass .mg-composer-row, .mg-backdrop-controls, .demo-slide'));

/**
 * A panel sliding in (as an app's next question does, over `ms`), its box told to the layer every frame of the slide,
 * as a crossfade's many reports would: for the check that a bubble beside it does not jitter.
 */
function slidePanel(box: { x: number; y: number; width: number; height: number }, from: number, ms: number): void {
  document.querySelector('.demo-slide')?.remove();
  const panel = document.createElement('div');
  panel.className = 'demo-slide';
  Object.assign(panel.style, { left: `${box.x}px`, top: `${box.y}px`, width: `${box.width}px`, height: `${box.height}px`, transform: `translateX(${from}px)`, transition: `transform ${ms}ms cubic-bezier(0.2, 0.8, 0.2, 1)` });
  document.body.append(panel);
  requestAnimationFrame(() => requestAnimationFrame(() => (panel.style.transform = 'translateX(0px)')));
  const until = performance.now() + ms + 100;
  const tell = () => {
    layer?.clearChanged();
    if (performance.now() < until) requestAnimationFrame(tell);
  };
  requestAnimationFrame(tell);
}

/**
 * An answer as ArgoFab's interview gives one, for the check that a bubble beside the next question does not jitter:
 * the bubbles hold for `hold` ms (holdClear) while the question comes in; the question's box appears `at` ms in, beside
 * bubble `id` with `room` pixels between its disc and the room it keeps (negative: just inside), on `side`, its size
 * watched with a settle of 120 ms; and as the hold ends the page is busy for `stall` ms (the question mounting), so the
 * read comes in one long frame.
 */
function answerPanel(ask: { id: number; room: number; side: 'above' | 'below' | 'left' | 'right'; hold: number; at: number; stall: number; stallAt?: number }): void {
  document.querySelector('.demo-slide')?.remove();
  layer?.holdClear(ask.hold);
  setTimeout(() => {
    const one = (layer?.probe() as { bubbles: { id: number; x: number; y: number; radius: number }[] } | null)?.bubbles.find((b) => b.id === ask.id);
    if (!one) return;
    // The room a bubble keeps: the margin (18) and its outline's reach (1.08 of its radius).
    const d = 18 + one.radius * 1.08 + ask.room;
    const [w, h] = [420, 140];
    const box =
      ask.side === 'above' ? { x: one.x - w / 2, y: one.y - d - h } : ask.side === 'below' ? { x: one.x - w / 2, y: one.y + d } : ask.side === 'left' ? { x: one.x - d - w, y: one.y - h / 2 } : { x: one.x + d, y: one.y - h / 2 };
    const panel = document.createElement('div');
    panel.className = 'demo-slide';
    Object.assign(panel.style, { left: `${box.x}px`, top: `${box.y}px`, width: `${w}px`, height: `${h}px`, borderRadius: '0', border: '0' });
    document.body.append(panel);
    if (layer) watchClear(layer, () => [panel], { settle: 120 });
  }, ask.at);
  setTimeout(
    () =>
      requestAnimationFrame(() => {
        const until = performance.now() + ask.stall;
        while (performance.now() < until);
      }),
    ask.stallAt ?? ask.hold,
  );
}

/**
 * The field's box (or another of the content's) read a fraction of a pixel off each second, as a page's are (fonts, a focus shadow, a field fitting
 * its words), for the check that nothing resting against it is nudged: ±0.4 px on each edge, the layer told.
 */
function jitterClear(on: boolean, selector = '.glass .mg-composer-row'): void {
  clearInterval(jittering);
  jittered?.style.removeProperty('transform');
  const row = document.querySelector<HTMLElement>(selector);
  jittered = row;
  if (!row) return;
  if (!on) return;
  let n = 0;
  jittering = setInterval(() => {
    n += 1;
    const off = (k: number) => (((Math.sin(n * 12.9898 + k * 78.233) * 43758.5453) % 1) * 0.4).toFixed(3);
    row.style.transform = `translate(${off(1)}px, ${off(2)}px)`;
    layer?.clearChanged();
  }, 1000);
}
let jittering: ReturnType<typeof setInterval> | undefined;
let jittered: HTMLElement | null = null;
const keepClear = (): Rect[] => rectsOf(content());

let layer: BackdropHandle | null = null;
/**
 * The page's layout tokens (decision 0052): the backdrop's density, speed and pops applied over the scene while it runs;
 * and words (decision 0057): the front screen's line, the examples its field offers, and which backdrop is drawn.
 */
const tokens = new Tokens();
/** The app, for its one frame loop (the layer is taken down and put up again on it) and its keys. */
const app = new MoonGlass(dock(group('main', [])));
hearKeys(app);
let watching: ReturnType<typeof watchClear> | null = null;

const SCENES = ['bubbles', 'flowers', 'snow', 'rain', 'space', 'none'] as const;
type SceneName = (typeof SCENES)[number];
/** The scene: `?scene=`, or flowers at /flowers/, else bubbles. */
const asked = address.get('scene') ?? '';
const firstScene: SceneName = (SCENES as readonly string[]).includes(asked) ? (asked as SceneName) : location.pathname.includes('/flowers') ? 'flowers' : 'bubbles';
tokens.define({ id: 'front-line', kind: 'text', says: "The front screen's line", init: 'What shall we make?', most: 80 });
tokens.define({ id: 'front-examples', kind: 'list', says: "What the front screen's field offers, the first as its hint", init: ['Describe it'], least: 1, most: 40, longest: 80 });
tokens.define({ id: 'backdrop', kind: 'choice', says: 'What is drawn behind the front screen', init: firstScene, choices: [...SCENES] });
/** The scene chosen from outside too, as the app's own setting would (the checks'). */
let choose: (scene: SceneName) => void = () => {};

function Page() {
  const [chosen, setChosen] = useState<SceneName>(firstScene);
  choose = setChosen;
  const asked = (address.get('palette') ?? 'cherry') as Palette;
  const palette = asked in PALETTES ? asked : 'cherry';
  const [density, speed] = [number('density', 1), number('speed', 1)];
  const wind = address.has('wind') ? number('wind', 0) : undefined;
  const ground = address.get('ground') ?? undefined;
  const seed = number('seed', 7);
  // What has been sent over empty space, said in the page as a conversation is.
  const [said, setSaid] = useState<string[]>([]);
  const send = (words: string) => {
    if (chosen !== 'space') return;
    if (!said.length) layer?.rush();
    setSaid([...said, words]);
  };
  useEffect(() => layer?.clearChanged(), [said]);
  const scene =
    chosen === 'flowers'
      ? flowers({ palette, density, speed, wind, keepClear, seed })
      : chosen === 'snow'
        ? snow({ density, speed, wind, keepClear, seed, ground })
        : chosen === 'rain'
          ? rain({ density, speed, wind, keepClear, seed, ground })
          : chosen === 'space'
            ? space({ density, speed, keepClear, seed, ground, quiet: said.length ? 1 : number('quiet', 0), onLight: address.get('onlight') === 'faint' ? 'faint' : 'none' })
            : bubbles({ density, speed, hue: number('hue', 0), keepClear, seed, passEvery: number('passevery', 75) });
  const [settings, setSettings] = useState(false);
  const [calm, setCalm] = useState(false);
  // The words and the backdrop the tokens say, taken as they are applied; a backdrop chosen in Settings after stays.
  const [, heard] = useState(0);
  useEffect(
    () =>
      tokens.listen((changed) => {
        heard((n) => n + 1);
        if (changed.includes('backdrop')) setChosen(tokens.choice('backdrop') as SceneName);
      }),
    [],
  );
  useEffect(() => {
    const keys = (event: KeyboardEvent) => {
      if (event.key !== ',' || !(event.ctrlKey || event.metaKey)) return;
      event.preventDefault();
      setSettings((was) => !was);
    };
    window.addEventListener('keydown', keys);
    return () => window.removeEventListener('keydown', keys);
  }, []);
  useEffect(() => {
    if (calm) document.documentElement.dataset.motion = 'calm';
    else retier();
  }, [calm]);
  return (
    <>
      <Dialog open={settings} onClose={() => setSettings(false)} label="Settings" size="small">
        <div class="settings-rows">
          <label for="background">Background</label>
          <select id="background" data-autofocus value={chosen} onChange={(event) => setChosen((event.target as HTMLSelectElement).value as SceneName)}>
            {SCENES.map((one) => (
              <option value={one}>{one}</option>
            ))}
          </select>
          <label for="calm">Calm motion</label>
          <input id="calm" type="checkbox" checked={calm} onChange={(event) => setCalm((event.target as HTMLInputElement).checked)} />
        </div>
      </Dialog>
      {chosen !== 'none' && <Backdrop
        scene={scene}
        frames={app.frames}
        fps={number('fps', 30)}
        restAfterBlur={number('restafter', 15_000)}
        measure={address.get('measure') === '1'}
        tokens={tokens}
        handle={(made) => {
          layer = made;
          watching?.stop();
          watching = made ? watchClear(made, content) : null;
        }}
      />}
      <main class="front">
        <h1>{tokens.text('front-line')}</h1>
        <div class="choices" role="group" aria-label="Start from">
          {['A game', 'A tool for data', 'A drawing app', 'Something else'].map((one) => (
            <button type="button" class="choice">
              {one}
            </button>
          ))}
        </div>
        {chosen === 'space' && said.length > 0 && (
          <div class="said" role="log" aria-label="Said">
            {said.map((words) => (
              <p>{words}</p>
            ))}
          </div>
        )}
        <div class="glass">
          <Composer look="glass" placeholder={tokens.lines('front-examples')[0]} label="Describe it" onSend={(sent) => send(sent.text)} />
          <Tips />
        </div>
      </main>
      <BackdropControls app={app} start keep={null} turnOn={(what) => (what === 'backdrop' ? setChosen(firstScene === 'none' ? 'bubbles' : firstScene) : (setCalm(false), app.setMotion('on')))} />
    </>
  );
}

// For the browser check: the layer, and the tier set from outside.
(window as unknown as { moonglassBubbles: unknown }).moonglassBubbles = {
  stats: () => layer?.stats() ?? null,
  probe: () => layer?.probe() ?? null,
  inspected: () => layer?.inspected() ?? null,
  rush: () => layer?.rush(),
  slidePanel,
  answerPanel,
  jitterClear,
  tokens,
  scene: (next: SceneName) => choose(next),
  tier: (next: Tier) => {
    tier = next;
    retier();
  },
};
render(<Page />, document.getElementById('root')!);
