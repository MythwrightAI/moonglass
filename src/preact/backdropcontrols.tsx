// The backdrop's controls (decision 0179): a small panel over the page that changes the scene, its palette, density,
// speed, wind or hue and the tier it is drawn at, with the line of figures at its foot. It is opened and shut by a key
// that no list says (Alt+Shift+B; another, or none). What is changed shows at once, over what the app says, and is kept
// on this machine; Reset gives the app's own again. The figures are read only while it is open.
//
//   <BackdropControls app={app} turnOn={() => showBackdrop()} />

import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { bubbles } from '../backdrop/bubbles/index.ts';
import { backdropControl } from '../backdrop/control.ts';
import { flowers } from '../backdrop/flowers/index.ts';
import { rain, snow } from '../backdrop/weather/index.ts';
import type { MoonGlass } from '../core/app.ts';
import type { BackdropName, BackdropSet } from '../core/backdropset.ts';
import { BACKDROP_NAMES, figuresSaid, isBackdropName, isChanged, knobsOf, knobValue, optionsLaid, panelPlaced, readBackdropSet, sceneSaid, withChange, withScene, withTier } from '../core/backdropset.ts';
import type { Palette } from '../core/flowers.ts';
import { PALETTES } from '../core/flowers.ts';
import { focusLater } from '../core/keyboard.ts';
import type { Tier } from '../core/tiers.ts';
import { TIERS } from '../core/tiers.ts';
import { tooltip } from '../core/tooltip.ts';
import { Select } from './fields.tsx';
import { typingIn } from './keys.ts';
import { OnBody } from './onbody.tsx';
import { presenceProps, usePresence } from './presence.tsx';
import { useHeard } from './workbench.tsx';

export interface BackdropControlsProps {
  app: MoonGlass;
  /** The keys that open and shut it, as a keymap keeps them; null for none, where the app opens it itself (`start`). */
  keys?: string | null;
  /** Puts on what is off: the app's backdrop where none is drawn, or its motion. Without it, motion is put on by `app.setMotion`. */
  turnOn?: (what: 'backdrop' | 'motion') => void;
  /** Open as it is first drawn. */
  start?: boolean;
  /** The name it is kept by on this machine; null to keep nothing. */
  keep?: string | null;
}

const MAKERS = { bubbles, flowers, snow, rain };
const FIGURES_MS = 500;
const named = (one: string) => one[0]!.toUpperCase() + one.slice(1);

function kept(keep: string | null): BackdropSet {
  try {
    return keep ? readBackdropSet(localStorage.getItem(keep)) : {};
  } catch {
    return {};
  }
}

/** The small panel that changes the backdrop while the app runs, opened by a key no list says. */
export function BackdropControls({ app, keys = 'alt+shift+b', turnOn, start = false, keep = 'moonglass-backdrop' }: BackdropControlsProps) {
  const [open, setOpen] = useState(start);
  useHeard((heard) => backdropControl.listen(heard));
  useLayoutEffect(() => backdropControl.hold(MAKERS, kept(keep)), [keep]);
  useEffect(() => {
    const run = () => !typingIn(document.activeElement) && (setOpen((was) => !was), true);
    const gone = [app.commands.add({ id: 'backdrop.controls', name: "The backdrop's controls", run })];
    if (keys) gone.push(app.keymaps.add({ id: 'moonglass.backdrop', bindings: [{ keys, command: 'backdrop.controls', context: 'anywhere', layer: 'builtin' }] }));
    return () => gone.forEach((one) => one());
  }, [app, keys]);
  const change = (set: BackdropSet) => {
    backdropControl.change(set);
    try {
      if (keep) isChanged(set, null) ? localStorage.setItem(keep, JSON.stringify(set)) : localStorage.removeItem(keep);
    } catch {
      // A machine that keeps nothing still draws what was changed, until the page is left.
    }
  };
  return (
    <OnBody>
      <Panel app={app} open={open} start={start} close={() => setOpen(false)} change={change} turnOn={turnOn} />
    </OnBody>
  );
}

