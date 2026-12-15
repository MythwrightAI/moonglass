// A guided tour played over a page (moonglass-122, decision 0165; what a tour is and its protocol in `core/tour.ts`).
// `TourPlayer` lights a step's target with the rest dimmed, glides a pointer to it and presses, and says the step's words
// in a card beside it with its count, Back, Pause, Next and Leave, keyed → or Enter, ←, Space and Esc. It goes on by
// itself at the tour's pace, and waits on the person where a step holds. Drawn over the page, never inside it: over a
// frame of no origin (`framedTourPage`), whose page answers by messages, or over the page it is in (`ownTourPage`). At
// full the pointer glides and the light moves; at reduced and flat, or with calm motion, each is where it goes at once.
//
//   const frame = useRef<HTMLIFrameElement>(null);
//   const [page, setPage] = useState<TourPage | null>(null);
//   const start = async () => setPage(await framedTourPage(frame.current!, word));   // a refusal is thrown, a sentence
//   {page && <TourPlayer tour={tour} page={page} over={frame} onEnd={(end) => setPage(null)} />}

import type { RefObject } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { motionFrom } from '../core/presence.ts';
import type { Tour, TourBox, TourState, TourStep, TourTarget } from '../core/tour.ts';
import { cardBeside, goesOn, onHost, TOUR_HELLO_MS, TOUR_PACE, tourAct, tourBack, tourBegun, tourCount, tourFind, tourHeard, tourHello, tourLeave, tourNext, tourPause } from '../core/tour.ts';
import { bridgeTour } from '../core/tourbridge.ts';
import { OnBody } from './onbody.tsx';

/** How a tour reaches the page it is played over. */
export interface TourPage {
  /** Where a target stands in the page's window, or `null` where it is not found. */
  find(target: TourTarget): Promise<TourBox | null>;
  /** The step done in the page: `null`, or what went wrong, in a sentence. */
  act(step: TourStep): Promise<string | null>;
  /** Where the page's window stands on the host's screen. */
  origin(): { x: number; y: number };
  dispose(): void;
}

/** How long the pointer glides and the light moves, at full. */
export const TOUR_GLIDE_MS = 520;
const ANSWER_MS = 12000;

