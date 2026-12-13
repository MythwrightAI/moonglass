// Inbox lines in Preact (decision 0055): a list of an `InboxSource`'s lines that holds still while it is pointed at
// (what arrives counted at its head, a press showing it), each line read once it has been in sight a moment, and its
// buttons fading in over its end: Save, Put away, Done. The keys: ↑ ↓ (j k), Home, End along the lines; Enter opens;
// r read or unread, s saved, e put away, d done, the last two with Undo. The rules are the core's (`src/core/inbox.ts`).
//
//   <InboxLines source={box} label="Inbox" app={app} onOpen={(line) => open(line)} />

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../core/app.ts';
import type { InboxChange, InboxLine, InboxSource } from '../core/inbox.ts';
import { changeOfKey, changeSaid, heldOrder, inboxStep, READ_DWELL_MS, readsBySight, waitingSaid } from '../core/inbox.ts';
import { tooltip } from '../core/tooltip.ts';
import { Presence } from './presence.tsx';
import { useHeard } from './workbench.tsx';

export interface InboxProps {
  source: InboxSource;
  label: string;
  /** For the toasts (a change said, with Undo); none, and nothing is said. */
  app?: MoonGlass;
  onOpen?: (line: InboxLine) => void;
  /** How long a line is in sight before it is read; 0 reads nothing by sight. */
  dwell?: number;
}

const BUTTONS: { change: InboxChange; label: string; key: string; mark: string }[] = [
  { change: 'save', label: 'Save', key: 's', mark: '☆' },
  { change: 'away', label: 'Put away', key: 'e', mark: '⤓' },
  { change: 'done', label: 'Done', key: 'd', mark: '✓' },
];

