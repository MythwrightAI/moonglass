// A page's simulation played in a frame, and a thing standing while it is made (moonglass-97 and 99, gap 254), as
// Mythwright's Visual draws them: `FramedPlayer` is the host's side of the protocol `bridgeSim` is the page's side of
// (`core/simplayed.ts`): it says hello as the frame loads, hears its state from that frame alone, and draws the kit's
// `TransportBar` and `FullButton` under it, the frame and the bar going into full screen together. `Standing` is the box
// said where a thing is being made or was not: its words in the dim ink inside a dashed edge, solid in the text's ink
// where it failed, an act at its right, the stages it goes through and how long so far by a clock it keeps itself.
//
//   <FramedPlayer word={brandId} id="visual-1" label="The pace of the line" src={wayIn} tallest={480} />
//   <Standing stages={stages} since={startedAt} act={<button … >Stop</button>}>Making the visual…</Standing>
//   <Sketch html={writtenSoFar} plan={plan} />

import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../core/app.ts';
import type { FrameMay } from '../core/framed.ts';
import type { SimDialect } from '../core/simplayed.ts';
import { framedPage, framePolicy } from '../core/framed.ts';
import { hudHeard, type Hud } from '../core/simhud.ts';
import { clocked } from '../core/simclock.ts';
import type { ImmediatePanel } from '../core/immediate.ts';
import { ImmediateView } from './immediate.tsx';
import { playedControls, playedModel, simAskAs, simHeard, simHello, sinceSaid, sketchLines } from '../core/simplayed.ts';
import { FullBox, FullButton, PageFrame, useFullScreen } from './frames.tsx';
import { TransportBar } from './transport.tsx';

/** When a frame that has not answered is said hello to again, after it loaded. */
const HELLO_AGAIN_MS = [250, 1000, 3000];

export interface FramedPlayerProps {
  /** The host's word in its messages (Mythwright's brand id): data the app gives, never written in the kit. */
  word: string;
  /** What the page says it is in its height messages, and its frame's name. */
  id: string;
  label: string;
  /** The page's address (`src`), or its HTML as the app read it (`html`), as `PageFrame` takes them. */
  src?: string;
  html?: string | null;
  tallest: number;
  /** What the page is told as it says it is ready (the reader's colours). */
  told?: unknown;
  /** Where the app registered transport commands, their keys said on the bar's buttons. */
  app?: MoonGlass;
  prefix?: string;
  /** The content policy put ahead of the page's HTML (gap 292): what it may load, a library served beside it; none by default. */
  policy?: string;
  /** What the page may do beyond its scripts, as `PageFrame` takes it. */
  may?: readonly FrameMay[];
}

/**
 * A page's simulation played in a frame, with play, a speed and a place in time under it.
 * @also simulation, playback, animation
 */
export function FramedPlayer(props: FramedPlayerProps) {
  return <Player key={JSON.stringify([props.word, props.src, props.html, props.policy, props.may])} {...props} />;
}

