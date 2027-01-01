// What stands in the middle of the messaging template (moonglass-430): a conversation, or a board whole. Home is the first
// screen too, one box in an empty page: its box is one element all along, so that words, caret and files stay as it goes to
// the foot. A conversation left stays in the page, hidden, so that the place read at and the words not sent are there again.

import type { ComponentChildren, RefObject } from 'preact';
import { useLayoutEffect, useMemo, useRef } from 'preact/hooks';
import { focusLater } from '../../core/keyboard.ts';
import { dayKey } from '../../core/messages.ts';
import { atWorkSaid, hereSaid, hintOf, pressesOf, sameWhere, waitsSaid } from '../../core/messaging.ts';
import type { MessagingLine, MessagingWhere } from '../../core/messagingsource.ts';
import { listShows } from '../../core/stands.ts';
import type { MessageAction } from '../../preact/index.ts';
import { AgentLine, Composer, DateField, Doing, Field, IconButton, ListStanding, markOwnWords, MessageList, Popover, useHeard } from '../../preact/index.ts';
import { About } from './about.tsx';
import { COPY_LINK, draftKey, type MessagingDesk } from './desk.ts';
import type { MessagingOptions } from './info.ts';
import { handsOf, type Kinds, personOf, ThingCard, ThingFoot } from './kinds.tsx';

export const WHERE_MENU = 'messaging.where';
const NO_LINES: readonly MessagingLine[] = [];

/** The box, with the words not sent yet of the conversation or thread it is for; a sentence where nothing can be written. */
export function Box({ desk, where, thread, placeholder, label, first }: { desk: MessagingDesk; where: MessagingWhere; thread?: string; placeholder: string; label: string; first?: boolean }) {
  const { source } = desk;
  const closed = source.closed?.();
  if (closed)
    return (
      <div class="msg-closed">
        <p>{closed.says}</p>
        {closed.press && (
          <button type="button" class="mg-button" onClick={() => closed.press!.run()}>
            {closed.press.label}
          </button>
        )}
      </div>
    );
  const key = draftKey(source.space().id, where, thread);
  return (
    <Composer
      placeholder={placeholder}
      label={label}
      initial={desk.drafts.get(key) ?? ''}
      onText={(text) => void (text ? desk.drafts.set(key, text) : desk.drafts.delete(key))}
      clearAtOnce
      rows={8}
      noFiles={source.noFiles}
      triggers={['@']}
      offers={({ query }) =>
        source
          .people()
          .filter((one) => one.id !== source.me() && one.name.toLowerCase().includes(query.toLowerCase()))
          .map((one) => ({ id: one.id, label: one.name, insert: `@${one.name}`, hint: one.says }))
      }
      onSend={({ text, files }) => {
        // The first words, told before they are sent: the conversation they begin may come before the answer does.
        if (first) desk.sending = true;
        const answer = source.send({ where, ...(thread ? { thread } : {}), text, files });
        if (first) void Promise.resolve(answer).then((said) => said !== true && (desk.sending = false), () => (desk.sending = false));
        return answer;
      }}
    />
  );
}

/** What a message list of the template is given, in a conversation and in a thread alike. */
export function useSaid(desk: MessagingDesk, kinds: Kinds) {
  const { source } = desk;
  const link: MessageAction = { id: COPY_LINK, label: 'Copy the link to this message', icon: 'link' };
  return {
    look: 'channel' as const,
    me: source.me(),
    parts: (message: Parameters<typeof source.made>[0]) => source.made(message).map((one) => <ThingCard key={one.id} desk={desk} thing={one} kinds={kinds} />),
    onLink: (href: string, event: MouseEvent) => !(event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) && desk.follow(href),
    actions: (message: Parameters<typeof source.made>[0]): MessageAction[] => (message.sending ? [] : [...(source.acts?.(message) ?? []), link]),
  };
}

interface ConversationProps {
  desk: MessagingDesk;
  options: MessagingOptions;
  kinds: Kinds;
  where: MessagingWhere;
  /** In sight now. */
  shown: boolean;
  /** Home while nothing has been said in it: the first screen. */
  first: boolean;
  now?: number;
  box?: RefObject<HTMLDivElement | null>;
  onPicker: (open: (() => void) | null) => void;
}