interface PanelProps {
  app: MoonGlass;
  open: boolean;
  start: boolean;
  close: () => void;
  change: (set: BackdropSet) => void;
  turnOn?: BackdropControlsProps['turnOn'];
}

function Panel({ app, open, start, close, change, turnOn }: PanelProps) {
  const shown = usePresence(open, { kind: 'fade', appear: !start });
  const panel = useRef<HTMLElement>(null);
  const before = useRef<HTMLElement | null>(null);
  const quiet = useRef(start);
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  const [, resized] = useState(0);
  const [figures, setFigures] = useState('');
  const [calm, setCalm] = useState(false);
  const drawn = backdropControl.shown;

  useEffect(() => {
    if (!open) return;
    const read = () => {
      const stats = backdropControl.shown?.layer.stats();
      setFigures(stats ? figuresSaid(stats) : '');
      setCalm(Boolean(stats?.calm));
    };
    read();
    const every = setInterval(read, FIGURES_MS);
    return () => clearInterval(every);
  }, [open, drawn, app.motion]);
  // Opened, its first control has the keyboard; shut, what had it before, unless it went elsewhere meanwhile.
  useLayoutEffect(() => {
    if (quiet.current) return void (quiet.current = false);
    const now = document.activeElement;
    if (open) {
      before.current = now instanceof HTMLElement && now !== document.body ? now : null;
      focusLater(() => panel.current?.querySelector<HTMLElement>('.mg-backdrop-rows button, .mg-backdrop-off button') ?? panel.current);
    } else if (before.current?.isConnected && (!now || now === document.body || panel.current?.contains(now))) before.current.focus();
  }, [open]);
  useEffect(() => {
    if (!at) return;
    const heard = () => resized((n) => n + 1);
    window.addEventListener('resize', heard);
    return () => window.removeEventListener('resize', heard);
  }, [at !== null]);
  if (!shown.rendered) return null;

  const size = () => panel.current?.getBoundingClientRect() ?? new DOMRect();
  const place = (x: number, y: number) => setAt(panelPlaced({ x, y }, size(), window.innerWidth, window.innerHeight));
  const carry = (event: PointerEvent) => {
    if (event.button !== 0 || (event.target as Element).closest('button')) return;
    event.preventDefault();
    const head = event.currentTarget as HTMLElement;
    const box = size();
    const [byX, byY] = [event.clientX - box.x, event.clientY - box.y];
    head.setPointerCapture(event.pointerId);
    const move = (to: PointerEvent) => place(to.clientX - byX, to.clientY - byY);
    const end = () => {
      head.removeEventListener('pointermove', move);
      head.removeEventListener('pointerup', end);
      head.removeEventListener('pointercancel', end);
    };
    head.addEventListener('pointermove', move);
    head.addEventListener('pointerup', end);
    head.addEventListener('pointercancel', end);
  };
  const pressed = (event: KeyboardEvent) => {
    const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (way && event.altKey && !event.ctrlKey && !event.metaKey) {
      const box = size();
      const by = event.shiftKey ? 80 : 20;
      place(box.x + way[0]! * by, box.y + way[1]! * by);
    } else if (event.key === 'Escape' && !event.defaultPrevented) close();
    else return;
    event.preventDefault();
    event.stopPropagation();
  };

  const { set } = backdropControl;
  const own = drawn?.scene.name ?? null;
  const scene = own === null ? null : sceneSaid(set, own);
  const here = panel.current && at ? panelPlaced(at, size(), window.innerWidth, window.innerHeight) : at;
  return (
    <section {...presenceProps(shown, 'mg-backdrop-controls')} style={{ ...shown.style, ...(here ? { left: `${here.x}px`, top: `${here.y}px`, right: 'auto', bottom: 'auto' } : {}) }} ref={panel} role="dialog" aria-label="Backdrop" tabIndex={-1} aria-keyshortcuts="Alt+ArrowLeft Alt+ArrowRight Alt+ArrowUp Alt+ArrowDown" onKeyDown={pressed}>
      <header class="mg-backdrop-head" onPointerDown={carry}>
        <h2>Backdrop</h2>
        <button type="button" class="mg-control mg-button ghost mg-backdrop-reset" disabled={!isChanged(set, own)} onClick={() => (change({}), panel.current?.focus())}>
          Reset
        </button>
        <button type="button" class="mg-drawer-close" aria-label="Close the backdrop's controls" {...tooltip('Close', 'Esc')} onClick={close}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </header>
      {drawn && own !== null && scene !== null ? (
        <>
          <Rows set={set} own={own} scene={scene} options={(drawn.scene.options ?? {}) as Record<string, unknown>} change={change} />
          {calm && (
            <div class="mg-backdrop-off" role="status">
              <p>Motion is off, so {scene === 'bubbles' ? 'it is nearly still' : 'nothing falls'}.</p>
              <button type="button" class="mg-control mg-button" onClick={() => (panel.current?.focus(), turnOn ? turnOn('motion') : app.setMotion('on'))}>
                Turn motion on
              </button>
            </div>
          )}
          <p class="mg-backdrop-figures">{figures}</p>
        </>
      ) : (
        <div class="mg-backdrop-off" role="status">
          <p>No backdrop is drawn here.</p>
          {turnOn && (
            <button type="button" class="mg-control mg-button" onClick={() => (panel.current?.focus(), turnOn('backdrop'))}>
              Turn it on
            </button>
          )}
        </div>
      )}
    </section>
  );
}

