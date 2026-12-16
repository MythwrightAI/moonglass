// A slide stage in Preact (decision 0023): a box of a fixed size (as its parent sizes it) holding every slide, one
// shown at a time, top-aligned; the others are hidden from the keyboard and a screen reader. Going to another is a
// crossfade and a short drift inside the stage alone (`--mg-motion-slow`), so nothing outside it is laid out again; a
// new go while one is under way turns from where it is (CSS transitions retarget), and a far jump is one move. A
// slide taller than the stage scrolls inside it. With calm motion, or at flat, it changes at once.
//
//   <SlideStage at={at} onGo={setAt} label="Tour">{slides.map((one) => <Slide key={one.id} … />)}</SlideStage>
//   <SlideStage at={at} onGo={setAt} label="Tour" column nav names={names} fit foot={<Composer … />}>…</SlideStage>
//
// Each slide is kept by its own key (its place where it has none), so a slide inserted before another leaves that one's
// state where it was. While the slide in view is taller than the stage, the stage says `data-overflowing`, for an app
// to draw fades at its edges.
//
// Framed (decision 0052; any of `column`, `nav` or `foot`): each slide's content keeps to the content column
// (`--mg-content-width`), its first line at the first-line inset (`--mg-stage-first-gap`, `--mg-stage-first-share`);
// ‹ and › stand `--mg-stage-nav-gap` outside the column, still on every slide; `foot` stands `--mg-stage-field-gap`
// under the stage. With `fit`, a slide too tall for the stage has its `FitText` a step smaller, then cut short with
// "more" (`--mg-fit-cramped`, `--mg-fit-lines`); past that it scrolls. Every value is a layout token (`app.tokens`).
//
// Framed, it also takes (0.35.1): `firstLine` (the first line from a share of the window and a gap under an element
// above, measured as they change), `upper` (the upper part's height held, so the field in the foot stays where it is
// as what is under it comes and goes), `navAt="between"` (‹ and › at the middle of the first line and the foot's top),
// `footWidth="page"` (the foot as wide as the page), and `footScroll` (the held foot scrolls what is too long for it;
// off, so what opens upward from the foot, a menu over the field, is never clipped by it: 0.46.1).
// `--mg-stage-page-margin` is kept outside ‹ and ›. A press a part of a slide answered (`defaultPrevented`) is not taken
// for the stage's ← →.

import type { ComponentChildren, VNode } from 'preact';
import { createContext, toChildArray } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { FitLevel } from '../core/stage.ts';
import type { FirstLine } from '../core/stage.ts';
import { firstLineAt, fitNext, navOf, SLIDE_DRIFT, slideKey, slideKeyOf, slideLook, stageHears } from '../core/stage.ts';
import { tooltip } from '../core/tooltip.ts';

export interface SlideStageProps {
  /** The slide shown, by its index among the children. */
  at: number;
  /** Told the slide a key asks for (← →, Home, End while the stage has the keyboard); none, and keys do nothing. */
  onGo?: (to: number) => void;
  /** Its name for a screen reader. */
  label: string;
  /** How far a slide drifts as it comes and goes, in pixels. */
  drift?: number;
  /** Each slide's content kept to the content column, its first line at the first-line inset. */
  column?: boolean;
  /** ‹ and › outside the content column, going one slide along (with `onGo`). */
  nav?: boolean;
  /** The slides' names, said by ‹ and › (`The slide before: Stack`). */
  names?: readonly string[];
  /** A slide too tall for the stage has its `FitText` a step smaller, then cut short with "more". */
  fit?: boolean;
  /** What stands under the stage (a field, Back), the stage-to-field gap below it. */
  foot?: ComponentChildren;
  /** Where the first line is measured from: a share of the window, a gap under an element above (`firstLineAt`). */
  firstLine?: FirstLine;
  /** The upper part's height (a CSS length, `calc(100% - 140px)`): held, so the foot's top never moves. */
  upper?: string;
  /** ‹ and › at the middle of the room from the first line down (`room`, the default) or of the first line and the foot's top. */
  navAt?: 'room' | 'between';
  /** The foot as wide as the column (the default) or the page. */
  footWidth?: 'column' | 'page';
  /**
   * With `upper`, the foot scrolls what is too long for the room under the upper part. Off by default: a scroll box
   * clips anything opening upward from the foot (a menu over the field), and a press there would land on the slide.
   */
  footScroll?: boolean;
  class?: string;
  children: ComponentChildren;
}

