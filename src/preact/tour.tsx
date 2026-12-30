// A guided tour played over a page (moonglass-122, decision 0165; what a tour is and its protocol in `core/tour.ts`).
// `TourPlayer` lights a step's target with the rest dimmed, glides a pointer to it and presses, and says the step's words
// in a card beside it with its count, Back, Next and Leave, keyed → or Enter or Space, ← and Esc. It waits at each step for
// Next (decision 0178); ticked, the card's Autoplay box has it go on by itself once its words have had time to be read, a
// thin line saying how long is left, but where a step holds. Drawn over the page, never inside it: over a
// frame of no origin (`framedTourPage`), whose page answers by messages, or over the page it is in (`ownTourPage`). At
// full the pointer glides and the light moves; at reduced and flat, or with calm motion, each is where it goes at once.
//
//   const frame = useRef<HTMLIFrameElement>(null);
//   const [page, setPage] = useState<TourPage | null>(null);
//   const start = async () => setPage(await framedTourPage(frame.current!, word));   // a refusal is thrown, a sentence
//   {page && <TourPlayer tour={tour} page={page} over={frame} onEnd={(end) => setPage(null)} />}

import type { RefObject } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../core/app.ts';
import { motionFrom } from '../core/presence.ts';
import type { Tour, TourBox, TourState, TourStep, TourTarget } from '../core/tour.ts';
import { cardBeside, goesOn, onHost, sameBoxes, TOUR_HELLO_MS, TOUR_SETTLE_MS, tourAct, tourAuto, tourBack, tourBegun, tourCount, tourFind, tourHeard, tourHello, tourLeave, tourLights, tourNext, tourShows } from '../core/tour.ts';
import { bridgeTour } from '../core/tourbridge.ts';
import { OnBody } from './onbody.tsx';

/** How a tour reaches the page it is played over. */
export interface TourPage {
  /**
   * Where a target stands in the page's window, or `null` where it is not found. With `opening`, the page first opens
   * what hides it (decision 0229); without it, it only looks.
   */
  find(target: TourTarget, opening?: TourOpening): Promise<TourBox | null>;
  /** The step done in the page: `null`, or what went wrong, in a sentence. */
  act(step: TourStep): Promise<string | null>;
  /** Where the page's window stands on the host's screen. */
  origin(): { x: number; y: number };
  dispose(): void;
}

/** A find that opens: the panel the step names, if it does, and who is told its title where the target is not found. */
export interface TourOpening {
  within?: string;
  missed?: (panel: string) => void;
}

/** How long the pointer glides and the light moves, at full. */
export const TOUR_GLIDE_MS = 520;
const ANSWER_MS = 12000;

/** A page reached by messages to `target`, heard from `source`, its window standing at `origin`. */
function messaged(target: Window, word: string, origin: () => { x: number; y: number }, stop: () => void): TourPage {
  let asked = 0;
  type Said = { box?: TourBox | null; panel?: string; done?: true; problem?: string } | null;
  const waiting = new Map<number, (said: Said) => void>();
  const hear = (event: MessageEvent) => {
    if (event.source !== target) return;
    const said = tourHeard(event.data, word);
    if (!said || !('ask' in said)) return;
    waiting.get(said.ask)?.(said);
    waiting.delete(said.ask);
  };
  window.addEventListener('message', hear);
  const ask = (message: (n: number) => Record<string, unknown>) =>
    new Promise<Said>((done) => {
      asked += 1;
      const n = asked;
      const late = setTimeout(() => {
        waiting.delete(n);
        done(null);
      }, ANSWER_MS);
      waiting.set(n, (said) => {
        clearTimeout(late);
        done(said);
      });
      target.postMessage(message(n), '*');
    });
  return {
    find: async (wanted, opening) => {
      const said = await ask((n) => tourFind(word, n, wanted, opening));
      if (said?.panel) opening?.missed?.(said.panel);
      return said?.box ?? null;
    },
    act: async (step) => {
      const said = await ask((n) => tourAct(word, n, step));
      if (!said) return 'The page did not answer in time.';
      return said.problem ?? null;
    },
    origin,
    dispose: () => {
      window.removeEventListener('message', hear);
      waiting.clear();
      stop();
    },
  };
}

