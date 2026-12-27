// A page or a picture previewed in a box, and a choice with a live preview beside it (moonglass-142, decision 0177). The
// box alone is an agent's preview in any app: what it made, whole, in a frame of no origin and no network, with a title,
// a version and a bar of tools over it, the page's colours first. With choices, the preview is of the one last looked at.
// It knows nothing of agents: the app hands over the pages and hears the choice.
//
//   <PreviewBox word={WORD} label="The page as it stands" pages={[page]} at={page?.id ?? null} title="Paint shop" version="4" />
//   <PreviewChoice word={WORD} label="Which layout?" options={options} chosen={chosen} onChoose={choose} />
//
// Each page is loaded once and kept, drawn only once it has loaded, so none flashes white; laid out at the size it takes
// and scaled whole into the box, measured again as it grows (`src/core/preview.ts`). A page says its size by the kit's
// line: written into one given as `html`, and to be in one loaded from its address (`bridgeSize`, `sizeScript`).

import type { ComponentChildren, RefObject } from 'preact';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { FrameMay } from '../core/framed.ts';
import { frameSandbox } from '../core/framed.ts';
import type { PaletteColour } from '../core/framepalette.ts';
import type { Fitting, PreviewLoad, PreviewOption, PreviewPage, Size, Written } from '../core/preview.ts';
import { LOADING, loadAfter, PREVIEW_LOAD_MS, PREVIEW_SAY_MS, PREVIEW_SCREEN, previewOf, refitted, scaledInto, sizeHeard, towardsPreview, UNFITTED, writtenPage } from '../core/preview.ts';
import { tooltip } from '../core/tooltip.ts';
import { PaletteBar, useFramePalette } from './framepalette.tsx';
import { Standing } from './played.tsx';

interface Held {
  load: PreviewLoad;
  fit: Fitting;
  screen: boolean;
  timer?: ReturnType<typeof setTimeout>;
  /** A page given as `html`, as its frame was last handed it. */
  written?: Written;
}

/** Each page's loading and size, kept by its name: asked for once, heard from its own frame alone. */
function usePages(pages: readonly PreviewPage[], word: string, box: Size) {
  const held = useRef(new Map<string, Held>());
  const frames = useRef(new Map<string, HTMLIFrameElement>());
  const [, again] = useState(0);
  const redraw = () => again((n) => n + 1);
  const of = (id: string): Held => {
    let one = held.current.get(id);
    if (!one) held.current.set(id, (one = { load: LOADING, fit: UNFITTED, screen: false }));
    return one;
  };
  const wait = (id: string, ms: number) => {
    clearTimeout(of(id).timer);
    of(id).timer = setTimeout(() => turn(id, 'missed'), ms);
  };
  const turn = (id: string, what: 'shown' | 'missed' | 'retry') => {
    const one = of(id);
    const next = loadAfter(one.load, what);
    if (next === one.load) return;
    clearTimeout(one.timer);
    if (next.asked !== one.load.asked) one.fit = UNFITTED;
    one.load = next;
    if (next.state === 'loading') wait(id, PREVIEW_LOAD_MS);
    redraw();
  };
  const key = pages.map((one) => `${one.id} ${one.src ?? ''}`).join('\n');
  useEffect(() => {
    for (const one of pages) if ((one.src !== undefined || one.html !== undefined) && !held.current.has(one.id)) wait(one.id, PREVIEW_LOAD_MS);
    for (const [id, one] of held.current) {
      if (pages.some((page) => page.id === id)) continue;
      clearTimeout(one.timer);
      held.current.delete(id);
    }
  }, [key]);
  useEffect(() => {
    const hear = (event: MessageEvent) => {
      const said = sizeHeard(event.data, word);
      if (!said) return;
      for (const [id, frame] of frames.current) {
        if (frame.contentWindow !== event.source) continue;
        const one = of(id);
        const fit = said.screen ? one.fit : refitted(one.fit, said.took, said.room);
        const changed = fit !== one.fit || said.screen !== one.screen;
        one.fit = fit;
        one.screen = said.screen;
        turn(id, 'shown');
        if (changed) redraw();
      }
    };
    window.addEventListener('message', hear);
    return () => {
      window.removeEventListener('message', hear);
      for (const one of held.current.values()) clearTimeout(one.timer);
    };
  }, [word]);
  // The box another size: each page is measured in it afresh.
  useLayoutEffect(() => {
    for (const one of held.current.values()) one.fit = UNFITTED;
    redraw();
  }, [box.w, box.h]);
  return {
    of,
    turn,
    frame: (id: string) => (at: HTMLIFrameElement | null) => void (at ? frames.current.set(id, at) : frames.current.delete(id)),
    frameOf: (id: string | null) => (id === null ? null : (frames.current.get(id) ?? null)),
    /** Loaded: its page has a moment to say it is the one asked for. */
    loaded: (id: string) => of(id).load.state === 'loading' && wait(id, PREVIEW_SAY_MS),
  };
}

