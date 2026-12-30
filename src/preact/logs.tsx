// A log that follows a stream (decision 0084): what is kept read first, then each line as it comes, the view kept to
// its foot unless the person has scrolled up, where a button says how many lines came since and goes back down. Only
// the lines in sight are drawn, each as tall as it measured (one row where lines do not wrap), so a long log stays
// fast; lines before the first had are asked of the source as the view nears its top, what is read staying still.
// Monospace, a line's time and level said quietly before it, its tone by its level; a search within it (Ctrl+F or /
// from the lines, Enter and Shift+Enter between the lines found) and Copy. The rules are `core/logs.ts`.

import { roomHeight, useWindowHeight } from './windowheight.ts';
import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { LogLine, LogSource } from '../core/logs.ts';
import { cameSaid, foundIn, foundSaid, foundStep, linesFound, logText, logTime, logTone } from '../core/logs.ts';
import { heldLine, keptAt, laidOut, messagesInSight, stillAtFoot } from '../core/messages.ts';
import { isKnown, listShows } from '../core/stands.ts';
import { tooltip } from '../core/tooltip.ts';
import { IconButton } from './head.tsx';
import { hearWriting, heldByItsBox, keepPlace } from './keptplace.ts';
import { ListStanding } from './liststanding.tsx';
import { useHeard } from './workbench.tsx';

export interface LogViewProps {
  source: LogSource;
  label: string;
  /** Long lines wrap (the default), or stay one row each with the view scrolled sideways. */
  wrap?: boolean;
  /** Each line's time before it, where it has one; on by default. */
  times?: boolean;
  /** Each line's level before it, where it has one; on by default. */
  levels?: boolean;
  /** The search and Copy over the lines; on by default. */
  tools?: boolean;
  /** Copied with each line's time and level, not its words alone. */
  copyWhole?: boolean;
  /** How the log is copied; the clipboard's by default. */
  copy?: (text: string) => Promise<void> | void;
  /** Said where there are no lines: `Nothing written yet.` */
  empty?: ComponentChildren;
  /** How that is said: in the log's own type, or `title`, a page's empty title (bold, 14 px in the sans, centred 48 px down). */
  emptyAs?: 'title';
  /** The app's own tools at the end of the tools' row. */
  end?: ComponentChildren;
}

/** A line's height before it is measured: the first drawn line's, else this. */
const GUESS = 18;
/** How near the top the view asks for earlier lines. */
const NEAR_TOP = 240;

type Shown = { kind: 'line'; key: string; line: LogLine } | { kind: 'let-go'; key: string; said: string } | { kind: 'earlier'; key: string };

/** A line's words with what the search found marked, the line found now marked as the one. */
function Marked({ text, sought }: { text: string; sought: string }) {
  const found = foundIn(text, sought);
  if (!found.length) return <>{text || ' '}</>;
  const out: ComponentChildren[] = [];
  let at = 0;
  for (const [from, to] of found) {
    if (from > at) out.push(text.slice(at, from));
    out.push(<mark key={from}>{text.slice(from, to)}</mark>);
    at = to;
  }
  if (at < text.length) out.push(text.slice(at));
  return <>{out}</>;
}

/**
 * A log that follows a stream of lines, such as a build's or a server's: searched, copied, its levels told apart.
 * @panel
 * @also console, terminal output, build output, stream, lines, feed, entries as they come in
 */