function Player({ word, id, label, src, html, tallest, told, app, prefix, policy, may }: FramedPlayerProps) {
  const frame = useRef<HTMLIFrameElement>(null);
  const full = useFullScreen();
  const page = useMemo(() => html == null ? html : clocked(html, word), [html, word]);
  const [panel, setPanel] = useState<ImmediatePanel | null>(null);
  const controls = useMemo(() => playedControls((name, to) => {
    frame.current?.contentWindow?.postMessage({ [word]: 'sim', do: 'set', name, to }, '*');
  }), [word]);
  const [hud, setHud] = useState<Hud | null>(null);
  const [presses, setPresses] = useState<string[]>([]);
  const [playing, setPlaying] = useState(false);
  const [quiet, setQuiet] = useState(false);
  const [help, setHelp] = useState(false);
  const [settings, setSettings] = useState(false);
  const foot = useRef<HTMLDivElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const over = hud?.on === true;
  const near = () => {
    setQuiet(false);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setQuiet(true), 3000);
  };
  useEffect(() => {
    if (over && playing) near();
    return () => window.clearTimeout(timer.current);
  }, [over, playing, help, settings, full.on]);
  const send = (what: object) => frame.current?.contentWindow?.postMessage({ [word]: 'hud', ...what }, '*');
  const layoutButton = useRef<HTMLButtonElement>(null);
  const toggle = () => {
    // The focused control (for example How to play) may disappear with the overlay.
    layoutButton.current?.focus({ preventScroll: true });
    setHelp(false);
    setSettings(false);
    send({ on: !over });
  };
  useLayoutEffect(() => {
    if (!over) return;
    const size = new ResizeObserver(([entry]) => {
      if (entry) send({ room: entry.target.getBoundingClientRect().height + 12 });
    });
    size.observe(foot.current!);
    return () => size.disconnect();
  }, [over]);
  const own = useRef(false);
  // The tongue the page last spoke (gap 291): asked in it, the older one where a visual made before speaks that.
  const dialect = useRef<SimDialect>('sim');
  const model = useMemo(
    () =>
      playedModel((what, value) => {
        const asked = simAskAs(word, dialect.current, what, model.playing(), value);
        if (asked) frame.current?.contentWindow?.postMessage(asked, '*');
      }),
    [word],
  );
  const [heard, setHeard] = useState(false);
  const answered = useRef(false);
  // Heard from as the frame is put in, before it can load and speak: an effect run after paint came, on a loaded machine,
  // after a page that says its state once as it loads had said it and answered the hello (moonglass-176).
  useLayoutEffect(() => {
    const hear = (event: MessageEvent) => {
      // From this frame's own page alone, in the word or the older tongue.
      if (!frame.current || event.source !== frame.current.contentWindow) return;
      if (event.data?.[word] === 'near') return near();
      const layout = hudHeard(event.data, word);
      if (layout) return setHud(layout);
      const said = simHeard(event.data, word);
      if (!said) return;
      // A bridge may answer later than the injected clock, including after a retry.
      const fallback = event.data.fallbackClock === true;
      if (fallback && own.current) return;
      if (!fallback && !own.current) {
        own.current = true;
        frame.current.contentWindow?.postMessage({ yieldClock: word }, '*');
      }
      setPlaying(said.state.playing);
      const names = new Set<string>();
      if (Array.isArray(event.data.params)) for (const one of event.data.params.slice(0, 24)) {
        if (one?.kind === 'press' && typeof one.name === 'string' && one.name.trim() && one.name.length <= 60) names.add(one.name);
      }
      setPresses(old => old.length === names.size && old.every(name => names.has(name)) ? old : [...names]);
      setPanel(controls(event.data));
      dialect.current = said.dialect;
      model.heard(said.state);
      answered.current = !fallback;
      setHeard(event.data.moves !== false);
    };
    window.addEventListener('message', hear);
    return () => window.removeEventListener('message', hear);
  }, [word, model, controls]);
  // Hello as the frame loads, and again a little later where nothing has answered yet, three times at most, so that one
  // lost to a page still setting itself up is not the last word.
  const asking = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => asking.current.forEach(clearTimeout), []);
  const hello = () => {
    asking.current.forEach(clearTimeout);
    // A page loaded anew has said nothing yet.
    answered.current = false;
    const say = () => !answered.current && frame.current?.contentWindow?.postMessage(simHello(word), '*');
    say();
    asking.current = HELLO_AGAIN_MS.map((ms) => setTimeout(say, ms));
  };
  const fit = over || hud?.laid || (!hud && html != null);
  const key = (e: KeyboardEvent) => {
    if (over) near();
    if (hud?.laid && !e.defaultPrevented && (e.key === 'h' || e.key === 'F8') && !e.shiftKey && !e.repeat && !e.altKey && !e.ctrlKey && !e.metaKey &&
        !(e.target as HTMLElement).closest('input,textarea,select,[contenteditable]')) toggle();
  };
  return (
    <div class="mg-framed-player" data-played={heard ? '' : undefined} data-over={over ? '' : undefined}
      data-page={hud && !over ? '' : undefined} data-quiet={over && playing && quiet && !help && !settings ? '' : undefined}
      onPointerMove={over ? near : undefined} onKeyDown={key}>
      <FullBox full={full} class="mg-framed-player-box">
        <div class="mg-played-stage" style={!full.on && fit ? { height: `${tallest}px` } : undefined}>
          <PageFrame id={id} label={label} src={src} html={page} tallest={tallest} fill={full.on || fit} told={told} policy={policy} may={may} frameRef={frame} onLoad={hello} />
          {panel && (!over || settings) && <ImmediateView panel={panel} />}
          {over && help && <div class="mg-played-help">{hud.about}</div>}
        </div>
        <div class="mg-framed-player-foot" ref={foot}>
          {heard && <TransportBar model={model} app={app} prefix={prefix} label={`${label}: playback`} />}
          {presses.map(name => <button type="button" class="mg-button" key={name}
            onClick={() => frame.current?.contentWindow?.postMessage({ [word]: 'sim', do: 'press', name }, '*')}>{name}</button>)}
          {over && hud.buttons.map(({ name, off }, press) =>
            <button type="button" class="mg-button" disabled={off} onClick={() => send({ press })}>{name}</button>)}
          {over && panel && <button type="button" class="mg-button" aria-expanded={settings} onClick={() => { setSettings(!settings); setHelp(false); }}>Controls</button>}
          {over && hud.about && <button type="button" class="mg-button" aria-expanded={help} onClick={() => { setHelp(!help); setSettings(false); }}>How to play</button>}
          {hud?.laid && <button ref={layoutButton} type="button" class="mg-button" aria-keyshortcuts="h F8" onClick={toggle}>{over ? 'Original page' : 'Fill frame'} (H / F8)</button>}
          {full.on ? <button type="button" class="mg-button link" onClick={full.leave}>Exit full screen</button> : <FullButton full={full} />}
        </div>
      </FullBox>
    </div>
  );
}

