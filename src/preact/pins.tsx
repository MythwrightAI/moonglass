// Pinned comments over any surface (a canvas, a frame, a picture): in comment mode a click on the surface opens a small
// dialogue there with the composer, and Post pins a numbered marker at the spot. A marker opens its thread: what was
// said there, back and forth, a composer to answer, and Resolve, which folds it away (kept; "Show resolved" brings it
// back). It keeps no pins itself: the editor hands them in and is told what was posted, answered and resolved.
// Markers stay where they were put as the surface is resized (they are placed by fractions of its box). Esc closes
// a dialogue; a marker is a button, reached with Tab.

import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Pin } from '../core/pins.ts';
import { shownPins, sideOf, spotOf } from '../core/pins.ts';
import type { Sent } from './composer.tsx';
import { Composer } from './composer.tsx';
import { presenceProps, usePresence } from './presence.tsx';

export interface PinsProps {
  pins: readonly Pin[];
  /** Comment mode: a click on the surface places a pin instead of reaching it. */
  active: boolean;
  /** Told a new pin's spot and what was written there; false (or a promise of it) keeps the dialogue open. */
  onCreate: (spot: { x: number; y: number }, sent: Sent) => void | boolean | Promise<void | boolean>;
  onReply: (id: string, sent: Sent) => void | boolean | Promise<void | boolean>;
  onResolve: (id: string, resolved: boolean) => void;
  /** Who is who in a thread: `person` and the others' names, as they are to be shown. */
  names?: Record<string, string>;
  /** Told when a click placed a draft, for the editor to leave comment mode, say, or to look at what is there. */
  onPlace?: (spot: { x: number; y: number }) => void;
  children: ComponentChildren;
  label?: string;
}

type Open = { kind: 'new'; x: number; y: number } | { kind: 'pin'; id: string } | null;

export function Pins({ pins, active, onCreate, onReply, onResolve, names = {}, onPlace, children, label = 'Comments' }: PinsProps) {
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
      if (event.key !== 'Escape' || !asked.current) return;
      event.preventDefault();
      event.stopPropagation();
      setOpen(null);
    };
    window.addEventListener('keydown', shut, true);
    return () => window.removeEventListener('keydown', shut, true);
  }, []);
  useEffect(() => {
    if (!active && open?.kind === 'new') setOpen(null);
  }, [active]);

  const place = (event: MouseEvent) => {
    if (!active || !layer.current) return;
    event.preventDefault();
    const spot = spotOf(event.clientX, event.clientY, layer.current.getBoundingClientRect());
    setOpen({ kind: 'new', ...spot });
    onPlace?.(spot);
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
      <div class="mg-pins-layer" ref={layer} onClick={place} aria-hidden={!active && !shown.length}>
        {shown.map((one) => (
          <button
            key={one.id}
            type="button"
            class={`mg-pin ${one.resolved ? 'is-resolved' : ''} ${open?.kind === 'pin' && open.id === one.id ? 'is-open' : ''}`}
            style={{ left: `${one.x * 100}%`, top: `${one.y * 100}%` }}
            aria-label={`Pin ${one.number}${one.resolved ? ', resolved' : ''}: ${one.thread[0]?.text ?? ''}`}
            data-pin={one.id}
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
              onSend={async (sent) => {
                const kept = open?.kind === 'new' ? await onCreate({ x: open.x, y: open.y }, sent) : chosen ? await onReply(chosen.id, sent) : true;
                if (kept === false) return false;
                if (open?.kind === 'new') setOpen(null);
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