export function LogView(props: LogViewProps) {
  const { source, label, wrap = true, times = true, levels = true, tools = true, copyWhole = false, empty, emptyAs, end } = props;
  useHeard((heard) => (source.listen ? source.listen(heard) : () => {}));
  const lines = source.lines();
  const letGo = source.letGo?.() ?? null;
  const [fetching, setFetching] = useState(false);
  const shows = listShows(lines.length, source.stands?.());
  const shown = useMemo<Shown[]>(() => {
    const out: Shown[] = [];
    if (fetching) out.push({ kind: 'earlier', key: 'earlier' });
    else if (letGo && !source.hasEarlier?.()) out.push({ kind: 'let-go', key: 'let-go', said: letGo });
    for (const line of lines) out.push({ kind: 'line', key: String(line.n), line });
    return out;
  }, [lines, fetching, letGo]);
  const keys = shown.map((one) => one.key);
  const lineOffset = shown.length - lines.length;

  const heights = useRef(new Map<string, number>());
  const rowTall = useRef(GUESS);
  const [measured, remeasured] = useState(0);
  const laid = useMemo(() => laidOut(shown.map((one) => heights.current.get(one.key) ?? rowTall.current)), [shown, measured]);

  const root = useRef<HTMLDivElement>(null);
  useWindowHeight(root);
  const box = useRef<HTMLDivElement>(null);
  const [view, setView] = useState({ top: 0, height: 400 });
  const following = useRef(true);
  const anchor = useRef<{ key: string; offset: number } | null>(null);
  // What stays put is a line of the log, never the one saying earlier ones are read or were let go of.
  const isLine = (at: number) => shown[at]?.kind === 'line';
  const current = useRef({ keys, laid, isLine });
  current.current = { keys, laid, isLine };
  // The last line seen while following: those after it came while the person read above.
  const seen = useRef<number | null>(null);
  const [isFollowing, setFollowing] = useState(true);

  const [sought, setSought] = useState('');
  const [foundAt, setFoundAt] = useState<number | null>(null);
  const found = useMemo(() => linesFound(lines, sought), [lines, sought]);
  const field = useRef<HTMLInputElement>(null);
  const [copied, setCopied] = useState<'no' | 'yes' | 'failed'>('no');

  const asking = useRef(false);
  const askEarlier = () => {
    if (asking.current || !source.earlier || !source.hasEarlier?.()) return;
    if (source.stands && !isKnown(listShows(lines.length, source.stands()))) return;
    asking.current = true;
    setFetching(true);
    Promise.resolve()
      .then(() => source.earlier!())
      .catch(() => {})
      .then(() => {
        asking.current = false;
        setFetching(false);
      });
  };

  const follow = (on: boolean) => {
    following.current = on;
    setFollowing((was) => (was === on ? was : on));
  };

  const tall = useRef<number | null>(null);
  const read = () => {
    const el = box.current;
    // Out of sight it measures nothing: what is known stands until it is seen again.
    if (!el || !roomHeight(el)) return;
    const { keys: now, laid: was, isLine: own } = current.current;
    // Against what the lines are laid out to, with the box's room round them, not what the browser has grown to since
    // (moonglass-413): its own height of all it holds is never less than the box, and nothing while out of sight.
    const room = getComputedStyle(el);
    follow(stillAtFoot(el.scrollTop, roomHeight(el), was.height + parseFloat(room.paddingTop) + parseFloat(room.paddingBottom), 4));
    const at = heldLine(was, el.scrollTop, own);
    anchor.current = now[at] === undefined ? null : { key: now[at]!, offset: el.scrollTop - was.tops[at]! };
    setView((one) => (one.top === el.scrollTop && one.height === roomHeight(el) ? one : { top: el.scrollTop, height: roomHeight(el) }));
    if (el.scrollTop < NEAR_TOP && !following.current) askEarlier();
  };
  const reading = useRef(read);
  reading.current = read;
  // Its box another height: at the foot it stays there, and only then is it read.
  // Another width wraps the lines anew: measured again, or what was read stands where the old heights put it, as after a
  // panel slid open (moonglass-414).
  const wide = useRef(0);
  const resized = () => {
    const el = box.current;
    if (el?.clientWidth && el.clientWidth !== wide.current) {
      wide.current = el.clientWidth;
      remeasured((n) => n + 1);
    }
    if (el && keepPlace(el, tall, el.scrollHeight, following.current, () => keptAt(current.current.keys, current.current.laid, anchor.current))) read();
  };
  const resizing = useRef(resized);
  resizing.current = resized;
  useLayoutEffect(() => {
    const el = box.current!;
    let waiting: number | null = null;
    const onScroll = () => {
      if (waiting === null)
        waiting = requestAnimationFrame(() => {
          waiting = null;
          // A box under it measured as it is written in scrolls it, and nobody did.
          if (!heldByItsBox(el, tall, el.scrollHeight, following.current)) reading.current();
        });
    };
    const watch = new ResizeObserver(() => resizing.current());
    watch.observe(el);
    hearWriting();
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      watch.disconnect();
      el.removeEventListener('scroll', onScroll);
      if (waiting !== null) cancelAnimationFrame(waiting);
    };
  }, []);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    // The box's own room above and below its lines is in its scroll height: the foot is read from the box.
    const foot = Math.max(0, el.scrollHeight - roomHeight(el));
    if (following.current) {
      if (Math.abs(el.scrollTop - foot) > 0.5) el.scrollTop = foot;
      seen.current = lines.at(-1)?.n ?? null;
    } else {
      const to = keptAt(keys, laid, anchor.current);
      if (to !== null && Math.abs(el.scrollTop - to) > 0.5) el.scrollTop = to;
    }
    let changed = false;
    for (const one of el.querySelectorAll<HTMLElement>('.mg-log-line')) {
      const tall = Math.round(one.getBoundingClientRect().height);
      if (!tall) continue;
      // The first line measured says what a line is before it is: every row, where lines do not wrap.
      if (rowTall.current === GUESS && one.dataset.kind === 'line' && tall !== GUESS) {
        rowTall.current = tall;
        changed = true;
      }
      const key = one.dataset.key!;
      if ((heights.current.get(key) ?? -1) !== tall) {
        heights.current.set(key, tall);
        changed = true;
      }
    }
    if (changed) remeasured((n) => n + 1);
    else if (view.top !== el.scrollTop || view.height !== roomHeight(el)) setView({ top: el.scrollTop, height: roomHeight(el) });
  });

  /** Brings the line at `at` (a place among the lines) to the middle of the view, the view no longer following. */
  const bringTo = (at: number) => {
    const el = box.current;
    if (!el) return;
    const place = at + lineOffset;
    const top = laid.tops[place] ?? 0;
    follow(false);
    el.scrollTop = Math.max(0, top - roomHeight(el) / 2);
    const now = heldLine(laid, el.scrollTop, isLine);
    anchor.current = { key: keys[now]!, offset: el.scrollTop - laid.tops[now]! };
    setView({ top: el.scrollTop, height: roomHeight(el) });
  };

  const findStep = (way: 1 | -1) => {
    const to = foundStep(found, foundAt, way);
    if (to === null) return;
    setFoundAt(to);
    bringTo(to);
  };

  const toFoot = () => {
    const el = box.current;
    if (!el) return;
    follow(true);
    el.scrollTop = el.scrollHeight;
    el.focus({ preventScroll: true });
  };

  const onCopy = async () => {
    try {
      await (props.copy ?? ((text: string) => navigator.clipboard.writeText(text)))(logText(lines, copyWhole));
      setCopied('yes');
    } catch {
      setCopied('failed');
    }
  };

  const onLinesKey = (event: KeyboardEvent) => {
    if (!tools) return;
    const find = (event.key === 'f' && (event.ctrlKey || event.metaKey) && !event.altKey) || (event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey);
    if (find) {
      event.preventDefault();
      field.current?.focus();
      field.current?.select();
    } else if (event.key === 'F3' || (event.key === 'g' && (event.ctrlKey || event.metaKey))) {
      event.preventDefault();
      findStep(event.shiftKey ? -1 : 1);
    }
  };

  const onFieldKey = (event: KeyboardEvent) => {
    if (event.key === 'Enter' || event.key === 'F3') {
      event.preventDefault();
      findStep(event.shiftKey ? -1 : 1);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      if (sought) {
        setSought('');
        setFoundAt(null);
      } else box.current?.focus();
    }
  };

  const after = isFollowing || seen.current === null ? -1 : lines.findIndex((one) => one.n > seen.current!);
  const came = after < 0 ? 0 : lines.length - after;
  const sight = messagesInSight(laid, view.top, view.height, 12);
  const drawn = shown.slice(sight.first, sight.last);
  const now = foundAt === null ? null : lines[foundAt]?.n;

  const draw = (one: Shown, at: number) => {
    const style = { top: `${laid.tops[at]}px` };
    if (one.kind === 'earlier')
      return (
        <div key={one.key} class="mg-log-line mg-log-said" data-key={one.key} data-kind="said" style={style} role="status">
          Reading earlier lines…
        </div>
      );
    if (one.kind === 'let-go')
      return (
        <div key={one.key} class="mg-log-line mg-log-said" data-key={one.key} data-kind="said" style={style}>
          {one.said}
        </div>
      );
    const { line } = one;
    return (
      <div key={one.key} class={`mg-log-line${now === line.n ? ' is-found' : ''}`} data-key={one.key} data-kind="line" data-tone={logTone(line)} style={style}>
        {times && line.at !== undefined && <span class="mg-log-time">{logTime(line.at)}</span>}
        {levels && line.level && <span class="mg-log-level">{line.level}</span>}
        <span class="mg-log-text">
          <Marked text={line.text} sought={sought} />
        </span>
      </div>
    );
  };

  return (
    <div ref={root} class={`mg-log${wrap ? ' is-wrapped' : ''}`}>
      {tools && (
        <div class="mg-log-tools">
          <span class="mg-log-find">
            <input
              spellcheck={false}
              ref={field}
              type="search"
              class="mg-log-find-field"
              placeholder="Find in the log"
              aria-label={`Find in ${label}`}
              value={sought}
              onInput={(event) => {
                setSought((event.target as HTMLInputElement).value);
                setFoundAt(null);
              }}
              onKeyDown={onFieldKey}
            />
            {sought && (
              <span class="mg-log-found" role="status">
                {foundSaid(found, foundAt)}
              </span>
            )}
          </span>
          <IconButton label="The line found before" icon="up" keys="Shift+Enter" onPress={() => findStep(-1)} />
          <IconButton label="The next line found" icon="down" keys="Enter" onPress={() => findStep(1)} />
          <button type="button" class="mg-log-copy" onClick={() => void onCopy()} onBlur={() => setCopied('no')} onPointerLeave={() => setCopied('no')} {...tooltip(copyWhole ? 'Copy the log, with times and levels' : 'Copy the log')}>
            {copied === 'yes' ? 'Copied' : copied === 'failed' ? 'Not copied' : 'Copy'}
          </button>
          {end}
        </div>
      )}
      <div class="mg-log-lines" ref={box} data-own-place role="log" aria-label={label} aria-live="off" tabIndex={0} onKeyDown={onLinesKey}>
        {!fetching && shows.shows !== 'lines' && shows.shows !== 'empty' ? (
          <ListStanding label={label} shows={shows} tall={18} again={source.again && (() => source.again!())} />
        ) : lines.length === 0 && !fetching ? (
          <p class={emptyAs ? `mg-log-empty is-${emptyAs}` : 'mg-log-empty'}>{empty ?? 'Nothing written yet.'}</p>
        ) : (
          <div class="mg-log-space" style={{ height: `${laid.height}px` }}>
            {drawn.map((one, k) => draw(one, sight.first + k))}
          </div>
        )}
      </div>
      {came > 0 && (
        <button type="button" class="mg-log-came" onClick={toFoot} {...tooltip('Go to the end and follow', 'End')}>
          {cameSaid(came)} ↓
        </button>
      )}
    </div>
  );
}