/** A stage a thing goes through as it is made: done, the one now, or still to come. */
export interface StandingStage {
  id: string;
  label: string;
  state: 'done' | 'now' | 'later';
}

export interface StandingProps {
  /** What is said: being made, or why it was not. */
  children: ComponentChildren;
  /** `failed`: it was not made, said in the text's ink inside a solid edge. */
  tone?: 'making' | 'failed';
  /** The act at its right (Stop, Try again), the app's. */
  act?: ComponentChildren;
  stages?: readonly StandingStage[];
  /** When it began (ms since the epoch): how long so far is said, by a clock the part keeps. */
  since?: number;
}

/** How long since `since`, said again each second while it stands. */
function useSince(since: number | undefined): number | null {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (since === undefined) return;
    let timer: ReturnType<typeof setTimeout>;
    // On the second, so the figure moves as a clock's does and the part is drawn once a second, no more.
    const tick = () => {
      setNow(Date.now());
      timer = setTimeout(tick, 1000 - ((Date.now() - since) % 1000));
    };
    timer = setTimeout(tick, 1000 - ((Date.now() - since) % 1000));
    return () => clearTimeout(timer);
  }, [since]);
  return since === undefined ? null : Math.max(0, now - since);
}

/**
 * What stands where a thing is being made or could not be: its stages, how long so far, and an act.
 * @also empty state, empty panel's words, nothing here yet, warning, loading, spinner, placeholder, failed, trouble, error
 */
export function Standing({ children, tone = 'making', act, stages, since }: StandingProps) {
  const took = useSince(since);
  return (
    <div class="mg-standing" data-tone={tone} role="status">
      <div class="mg-standing-words">
        <p class="mg-standing-said">
          {children}
          {took !== null && <span class="mg-standing-since"> · {sinceSaid(took)}</span>}
        </p>
        {stages && stages.length > 0 && (
          <ol class="mg-standing-stages" aria-label="Stages">
            {stages.map((one) => (
              <li key={one.id} data-state={one.state} aria-current={one.state === 'now' ? 'step' : undefined}>
                <span class="mg-standing-mark" aria-hidden="true">
                  {one.state === 'done' ? '✓' : one.state === 'now' ? '●' : '○'}
                </span>
                {one.label}
              </li>
            ))}
          </ol>
        )}
      </div>
      {act && <span class="mg-standing-act">{act}</span>}
    </div>
  );
}

export interface SketchProps {
  /** What has been written of the page so far, as the app read it: drawn with no script where something of it shows. */
  html?: string | null;
  /** Its plan as its maker said it: its sentences a line each, where nothing of the page shows yet. */
  plan?: string | null;
  label?: string;
}

/**
 * What stands in for a visual while it is being written: as much as there is, or its plan as boxes. A sketch of a
 * visual while it is written (gap 295), as Mythwright's: what is written so far drawn in a frame that runs no
 * script and loads nothing, or the plan's sentences as a skeleton of boxes, inside a dashed edge 4 by 3. The app
 * puts the visual in its place once it is made.
 */
export function Sketch({ html, plan, label = 'A sketch of the visual as it is written' }: SketchProps) {
  const written = (html ?? '').trim();
  return (
    <div class="mg-sketch" data-sketch={written ? 'page' : 'plan'}>
      {written ? (
        <iframe class="mg-sketch-frame" title={label} sandbox="" srcdoc={framedPage(written, framePolicy())} />
      ) : (
        <ul class="mg-sketch-skeleton" aria-label={label}>
          {sketchLines(plan).map((line, nth) => (
            <li key={nth}>{line}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
