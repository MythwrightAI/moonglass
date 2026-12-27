// Toasts in Preact (decision 0027): a stack in the bottom-right corner, each a word with one action at most (Undo) and a
// close button, appearing and leaving by presence; their time held while the pointer or the keyboard is on the stack;
// said to a screen reader as they come (`role="status"`). And the page dimmed, with a word, while it waits for its
// server. The rules (how long each stays, how many at once) are the core's (`src/core/toast.ts`). `Workbench` draws it.
//
//   app.toasts.add('Station removed', { action: { label: 'Undo', run: undo } });
//   app.toasts.wait('Waiting for the server…'); … app.toasts.wait(null);

import { useEffect, useRef, useState } from 'preact/hooks';
import type { Toast, Toasts } from '../core/toast.ts';
import { tooltip } from '../core/tooltip.ts';
import { presenceProps, usePresence } from './presence.tsx';
import { useHeard } from './workbench.tsx';

/** How long a toast that has gone is kept, to finish leaving, in milliseconds. */
const LEFT_MS = 1000;

/**
 * Short notices that pop up in the corner, put up by `app.toasts.add('Saved')`, with an act such as Undo.
 * @also notification, toast, snackbar, alert, pops up in the corner, warning, undo, trouble
 */
export function AppToasts({ toasts }: { toasts: Toasts }) {
  useHeard((heard) => toasts.listen(heard));
  const [gone, setGone] = useState<Toast[]>([]);
  const seen = useRef<Toast[]>([]);
  // Those that left are kept a moment, drawn leaving.
  const now = toasts.list;
  useEffect(() => {
    const left = seen.current.filter((one) => !now.some((other) => other.id === one.id));
    seen.current = now;
    if (!left.length) return;
    setGone((was) => [...was, ...left]);
    const timer = setTimeout(() => setGone((was) => was.filter((one) => !left.includes(one))), LEFT_MS);
    return () => clearTimeout(timer);
  }, [now]);
  // Time moves on when the next toast is due to leave; told, never looking more often.
  useEffect(() => {
    const due = toasts.nextIn();
    if (due === null) return;
    const timer = setTimeout(() => toasts.tick(), due + 20);
    return () => clearTimeout(timer);
  });
  // Held while the keyboard is on a toast too (focusin and focusout, which bubble).
  const stack = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const at = stack.current;
    if (!at) return;
    const into = () => toasts.hold(true);
    const out = (event: FocusEvent) => !at.contains(event.relatedTarget as Node | null) && toasts.hold(at.matches(':hover'));
    at.addEventListener('focusin', into);
    at.addEventListener('focusout', out);
    return () => {
      at.removeEventListener('focusin', into);
      at.removeEventListener('focusout', out);
    };
  }, []);
  const waiting = usePresence(toasts.waiting !== null, { kind: 'fade' });
  const said = useRef(toasts.waiting);
  if (toasts.waiting !== null) said.current = toasts.waiting;
  const all = [...now, ...gone.filter((one) => !now.some((other) => other.id === one.id))].sort((a, b) => a.id - b.id);
  return (
    <>
      <div ref={stack} class="mg-toasts" role="status" aria-live="polite" onPointerEnter={() => toasts.hold(true)} onPointerLeave={event => toasts.hold(event.currentTarget.contains(document.activeElement))}>
        {all.map((one) => (
          <ToastView key={one.id} toast={one} shown={now.some((other) => other.id === one.id)} toasts={toasts} />
        ))}
      </div>
      {waiting.rendered && (
        <div {...presenceProps(waiting, 'mg-waiting')} role="status" aria-live="assertive">
          <span class="mg-waiting-word">{said.current}</span>
        </div>
      )}
    </>
  );
}

function ToastView({ toast, shown, toasts }: { toast: Toast; shown: boolean; toasts: Toasts }) {
  const presence = usePresence(shown, { kind: 'pop', origin: 'bottom right' });
  if (!presence.rendered) return null;
  return (
    <div {...presenceProps(presence, `mg-toast is-${toast.kind}`)} data-toast={toast.id}>
      {toast.tip ? (
        <span class="mg-toast-text" role="group" aria-label={toast.tip} tabIndex={shown ? 0 : undefined}
          {...(shown && tooltip(toast.tip, undefined, 'above'))}>
          <span aria-hidden="true">{toast.text}</span>
        </span>
      ) : <span class="mg-toast-text">{toast.text}</span>}
      {toast.action && (
        <button type="button" class="mg-toast-action" onClick={() => toasts.act(toast.id)}>
          {toast.action.label}
        </button>
      )}
      <button type="button" class="mg-toast-close" aria-label="Dismiss" {...tooltip('Dismiss')} onClick={() => toasts.dismiss(toast.id)}>
        <svg viewBox="0 0 12 12" aria-hidden="true">
          <path d="M3 3l6 6M9 3l-6 6" />
        </svg>
      </button>
    </div>
  );
}