export function InboxLines({ source, label, app, onOpen, dwell = READ_DWELL_MS }: InboxProps) {
  useHeard((heard) => source.listen(heard));
  const lines = source.lines();
  const byId = useMemo(() => new Map(lines.map((one) => [one.id, one])), [lines]);
  const [holding, setHolding] = useState(false);
  const [shown, setShown] = useState<string[]>(() => lines.map((one) => one.id));
  const [at, setAt] = useState<string | null>(null);
  const [refused, setRefused] = useState<string | null>(null);
  const list = useRef<HTMLUListElement>(null);
  const lastSeen = useRef(new Map<string, InboxLine>());
  // Lines the person marked unread: not read by sight again until opened or marked read.
  const markedUnread = useRef(new Set<string>());
  for (const one of lines) lastSeen.current.set(one.id, one);
  const now = lines.map((one) => one.id);
  const held = heldOrder(shown, now, holding);
  // Not held, what is drawn is what there is; the order kept is brought up to date as soon as it is let go.
  useLayoutEffect(() => {
    if (!holding && held.order.join('\u0000') !== shown.join('\u0000')) setShown(held.order);
  });

  const change = (ids: string[], what: InboxChange, said = true) => {
    const done = source.change(ids, what);
    if (done === true && what === 'unread') for (const id of ids) markedUnread.current.add(id);
    if (done === true && what === 'read') for (const id of ids) markedUnread.current.delete(id);
    if (done !== true) {
      setRefused(done);
      app?.toasts.add(done, { kind: 'error' });
      return;
    }
    setRefused(null);
    if (!said || !app) return;
    const undo = what === 'away' || what === 'done' ? { label: 'Undo', run: () => void source.change(ids, 'back') } : what === 'save' || what === 'unsave' ? { label: 'Undo', run: () => void source.change(ids, what === 'save' ? 'unsave' : 'save') } : undefined;
    app.toasts.add(changeSaid(what, ids.length), undo ? { action: undo } : {});
  };

  // Read on sight: a line unread that stays in sight a moment is read (the list's own scroll, or the page's).
  useEffect(() => {
    const into = list.current;
    if (!into || dwell <= 0 || typeof IntersectionObserver === 'undefined') return;
    const timers = new Map<string, ReturnType<typeof setTimeout>>();
    const seen = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const id = (entry.target as HTMLElement).dataset.line!;
          if (entry.isIntersecting && entry.intersectionRatio >= 0.6) {
            if (!timers.has(id)) timers.set(id, setTimeout(() => {
              timers.delete(id);
              const line = lastSeen.current.get(id);
              if (line && readsBySight(line, markedUnread.current.has(id))) change([id], 'read', false);
            }, dwell));
          } else {
            clearTimeout(timers.get(id));
            timers.delete(id);
          }
        }
      },
      { threshold: [0, 0.6, 1] },
    );
    for (const one of into.querySelectorAll<HTMLElement>('[data-line][data-unread]')) seen.observe(one);
    return () => {
      seen.disconnect();
      for (const timer of timers.values()) clearTimeout(timer);
    };
  }, [held.order.join('\u0000'), lines]);

  const focusLine = (id: string | undefined) => {
    if (!id) return;
    setAt(id);
    // At once where the line is drawn, so keys pressed quickly go on from it; else once it is.
    const line = () => list.current?.querySelector<HTMLElement>(`[data-line="${CSS.escape(id)}"]`);
    if (line()) line()!.focus();
    else requestAnimationFrame(() => line()?.focus());
  };
  const order = held.order.filter((id) => byId.has(id) || held.gone.includes(id));
  const onKey = (event: KeyboardEvent, line: InboxLine) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const live = order.filter((id) => byId.has(id));
    const to = inboxStep(live.length, live.indexOf(line.id), event.key);
    if (to !== null) {
      event.preventDefault();
      focusLine(live[to]);
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      markedUnread.current.delete(line.id);
      if (!line.read) change([line.id], 'read', false);
      onOpen?.(line);
      return;
    }
    const what = changeOfKey(event.key, line);
    if (!what) return;
    event.preventDefault();
    const next = live[live.indexOf(line.id) + 1] ?? live[live.indexOf(line.id) - 1];
    change([line.id], what);
    if (what === 'away' || what === 'done') focusLine(next);
  };

  return (
    // Held while the pointer is anywhere on the inbox, the count at its head too, so it can be pressed.
    <div class="mg-inbox" aria-label={label} onPointerEnter={() => setHolding(true)} onPointerLeave={() => setHolding(false)} data-holding={holding || undefined}>
      <Presence show={held.waiting.length > 0} kind="slide-down" distance="8px">
        {/* Pressed: what came is shown at the head, and the list goes on holding still while pointed at. */}
        <button type="button" class="mg-inbox-waiting" onClick={() => setShown(now)}>
          {waitingSaid(held.waiting.length)}
        </button>
      </Presence>
      {refused && (
        <p class="mg-inbox-refused" role="alert">
          {refused}
        </p>
      )}
      {order.length === 0 && <p class="mg-inbox-empty">Nothing waits: everything has been read, put away or done.</p>}
      <ul ref={list} class="mg-inbox-lines" aria-label={label}>
        {order.map((id, index) => {
          const line = byId.get(id) ?? lastSeen.current.get(id);
          if (!line) return null;
          const gone = !byId.has(id);
          const current = at === id || (at === null && index === 0);
          return (
            <li
              key={id}
              class="mg-inbox-line"
              data-line={id}
              data-unread={!line.read || undefined}
              data-saved={line.saved || undefined}
              data-gone={gone || undefined}
              tabIndex={gone ? -1 : current ? 0 : -1}
              aria-label={`${line.read ? '' : 'Unread: '}${line.title}${line.said ? `. ${line.said}` : ''}`}
              onFocus={() => setAt(id)}
              onKeyDown={(event) => onKey(event, line)}
              onClick={(event) => {
                if ((event.target as HTMLElement).closest('.mg-inbox-button')) return;
                markedUnread.current.delete(id);
                if (!line.read) change([id], 'read', false);
                onOpen?.(line);
              }}
            >
              <span class="mg-inbox-dot" aria-hidden="true" />
              <span class="mg-inbox-text">
                <span class="mg-inbox-title">{line.title}</span>
                {line.said && <span class="mg-inbox-said">{line.said}</span>}
              </span>
              <span class="mg-inbox-meta">
                {line.saved && (
                  <span class="mg-inbox-mark" aria-label="Saved">
                    ★
                  </span>
                )}
                {line.from && <span>{line.from}</span>}
                {line.when && <span>{line.when}</span>}
              </span>
              {!gone && (
                <span class="mg-inbox-buttons">
                  {BUTTONS.map((one) => {
                    const what = one.change === 'save' && line.saved ? 'unsave' : one.change;
                    const named = what === 'unsave' ? 'Saved: no longer' : one.label;
                    return (
                      <button key={one.change} type="button" tabIndex={-1} class="mg-inbox-button" data-change={what} aria-label={named} {...tooltip(named, one.key)} onClick={() => change([id], what)}>
                        {what === 'unsave' ? '★' : one.mark}
                      </button>
                    );
                  })}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
