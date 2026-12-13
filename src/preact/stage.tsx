// A slide stage in Preact (decision 0023): a box of a fixed size (as its parent sizes it) holding every slide, one
// shown at a time, top-aligned; the others are hidden from the keyboard and a screen reader. Going to another is a
// crossfade and a short drift inside the stage alone (`--mg-motion-slow`), so nothing outside it is laid out again; a
// new go while one is under way turns from where it is (CSS transitions retarget), and a far jump is one move. A
// slide taller than the stage scrolls inside it. With calm motion, or at flat, it changes at once.
//
//   <SlideStage at={at} onGo={setAt} label="Tour">{slides.map((one) => <Slide key={one.id} … />)}</SlideStage>
//
// Each slide is kept by its own key (its place where it has none), so a slide inserted before another leaves that one's
// state where it was. While the slide in view is taller than the stage, the stage says `data-overflowing`, for an app
// to draw fades at its edges.

import type { ComponentChildren, VNode } from 'preact';
import { toChildArray } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { SLIDE_DRIFT, slideKey, slideKeyOf, slideLook } from '../core/stage.ts';

export interface SlideStageProps {
  /** The slide shown, by its index among the children. */
  at: number;
  /** Told the slide a key asks for (← →, Home, End while the stage has the keyboard); none, and keys do nothing. */
  onGo?: (to: number) => void;
  /** Its name for a screen reader. */
  label: string;
  /** How far a slide drifts as it comes and goes, in pixels. */
  drift?: number;
  class?: string;
  children: ComponentChildren;
}

export function SlideStage({ at, onGo, label, drift = SLIDE_DRIFT, class: own, children }: SlideStageProps) {
  const slides = toChildArray(children);
  const stage = useRef<HTMLDivElement>(null);
  const [overflowing, setOverflowing] = useState(false);
  // Whether the slide in view is taller than the stage: measured as it changes, and as it or the stage change size.
  useLayoutEffect(() => {
    const box = stage.current;
    const here = box?.querySelector<HTMLElement>(':scope > [data-place="here"]');
    if (!box || !here) return setOverflowing(false);
    const measure = () => setOverflowing(here.scrollHeight > here.clientHeight + 1);
    measure();
    if (typeof ResizeObserver !== 'function') return;
    const sizes = new ResizeObserver(measure);
    sizes.observe(box);
    for (const one of here.children) sizes.observe(one);
    return () => sizes.disconnect();
  }, [at, slides.length]);
  const onKeyDown = (event: KeyboardEvent) => {
    if (!onGo || (event.target as HTMLElement).closest('input, textarea, select, [contenteditable="true"]')) return;
    const to = slideKey(event.key, at, slides.length);
    if (to === null) return;
    event.preventDefault();
    onGo(to);
  };
  return (
    <div ref={stage} class={`mg-stage${own ? ` ${own}` : ''}`} role="region" aria-roledescription="carousel" aria-label={label} data-overflowing={overflowing || undefined} tabIndex={onGo ? 0 : undefined} onKeyDown={onKeyDown}>
      {slides.map((slide, index) => {
        const look = slideLook(index, at, drift);
        const here = index === at;
        return (
          <div
            key={slideKeyOf(typeof slide === 'object' && slide !== null ? (slide as VNode).key : null, index)}
            class="mg-stage-slide"
            role="group"
            aria-roledescription="slide"
            aria-label={`${index + 1} of ${slides.length}`}
            aria-hidden={!here}
            inert={!here}
            data-place={here ? 'here' : index < at ? 'before' : 'after'}
            style={{ opacity: look.opacity, transform: `translateX(${look.x}px)` }}
          >
            {slide}
          </div>
        );
      })}
    </div>
  );
}
