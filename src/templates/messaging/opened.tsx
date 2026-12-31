// What is opened at the right of the messaging template (moonglass-430), one thing at a time: a thread, something made,
// somebody, or who is at work. Its head has a way one step back where something was opened from it, its body scrolls, and its
// foot, for what may be pressed, does not. The kit's `ViewDrawer` and side peek lie over a view and keep a width or a trail of
// their own; this is a column beside the conversation, and a screen of its own on a phone (decision 0232).

import type { ComponentChildren } from 'preact';
import type { MessagingOpened } from '../../core/messaging.ts';
import { keyOfWhere, openedBefore, othersAtWork, sameWhere } from '../../core/messaging.ts';
import type { MessagingWhere } from '../../core/messagingsource.ts';
import { DoingList, IconButton, markOwnWords, MessageList } from '../../preact/index.ts';
import type { MessagingDesk } from './desk.ts';
import { MESSAGES_VIEW } from './desk.ts';
import { Acts, handsOf, type Kinds, Person, personOf } from './kinds.tsx';
import { Box, useSaid } from './middle.tsx';

interface OpenedProps {
  desk: MessagingDesk;
  where: MessagingWhere;
  opened: MessagingOpened;
  kinds: Kinds;
  now?: number;
}

/** What `Presence` puts on what comes and goes: its class, its phase and its style go on the element. */
type Shown = { class?: string };

function Frame({ desk, title, kind, made, foot, children, bare = false, ...shown }: Shown & { desk: MessagingDesk; title: string; kind: string; made?: string; foot?: ComponentChildren; children: ComponentChildren; bare?: boolean }) {
  const { steps, at } = desk.app.places.walkOf(MESSAGES_VIEW);
  const back = openedBefore(steps, at);
  return (
    <aside {...shown} class={`msg-opened ${shown.class ?? ''}`} aria-label={title} data-messaging-part="opened" data-messaging-opened={kind} data-made={made}>
      <header class="msg-head" data-drag-region="">
        <IconButton class={back ? 'msg-back is-step' : 'msg-back'} label={back ? 'Back to what was open' : `Back to ${desk.nameOf(desk.where)}`} icon="chevron-left" onPress={() => desk.back()} />
        <h2 class="msg-title">{title}</h2>
        <IconButton class="msg-shut" label="Close" icon="cross" keys="Esc" onPress={() => desk.close()} />
      </header>
      {bare ? (
        children
      ) : (
        <div class="msg-opened-body" tabIndex={0} aria-label={title} role="region" onKeyDown={(event) => markOwnWords(event, event.currentTarget)}>
          {children}
        </div>
      )}
      {foot && <div class="msg-opened-foot">{foot}</div>}
    </aside>
  );
}

function ThreadOpened({ desk, where, id, kinds, now, ...shown }: Shown & Omit<OpenedProps, 'opened'> & { id: string }) {
  const said = useSaid(desk, kinds);
  const name = desk.nameOf(where);
  return (
    <Frame {...shown} desk={desk} title="Thread" kind="thread" bare>
      <div class="msg-said">
        <MessageList {...said} source={desk.messagesOf(where, desk.source.thread(where, id))} label={`Thread in ${name}`} now={now} empty={<p class="msg-quiet">This message is not here any more.</p>} />
      </div>
      <div class="msg-foot">
        <Box desk={desk} where={where} thread={id} placeholder="Reply" label={`Reply in ${name}`} />
      </div>
    </Frame>
  );
}

/** Each of the others at work: what they are at, and the way to the channel or board it is in. */
function Work({ desk }: { desk: MessagingDesk }) {
  const { source } = desk;
  const others = othersAtWork(source.work(), source.main().id);
  if (!others.length) return <p class="msg-quiet">Nobody is at work now.</p>;
  return (
    <ul class="msg-work">
      {others.map((one) => (
        <li key={`${one.agent} ${one.where ? keyOfWhere(one.where) : ''}`}>
          <div class="msg-work-head">
            <span class="msg-work-name">{personOf(desk, one.agent)?.name ?? one.agent}</span>
            {one.where && (
              <button type="button" class="mg-button link" onClick={() => desk.go(one.where!)}>
                {desk.nameOf(one.where)}
              </button>
            )}
          </div>
          <DoingList steps={one.steps} label={`What ${personOf(desk, one.agent)?.name ?? one.agent} is doing`} silent />
        </li>
      ))}
    </ul>
  );
}

export function Opened({ desk, where, opened, kinds, now, ...shown }: Shown & OpenedProps) {
  const { source } = desk;
  if (opened.kind === 'thread') return <ThreadOpened {...shown} desk={desk} where={where} id={opened.id} kinds={kinds} now={now} />;
  if (opened.kind === 'work')
    return (
      <Frame {...shown} desk={desk} title="At work" kind="work">
        <Work desk={desk} />
      </Frame>
    );
  if (opened.kind === 'person') {
    const person = personOf(desk, opened.id);
    const direct = source.rooms().find((one) => one.kind === 'direct' && one.person === opened.id);
    const there: MessagingWhere | null = direct ? { at: 'room', room: direct.id } : opened.id === source.main().id ? { at: 'home' } : null;
    const write = person && there && !sameWhere(there, where) && (
      <button type="button" class="mg-button" onClick={() => desk.go(there)}>
        Write to {person.name}
      </button>
    );
    return (
      <Frame {...shown} desk={desk} title={person?.name ?? 'Not here any more'} kind="person" foot={write || undefined}>
        {person ? <Person person={person} /> : <p class="msg-quiet">Nobody by that name is here any more.</p>}
      </Frame>
    );
  }
  const thing = source.thing(opened.id);
  const drawn = thing ? kinds[thing.kind] : undefined;
  const foot = thing && (drawn?.foot ? drawn.foot(thing, handsOf(desk)) : thing.acts?.length ? <Acts desk={desk} thing={thing} /> : null);
  return (
    <Frame {...shown} desk={desk} title={thing?.title ?? 'Not here any more'} kind="thing" made={thing?.kind} foot={foot || undefined}>
      {thing ? (drawn?.opened?.(thing, handsOf(desk)) ?? <p class="msg-quiet">{thing.says ?? thing.title}</p>) : <p class="msg-quiet">It was moved or taken away. Close this, and choose it again where it was made.</p>}
    </Frame>
  );
}