/** Says hello to `target` and waits for it to say it is ready; false where it does not within `ms`. */
function hello(target: Window, word: string, ms: number): Promise<boolean> {
  return new Promise((done) => {
    const hear = (event: MessageEvent) => {
      if (event.source !== target) return;
      const said = tourHeard(event.data, word);
      if (!said || !('ready' in said)) return;
      finish(true);
    };
    const finish = (ready: boolean) => {
      clearTimeout(late);
      window.removeEventListener('message', hear);
      done(ready);
    };
    const late = setTimeout(() => finish(false), ms);
    window.addEventListener('message', hear);
    target.postMessage(tourHello(word), '*');
  });
}

/**
 * The page in `frame`, a frame of no origin whose page bridges the tour in `word` (`bridgeTour`, or `tourScript` written
 * in). A page with no answer to the hello within `ms` is refused: thrown as a sentence.
 */
export async function framedTourPage(frame: HTMLIFrameElement, word: string, ms = TOUR_HELLO_MS): Promise<TourPage> {
  const target = frame.contentWindow;
  if (!target) throw new Error('The frame has no page in it yet, so there is nothing to play a tour over.');
  if (!(await hello(target, word, ms))) throw new Error(`The page in the frame did not answer the tour's hello within ${Math.round(ms / 100) / 10} s: it has no tour's side (bridgeTour, or tourScript written in), so no tour can be played over it.`);
  return messaged(
    target,
    word,
    () => {
      const box = frame.getBoundingClientRect();
      return { x: box.left + frame.clientLeft, y: box.top + frame.clientTop };
    },
    () => {},
  );
}

/** The page the player is in, its own side bridged here, in `word`; `app` has its panels opened for a step. */
export async function ownTourPage(word: string, app?: MoonGlass): Promise<TourPage> {
  const stop = bridgeTour(word, app);
  if (!(await hello(window, word, TOUR_HELLO_MS))) {
    stop();
    throw new Error('This page did not answer its own tour.');
  }
  return messaged(window, word, () => ({ x: 0, y: 0 }), stop);
}

export interface TourPlayerProps {
  tour: Tour;
  page: TourPage;
  /** The element the page is drawn in (its frame): the tour is drawn over it alone. The whole window where none. */
  over?: RefObject<HTMLElement | null>;
  /** Told once, as the tour ends: done past its last step, or left, and at which step (from 0). */
  onEnd: (end: { how: 'done' | 'left'; step: number }) => void;
  /** Told each step as it is shown, for the app's own tools and the checks. */
  onStep?: (step: number) => void;
  label?: string;
  /** Autoplay on from the start: what the person chose last, where the app keeps it. Off where none is said. */
  autoplay?: boolean;
  /** Told Autoplay turned on or off, for the app to keep. */
  onAutoplay?: (on: boolean) => void;
}

const glides = () => {
  const root = document.documentElement;
  const motion = motionFrom(root.dataset as { tier?: string; motion?: string; motionChoice?: string }, matchMedia('(prefers-reduced-motion: reduce)').matches);
  return motion.tier === 'full' && !motion.calm;
};

const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
/** Resolves after `count` frames drawn. */
const frames = (count: number) => new Promise<void>((done) => {
  const next = (left: number) => (left <= 0 ? done() : requestAnimationFrame(() => next(left - 1)));
  next(count);
});

/** The room with each lit box left out of it, for the dim over the rest where several are lit. */
const aroundLit = (lit: readonly TourBox[], room: { width: number; height: number }) =>
  `path(evenodd, "M0 0H${room.width}V${room.height}H0Z${lit.map((one) => `M${one.x - 4} ${one.y - 4}h${one.width + 8}v${one.height + 8}h${-(one.width + 8)}Z`).join('')}")`;