/** The quiet line under the first screen's box: the app's words, else who answers; a choice only where there is one. */
function QuietLine({ desk, onPicker }: Pick<ConversationProps, 'desk' | 'onPicker'>) {
  const { source } = desk;
  const main = source.main();
  const mains = source.mains?.() ?? [];
  const quiet = source.quiet?.();
  if (quiet) {
    const presses = pressesOf(quiet);
    const several = presses.length > 1;
    const then = quiet.then && <span class="msg-who-then">{quiet.then}</span>;
    return (
      <div class={several ? 'msg-who-several' : undefined}>
        <p class="msg-who" data-presses={several ? 'several' : presses.length ? 'one' : 'none'}>
          {quiet.says}
          {/* By its label, so that the one a reader stands on stays as another comes. */}
          {presses.map((one) => (
            <button key={one.label} type="button" class="mg-button link" onClick={() => one.run()}>
              {one.label}
            </button>
          ))}
          {then}
        </p>
        {several && (
          <p class="msg-who-room" aria-hidden="true">
            {quiet.says}
            <span class="mg-button link">{presses[0]!.label}</span>
            {then}
          </p>
        )}
      </div>
    );
  }
  if (mains.length < 2) return <p class="msg-who">{main.name} answers</p>;
  return (
    <AgentLine
      name={`${main.name} answers`}
      title={main.name}
      state="listening"
      stateSaid={`${main.name} answers`}
      agents={mains.map((id) => ({ id, name: personOf(desk, id)?.name ?? id, chosen: id === main.id }))}
      onSwitch={source.chooseMain && ((id) => source.chooseMain!(id))}
      switchKeys="Alt+A"
      onOpener={(open) => onPicker(open && (() => open('agent')))}
    />
  );
}

/** The head of a conversation or a board: its name, what it is for, and its menu; on a phone the way to the list. */
function Head({ desk, where, title, about, shown = false, today, children }: { desk: MessagingDesk; where: MessagingWhere; title: string; about?: string; shown?: boolean; today?: number; children?: ComponentChildren }) {
  const home = where.at === 'home';
  const waiting = desk.source.waiting();
  const waits = waiting && waiting.length;
  const more = useRef<HTMLButtonElement>(null);
  const day = useRef<HTMLDivElement>(null);
  const name = useRef<HTMLHeadingElement>(null);
  const asks = shown && desk.asksDay && where.at !== 'board';
  useLayoutEffect(() => {
    if (asks) focusLater(() => day.current?.querySelector('input'));
  }, [asks]);
  return (
    <header key="head" class="msg-head" data-drag-region="">
      <span class="msg-way">
        <IconButton class="msg-back" label={home ? 'Conversations' : ['Back to the list', waitsSaid(waits)].filter(Boolean).join(', ')} icon={home ? 'menu' : 'chevron-left'} onPress={() => (home ? desk.go({ at: 'list' }) : desk.back())} />
        {!home && waits !== 0 && (
          <span class={`msg-way-waits${waits === null ? ' is-unknown' : ''}`} aria-hidden="true">
            {waits ?? '?'}
          </span>
        )}
      </span>
      <h1 ref={name} class="msg-title">
        {title}
      </h1>
      <About says={about} title={title} shown={shown} name={name} next={more} />
      {children}
      <IconButton buttonRef={more} label={`More for ${title}`} icon="more" menu={WHERE_MENU} />
      <Popover open={asks} anchor={() => more.current} close={() => desk.askDay(false)} label="Go to a day" class="msg-day">
        <div
          ref={day}
          onKeyDown={(event) => {
            if (event.key !== 'Escape' || event.defaultPrevented) return;
            event.preventDefault();
            event.stopPropagation();
            desk.askDay(false);
            more.current?.focus();
          }}
        >
          <Field label="Go to a day" hint="The first message of that day, or after it.">
            <DateField
              label="Go to a day"
              value={null}
              today={dayKey(today ?? Date.now())}
              onChange={(chosen) => {
                if (!chosen) return;
                desk.askDay(false);
                void desk.goDay(where, chosen);
              }}
            />
          </Field>
        </div>
      </Popover>
    </header>
  );
}