/**
 * Holds still what is round a frame whose page takes the keyboard by itself: the browser scrolls every box round the
 * frame to show it. A scroll with the keyboard in the frame and no input of the person's just before is put back.
 */
function useHeldStill(box: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const at = box.current;
    if (!at) return;
    const around: HTMLElement[] = [];
    for (let up = at.parentElement; up; up = up.parentElement) around.push(up);
    const kept = new Map(around.map((one) => [one, [one.scrollTop, one.scrollLeft] as const]));
    let theirs = -Infinity;
    const touched = () => void (theirs = performance.now());
    const scrolled = (event: Event) => {
      const one = event.currentTarget as HTMLElement;
      const byFrame = document.activeElement?.tagName === 'IFRAME' && at.contains(document.activeElement) && performance.now() - theirs > 600;
      if (!byFrame) return void kept.set(one, [one.scrollTop, one.scrollLeft]);
      const [top, left] = kept.get(one) ?? [0, 0];
      if (one.scrollTop !== top || one.scrollLeft !== left) one.scrollTo({ top, left, behavior: 'instant' });
    };
    const inputs = ['wheel', 'keydown', 'pointerdown', 'touchstart'] as const;
    for (const kind of inputs) window.addEventListener(kind, touched, { capture: true, passive: true });
    for (const one of around) one.addEventListener('scroll', scrolled, { passive: true });
    return () => {
      for (const kind of inputs) window.removeEventListener(kind, touched, { capture: true });
      for (const one of around) one.removeEventListener('scroll', scrolled);
    };
  }, []);
}

/** Whether a thing is seen large: the same element in the browser's top layer, so a page in it goes on; Esc comes back. */
function useLarge(shown: RefObject<HTMLElement | null>) {
  const [large, setLarge] = useState(false);
  useLayoutEffect(() => {
    const at = shown.current;
    if (!large || !at) return;
    at.popover = 'manual';
    at.showPopover();
    const back = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault();
      event.stopPropagation();
      setLarge(false);
    };
    at.addEventListener('keydown', back);
    return () => {
      at.removeEventListener('keydown', back);
      at.popover = null;
    };
  }, [large]);
  return { large, turn: () => setLarge((was) => !was) };
}

export interface PreviewLook {
  /** The app's word for its messages to a framed page (its id), as for a palette's. */
  word: string;
  /** What it is, said to a screen reader. */
  label: string;
  /** Over the preview, before its tools: what is previewed, and which version of it. */
  title?: ComponentChildren;
  version?: ComponentChildren;
  /** Being made: what is said in the box until a page is there, and over it while the next is made. */
  making?: ComponentChildren;
  /** Said where there is nothing to preview. */
  none?: string;
  /** The app's own tools after the page's colours: given the page shown, the palette it says and the colours set on it. */
  tools?: (shown: { page: PreviewPage; palette: readonly PaletteColour[] | null; colours: Readonly<Record<string, string>> }) => ComponentChildren;
  /** Told the colours set on a page, by name, as they change. */
  onColours?: (page: string, colours: Readonly<Record<string, string>>) => void;
  /** No colours in the bar, though the page says a palette. */
  plain?: boolean;
  /** The policy ahead of a page given as `html`, and what a page may do beyond its scripts. */
  policy?: string;
  may?: readonly FrameMay[];
}

export interface PreviewBoxProps extends PreviewLook {
  /** Every page there is to show, each loaded once and kept; the one shown is `at`, by its name. */
  pages: readonly PreviewPage[];
  at: string | null;
  /** Whose the page is, under it (a choice's words). */
  said?: ComponentChildren;
  /** Seen large, and turned, by whoever holds more than the box (a choice, with its options); the box's own without it. */
  large?: { large: boolean; turn: () => void };
}