/** A page reached by messages to `target`, heard from `source`, its window standing at `origin`. */
function messaged(target: Window, word: string, origin: () => { x: number; y: number }, stop: () => void): TourPage {
  let asked = 0;
  const waiting = new Map<number, (said: { box?: TourBox | null; done?: true; problem?: string } | null) => void>();
  const hear = (event: MessageEvent) => {
    if (event.source !== target) return;
    const said = tourHeard(event.data, word);
    if (!said || !('ask' in said)) return;
    waiting.get(said.ask)?.(said);
    waiting.delete(said.ask);
  };
  window.addEventListener('message', hear);
  const ask = (message: (n: number) => Record<string, unknown>) =>
    new Promise<{ box?: TourBox | null; done?: true; problem?: string } | null>((done) => {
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
    find: async (wanted) => (await ask((n) => tourFind(word, n, wanted)))?.box ?? null,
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

/** The page the player is in, its own side bridged here, in `word`. */
export async function ownTourPage(word: string): Promise<TourPage> {
  const stop = bridgeTour(word);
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

/** The tour, played: the light, the pointer and the card over the page, until it is done or left. */
export function TourPlayer({ tour, page, over, onEnd, onStep, label = 'A guided tour' }: TourPlayerProps) {
  const [state, setState] = useState<TourState>(tourBegun);
  const [lit, setLit] = useState<TourBox | null>(null);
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
    const run = async () => {
      setProblem(null);
      const origin = page.origin();
      const local = (box: TourBox) => {
        const at = onHost(box, origin);
        return { x: at.x - roomNow.current.x, y: at.y - roomNow.current.y, width: at.width, height: at.height };
      };
      const found = step.target !== undefined ? await page.find(step.target) : null;
      if (gone) return;
      const box = found ? local(found) : null;
      if (step.target !== undefined && !found) setProblem(`It could not find ${typeof step.target === 'string' ? step.target : 'its place'} on the page, and goes on.`);
      setLit(box);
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
          const to = await page.find(step.to);
          if (to && !gone) {
            const end = local(to);
            setPointer({ x: end.x + end.width / 2, y: end.y + end.height / 2, pressing: true });
          }
        }
        const failed = await page.act(step);
        if (gone) return;
        if (failed) setProblem(`${failed} The tour goes on.`);
        keepKeys();
        // What the press opened may give itself the keyboard a frame or two later (a palette's field): the card takes it
        // back then too, so the tour's keys are heard and not the page's.
        await frames(2);
        if (gone) return;
        keepKeys();
        if (does === 'press' || does === 'drag') setPointer((was) => (was ? { ...was, pressing: false } : was));
      } else if (!box && does === 'wait' && !done.current.has(state.at)) {
        done.current.add(state.at);
        const failed = await page.act(step);
        if (gone) return;
        if (failed) setProblem(`${failed} The tour goes on.`);
      }
      setSettled(state.at);
    };
    void run();
    return () => {
      gone = true;
    };
  }, [state.at, state.ended]);

  // On by itself at the pace, once the step is shown, while playing and where it does not hold.
  useEffect(() => {
    if (shown !== state.at || !goesOn(tour, state)) return;
    const timer = setTimeout(() => setState((was) => (was.at === state.at ? tourNext(tour, was) : was)), tour.pace ?? TOUR_PACE);
    return () => clearTimeout(timer);
  }, [shown, state.at, state.playing, state.ended]);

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

  const go = (change: (was: TourState) => TourState) => setState((was) => change(was));
  const next = () => go((was) => tourNext(tour, was));
  const keys = (event: KeyboardEvent) => {
    const act = { ArrowRight: next, Enter: next, ArrowLeft: () => go(tourBack), ' ': () => go(tourPause), Escape: () => go(tourLeave) }[event.key];
    if (!act || event.ctrlKey || event.metaKey || event.altKey) return;
    // Enter and Space on one of the card's own buttons are the button's.
    if ((event.key === 'Enter' || event.key === ' ') && (event.target as Element).closest('button')) return;
    event.preventDefault();
    event.stopPropagation();
    act();
  };
  if (state.ended) return null;
  const last = state.at === tour.steps.length - 1;
  // On the page's body, above every group: a group's backdrop filter would hold what is fixed in it.
  return (
    <OnBody>
    <div class="mg-tour" data-glides={glides() || undefined} style={{ left: `${room.x}px`, top: `${room.y}px`, width: `${room.width}px`, height: `${room.height}px` }} data-tour-step={shown} data-tour-settled={settled}>
      {lit ? <div class="mg-tour-light" style={{ left: `${lit.x - 4}px`, top: `${lit.y - 4}px`, width: `${lit.width + 8}px`, height: `${lit.height + 8}px` }} /> : <div class="mg-tour-dim" />}
      {pointer && (
        <div class="mg-tour-pointer" data-pressing={pointer.pressing || undefined} style={{ transform: `translate(${pointer.x}px, ${pointer.y}px)` }} aria-hidden="true">
          <svg viewBox="0 0 20 20" width="20" height="20">
            <path d="M2 1 L2 16 L6 12 L9 19 L12 18 L9 11 L15 11 Z" />
          </svg>
        </div>
      )}
      <div ref={card} class="mg-tour-card" role="dialog" aria-label={label} aria-describedby="mg-tour-says" tabIndex={-1} onKeyDown={keys} data-side={placed.side} style={{ left: `${placed.x}px`, top: `${placed.y}px` }}>
        <div class="mg-tour-head">
          <span class="mg-tour-count" data-tour-count>
            {tourCount(tour, state)}
          </span>
          {!state.playing && <span class="mg-tour-paused">Paused</span>}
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
          <button type="button" class="mg-button quiet" onClick={() => go(tourLeave)} aria-keyshortcuts="Escape">
            Leave
          </button>
          <span class="mg-tour-gap" />
          <button type="button" class="mg-button quiet" disabled={state.at === 0} onClick={() => go(tourBack)} aria-keyshortcuts="ArrowLeft">
            Back
          </button>
          <button type="button" class="mg-button quiet" onClick={() => go(tourPause)} aria-keyshortcuts="Space" aria-pressed={!state.playing}>
            {state.playing ? 'Pause' : 'Play'}
          </button>
          <button type="button" class="mg-button primary" onClick={next} aria-keyshortcuts="ArrowRight Enter">
            {last ? 'Done' : 'Next'}
          </button>
        </div>
      </div>
    </div>
    </OnBody>
  );
}
