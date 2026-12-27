// Inbox lines in Preact (decision 0055): a list of an `InboxSource`'s lines that holds still while it is pointed at
// (what arrives counted at its head, a press showing it), each line read once it has been in sight a moment, and its
// buttons fading in over its end, where when it came stood: a bookmark, an × and, in a list, Done. The keys: ↑ ↓ (j k), Home, End along the lines; Enter opens;
// r read or unread, s saved, e put away, d done, the last two with Undo. A change the app answers later is drawn as it
// will be meanwhile, and put back with the app's sentence where it is refused (decision 0065). The rules are the core's
// (`src/core/inbox.ts`).
//
//   <InboxLines source={box} label="Inbox" app={app} onOpen={(line) => open(line)} />

import { useTextChange } from './textchange.ts';
import { focusLater } from '../core/keyboard.ts';
import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../core/app.ts';
import type { InboxAct, InboxAnswer, InboxChange, InboxLine, InboxPending, InboxSource } from '../core/inbox.ts';
import { actsOf, changeOfKey, changeSaid, heldOrder, inboxAnswer, inboxStep, lineWhole, pendingLine, READ_DWELL_MS, readsBySight, waitingSaid } from '../core/inbox.ts';
import { listShows } from '../core/stands.ts';
import { tooltip } from '../core/tooltip.ts';
import { Glyph } from './glyphs.tsx';
import { ListStanding } from './liststanding.tsx';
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
  /**
   * `side` (decision 0128, gaps 154 and 174): as Mythwright's side panel draws its inbox and Saved, each line its title
   * and when on its first row at 12.5 px, what was said under them on two lines at most, where it was said faint under
   * that, the unread dot at its left; the usual is a list of one line each.
   */
  look?: 'list' | 'side';
  /**
   * The buttons over a line's end, in order; unsaid, a bookmark (Save) and an × (Put away) in a side panel, and Done after
   * them in a list (moonglass-211). The keys s, e and d do all three either way.
   */
  acts?: readonly InboxAct[];
  /** The panel's name over the lines (14 px, 700), with a way back before it (‹) and the app's buttons at its end. */
  title?: ComponentChildren;
  back?: { label: string; onPress: () => void };
  titleEnd?: ComponentChildren;
  /** A row over the lines: what waits said at its left (`3 unread`), a button for all of them at its right. */
  said?: ComponentChildren;
  all?: { label: string; onPress: () => void; disabled?: boolean };
  /**
   * A search over the head's row, as Mythwright's side panel has (gap 199, `.panel-seek`): a box 28 px tall at 12.5 px with
   * its keys inside at the right until something is typed. The app narrows its lines by what is typed.
   */
  seek?: { value: string; onInput: (words: string) => void; placeholder: string; keys?: string };
  /** A line of the panel under the search, as Mythwright's Saved (gap 199, `.saved-entry`): its mark, words and count. */
  entry?: { label: string; count?: number; mark?: ComponentChildren; tip?: string; onPress: () => void };
  /** A row of tabs under the panel's name, over its search, as Mythwright's side inbox has: the app's `ViewTabs`. */
  tabs?: ComponentChildren;
  /** Which list the app shows. Changing it replaces even the lines held still under the pointer. */
  shows?: string;
}

/**
 * An inbox's lines: what came, from whom and when, the unread told apart, each opened, read or put away.
 * @panel
 * @also notifications, unread, new ones, mail, alarms, alerts, feed
 */