/** How the slide a `FitText` is in is fitted, and how to open it whole. */
export const FitContext = createContext<{ level: FitLevel; opened: boolean; open: () => void }>({ level: 0, opened: false, open: () => {} });

const CHEVRONS = { before: 'M10.25 3.5 5.75 8l4.5 4.5', after: 'M5.75 3.5 10.25 8l-4.5 4.5' };

/**
 * One slide at a time, such as a question, a step or a page, gone between with a soft move and by the arrows.
 * @also wizard, carousel, slideshow, presentation
 * @not shows one slide at a time; not a slider that sets a number (`ImmediateView`).
 */
export function SlideStage({ at, onGo, label, drift = SLIDE_DRIFT, column, nav, names, fit, foot, firstLine, upper, navAt, footWidth, footScroll, class: own, children }: SlideStageProps) {
  const slides = toChildArray(children);
  const stage = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const measured = useFirstLine(frame, firstLine);
  const [overflowing, setOverflowing] = useState(false);
  const [level, setLevel] = useState<FitLevel>(0);
  const [opened, setOpened] = useState(false);
  // A slide gone to is fitted afresh, as it is.
  useLayoutEffect(() => {
    setLevel(0);
    setOpened(false);
  }, [at]);
  // Whether the slide in view is taller than the stage: measured as it changes, and as it or the stage change size.
  // The stage changing size, a token applied (on the root's style), or words placed into the slide fit it afresh.
  useLayoutEffect(() => {
    const box = stage.current;
    const here = box?.querySelector<HTMLElement>(':scope > [data-place="here"]');
    if (!box || !here) return setOverflowing(false);
    const measure = () => setOverflowing(here.scrollHeight > here.clientHeight + 1);
    measure();
    let size = `${box.clientWidth}x${box.clientHeight}`;
    const refit = () => fit && setLevel(0);
    const sizes = typeof ResizeObserver === 'function'
      ? new ResizeObserver(() => {
          const now = `${box.clientWidth}x${box.clientHeight}`;
          if (now !== size) refit();
          size = now;
          measure();
        })
      : null;
    sizes?.observe(box);
    for (const one of here.children) sizes?.observe(one);
    const tokens = fit && typeof MutationObserver === 'function' ? new MutationObserver(refit) : null;
    tokens?.observe(document.documentElement, { attributes: true, attributeFilter: ['style'] });
    // Words or parts placed into the slide after it was fitted fit it afresh, as if they had been there from the first
    // (0.46.2): a level is only ever raised, so words shorter than those it was fitted for were kept a step or two too
    // small. The "more" a fitted text shows is the fit's own doing, and is no reason to fit again.
    const own = (node: Node) => node instanceof HTMLElement && node.classList.contains('mg-more');
    const placed = fit && typeof MutationObserver === 'function'
      ? new MutationObserver((changes) => {
          if (changes.some((one) => one.type === 'characterData' || [...one.addedNodes, ...one.removedNodes].some((node) => !own(node)))) refit();
        })
      : null;
    placed?.observe(here, { childList: true, characterData: true, subtree: true });
    return () => {
      sizes?.disconnect();
      tokens?.disconnect();
      placed?.disconnect();
    };
  }, [at, slides.length, fit]);
  // A slide over the stage is fitted one level further each time it is measured over, until it fits or is cut short.
  useLayoutEffect(() => {
    if (!fit || opened) return;
    const here = stage.current?.querySelector<HTMLElement>(':scope > [data-place="here"]');
    if (!here) return;
    const next = fitNext(level, here.scrollHeight > here.clientHeight + 1);
    if (next !== level) setLevel(next);
  });
  const onKeyDown = (event: KeyboardEvent) => {
    if (!onGo || !stageHears({ defaultPrevented: event.defaultPrevented, inBox: Boolean((event.target as HTMLElement).closest('input, textarea, select, [contenteditable="true"]')) })) return;
    const to = slideKey(event.key, at, slides.length);
    if (to === null) return;
    event.preventDefault();
    onGo(to);
  };
  const shown = (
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
            data-fit={here && fit && level ? level : undefined}
            style={{ opacity: look.opacity, transform: `translateX(${look.x}px)` }}
          >
            <FitContext.Provider value={here && fit ? { level, opened, open: () => setOpened(true) } : { level: 0, opened: false, open: () => {} }}>{slide}</FitContext.Provider>
          </div>
        );
      })}
    </div>
  );
  if (!column && !nav && foot === undefined && !firstLine && !upper) return shown;
  const along = navOf(at, slides.length);
  const step = (side: 'before' | 'after') => {
    const to = along[side];
    const name = to === null ? '' : names?.[to];
    const said = side === 'before' ? 'The slide before' : 'The slide after';
    return (
      <button
        type="button"
        class={`mg-stage-nav is-${side}`}
        disabled={to === null || !onGo}
        aria-hidden={to === null || undefined}
        tabIndex={to === null ? -1 : undefined}
        aria-label={name ? `${said}: ${name}` : said}
        onClick={() => to !== null && onGo?.(to)}
        {...tooltip(name || said, side === 'before' ? '←' : '→')}
      >
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d={CHEVRONS[side]} />
        </svg>
      </button>
    );
  };
  return (
    <div
      ref={frame}
      class={`mg-stage-frame${column ? ' is-column' : ''}`}
      data-upper={upper ? '' : undefined}
      data-nav-at={navAt === 'between' ? 'between' : undefined}
      data-foot-width={footWidth === 'page' ? 'page' : undefined}
      data-foot-scroll={upper && footScroll ? '' : undefined}
      data-first-line={measured !== null ? '' : undefined}
      style={{ ...(upper ? { '--mg-stage-upper': upper } : {}), ...(measured !== null ? { '--mg-stage-first-line-at': `${measured}px` } : {}) }}
    >
      <div class="mg-stage-upper">
        {nav && step('before')}
        {shown}
        {nav && step('after')}
      </div>
      {foot !== undefined && <div class="mg-stage-foot">{foot}</div>}
    </div>
  );
}

