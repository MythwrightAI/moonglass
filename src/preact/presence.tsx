// Presence in Preact (decision 0009): `usePresence(show)` keeps a thing in the page while it leaves and says how to
// draw each phase; `<Presence show kind>` puts that on the one element it wraps. The rules (the phases, whether it
// moves, how long) are the core's (`src/core/presence.ts`); this keeps the phase, reads the tokens and the root's
// motion as a change begins, and ends a phase when its time is up.
//
//   <Presence show={open} kind="slide-left"><aside class="drawer">…</aside></Presence>

import { cloneElement, isValidElement, toChildArray } from 'preact';
import type { ComponentChildren, VNode } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Durations, Edge, Motion, Phase, PresenceKind, PresencePlan } from '../core/presence.ts';
import { classOf, curveOf, durationsOf, lastsOf, motionFrom, nextPhase, outAt, planFrom, planOf, rendered, startOf, styleOf } from '../core/presence.ts';

export interface PresenceOptions {
  /** How it comes and goes; `pop` unless given. */
  kind?: PresenceKind;
  /** Where it grows from, as CSS's `transform-origin` (`top right` for a popover from a button there). */
  origin?: string;
  /** How far a slide goes (`24px`, `100%`); all of its width or height unless given. */
  distance?: string;
  /** The edge a `drawer` stands at: `right` unless given. */
  edge?: Edge;
  /** Milliseconds each way, over the tokens: one number for both, or each. */
  duration?: number | Partial<Durations>;
  /** Comes in moving when first drawn already shown; true unless given. */
  appear?: boolean;
  /** Told once it has left and is out of the page. */
  onGone?: () => void;
  /** The motion asked for, over what the root and the system say (for a test, or an app that keeps its own). */
  motion?: Motion;
}

export interface Presented {
  /** Whether to draw it: true from the moment it is asked to show until it has left. */
  rendered: boolean;
  phase: Phase;
  /** The classes to put on what appears. */
  class: string;
  /** The style to put on it (its duration, origin and distance as CSS properties). */
  style: Record<string, string>;
  /** Leaving: nothing in it can be focused or clicked (put on it as `inert`). */
  inert: boolean;
  plan: PresencePlan;
}

/** The motion the page asks for now: the root's tier and motion, and the system's reduced motion. */
export function motionNow(): Motion {
  if (typeof document === 'undefined') return { tier: 'full', calm: true };
  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  return motionFrom(document.documentElement.dataset, reduced);
}

function durationsNow(duration: PresenceOptions['duration']): Durations {
  const root = typeof document === 'undefined' ? null : getComputedStyle(document.documentElement);
  const tokens = durationsOf(root?.getPropertyValue('--mg-motion-enter'), root?.getPropertyValue('--mg-motion-leave'));
  if (typeof duration === 'number') return { enter: duration, leave: duration };
  return { ...tokens, ...duration };
}

interface Held {
  show: boolean;
  phase: Phase;
  plan: PresencePlan;
  /** How much of a drawer was out past its edge as the phase began, and the frame it began to move in; none before that. */
  from: number;
  began: number | null;
}

/** The page's own clock, which its animations run by: the frame's time, not the moment's. */
const frameTime = () => Number(document.timeline?.currentTime ?? performance.now());

/** How much of a drawer is out past its edge now. */
function outNow(held: Held): number {
  const lasts = lastsOf(held.phase, held.plan);
  if (held.plan.kind !== 'drawer' || !lasts) return held.phase === 'gone' || held.phase === 'entering' ? 1 : 0;
  const token = held.phase === 'entering' ? '--mg-motion-ease-enter' : '--mg-motion-ease-leave';
  return outAt(held.phase, held.from, held.began === null ? 0 : (frameTime() - held.began) / lasts, curveOf(getComputedStyle(document.documentElement).getPropertyValue(token)));
}