/**
 * A box that shows a page or a picture whole, with its bar of tools over it and larger by a press.
 * @panel
 * @also preview, website preview, picture shown whole, thumbnail
 */
export function PreviewBox({ pages, at, word, label, title, version, making, none = 'Nothing to preview yet.', said, tools, onColours, plain = false, policy, may, large: held }: PreviewBoxProps) {
  const whole = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const own = useLarge(whole);
  const { large, turn } = held ?? own;
  const [box, setBox] = useState<Size>({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const one = stage.current;
    if (!one) return;
    const measure = () => setBox((was) => (was.w === one.clientWidth && was.h === one.clientHeight ? was : { w: one.clientWidth, h: one.clientHeight }));
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(one);
    return () => watch.disconnect();
  }, []);
  useHeldStill(stage);
  const kept = usePages(pages, word, box);
  const page = pages.find((one) => one.id === at) ?? null;
  const made = page && (page.src !== undefined || page.html !== undefined) ? page : null;
  const load = made ? kept.of(made.id).load : null;

  // The colours set on each page, kept by its name: looked at again, it is as it was left.
  const [colours, setColours] = useState<Record<string, Record<string, string>>>({});
  const set = (made && colours[made.id]) || {};
  const change = (next: Record<string, string>) => {
    if (!made) return;
    setColours((was) => ({ ...was, [made.id]: next }));
    onColours?.(made.id, next);
  };

  const placed = (one: PreviewPage): Record<string, string> | undefined => {
    const { fit, screen } = kept.of(one.id);
    const natural = one.screen || screen ? PREVIEW_SCREEN : fit.size;
    if (!natural || !box.w || !box.h) return undefined;
    const { by, left, top } = scaledInto(box, natural);
    return { width: `${natural.w}px`, height: `${natural.h}px`, left: `${left}px`, top: `${top}px`, transform: `scale(${by})` };
  };
  const address = (one: PreviewPage) => {
    const { asked } = kept.of(one.id).load;
    if (!asked || !one.src || one.src.startsWith('data:')) return one.src;
    const [path, hash = ''] = one.src.split('#');
    return `${path}${path!.includes('?') ? '&' : '?'}again=${asked}${hash && `#${hash}`}`;
  };
  return (
    <section ref={whole} class="mg-preview" data-large={large && !held ? '' : undefined} aria-label={label}>
      <PreviewBar key={made?.id ?? ''} frame={() => kept.frameOf(made?.id ?? null)} word={word} page={made} title={title} version={version} tools={tools} plain={plain} colours={set} onChange={change} />
      <div ref={stage} class="mg-preview-stage" data-state={making !== undefined && !made ? 'making' : (load?.state ?? 'none')}>
        {pages.map((one) => {
          if (one.src === undefined && one.html === undefined) return null;
          const { load } = kept.of(one.id);
          const away = one.id !== at || load.state !== 'shown';
          const name = one.label ?? label;
          if (one.picture) return <img key={`${one.id} ${load.asked}`} class="mg-preview-page is-picture" src={address(one)} alt={away ? '' : name} data-page={one.id} data-away={away || undefined} onLoad={() => kept.turn(one.id, 'shown')} onError={() => kept.turn(one.id, 'missed')} />;
          const held = kept.of(one.id);
          const given = one.html === undefined ? { src: address(one) } : { srcdoc: (held.written = writtenPage(held.written, one.html, word, one.screen, policy)).srcdoc };
          const style = placed(one);
          return (
            <iframe
              key={`${one.id} ${load.asked}`}
              ref={kept.frame(one.id)}
              class="mg-preview-page"
              {...given}
              title={name}
              sandbox={frameSandbox(may)}
              referrerpolicy="no-referrer"
              style={style}
              data-page={one.id}
              data-scaled={style ? '' : undefined}
              data-away={away || undefined}
              inert={away}
              aria-hidden={away}
              tabIndex={away ? -1 : 0}
              onLoad={() => kept.loaded(one.id)}
            />
          );
        })}
        {making !== undefined ? (
          <div class="mg-preview-making" data-over={made ? '' : undefined}>
            <Standing>{making}</Standing>
          </div>
        ) : !made ? (
          <p class="mg-preview-none">{none}</p>
        ) : load?.state === 'failed' ? (
          <div class="mg-preview-none" role="alert">
            <p>This page could not be shown.</p>
            <button type="button" class="mg-control mg-button" onClick={() => kept.turn(made.id, 'retry')}>
              Try again
            </button>
          </div>
        ) : null}
        {made && load?.state === 'shown' && (
          <button type="button" class="mg-icon-button mg-preview-larger" aria-label={large ? 'Back to its size' : 'See it large'} aria-pressed={large} {...tooltip(large ? 'Back to its size' : 'See it large', large ? 'Esc' : undefined)} onClick={turn}>
            <svg class="mg-icon" viewBox="0 0 16 16" aria-hidden="true">
              <path d={large ? 'M6.5 2.5v4h-4M9.5 13.5v-4h4' : 'M9.5 2.5h4v4M6.5 13.5h-4v-4'} />
            </svg>
          </button>
        )}
      </div>
      {said !== undefined && said !== null && (
        <p class="mg-preview-said" aria-live="polite">
          {said}
        </p>
      )}
    </section>
  );
}

