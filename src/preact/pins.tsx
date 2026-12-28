// Pinned comments over any surface (a canvas, a frame, a picture): in comment mode a click on the surface opens a small
// dialogue there with the composer, and Post pins a numbered marker at the spot. A marker opens its thread: what was
// said there, back and forth, a composer to answer, and Resolve, which folds it away (kept; "Show resolved" brings it
// back). It keeps no pins itself: the editor hands them in and is told what was posted, answered and resolved.
// Markers stay where they were put as the surface is resized (they are placed by fractions of its box). Esc closes
// a dialogue; a marker is a button, reached with Tab.
//
// A comment may be on an area (moonglass-131): in comment mode a drag draws a box and the draft opens at its corner,
// a click is still a spot; by the keys, with the keyboard on the surface, the arrows move a cursor, Enter begins a box
// and Enter again ends it (a spot where it did not move), Esc leaves it. A pin on an area is drawn as its box, faint,
// its number at its corner, lighter while its marker is pointed at or open.

import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Pin, PinArea } from '../core/pins.ts';
import { focusLater } from '../core/keyboard.ts';
import { AREA_DRAG_PX, areaOf, cursorMoved, isArea, shownPins, sideOf, spotOf } from '../core/pins.ts';
import type { Sent } from './composer.tsx';
import { Composer } from './composer.tsx';
import { presenceProps, usePresence } from './presence.tsx';

export interface PinsProps {
  pins: readonly Pin[];
  /** Comment mode: a click on the surface places a pin instead of reaching it. */
  active: boolean;
  /** Told a new pin's spot (with its width and height where it is on an area) and what was written there; false (or a
   *  promise of it) keeps the dialogue open. */
  onCreate: (spot: { x: number; y: number; w?: number; h?: number }, sent: Sent) => void | boolean | Promise<void | boolean>;
  onReply: (id: string, sent: Sent) => void | boolean | Promise<void | boolean>;
  onResolve: (id: string, resolved: boolean) => void;
  /** Who is who in a thread: `person` and the others' names, as they are to be shown. */
  names?: Record<string, string>;
  /** Told when a click placed a draft, for the editor to leave comment mode, say, or to look at what is there. */
  onPlace?: (spot: { x: number; y: number }) => void;
  children: ComponentChildren;
  label?: string;
  /** The browser's own spell check in the pins' boxes; off until an app asks for it. */
  spellcheck?: boolean;
}

type Open = { kind: 'new'; x: number; y: number; w?: number; h?: number } | { kind: 'pin'; id: string } | null;

/**
 * Comments pinned on a picture or a design: a pin on a spot or an area, its thread opened beside it.
 * @panel
 * @also annotate a photo, mark a spot on a picture, review a design, feedback
 * @not comments on a spot or an area; it does not mark a stretch of time.
 */