export function InboxLines({ source, label, app, onOpen, dwell = READ_DWELL_MS, look = 'list', acts, title, back, titleEnd, said: headSaid, all, seek, entry, tabs, shows: listId }: InboxProps) {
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
  // What is typed in the search is asked for: the lines follow it at once, though the pointer is on the list (gap 199).
  const search = useTextChange<HTMLInputElement>(seek?.value ?? '');
  // Search and list changes are requested, so only unsolicited arrivals wait under the pointer.
  // Older callers with tabs but no list id can only tell us through the press itself.
  const picked = useRef(false);
  const words = seek?.value ?? '';
  const last = useRef({ words, listId });
  const searched = picked.current || words !== last.current.words || listId !== last.current.listId;
  picked.current = false;
  last.current = { words, listId };
  const held = heldOrder(searched ? now : shown, now, holding && !searched);
  // Not held, what is drawn is what there is; the order kept is brought up to date as soon as it is let go.
  useLayoutEffect(() => {
    if ((!holding || searched) && held.order.join('\u0000') !== shown.join('\u0000')) setShown(held.order);
  });

  // Changes asked and not yet answered (decision 0065): each line drawn as it will be, put back if refused.
  const [pending, setPending] = useState<readonly InboxPending[]>([]);
  const settle = (ids: string[], what: InboxChange, said: boolean, answer: InboxAnswer) => {
    if (answer === true && what === 'unread') for (const id of ids) markedUnread.current.add(id);
    if (answer === true && what === 'read') for (const id of ids) markedUnread.current.delete(id);
    if (answer !== true) {
      setRefused(answer);
      app?.toasts.add(answer, { kind: 'error' });
      // A line put back takes the keyboard back where it had gone on from it.
      if ((what === 'away' || what === 'done') && ids.length === 1) focusLine(ids[0]);
      return;
    }
    setRefused(null);
    if (!said || !app) return;
    const undo = what === 'away' || what === 'done' ? { label: 'Undo', run: () => change(ids, 'back', false) } : what === 'save' || what === 'unsave' ? { label: 'Undo', run: () => change(ids, what === 'save' ? 'unsave' : 'save', false) } : undefined;
    app.toasts.add(changeSaid(what, ids.length), undo ? { action: undo } : {});
  };
  const change = (ids: string[], what: InboxChange, said = true) => {
    let done: InboxAnswer | Promise<InboxAnswer>;
    try {
      done = source.change(ids, what);
    } catch (failed) {
      done = inboxAnswer(failed);
    }
    if (!(done instanceof Promise)) return settle(ids, what, said, inboxAnswer(done));
    const asked: InboxPending = { ids, change: what };
    setPending((was) => [...was, asked]);
    void done.then(inboxAnswer, inboxAnswer).then((answer) => {
      setPending((was) => was.filter((one) => one !== asked));
      settle(ids, what, said, answer);
    });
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
    else focusLater(line);
  };
  const order = held.order.filter((id) => byId.has(id) || held.gone.includes(id));
  const shows = listShows(order.length, source.stands?.());
  const onKey = (event: KeyboardEvent, line: InboxLine) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    // A line being put away or done is gone for the keys already.
    const going = new Set(pending.filter((one) => one.change === 'away' || one.change === 'done').flatMap((one) => one.ids));
    const live = order.filter((id) => byId.has(id) && !going.has(id));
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
    <div class="mg-inbox" aria-label={label} data-look={look === 'side' ? 'side' : undefined} onPointerEnter={() => setHolding(true)} onPointerLeave={() => setHolding(false)} data-holding={holding || undefined}>
      {(title || back || titleEnd) && (
        <div class="mg-inbox-top">
          <span class="mg-inbox-name">
            {back && (
              <button type="button" class="mg-inbox-back" aria-label={back.label} {...tooltip(back.label)} onClick={back.onPress}>
                ‹
              </button>
            )}
            {title}
          </span>
          {titleEnd && <span class="mg-inbox-top-end">{titleEnd}</span>}
        </div>
      )}
      {tabs && <div class="mg-inbox-tabs" onClickCapture={listId === undefined ? () => { picked.current = true; } : undefined}>{tabs}</div>}
      {seek && (
        <label class="mg-inbox-seek" data-keyed={seek.keys && !seek.value ? '' : undefined}>
          <input spellcheck={false} type="search" class="mg-input" {...search} placeholder={seek.placeholder} aria-label={seek.placeholder} onInput={(event) => seek.onInput(event.currentTarget.value)} />
          {seek.keys && !seek.value && <kbd class="mg-inbox-seek-keys">{seek.keys}</kbd>}
        </label>
      )}
      {entry && (
        <button type="button" class="mg-inbox-entry" {...(entry.tip ? tooltip(entry.tip) : {})} onClick={entry.onPress}>
          {entry.mark && <span class="mg-inbox-entry-mark" aria-hidden="true">{entry.mark}</span>}
          <span class="mg-inbox-entry-words">{entry.label}</span>
          {entry.count ? <span class="mg-inbox-entry-count">{entry.count}</span> : null}
        </button>
      )}
      {(headSaid || all) && (
        <div class="mg-inbox-head">
          <span class="mg-inbox-head-said" role="status">
            {headSaid}
          </span>
          {all && (
            <button type="button" class="mg-inbox-all" disabled={all.disabled} {...tooltip(all.label)} onClick={all.onPress}>
              <span>{all.label}</span>
            </button>
          )}
        </div>
      )}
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
      <ListStanding label={label} shows={shows} count={look === 'side' ? 5 : 6} tall={look === 'side' ? 52 : 33} again={source.again && (() => source.again!())} />
      {shows.shows === 'empty' && <p class="mg-inbox-empty">Nothing waits: everything has been read, put away or done.</p>}
      <ul ref={list} class="mg-inbox-lines" aria-label={label}>
        {order.map((id, index) => {
          const known = byId.get(id) ?? lastSeen.current.get(id);
          if (!known) return null;
          const line: InboxLine & { going?: boolean } = pending.length ? pendingLine(known, pending) : known;
          const gone = !byId.has(id) || Boolean(line.going);
          const buttons = gone ? [] : actsOf(line, look, acts);
          const current = at === id || (at === null && index === 0);
          return (
            <li
              key={id}
              class="mg-inbox-line"
              data-line={id}
              data-unread={!line.read || undefined}
              data-saved={line.saved || undefined}
              data-gone={gone || undefined}
              data-acts={buttons.length ? '' : undefined}
              tabIndex={gone ? -1 : current ? 0 : -1}
              {...(look === 'side' ? tooltip(lineWhole(line), null, 'right') : {})}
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
                    <Glyph name="bookmark" />
                  </span>
                )}
                {line.from && <span>{line.from}</span>}
                {line.when && <span>{line.when}</span>}
              </span>
              {line.where && <span class="mg-inbox-where">{line.where}</span>}
              {buttons.length > 0 && (
                <span class="mg-inbox-buttons">
                  {buttons.map((one) => (
                    <button key={one.key} type="button" tabIndex={-1} class="mg-inbox-button" data-change={one.change} data-on={one.on || undefined} aria-label={one.label} {...tooltip(one.label, one.key)} onClick={() => change([id], one.change)}>
                      <Glyph name={one.mark} />
                    </button>
                  ))}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