/** What is over the page: what it is, its colours, the app's tools; nothing where there is none of them. */
function PreviewBar({ frame, word, page, title, version, tools, plain, colours, onChange }: { frame: () => HTMLIFrameElement | null; word: string; page: PreviewPage | null; title?: ComponentChildren; version?: ComponentChildren; tools?: PreviewLook['tools']; plain: boolean; colours: Record<string, string>; onChange: (colours: Record<string, string>) => void }) {
  const now = useRef(frame);
  now.current = frame;
  const at = useRef<RefObject<HTMLIFrameElement | null>>({
    get current() {
      return now.current();
    },
  } as RefObject<HTMLIFrameElement | null>);
  const palette = useFramePalette(at.current, word, colours);
  const own = page && tools ? tools({ page, palette, colours }) : null;
  const named = title !== undefined || version !== undefined;
  if (!named && !own && (plain || !palette?.length)) return null;
  return (
    <div class="mg-preview-bar">
      {named && (
        <p class="mg-preview-name">
          {title !== undefined && <strong>{title}</strong>}
          {version !== undefined && <span class="mg-preview-version">Version {version}</span>}
        </p>
      )}
      <PaletteBar palette={plain ? null : palette} colours={colours} onChange={(name, colour) => onChange({ ...colours, [name]: colour })} onReset={() => onChange({})} label="Tools for what is shown">
        {own}
      </PaletteBar>
    </div>
  );
}

export interface PreviewChoiceProps extends PreviewLook {
  options: readonly PreviewOption[];
  /** The question's own page, shown until a choice with one is looked at. */
  own?: PreviewPage | null;
  /** Those chosen, by their ids: the app's. */
  chosen: readonly string[];
  /** One pressed: the app chooses it; `add` where it is to be added to what is chosen (several, or Shift or Ctrl held). */
  onChoose: (id: string, add: boolean) => void;
  /** Any that apply, rather than one. */
  several?: boolean;
  /** How long the pointer rests on a choice before it is previewed, in ms. */
  restMs?: number;
  /** The element that names the question, where the app draws it; `label` otherwise. */
  labelledBy?: string;
  /** Under the choices: a hint, or the app's own. */
  children?: ComponentChildren;
}

/**
 * A choice with a live preview beside it: the choices in a column, numbered, the one previewed marked apart from
 * those chosen. The preview is of the choice last looked at, by the pointer once it has rested there or by the
 * keys, and stays as the pointer goes into it. Beside its choices where there is room, above them where there is
 * not.
 * @panel
 * @also compare designs, choose a layout, options with a preview
 */
