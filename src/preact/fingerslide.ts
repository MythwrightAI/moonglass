// The listening for `core/fingerslide.ts` on a range input (decision 0226): what the input and the window hear is handed
// to the rule, and what it says is done.

import { useEffect, useRef } from 'preact/hooks';
import { fingerSlide, type Slide, type SlideEvent } from '../core/fingerslide.ts';

/** How long after the last finger has gone, in ms, the browser may still send something for it: the mouse it makes of a tap. */
const STILL_SENT = 500;

export interface SlidLine {
  at(): number;
  seek(value: number, done: boolean): void;
}

/** The handlers for a range input over `line`. It is sent `mg-seekstart` where a finger begins to go along it. */
export function useFingerSlide(line: SlidLine | undefined) {
  const to = useRef(line);
  to.current = line;
  const state = useRef<Slide>(null);
  const input = useRef<HTMLInputElement | null>(null);
  const stop = useRef<() => void>(undefined);
  const settled = useRef<() => void>(undefined);
  const hear = (event: SlideEvent) => {
    const [next, out] = fingerSlide(state.current, event);
    state.current = next;
    if (next?.phase !== 'waiting' && next?.phase !== 'along') stop.current?.();
    if (out.show !== undefined && input.current) input.current.value = String(out.show);
    if (out.along) input.current?.dispatchEvent(new Event('mg-seekstart'));
    if (out.tell) to.current?.seek(out.tell.value, out.tell.done);
  };
  const now = () => to.current?.at() ?? 0;
  const listen = () => {
    if (stop.current) return;
    const move = (e: PointerEvent) => hear({ type: 'move', id: e.pointerId, x: e.clientX, y: e.clientY, at: now() });
    const lift = (e: PointerEvent) => hear({ type: 'lift', id: e.pointerId, at: now() });
    const cancel = (e: PointerEvent) => hear({ type: 'cancel', id: e.pointerId, at: now() });
    window.addEventListener('pointermove', move, true);
    window.addEventListener('pointerup', lift, true);
    window.addEventListener('pointercancel', cancel, true);
    stop.current = () => {
      stop.current = undefined;
      window.removeEventListener('pointermove', move, true);
      window.removeEventListener('pointerup', lift, true);
      window.removeEventListener('pointercancel', cancel, true);
    };
  };
  // A scroll breaks a press off while its finger is still down, so that it has gone is told by the touches. After that a
  // screen reader's change, which comes with neither a press nor a key, is heard again.
  const untilGone = () => {
    settled.current?.();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const left = (e: TouchEvent) => {
      if (e.touches.length) return;
      clearTimeout(timer);
      timer = setTimeout(() => {
        settled.current?.();
        hear({ type: 'gone' });
      }, STILL_SENT);
    };
    window.addEventListener('touchend', left, true);
    window.addEventListener('touchcancel', left, true);
    settled.current = () => {
      settled.current = undefined;
      clearTimeout(timer);
      window.removeEventListener('touchend', left, true);
      window.removeEventListener('touchcancel', left, true);
    };
  };
  // A bar taken away under a finger leaves no app in the middle of scrubbing.
  useEffect(() => () => {
    const held = state.current;
    if (held?.phase === 'along') hear({ type: 'cancel', id: held.id, at: now() });
    stop.current?.();
    settled.current?.();
  }, []);
  const value = (e: Event, end: boolean) => {
    input.current = e.currentTarget as HTMLInputElement;
    hear({ type: 'value', value: Number(input.current.value), end, at: now() });
  };
  return {
    onPointerDown: (e: PointerEvent) => {
      input.current = e.currentTarget as HTMLInputElement;
      hear({ type: 'down', id: e.pointerId, touch: e.pointerType === 'touch', first: e.isPrimary, x: e.clientX, y: e.clientY });
      if (state.current?.phase !== 'waiting') return;
      listen();
      untilGone();
    },
    onKeyDown: () => hear({ type: 'key' }),
    onInput: (e: Event) => value(e, false),
    onChange: (e: Event) => value(e, true),
  };
}