function Rows({ set, own, scene, options, change }: { set: BackdropSet; own: string; scene: string; options: Record<string, unknown>; change: (set: BackdropSet) => void }) {
  const name = isBackdropName(scene) ? scene : null;
  const laid = name ? optionsLaid(set, name, own, options) : options;
  const scenes = [...(isBackdropName(own) ? [] : [own]), ...BACKDROP_NAMES].map((one) => ({ value: one, label: named(one) }));
  return (
    <div class="mg-backdrop-rows">
      <span>Scene</span>
      <Select label="Scene" id="mg-backdrop-scene" value={scene} options={scenes} onChange={(one) => change(withScene(set, one as BackdropName, own))} />
      {name === 'flowers' && (
        <>
          <span>Palette</span>
          <Select label="Palette" id="mg-backdrop-palette" value={String(knobValue(laid, name, 'palette'))} options={Object.keys(PALETTES).map((one) => ({ value: one, label: named(one) }))} onChange={(one) => change(withChange(set, name, { palette: one as Palette }))} />
        </>
      )}
      {name &&
        knobsOf(name).map((knob) => {
          const value = Number(knobValue(laid, name, knob.id));
          const said = value.toFixed(String(knob.step).split('.')[1]?.length ?? 0);
          return (
            <label key={knob.id} class="mg-slider mg-backdrop-knob" data-knob={knob.id} style={{ '--fill': Math.min(1, Math.max(0, (value - knob.least) / (knob.most - knob.least))) }}>
              <span>{knob.name}</span>
              <input type="range" min={knob.least} max={knob.most} step={knob.step} value={value} onInput={(event) => change(withChange(set, name, { [knob.id]: Number(event.currentTarget.value) }))} />
              <output>{said}</output>
            </label>
          );
        })}
      <span>Tier</span>
      <Select label="Tier" id="mg-backdrop-tier" value={set.tier ?? 'app'} options={[{ value: 'app', label: "The app's" }, ...TIERS.map((one) => ({ value: one as string, label: named(one) }))]} onChange={(one) => change(withTier(set, one === 'app' ? null : (one as Tier)))} />
    </div>
  );
}