/**
 * A guided tour over a page: each step lights what it speaks of, with a card beside it, waiting for Next.
 * @also onboarding, walkthrough, tutorial, help, newcomer, new member, first time, step by step, show round the app
 * @not a tour over the app; a page of help to read is `Prose`.
 */
export function TourPlayer({ tour, page, over, onEnd, onStep, label = 'A guided tour', autoplay = false, onAutoplay }: TourPlayerProps) {
  const [state, setState] = useState<TourState>(() => tourBegun(autoplay));
  // Read, or used: while the pointer is on the card, or the keyboard on something in it, Autoplay waits.
  const [pointed, setPointed] = useState(false);
  const [within, setWithin] = useState(false);
  const [lit, setLit] = useState<TourBox[]>([]);
  // Where the person moved the card by hand, at this step: the next stands where it should again.
  const [moved, setMoved] = useState<{ x: number; y: number; width: number; height: number; step: number } | null>(null);
  const [pointer, setPointer] = useState<{ x: number; y: number; pressing: boolean } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [shown, setShown] = useState(-1);
  // The step whose doing is over, the keyboard back on the card: what a check waits for before it presses a key.
  const [settled, setSettled] = useState(-1);
  const [room, setRoom] = useState(() => ({ x: 0, y: 0, width: window.innerWidth, height: window.innerHeight }));
  const roomNow = useRef(room);
  roomNow.current = room;
  const card = useRef<HTMLDivElement>(null);
  const done = useRef(new Set<number>());
  const ended = useRef(false);
  const step = tour.steps[state.at]!;

  // The room the tour is drawn over: the frame's box, or the window.
  useLayoutEffect(() => {
    const measure = () => {
      const box = over?.current?.getBoundingClientRect();
      const now = box ? { x: box.left, y: box.top, width: box.width, height: box.height } : { x: 0, y: 0, width: window.innerWidth, height: window.innerHeight };
      roomNow.current = now;
      setRoom(now);
    };
    measure();
    const watch = new ResizeObserver(measure);
    if (over?.current) watch.observe(over.current);
    window.addEventListener('resize', measure);
    return () => {
      watch.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [over]);

  // The keyboard to the card as the tour begins, so its keys are heard here and not in the page under it; and back to
  // it after a step done in the page, where what the step pressed took it into the page's frame.
  const keepKeys = () => {
    const frame = over?.current;
    if (!frame || document.activeElement === frame) card.current?.focus({ preventScroll: true });
  };
  useEffect(() => card.current?.focus({ preventScroll: true }), []);

  // Each step: its target found and lit, the pointer glided there, what it does done once, then on at the pace.
  useEffect(() => {
    if (state.ended) return;
    let gone = false;
    // Whether the page is waiting for a state of this step's.
    let pending = false;
    const run = async () => {
      setProblem(null);
      const origin = page.origin();
      const local = (box: TourBox) => {
        const at = onHost(box, origin);
        return { x: at.x - roomNow.current.x, y: at.y - roomNow.current.y, width: at.width, height: at.height };
      };
      // The panel the step names, by its title, once the page says it did not find the target there.
      let panel = '';
      const opening = { ...(step.within ? { within: step.within } : {}), missed: (title: string) => (panel = ` It is said to be in the panel “${title}”.`) };
      // A find that opens what hides its target. A panel opened takes the keyboard in the page: the card has it back.
      const open = async (target: TourTarget) => {
        const keeping = setInterval(keepKeys, 80);
        // Trying panels takes a while: the last step's light goes meanwhile.
        const slow = setTimeout(() => !gone && setLit([]), 400);
        try {
          return await page.find(target, opening);
        } finally {
          clearInterval(keeping);
          clearTimeout(slow);
          if (!gone) keepKeys();
        }
      };
      const found = step.target !== undefined ? await open(step.target) : null;
      if (gone) return;
      const lights = async () => {
        const boxes: TourBox[] = [];
        for (const one of tourLights(step)) {
          const at = await page.find(one);
          if (at) boxes.push(local(at));
        }
        return boxes;
      };
      // What it speaks of, where any of it is there already; else what it points at, until the step is done.
      const already = step.light !== undefined ? await lights() : [];
      if (gone) return;
      const box = found ? local(found) : null;
      if (step.target !== undefined && !found) setProblem(`It could not find ${typeof step.target === 'string' ? step.target : 'its place'} on the page as it stands now.${panel}`);
      setLit(already.length ? already : box ? [box] : []);
      const moving = glides();
      if (box) setPointer({ x: box.x + box.width / 2, y: box.y + box.height / 2, pressing: false });
      setShown(state.at);
      onStep?.(state.at);
      if (box && moving) await wait(TOUR_GLIDE_MS);
      if (gone) return;
      const does = step.do ?? 'point';
      if (box && does !== 'point' && !done.current.has(state.at)) {
        done.current.add(state.at);
        if (does === 'press') setPointer({ x: box.x + box.width / 2, y: box.y + box.height / 2, pressing: true });
        if (does === 'drag' && step.to !== undefined) {
          const to = await open(step.to);
          // What was opened for the end of the drag may have moved what is dragged.
          const from = step.target !== undefined ? await page.find(step.target) : null;
          if (from && !gone && !already.length) setLit([local(from)]);
          if (to && !gone) {
            const end = local(to);
            setPointer({ x: end.x + end.width / 2, y: end.y + end.height / 2, pressing: true });
          }
        }
        pending = does === 'wait';
        const failed = await page.act(step);
        pending = false;
        if (gone) return;
        if (failed) setProblem(`${failed} Next goes on.`);
        keepKeys();
        // What the press opened may give itself the keyboard a frame or two later (a palette's field): the card takes it
        // back then too, so the tour's keys are heard and not the page's.
        await frames(2);
        if (gone) return;
        keepKeys();
        if (does === 'press' || does === 'drag') setPointer((was) => (was ? { ...was, pressing: false } : was));
      } else if (!box && does === 'wait' && !done.current.has(state.at)) {
        done.current.add(state.at);
        pending = true;
        const failed = await page.act(step);
        pending = false;
        if (gone) return;
        if (failed) setProblem(`${failed} Next goes on.`);
        keepKeys();
      }
      // Once it is done and what it opened stands still, what it speaks of is lit where it is now.
      if (step.light !== undefined) {
        const settle = async () => {
          let was: TourBox[] = [];
          for (const began = performance.now(); performance.now() - began < TOUR_SETTLE_MS; await wait(80)) {
            const now = await lights();
            if (gone) break;
            if (now.length && now.length === tourLights(step).length && sameBoxes(was, now)) return now;
            was = now;
          }
          return was;
        };
        let was = await settle();
        if (gone) return;
        // Only now is what is still not there opened: the step itself may have been what opens it.
        if (was.length < tourLights(step).length) {
          let opened = false;
          for (const one of tourLights(step)) {
            if (!(await page.find(one)) && !gone && (await open(one))) opened = true;
            if (gone) return;
          }
          if (opened) was = await settle();
          if (gone) return;
        }
        if (was.length) setLit(was);
        else setProblem(`It could not find what it speaks of on the page.${panel}`);
        keepKeys();
      }
      setSettled(state.at);
    };
    void run();
    return () => {
      gone = true;
      // The tour has gone on: a wait left behind opens nothing when its time is up. A find of a box opens nothing.
      if (pending) void page.find({ x: 0, y: 0, width: 0, height: 0 }, {});
    };
  }, [state.at, state.ended]);

  // With Autoplay on, on by itself once the step is done and its words have had their time, but where it holds. What is
  // left of that time is kept while the pointer or the keyboard is on the card, and begun anew at each step.
  const going = settled === state.at && goesOn(tour, state);
  const waiting = pointed || within;
  const left = useRef({ step: -1, ms: 0 });
  useEffect(() => {
    if (!going) {
      left.current = { step: -1, ms: 0 };
      return;
    }
    if (left.current.step !== state.at) left.current = { step: state.at, ms: tourShows(tour, state.at) };
    if (waiting) return;
    const began = performance.now();
    const timer = setTimeout(() => setState((was) => (was.at === state.at ? tourNext(tour, was) : was)), left.current.ms);
    return () => {
      clearTimeout(timer);
      left.current.ms = Math.max(300, left.current.ms - (performance.now() - began));
    };
  }, [going, waiting, state.at]);

  useEffect(() => {
    if (!state.ended || ended.current) return;
    ended.current = true;
    onEnd(state.ended);
  }, [state.ended]);

  // Where the card stands beside the light, measured as it is drawn.
  const [placed, setPlaced] = useState<{ x: number; y: number; side: string }>({ x: 0, y: 0, side: 'middle' });
  useLayoutEffect(() => {
    const box = card.current?.getBoundingClientRect();
    if (!box) return;
    const next = cardBeside(lit, { width: box.width, height: box.height }, room.width, room.height);
    if (next.x !== placed.x || next.y !== placed.y || next.side !== placed.side) setPlaced(next);
  });

  // Where it was put by hand is for this step alone, and held inside a room made smaller since.
  useEffect(() => setMoved(null), [state.at]);
  const at = moved?.step === state.at ? { x: Math.max(0, Math.min(room.width - moved.width, moved.x)), y: Math.max(0, Math.min(room.height - moved.height, moved.y)) } : placed;
  const moveTo = (x: number, y: number) => {
    const box = card.current?.getBoundingClientRect();
    if (!box) return;
    setMoved({ x: Math.max(0, Math.min(room.width - box.width, x)), y: Math.max(0, Math.min(room.height - box.height, y)), width: box.width, height: box.height, step: state.at });
  };
  // The card carried by the pointer from anywhere on it but its buttons and its box, whose press a carry would take.
  const carry = (event: PointerEvent) => {
    if (event.button !== 0 || (event.target as Element).closest('button, label')) return;
    const held = event.currentTarget as HTMLElement;
    const [fromX, fromY] = [event.clientX - at.x, event.clientY - at.y];
    held.setPointerCapture(event.pointerId);
    let frame = 0;
    let last: PointerEvent = event;
    const move = (to: PointerEvent) => {
      last = to;
      frame ||= requestAnimationFrame(() => ((frame = 0), moveTo(last.clientX - fromX, last.clientY - fromY)));
    };
    const end = () => {
      held.removeEventListener('pointermove', move);
      held.removeEventListener('pointerup', end);
      held.removeEventListener('pointercancel', end);
    };
    held.addEventListener('pointermove', move);
    held.addEventListener('pointerup', end);
    held.addEventListener('pointercancel', end);
  };

  const go = (change: (was: TourState) => TourState) => setState((was) => change(was));
  const next = () => go((was) => tourNext(tour, was));
  const keys = (event: KeyboardEvent) => {
    // Alt and an arrow move the card, Shift with them farther.
    const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (way && event.altKey && !event.ctrlKey && !event.metaKey) {
      event.preventDefault();
      event.stopPropagation();
      const by = event.shiftKey ? 80 : 20;
      return moveTo(at.x + way[0]! * by, at.y + way[1]! * by);
    }
    const act = { ArrowRight: next, Enter: next, ArrowLeft: () => go(tourBack), ' ': next, Escape: () => go(tourLeave) }[event.key];
    if (!act || event.ctrlKey || event.metaKey || event.altKey) return;
    // Enter and Space on one of the card's own buttons, and on its box, are theirs.
    if ((event.key === 'Enter' || event.key === ' ') && (event.target as Element).closest('button, label')) return;
    event.preventDefault();
    event.stopPropagation();
    act();
  };
  const auto = (on: boolean) => {
    go((was) => tourAuto(was, on));
    onAutoplay?.(on);
    // The keyboard back on the card: left on the box, it would have the tour wait for it.
    card.current?.focus({ preventScroll: true });
  };
  if (state.ended) return null;
  const last = state.at === tour.steps.length - 1;
  // On the page's body, above every group: a group's backdrop filter would hold what is fixed in it.
  return (
    <OnBody>
    <div class="mg-tour" data-glides={glides() || undefined} style={{ left: `${room.x}px`, top: `${room.y}px`, width: `${room.width}px`, height: `${room.height}px` }} data-tour-step={shown} data-tour-settled={settled}>
      {lit.length !== 1 && <div class="mg-tour-dim" style={lit.length ? { clipPath: aroundLit(lit, room) } : undefined} />}
      {lit.map((one, nth) => (
        <div key={nth} class="mg-tour-light" data-several={lit.length > 1 || undefined} style={{ left: `${one.x - 4}px`, top: `${one.y - 4}px`, width: `${one.width + 8}px`, height: `${one.height + 8}px` }} />
      ))}
      {pointer && (
        <div class="mg-tour-pointer" data-pressing={pointer.pressing || undefined} style={{ transform: `translate(${pointer.x}px, ${pointer.y}px)` }} aria-hidden="true">
          <svg viewBox="0 0 20 20" width="20" height="20">
            <path d="M2 1 L2 16 L6 12 L9 19 L12 18 L9 11 L15 11 Z" />
          </svg>
        </div>
      )}
      <div ref={card} class="mg-tour-card" role="dialog" aria-label={label} aria-describedby="mg-tour-says" tabIndex={-1} onKeyDown={keys} onPointerDown={carry} onPointerEnter={(event) => event.pointerType !== 'touch' && setPointed(true)} onPointerLeave={() => setPointed(false)} onFocusIn={(event) => setWithin(event.target !== card.current)} onFocusOut={(event) => !card.current?.contains(event.relatedTarget as Node | null) && setWithin(false)} data-side={placed.side} data-moved={at !== placed || undefined} aria-keyshortcuts="Alt+ArrowLeft Alt+ArrowRight Alt+ArrowUp Alt+ArrowDown" style={{ left: `${at.x}px`, top: `${at.y}px` }}>
        <div class="mg-tour-head">
          <span class="mg-tour-count" data-tour-count>
            {tourCount(tour, state)}
          </span>
        </div>
        <h2 class="mg-tour-title">{step.title}</h2>
        <p id="mg-tour-says" class="mg-tour-says">
          {step.says ?? ''}
        </p>
        {problem && (
          <p class="mg-tour-problem" role="status">
            {problem}
          </p>
        )}
        <div class="mg-tour-acts">
          <button type="button" class="mg-control mg-button ghost" onClick={() => go(tourLeave)} aria-keyshortcuts="Escape">
            Leave
          </button>
          <span class="mg-tour-gap" />
          <button type="button" class="mg-control mg-button" disabled={state.at === 0} onClick={() => go(tourBack)} aria-keyshortcuts="ArrowLeft">
            Back
          </button>
          <button type="button" class="mg-control mg-button primary" onClick={next} aria-keyshortcuts="ArrowRight Enter Space">
            {last ? 'Done' : 'Next'}
          </button>
        </div>
        <label class="mg-tour-auto">
          <input type="checkbox" checked={state.playing} onChange={(event) => auto(event.currentTarget.checked)} />
          Autoplay
          {going && waiting && <span class="mg-tour-waits">waits while you are here</span>}
        </label>
        {going && <span key={state.at} class="mg-tour-left" data-waiting={waiting || undefined} style={{ '--mg-tour-shows': `${tourShows(tour, state.at)}ms` }} aria-hidden="true" />}
        <span class="mg-tour-voice" role="status">
          {shown === state.at ? `${tourCount(tour, state)}: ${step.title}. ${step.says ?? ''} ${last ? 'Done ends the tour.' : 'Next goes on.'}` : ''}
        </span>
      </div>
    </div>
    </OnBody>
  );
}