export function PreviewChoice({ options, own = null, chosen, onChoose, several = false, restMs = 160, labelledBy, children, label, ...look }: PreviewChoiceProps) {
  const id = useId();
  const all = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const large = useLarge(all);
  const [looked, setLooked] = useState<string | null>(null);
  const rest = useRef<{ id: string; x: number; y: number; timer: ReturnType<typeof setTimeout> } | null>(null);
  const off = () => {
    if (rest.current) clearTimeout(rest.current.timer);
    rest.current = null;
  };
  useEffect(() => off, []);
  const { page, of } = previewOf(options, own, looked, chosen);
  const pages = [...(own ? [own] : []), ...options.flatMap((one) => (one.page ? [one.page] : []))].filter((one, i, every) => every.findIndex((other) => other.id === one.id) === i);
  const over = (option: string, event: PointerEvent) => {
    if (event.pointerType === 'touch') return;
    const was = rest.current;
    if (was?.id === option) {
      const [dx, dy] = [event.clientX - was.x, event.clientY - was.y];
      if (Math.abs(dx) + Math.abs(dy) < 3) return;
      const [box, here] = [all.current!.querySelector('.mg-preview-stage')!.getBoundingClientRect(), list.current!.getBoundingClientRect()];
      const side = box.right <= here.left + 1 ? 'left' : box.left >= here.right - 1 ? 'right' : box.bottom <= here.top + 1 ? 'above' : 'below';
      [was.x, was.y] = [event.clientX, event.clientY];
      // Still resting where it is, unless it is on its way to the preview: then it begins to rest again.
      if (!towardsPreview(dx, dy, side)) return;
    }
    off();
    rest.current = { id: option, x: event.clientX, y: event.clientY, timer: setTimeout(() => setLooked(option), restMs) };
  };
  const choose = (option: PreviewOption, event: MouseEvent | KeyboardEvent) => {
    if (option.disabled) return;
    onChoose(option.id, several || event.shiftKey || event.ctrlKey || event.metaKey);
  };
  const buttons = () => [...(list.current?.querySelectorAll<HTMLButtonElement>('.mg-preview-option') ?? [])];
  const keys = (event: KeyboardEvent) => {
    if ((event.target as Element).closest('input, textarea, select, [contenteditable], .mg-popup')) return;
    if (/^[0-9]$/.test(event.key) && !event.ctrlKey && !event.metaKey && !event.altKey) {
      const option = options[event.key === '0' ? 9 : Number(event.key) - 1];
      if (!option) return;
      event.preventDefault();
      off();
      setLooked(option.id);
      return choose(option, event);
    }
    if (!list.current?.contains(event.target as Node)) return;
    const every = buttons();
    const at = every.indexOf(document.activeElement as HTMLButtonElement);
    const to = { ArrowDown: at + 1, ArrowRight: at + 1, ArrowUp: at - 1, ArrowLeft: at - 1, Home: 0, End: every.length - 1 }[event.key];
    if (to === undefined || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    every[(to + every.length) % every.length]?.focus();
  };
  // One stop of Tab: the one chosen last, the one looked at, else the first.
  const stop = options.find((one) => one.id === looked)?.id ?? chosen.at(-1) ?? options[0]?.id;
  const name = options.find((one) => one.id === of)?.label;
  return (
    <div ref={all} class="mg-previewchoice" data-large={large.large ? '' : undefined} onKeyDown={keys}>
      <div class="mg-previewchoice-in">
        <PreviewBox {...look} label={`${label}: a preview`} pages={pages} at={page?.id ?? null} said={name ?? null} large={large} />
        <div class="mg-previewchoice-side">
          <div ref={list} id={id} class="mg-preview-options" role={several ? 'group' : 'radiogroup'} aria-label={labelledBy ? undefined : label} aria-labelledby={labelledBy}>
            {options.map((one, nth) => {
              const on = chosen.includes(one.id);
              return (
                <button
                  key={one.id}
                  type="button"
                  class="mg-preview-option"
                  role={several ? 'checkbox' : 'radio'}
                  aria-checked={on}
                  aria-disabled={one.disabled || undefined}
                  data-option={one.id}
                  data-previewed={one.id === of || undefined}
                  tabIndex={one.id === stop ? 0 : -1}
                  onClick={(event) => choose(one, event)}
                  onFocus={() => (off(), setLooked(one.id))}
                  onPointerEnter={(event) => over(one.id, event)}
                  onPointerMove={(event) => over(one.id, event)}
                  onPointerLeave={off}
                >
                  <span class="mg-preview-key" aria-hidden="true">
                    {on ? '✓' : nth < 9 ? nth + 1 : nth === 9 ? 0 : ''}
                  </span>
                  <span class="mg-preview-words">{one.label}</span>
                  {one.id === of && <span class="mg-preview-mark">Previewed</span>}
                </button>
              );
            })}
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
