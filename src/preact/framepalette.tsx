// The host's side of a framed page's palette (moonglass-102, `core/framepalette.ts`), and its bar. `useFramePalette` says
// hello to the page in a frame as it loads, hears the palette that frame says (and no other), and gives it the colours
// the app holds whenever they change; `usePalette` holds them itself, with Reset. `PaletteBar` is a row an app adds
// its own tools to, the palette's swatches first: each with its name, a press opening the kit's `ColourField` on it
// with its picker open, the frame taking the colour as it moves; Reset puts the page's own back. Nothing is drawn of
// a palette where the frame says none.
//
//   const frame = useRef<HTMLIFrameElement>(null);
//   const colours = usePalette(frame, hostWord);
//   <PaletteBar palette={colours.palette} colours={colours.set} onChange={colours.change} onReset={colours.reset} />
//   <iframe ref={frame} sandbox="allow-scripts" src={wayIn} />

import type { ComponentChildren, RefObject } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { PaletteColour } from '../core/framepalette.ts';
import { paletteHeard, paletteHello, paletteSet } from '../core/framepalette.ts';
import { ColourField } from './fields.tsx';

/**
 * The palette the page in `frame` says, heard from that frame alone, or `null` before it has said one; the page is
 * given `colours` (by name; a name left out is the page's own) as it says it and whenever they change.
 */
export function useFramePalette(frame: RefObject<HTMLIFrameElement | null>, word: string, colours: Readonly<Record<string, string>>): PaletteColour[] | null {
  const [palette, setPalette] = useState<PaletteColour[] | null>(null);
  const now = useRef(colours);
  now.current = colours;
  useEffect(() => {
    const hear = (event: MessageEvent) => {
      const target = frame.current?.contentWindow;
      if (!target || event.source !== target) return;
      const said = paletteHeard(event.data, word);
      if (!said) return;
      setPalette((was) => (JSON.stringify(was) === JSON.stringify(said) ? was : said));
      target.postMessage(paletteSet(word, now.current), '*');
    };
    // A frame's load does not bubble: heard on the way down, and the page asked again.
    const loaded = (event: Event) => {
      if (event.target !== frame.current) return;
      setPalette(null);
      frame.current?.contentWindow?.postMessage(paletteHello(word), '*');
    };
    window.addEventListener('message', hear);
    document.addEventListener('load', loaded, true);
    frame.current?.contentWindow?.postMessage(paletteHello(word), '*');
    return () => {
      window.removeEventListener('message', hear);
      document.removeEventListener('load', loaded, true);
    };
  }, [frame, word]);
  const given = JSON.stringify(colours);
  useEffect(() => {
    if (palette) frame.current?.contentWindow?.postMessage(paletteSet(word, colours), '*');
  }, [given, palette, word]);
  return palette;
}

/** A frame's palette with the colours set on it held here: a change by name, and Reset to the page's own. */
export function usePalette(frame: RefObject<HTMLIFrameElement | null>, word: string) {
  const [set, setSet] = useState<Record<string, string>>({});
  const palette = useFramePalette(frame, word, set);
  return {
    palette,
    set,
    change: (name: string, colour: string) => setSet((was) => ({ ...was, [name]: colour })),
    reset: () => setSet({}),
  };
}

export interface PaletteBarProps {
  /** The palette the page said, or `null` (or empty) for none: then only the app's tools are drawn. */
  palette: readonly PaletteColour[] | null;
  /** The colours set, by name; a name not here is the page's own. */
  colours: Readonly<Record<string, string>>;
  /** A colour moved, as hex, as it moves. */
  onChange: (name: string, colour: string) => void;
  /** Reset: the page's own colours back. */
  onReset: () => void;
  /** What the bar says at its end (the app's: what was told, a state), faint. */
  said?: ComponentChildren;
  /** The app's own tools, after the colours. */
  children?: ComponentChildren;
  label?: string;
}

/** The row of tools over a framed page, its colours first; nothing at all where there is neither a palette nor a tool. */
export function PaletteBar({ palette, colours, onChange, onReset, said, children, label = 'Tools for the page' }: PaletteBarProps) {
  const [editing, setEditing] = useState<string | null>(null);
  const field = useRef<HTMLDivElement>(null);
  const holder = useRef<HTMLDivElement>(null);
  const shown = palette ?? [];
  const one = shown.find((each) => each.name === editing) ?? null;
  // The field opens with its picker, so the colour is moved at once.
  useEffect(() => {
    if (one) requestAnimationFrame(() => field.current?.querySelector<HTMLButtonElement>('.mg-colour-swatch:not([aria-expanded="true"])')?.click());
  }, [one?.name]);
  // A palette that no longer has the colour being changed: back to the swatches.
  useEffect(() => {
    if (editing && !shown.some((each) => each.name === editing)) setEditing(null);
  }, [shown.map((each) => each.name).join('|')]);
  const hasTools = children !== undefined && children !== null && children !== false;
  if (!shown.length && !hasTools) return null;
  const anySet = shown.some((each) => colours[each.name] !== undefined && colours[each.name]!.toLowerCase() !== each.value);
  const done = () => {
    const name = editing;
    setEditing(null);
    requestAnimationFrame(() => holder.current?.querySelector<HTMLElement>(`.mg-colourbar-swatch[data-name="${CSS.escape(name ?? '')}"]`)?.focus());
  };
  return (
    <div class="mg-colourbar" role="group" aria-label={label} ref={holder}>
      {shown.length > 0 && (
        <div class="mg-colourbar-colours" role="group" aria-label="Its colours" onKeyDown={(event) => one && event.key === 'Escape' && !event.defaultPrevented && (event.preventDefault(), done())}>
          {one ? (
            <div class="mg-colourbar-editing mg-fields-small" ref={field}>
              <span class="mg-colourbar-name">{one.name}</span>
              <ColourField value={colours[one.name] ?? one.value} onChange={(hex) => onChange(one.name, hex)} label={`The colour ${one.name}`} swatches={[...new Set(shown.map((each) => each.value))]} />
              <button type="button" class="mg-button quiet mg-colourbar-done" onClick={done} data-tip="Back to the colours" data-tip-key="Esc">
                Done
              </button>
            </div>
          ) : (
            <>
              <span class="mg-colourbar-said">Colours</span>
              <div class="mg-colourbar-swatches">
                {shown.map((each) => {
                  const value = colours[each.name] ?? each.value;
                  return (
                    <button key={each.name} type="button" class="mg-colourbar-swatch" data-name={each.name} data-set={value.toLowerCase() !== each.value ? '' : undefined} onClick={() => setEditing(each.name)} data-tip={`${each.name}: ${value}`}>
                      <span class="mg-colourbar-chip" style={{ background: value }} />
                      <span class="mg-colourbar-swatch-name">{each.name}</span>
                    </button>
                  );
                })}
              </div>
            </>
          )}
          {anySet && (
            <button type="button" class="mg-button quiet mg-colourbar-reset" onClick={() => (setEditing(null), onReset())} data-tip="Put back the page's own colours">
              Reset
            </button>
          )}
        </div>
      )}
      {hasTools && <div class="mg-colourbar-tools">{children}</div>}
      {said !== undefined && said !== null && said !== false && (
        <span class="mg-colourbar-told" role="status" aria-live="polite">
          {said}
        </span>
      )}
    </div>
  );
}