/** A thing that appears while `show` and leaves when it is not, kept in the page until it has left. */
export function usePresence(show: boolean, options: PresenceOptions = {}): Presented {
  const { kind = 'pop', edge, origin, distance, duration, appear = true, onGone, motion } = options;
  const planNow = () => planOf(kind, motion ?? motionNow(), durationsNow(duration));
  const held = useRef<Held | null>(null);
  const [, redraw] = useState(0);
  // The phase is moved on as the render that sees `show` change is drawn, so what appears is in the page in that very
  // render (a field in it can be focused by its owner's layout effect straight away).
  if (!held.current) {
    const plan = planNow();
    held.current = { show, phase: startOf(show, plan, appear), plan, from: 1, began: null };
  } else if (held.current.show !== show) {
    const from = outNow(held.current);
    const plan = planFrom(planNow(), from);
    held.current = { show, phase: nextPhase(held.current.phase, show ? 'show' : 'hide', plan), plan, from, began: null };
  }
  const { phase, plan, from } = held.current;
  const told = useRef(onGone);
  told.current = onGone;
  const was = useRef(phase);

  // It moves from the first frame it is drawn in, which a busy machine may hold back: timed from there.
  useLayoutEffect(() => {
    const one = held.current!;
    if (one.plan.kind !== 'drawer' || one.began !== null || typeof requestAnimationFrame !== 'function') return;
    const frame = requestAnimationFrame(() => (one.began = frameTime()));
    return () => cancelAnimationFrame(frame);
  }, [phase, plan]);

  useEffect(() => {
    if (was.current !== 'gone' && phase === 'gone') told.current?.();
    was.current = phase;
    const lasts = lastsOf(phase, plan);
    if (lasts === null) return;
    const timer = setTimeout(() => {
      const now = held.current!;
      now.phase = nextPhase(now.phase, 'ended', now.plan);
      redraw((n) => n + 1);
    }, lasts);
    return () => clearTimeout(timer);
  }, [phase, plan]);

  return { rendered: rendered(phase), phase, class: classOf(plan, phase, edge), style: styleOf(plan, phase, origin, distance, from), inert: phase === 'leaving', plan };
}

/**
 * Whether what a thing already open shows has been changed for another (`at` from one to the next, neither null): put on
 * it as `data-changed`, keyed by `at`, the new fades in where it is (decision 0175).
 */
export function useChanged(at: string | number | null | undefined): boolean {
  const held = useRef({ at, changed: false });
  if (held.current.at !== at) held.current = { at, changed: at != null && held.current.at != null };
  return held.current.changed;
}

/** What to put on the element that appears, with its own classes first: `<ul {...presenceProps(shown, 'menu')}>`. */
export function presenceProps(shown: Presented, own?: string): { class: string; style: Record<string, string>; inert: boolean; 'data-presence': Phase } {
  return { class: own ? `${own} ${shown.class}` : shown.class, style: shown.style, inert: shown.inert, 'data-presence': shown.phase };
}

/**
 * For a scrim's `onMouseDown`: a press on the scrim itself does not take the keyboard to the page, so a click outside
 * gives it back to what had it before the overlay opened, as Esc does.
 */
export function keepFocus(event: MouseEvent): void {
  if (event.target === event.currentTarget) event.preventDefault();
}

/** A style as an object, from an object or CSS text. */
function styleObject(style: unknown): Record<string, string> {
  if (!style) return {};
  if (typeof style === 'object') return style as Record<string, string>;
  const out: Record<string, string> = {};
  for (const one of String(style).split(';')) {
    const at = one.indexOf(':');
    if (at > 0) out[one.slice(0, at).trim()] = one.slice(at + 1).trim();
  }
  return out;
}

export interface PresenceProps extends PresenceOptions {
  show: boolean;
  /** One element, drawn with the presence's classes and style added to its own. */
  children: ComponentChildren;
}

/**
 * What makes a thing appear and leave softly, put round anything that opens and closes. The one element inside
 * appears while `show` and leaves when it is not, kept in the page until it has left; its own class, style and ref
 * are kept. Two may share a `show` (a scrim that fades and the dialog in it that pops).
 * @helper
 */
export function Presence({ show, children, ...options }: PresenceProps) {
  const shown = usePresence(show, options);
  if (!shown.rendered) return null;
  const child = toChildArray(children).find(isValidElement) as VNode<Record<string, unknown>> | undefined;
  if (!child) return null;
  const own = child.props;
  const classes = [own.class, own.className, shown.class].filter(Boolean).join(' ');
  // The classes go where the element keeps its own: Preact sets `className` and `class` apart, so one is never blanked.
  return cloneElement(child, {
    [own.className && !own.class ? 'className' : 'class']: classes,
    style: { ...styleObject(own.style), ...shown.style },
    'data-presence': shown.phase,
    inert: shown.inert || (own.inert as boolean | undefined),
  });
}