/** A px or cqh token's number as the root's style says it, or `fallback`. */
function tokenNumber(name: string, fallback: number): number {
  const said = parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name));
  return Number.isFinite(said) ? said : fallback;
}

/**
 * The first line's inset in pixels where `firstLine` is given, measured as the window, the frame or the element above
 * change size, and as a token is applied; its share and gap default to the tokens (`stage-first-share`, `stage-first-gap`).
 */
function useFirstLine(frame: { current: HTMLElement | null }, firstLine: FirstLine | undefined): number | null {
  const [inset, setInset] = useState<number | null>(null);
  const said = firstLine ? `${firstLine.share ?? ''}|${firstLine.gap ?? ''}|${typeof firstLine.from === 'string' ? firstLine.from : firstLine.from ? 'fn' : ''}` : '';
  useLayoutEffect(() => {
    if (!firstLine) return setInset(null);
    const box = frame.current;
    if (!box) return;
    const above = () => (typeof firstLine.from === 'function' ? firstLine.from() : firstLine.from ? document.querySelector(firstLine.from) : null);
    const measure = () => {
      const upper = box.querySelector('.mg-stage-upper') ?? box;
      const from = above();
      setInset(
        firstLineAt({
          stageTop: upper.getBoundingClientRect().top,
          windowHeight: window.innerHeight,
          fromBottom: from ? from.getBoundingClientRect().bottom : null,
          share: firstLine.share ?? tokenNumber('--mg-stage-first-share', 0),
          gap: firstLine.gap ?? tokenNumber('--mg-stage-first-gap', 0),
        }),
      );
    };
    measure();
    const sizes = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
    sizes?.observe(box);
    const from = above();
    if (from) sizes?.observe(from);
    const tokens = typeof MutationObserver === 'function' ? new MutationObserver(measure) : null;
    tokens?.observe(document.documentElement, { attributes: true, attributeFilter: ['style'] });
    window.addEventListener('resize', measure);
    return () => {
      sizes?.disconnect();
      tokens?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [said]);
  return inset;
}