export function Conversation({ desk, options, kinds, where, shown, first, now, box, onPicker }: ConversationProps) {
  const { source } = desk;
  const home = where.at === 'home';
  const main = source.main();
  const room = desk.room(where);
  const person = room?.kind === 'direct' ? personOf(desk, room.person) : undefined;
  const title = desk.nameOf(where);
  const people = source.people();

  // Where the new messages begin, as it was when this came into sight: reading reads them, and what comes meanwhile is not new.
  const was = useRef(false);
  const newFrom = useRef<number | null>(null);
  if (shown && !was.current) newFrom.current = (home ? main : room)?.unread ? ((home ? main : room)!.lastRead ?? null) : null;
  was.current = shown;
  // Out of sight it goes on marking what was asked for in it, so that coming back asks for nothing.
  const mark = useRef<string | null>(null);
  if (shown) mark.current = desk.mark;

  const said = useSaid(desk, kinds);
  const messages = home ? source.home() : room ? source.messages(room.id) : null;
  const lines = source.lines?.(where) ?? NO_LINES;
  const own = useMemo(() => lines.map(({ id, at }) => ({ id, at })), [lines]);
  const drawnLine = (id: string) => {
    const line = lines.find((one) => one.id === id);
    return (
      <>
        {line?.says && <p class="msg-line-says">{line.says}</p>}
        {line?.made?.map((one) => <ThingCard key={one.id} desk={desk} thing={one} kinds={kinds} />)}
      </>
    );
  };
  if (!messages)
    return (
      <main class="msg-room" hidden={!shown} aria-label={title} data-messaging-part="room">
        <Head desk={desk} where={where} title={title} />
        <div class="msg-none">
          {source.stands?.() === 'here' || source.rooms().length > 0 ? (
            <p class="msg-quiet">That channel is not here any more. Choose another in the list.</p>
          ) : (
            <ListStanding label="Channels" shows={listShows(0, source.stands?.())} again={source.again && (() => source.again!())} />
          )}
        </div>
      </main>
    );
  const work = source.work();
  const doing = work.filter((one) => one.steps.length > 0 && (home ? one.agent === main.id : room?.kind === 'direct' ? one.agent === room.person : one.where && sameWhere(one.where, where)));
  const others = home ? atWorkSaid(work, main.id) : null;
  const opened = desk.opened;
  const hint = first ? options.hint : hintOf(where, { main, rooms: source.rooms(), people, me: source.me() });
  return (
    <main class="msg-room" hidden={!shown} aria-label={first ? options.question : title} data-messaging-part="room" data-where={where.at}>
      {!first && (
        <Head desk={desk} where={where} title={title} shown={shown} today={now} about={home ? main.says : person ? hereSaid(person.here) : room?.about}>
          {person && <IconButton label={`About ${person.name}`} icon="person" onPress={() => desk.open({ kind: 'person', id: person.id })} />}
        </Head>
      )}
      {first && (
        <h1 key="question" class="msg-question">
          {options.question}
        </h1>
      )}
      {!first && (
        <div key="said" class="msg-said">
          <MessageList
            {...said}
            source={desk.messagesOf(where, messages)}
            label={`Messages ${home || person ? 'with' : 'in'} ${title}`}
            now={now}
            lastRead={newFrom.current}
            own={own}
            ownLine={drawnLine}
            marked={mark.current}
            reveal={mark.current}
            onThread={(message) => desk.open({ kind: 'thread', id: message.id })}
            threadOf={opened?.kind === 'thread' ? opened.id : null}
            empty={<p class="msg-quiet">Nothing has been said here yet.</p>}
          />
        </div>
      )}
      <div key="box" class="msg-foot" ref={box}>
        {!first && (
          <div class="msg-over">
            {doing.map((one) => (
              <Doing key={one.agent} name={personOf(desk, one.agent)?.name ?? one.agent} steps={one.steps} />
            ))}
            {others && (
              <button type="button" class="msg-at-work" aria-haspopup="dialog" aria-expanded={opened?.kind === 'work'} onClick={() => (opened?.kind === 'work' ? desk.close() : desk.open({ kind: 'work', id: 'all' }))}>
                {others}
              </button>
            )}
          </div>
        )}
        <Box key="box" desk={desk} where={where} first={first} placeholder={hint} label={first ? options.question : hint} />
        {first && !source.closed?.() && <QuietLine desk={desk} onPicker={onPicker} />}
      </div>
    </main>
  );
}

/** A board of the list, whole in the middle: drawn as its kind says, as at the right, with its foot under it. */
export function BoardWhole({ desk, where, kinds, shown }: { desk: MessagingDesk; where: MessagingWhere & { at: 'board' }; kinds: Kinds; shown: boolean }) {
  const { source } = desk;
  const board = desk.board(where);
  const title = desk.nameOf(where);
  const mark = useRef<string | null>(null);
  if (shown) mark.current = desk.mark;
  useHeard((heard) => source.listen(heard), () => source.thing(where.board));
  const thing = board ? source.thing(where.board) : null;
  const drawn = thing ? kinds[thing.kind] : undefined;
  return (
    <main class="msg-room" hidden={!shown} aria-label={title} data-messaging-part="room" data-where="board">
      <Head desk={desk} where={where} title={title} shown={shown} about={board?.about} />
      {thing ? (
        <>
          <div class="msg-board" data-made={thing.kind} tabIndex={0} role="region" aria-label={title} onKeyDown={(event) => markOwnWords(event, event.currentTarget)}>
            {(drawn?.board ? drawn.board(thing, handsOf(desk), { mark: mark.current }) : drawn?.opened?.(thing, handsOf(desk))) ?? <p class="msg-quiet">{thing.says ?? thing.title}</p>}
          </div>
          <ThingFoot desk={desk} thing={thing} kinds={kinds} />
        </>
      ) : (
        <div class="msg-none">
          {source.stands?.() === 'here' || source.stands === undefined ? <p class="msg-quiet">That board is not here any more. Choose another in the list.</p> : <ListStanding label="Boards" shows={listShows(0, source.stands())} again={source.again && (() => source.again!())} />}
        </div>
      )}
    </main>
  );
}
