//   <SessionList source={source} current={session} onOpen={open} onNew={start} onRename={rename} onPutAway={archive}><Chat /></SessionList>
import { usePressedLine } from './pressedline.ts';
import { roomHeight, useWindowHeight } from './windowheight.ts';
import type { ComponentChildren } from 'preact';
import { useId, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { ask } from '../core/cells.ts';
import { inboxStep } from '../core/inbox.ts';
import { sessionSearch, type ChatSession, type SessionSource } from '../core/sessions.ts';
import { listShows, type Stands } from '../core/stands.ts';
import { scrollFor, windowOf, type Answer } from '../core/windowed.ts';
import { Drawer } from './drawer.tsx';
import { ListStanding } from './liststanding.tsx';
import { Segmented } from './tabstrip.tsx';

type Reply = Answer | Promise<Answer>;
export interface SessionListProps {
  source: SessionSource;
  /** The app keeps the open session and updates it and the source after each action. */
  current: ChatSession | null;
  onOpen: (session: ChatSession) => Reply;
  onNew: () => Reply;
  onRename: (session: ChatSession, title: string) => Reply;
  onPutAway: (session: ChatSession) => Reply;
  /** The app's chat, kept mounted as the list changes places. */
  children: ComponentChildren;
}

const rowHeight = (wide: boolean) => wide ? 68 : 52;
const selectTitle = (node: HTMLInputElement | null) => node?.select();

function Results({ rows, current, wide, open }: {
  rows: readonly ChatSession[];
  current: ChatSession | null;
  wide: boolean;
  open: (row: ChatSession) => void;
}) {
  const height = rowHeight(wide);
  const box = useRef<HTMLDivElement>(null);
  const id = useId();
  const [room, setRoom] = useState({ top: 0, tall: 0 });
  const [cursor, setCursor] = useState(-1);
  const press = usePressedLine();
  const at = Math.min(cursor, rows.length - 1);
  useLayoutEffect(() => {
    const node = box.current!;
    const read = () => setRoom({ top: node.scrollTop, tall: roomHeight(node) });
    const observer = new ResizeObserver(read);
    observer.observe(node);
    read();
    node.addEventListener('scroll', read);
    return () => { observer.disconnect(); node.removeEventListener('scroll', read); };
  }, []);
  const view = windowOf(room.top, room.tall, height, rows.length);
  function move(next: number) {
    const node = box.current!;
    const top = scrollFor(next, node.scrollTop, roomHeight(node), height);
    if (top !== null) {
      node.scrollTop = top;
      setRoom({ top, tall: roomHeight(node) });
    }
    setCursor(next);
  }
  return (
    <div class="mg-session-results" ref={box} role="listbox" aria-label="Sessions" tabIndex={0}
      aria-activedescendant={at >= view.first && at < view.last ? id + at : undefined}
      onFocus={event => { if (event.currentTarget.matches(':focus-visible')) move(at < 0 ? 0 : at); }}
      onBlur={press.clear}
      onKeyDown={event => {
        const line = press.line.current;
        if (line && !line.isConnected) return;
        const place = line ? Number(line.ariaPosInSet) - 1 : at;
        const next = inboxStep(rows.length, place, event.key);
        if (next !== null) { press.clear(); move(next); }
        else if ((event.key === 'Enter' || event.key === ' ') && rows[place]) { press.clear(); setCursor(place); open(rows[place]); }
        else return;
        event.preventDefault();
        event.stopPropagation();
      }}>
      <div style={{ height: `${view.height}px`, paddingTop: `${view.top}px`, boxSizing: 'border-box' }}>
        {rows.slice(view.first, view.last).map((row, index) => {
          const i = view.first + index;
          return (
            <div role="option" id={id + i} key={JSON.stringify([row.appId, row.id])} style={{ height: `${height}px` }} aria-posinset={i + 1} aria-setsize={rows.length}
              aria-selected={current?.id === row.id && current.appId === row.appId} data-at={i === at || undefined}
              onPointerDown={press.down} onClick={() => { press.clear(); setCursor(i); open(row); }}>
              <div><strong title={row.title}>{row.title}</strong>{row.running && <b class="mg-badge" data-tone="good">Running</b>}</div>
              <div><span>{row.answers}</span><span>{row.lastUsed}</span></div>
              {wide && <span title={row.app}>{row.app}</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function SessionMenu({ source, current, choose, create }: Pick<SessionListProps, 'source' | 'current'> & {
  choose: (row: ChatSession) => void;
  create: () => void;
}) {
  const [typed, type] = useState('');
  const [scope, setScope] = useState<'This app' | 'Everywhere'>('This app');
  const wide = scope === 'Everywhere' && !!source.everywhere;
  const words = typed.trim();
  const [attempt, retry] = useState(0);
  const [found, setFound] = useState<{ rows: readonly ChatSession[]; stands: Stands }>({ rows: [], stands: 'reading' });
  const local = useMemo(() => wide ? [] : sessionSearch(source, words, false), [source.rows, source.appId, words, wide]);
  useLayoutEffect(() => {
    if (!wide || !words) return;
    let live = true;
    setFound({ rows: [], stands: 'reading' });
    async function read() {
      try {
        const rows = await sessionSearch(source, words, true);
        if (live) setFound({ rows, stands: 'here' });
      } catch (error) {
        if (live) setFound({ rows: [], stands: { failed: error instanceof Error ? error.message : 'Search failed. Try again.' } });
      }
    }
    void read();
    return () => { live = false; };
  }, [wide, words, source.appId, source.everywhere, attempt]);
  const rows = wide ? (words ? found.rows : []) : local;
  const shows = listShows(rows.length, wide && words ? found.stands : wide ? 'here' : source.stands ?? 'here');
  return (
    <div class="mg-session-menu">
      <div class="mg-session-line"><strong>Sessions</strong><button type="button" class="mg-button" onClick={create}>New</button></div>
      {source.everywhere && <Segmented label="Search in" options={['This app', 'Everywhere']} value={scope} onChange={setScope} />}
      <input type="search" class="mg-input" aria-label="Search sessions" placeholder="Search sessions" spellcheck={false}
        data-autofocus value={typed} onInput={event => type(event.currentTarget.value)}
        onKeyDown={event => {
          if (event.key === 'Enter' && !event.isComposing && rows[0]) {
            event.preventDefault();
            choose(rows[0]);
          }
        }} />
      {shows.shows === 'empty' && <span role="status">{wide && !words ? 'Type to search across apps.' : words ? 'No matching sessions.' : 'No sessions yet.'}</span>}
      <ListStanding label="Sessions" shows={shows} tall={rowHeight(wide)} again={wide ? () => retry(attempt + 1) : source.again} />
      {!!rows.length && <Results key={scope + words} rows={rows} wide={wide} current={current} open={choose} />}
    </div>
  );
}

/**
 * A searchable list of chat sessions beside the conversation, a drawer over it in a narrow panel.
 * @panel
 * @also conversation history, recent chats, running sessions, search across apps, rename, put away
 */
export function SessionList({ source, current, onOpen, onNew, onRename, onPutAway, children }: SessionListProps) {
  const root = useRef<HTMLDivElement>(null);
  useWindowHeight(root);
  const [narrow, setNarrow] = useState(false);
  const [open, show] = useState(false);
  const [title, edit] = useState<string | null>(null);
  const [error, say] = useState('');
  const [busy, wait] = useState(false);
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const small = entry!.contentRect.width < 640;
      setNarrow(small);
      if (!small) show(false);
    });
    observer.observe(root.current!);
    return () => observer.disconnect();
  }, []);
  useLayoutEffect(() => { edit(null); say(''); }, [current?.appId, current?.id]);
  async function act(run: () => Reply) {
    if (busy) return;
    wait(true);
    say('');
    const answer = await ask(run);
    wait(false);
    if (!answer.ok) say(answer.why!);
    else { edit(null); show(false); }
  }
  const menu = <SessionMenu key={JSON.stringify([source.appId, !!source.everywhere])} source={source} current={current}
    choose={row => void act(() => onOpen(row))} create={() => void act(onNew)} />;
  const refusal = error && <div role="alert" style={{ color: 'var(--mg-error)' }}>{error}</div>;
  return (
    <div class="mg-sessions" ref={root} aria-busy={busy}>
      {!narrow && menu}
      <div key="chat" class="mg-session-chat">
        <div class="mg-session-line">
          {narrow && <button type="button" class="mg-button" aria-haspopup="dialog" aria-expanded={open}
            onClick={() => { say(''); show(!open); }}>Sessions</button>}
          {current && title === null && <>
            <strong title={current.title}>{current.title}</strong>
            {current.appId !== source.appId && <span class="mg-badge" title={current.app}>From {current.app}</span>}
            <button type="button" class="mg-button ghost" onClick={() => edit(current.title)}>Rename</button>
            <button type="button" class="mg-button ghost" onClick={() => void act(() => onPutAway(current))}>Put away</button>
          </>}
          {current && title !== null && <form class="mg-session-line" onSubmit={event => {
            event.preventDefault();
            if (title.trim()) void act(() => onRename(current, title.trim()));
          }}>
            <input class="mg-input" aria-label="Session title" spellcheck={false} value={title}
              ref={selectTitle}
              onInput={event => edit(event.currentTarget.value)}
              onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); edit(null); say(''); } }} />
            <button class="mg-button" disabled={!title.trim()}>Save</button>
            <button class="mg-button ghost" type="button" onClick={() => { edit(null); say(''); }}>Cancel</button>
          </form>}
        </div>
        {!open && refusal}
        <div class="mg-session-body">{children}</div>
      </div>
      <Drawer open={open} onClose={() => { show(false); say(''); }} label="Sessions" class="mg-session-drawer" size="min(304px, 100%)" footer={refusal}>
        {narrow && menu}
      </Drawer>
    </div>
  );
}