export function Pins({ pins, active, onCreate, onReply, onResolve, names = {}, onPlace, children, label = 'Comments', spellcheck }: PinsProps) {
  const [open, setOpenDrawn] = useState<Open>(null);
  const [resolvedToo, setResolvedToo] = useState(false);
  const layer = useRef<HTMLDivElement>(null);
  const nameOf = (who: string) => names[who] ?? (who === 'person' ? 'You' : who);
  // What is open as asked, before it is drawn: Esc is heard from the instant a thread or a draft is asked to open, not
  // from when it is drawn, so one pressed in the same frame as the press that opened it closes it (moonglass-129).
  const asked = useRef<Open>(null);
  const setOpen = (next: Open) => {
    asked.current = next;
    setOpenDrawn(next);
  };

  useEffect(() => {
    const shut = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || (!press.current && !asked.current)) return;
      event.preventDefault();
      event.stopPropagation();
      // A press still held is called off first, wherever the keyboard is: its release and the click that ends it do
      // nothing, neither an area nor a spot (moonglass-133).
      if (press.current) {
        press.current = null;
        spent.current = true;
        setDrawing(null);
      } else setOpen(null);
    };
    window.addEventListener('keydown', shut, true);
    return () => window.removeEventListener('keydown', shut, true);
  }, []);
  useEffect(() => {
    if (!active && open?.kind === 'new') setOpen(null);
  }, [active]);

  // An area being drawn, by the pointer or the keys, and the keys' cursor; a press that became a drag or was called off,
  // whose click is not a spot.
  const [drawing, setDrawing] = useState<PinArea | null>(null);
  const [cursor, setCursor] = useState<{ x: number; y: number } | null>(null);
  const [pointed, setPointed] = useState<string | null>(null);
  const press = useRef<{ x: number; y: number; px: number; py: number; dragging: boolean } | null>(null);
  const spent = useRef(false);
  const keyed = useRef<{ x: number; y: number } | null>(null);
  const spotIn = (event: { clientX: number; clientY: number }) => spotOf(event.clientX, event.clientY, layer.current!.getBoundingClientRect());
  // A draft's composer is given the keyboard as it is drawn, so what is typed next is the comment.
  const toComposer = () => focusLater(() => layer.current?.querySelector<HTMLElement>('.mg-pin-dialog textarea'));
  const draft = (area: PinArea) => {
    const spot = isArea(area) ? area : { x: area.x, y: area.y };
    setOpen({ kind: 'new', ...spot });
    onPlace?.({ x: spot.x, y: spot.y });
    toComposer();
  };
  useEffect(() => {
    if (active) return;
    press.current = null;
    keyed.current = null;
    setDrawing(null);
    setCursor(null);
  }, [active]);
  const down = (event: PointerEvent) => {
    if (!active || event.button !== 0 || event.target !== layer.current) return;
    press.current = { ...spotIn(event), px: event.clientX, py: event.clientY, dragging: false };
    spent.current = false;
    layer.current?.setPointerCapture?.(event.pointerId);
  };
  const move = (event: PointerEvent) => {
    const from = press.current;
    if (!from) return;
    if (!from.dragging && Math.hypot(event.clientX - from.px, event.clientY - from.py) < AREA_DRAG_PX) return;
    from.dragging = true;
    setDrawing(areaOf(from, spotIn(event)));
  };
  const up = (event: PointerEvent) => {
    const from = press.current;
    press.current = null;
    if (!from?.dragging) return;
    spent.current = true;
    setDrawing(null);
    draft(areaOf(from, spotIn(event)));
  };
  // Taken by the browser (a touch become a scroll): no release comes, and nothing is placed.
  const lost = () => {
    if (!press.current) return;
    press.current = null;
    setDrawing(null);
  };
  const keys = (event: KeyboardEvent) => {
    if (!active || event.target !== layer.current || event.ctrlKey || event.metaKey || event.altKey) return;
    const here = cursor ?? { x: 0.5, y: 0.5 };
    if (event.key.startsWith('Arrow')) {
      event.preventDefault();
      const next = cursorMoved(here, event.key);
      setCursor(next);
      if (keyed.current) setDrawing(areaOf(keyed.current, next));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (!keyed.current) {
        keyed.current = here;
        setCursor(here);
        setDrawing(areaOf(here, here));
        return;
      }
      const area = areaOf(keyed.current, here);
      keyed.current = null;
      setDrawing(null);
      setCursor(null);
      draft(area);
    } else if (event.key === 'Escape' && keyed.current) {
      event.preventDefault();
      event.stopPropagation();
      keyed.current = null;
      setDrawing(null);
    }
  };

  const place = (event: MouseEvent) => {
    if (!active || !layer.current) return;
    event.preventDefault();
    // The click a drag ends with is the drag's (its area is the draft), and one called off by Esc is nothing.
    if (spent.current) {
      spent.current = false;
      return;
    }
    const spot = spotOf(event.clientX, event.clientY, layer.current.getBoundingClientRect());
    setOpen({ kind: 'new', ...spot });
    onPlace?.(spot);
    toComposer();
  };
  const shown = shownPins(pins, resolvedToo);
  // The dialogue pops from its pin and leaves the same way, drawn as it was while it leaves.
  const last = useRef<Open>(null);
  if (open) last.current = open;
  const drawn = open ?? last.current;
  const chosen = drawn?.kind === 'pin' ? pins.find((one) => one.id === drawn.id) : undefined;
  const at = drawn?.kind === 'new' ? drawn : chosen;
  const side = at ? sideOf(at.x, at.y) : null;
  const dialog = usePresence(Boolean(open), { kind: 'pop', origin: side ? `${side.down === 'down' ? 'top' : 'bottom'} ${side.across === 'right' ? 'left' : 'right'}` : undefined });
  const resolvedCount = pins.filter((one) => one.resolved).length;

  return (
    <div class={`mg-pins ${active ? 'is-active' : ''}`} aria-label={label}>
      {children}
      <div
        class="mg-pins-layer"
        ref={layer}
        onClick={place}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={lost}
        onKeyDown={keys}
        tabIndex={active ? 0 : undefined}
        aria-label={active ? 'Place a comment: a press for a spot or a drag for an area; the arrows move, Enter begins an area and Enter ends it, Esc leaves it' : undefined}
        aria-hidden={!active && !shown.length}
      >
        {shown
          .filter((one) => isArea(one) && !one.resolved)
          .map((one) => (
            <div
              key={`area-${one.id}`}
              class={`mg-pin-area ${pointed === one.id || (open?.kind === 'pin' && open.id === one.id) ? 'is-lit' : ''}`}
              data-pin={one.id}
              style={{ left: `${one.x * 100}%`, top: `${one.y * 100}%`, width: `${one.w! * 100}%`, height: `${one.h! * 100}%` }}
              aria-hidden="true"
            />
          ))}
        {open?.kind === 'new' && isArea(open) && <div class="mg-pin-area is-lit is-draft" style={{ left: `${open.x * 100}%`, top: `${open.y * 100}%`, width: `${open.w! * 100}%`, height: `${open.h! * 100}%` }} aria-hidden="true" />}
        {drawing && <div class="mg-pin-area is-drawing" style={{ left: `${drawing.x * 100}%`, top: `${drawing.y * 100}%`, width: `${drawing.w * 100}%`, height: `${drawing.h * 100}%` }} aria-hidden="true" />}
        {cursor && <div class="mg-pin-cursor" style={{ left: `${cursor.x * 100}%`, top: `${cursor.y * 100}%` }} aria-hidden="true" />}
        {shown.map((one) => (
          <button
            key={one.id}
            type="button"
            class={`mg-pin ${one.resolved ? 'is-resolved' : ''} ${open?.kind === 'pin' && open.id === one.id ? 'is-open' : ''}`}
            style={{ left: `${one.x * 100}%`, top: `${one.y * 100}%` }}
            aria-label={`Pin ${one.number}${one.resolved ? ', resolved' : ''}: ${one.thread[0]?.text ?? ''}`}
            data-pin={one.id}
            onPointerEnter={() => setPointed(one.id)}
            onPointerLeave={() => setPointed((was) => (was === one.id ? null : was))}
            onClick={(event) => {
              event.stopPropagation();
              const now = asked.current;
              setOpen(now?.kind === 'pin' && now.id === one.id ? null : { kind: 'pin', id: one.id });
            }}
          >
            {one.number}
          </button>
        ))}
        {open?.kind === 'new' && <span class="mg-pin is-draft" style={{ left: `${open.x * 100}%`, top: `${open.y * 100}%` }} aria-hidden="true" />}
        {dialog.rendered && at && side && (
          <div
            {...presenceProps(dialog, `mg-pin-dialog to-${side.across} to-${side.down}`)}
            style={{ ...dialog.style, left: `${at.x * 100}%`, top: `${at.y * 100}%` }}
            role="dialog"
            aria-label={drawn?.kind === 'new' ? 'A new comment' : `Pin ${chosen?.number}`}
            onClick={(event) => event.stopPropagation()}
          >
            {chosen && (
              <>
                <div class="mg-pin-head">
                  <span>Pin {chosen.number}</span>
                  <button type="button" class="mg-pin-resolve" onClick={() => onResolve(chosen.id, !chosen.resolved)}>
                    {chosen.resolved ? 'Reopen' : 'Resolve'}
                  </button>
                </div>
                <ol class="mg-pin-thread">
                  {chosen.thread.map((said, index) => (
                    <li key={index} class={said.who === 'person' ? 'is-person' : 'is-other'}>
                      <span class="mg-pin-who">{nameOf(said.who)}</span>
                      <span class="mg-pin-text">{said.text}</span>
                    </li>
                  ))}
                </ol>
                {chosen.note && <p class="mg-pin-note">{chosen.note}</p>}
              </>
            )}
            <Composer
              key={drawn?.kind === 'new' ? `new-${drawn.x}-${drawn.y}` : chosen?.id}
              label={drawn?.kind === 'new' ? 'Your comment' : 'Answer in this thread'}
              placeholder={drawn?.kind === 'new' ? 'What should change here?' : 'Answer'}
              rows={5}
              spellcheck={spellcheck}
              onSend={async (sent) => {
                const kept = open?.kind === 'new' ? await onCreate(isArea(open) ? { x: open.x, y: open.y, w: open.w!, h: open.h! } : { x: open.x, y: open.y }, sent) : chosen ? await onReply(chosen.id, sent) : true;
                if (kept === false) return false;
              }}
              // A new pin kept, its box is put away, unless written in since or another is open by now (moonglass-389).
              onTaken={(left) => {
                if (!left && open?.kind === 'new' && asked.current === open) setOpen(null);
              }}
            />
          </div>
        )}
      </div>
      {resolvedCount > 0 && (
        <button type="button" class="mg-pins-resolved" onClick={() => setResolvedToo(!resolvedToo)}>
          {resolvedToo ? 'Hide resolved' : `Show resolved (${resolvedCount})`}
        </button>
      )}
    </div>
  );
}
