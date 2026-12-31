// What is made, drawn (moonglass-430): the small card under a message's words, and what stands at the right once it is opened.
// Each kind is registered by its name, the template's own four in the same way as an app's (`MessagingCode.things`), whose word
// comes first. A kind nobody registered is its title in words. Acts are answered at once as pressed, and put back where refused.

import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { ReadOnlyBoardSource } from '../../core/board.ts';
import { focusLater } from '../../core/keyboard.ts';
import { hereSaid, tasksSaid } from '../../core/messaging.ts';
import type { MessagingAct, MessagingDocument, MessagingFact, MessagingJoined, MessagingPerson, MessagingQuestion, MessagingTasks, MessagingThing } from '../../core/messagingsource.ts';
import { Avatar, Board, CommentedProse, Glyph, Prose } from '../../preact/index.ts';
import type { MessagingDrawn, MessagingHands } from './code.ts';
import type { MessagingDesk } from './desk.ts';

export type Kinds = Readonly<Record<string, MessagingDrawn>>;

/** One letter in a small face: two of the least size words may have do not stand in it. */
export const letterOf = (name: string): string => [...name.trim()][0]?.toUpperCase() ?? '';

export const personOf = (desk: MessagingDesk, id: string | null | undefined): MessagingPerson | undefined => desk.source.people().find((one) => one.id === id);

export const handsOf = (desk: MessagingDesk): MessagingHands => ({
  open: (opened) => desk.open(opened),
  follow: desk.follow,
  say: desk.say,
  answer: (thing, act) => desk.source.answer?.(thing, act) ?? 'Nothing here can take that answer yet.',
});

/** What may be pressed of a thing, or what was: shown at once as it is pressed, and the buttons back where it is refused. */
export function Acts({ desk, thing }: { desk: MessagingDesk; thing: MessagingThing }) {
  const [asked, setAsked] = useState<string | null>(null);
  const [why, setWhy] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const answered = thing.answered ?? null;
  useEffect(() => {
    if (answered) setAsked(null);
  }, [answered]);
  const acts: readonly MessagingAct[] = thing.acts ?? [];
  if (!acts.length) return null;
  const shown = answered ?? asked;
  const press = async (act: string) => {
    const kept = () => box.current?.contains(document.activeElement) || document.activeElement === document.body;
    setWhy(null);
    setAsked(act);
    focusLater(() => (kept() ? box.current?.querySelector<HTMLElement>('.msg-answered') : null), { still: true });
    let said: unknown;
    try {
      said = await handsOf(desk).answer(thing.id, act);
    } catch (error) {
      said = (error as Error).message;
    }
    if (said !== false && typeof said !== 'string') return;
    setAsked(null);
    setWhy(said || 'That was not taken. Try again in a moment.');
    focusLater(() => (kept() ? box.current?.querySelector<HTMLElement>(`[data-act="${CSS.escape(act)}"]`) : null), { still: true });
  };
  const by = answered && thing.by ? (thing.by === desk.source.me() ? 'you' : personOf(desk, thing.by)?.name) : null;
  return (
    <div class="msg-acts" ref={box} role="group" aria-label={thing.title}>
      {shown ? (
        <p class="msg-answered" tabIndex={-1}>
          <Glyph name="check" />
          <span>{acts.find((one) => one.id === shown)?.label ?? shown}</span>
          {by && <span class="msg-answered-by"> · {by}</span>}
        </p>
      ) : (
        acts.map((one) => (
          <button key={one.id} type="button" class="mg-button" data-act={one.id} onClick={() => void press(one.id)}>
            {one.label}
          </button>
        ))
      )}
      {why && (
        <p class="msg-refused" role="alert">
          {why}
        </p>
      )}
    </div>
  );
}

export function Facts({ facts }: { facts: readonly MessagingFact[] }) {
  return (
    <dl class="msg-facts">
      {facts.map((one) => (
        <div key={one.name}>
          <dt>{one.name}</dt>
          <dd>{one.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** What stands at the foot of a thing, opened or a board in the middle: its kind's `foot`, else its acts; none where neither. */
export function ThingFoot({ desk, thing, kinds }: { desk: MessagingDesk; thing: MessagingThing; kinds: Kinds }) {
  const drawn = kinds[thing.kind];
  const foot = drawn?.foot ? drawn.foot(thing, handsOf(desk)) : thing.acts?.length ? <Acts desk={desk} thing={thing} /> : null;
  return foot ? <div class="msg-opened-foot">{foot}</div> : null;
}

/** What opening a thing opens; null where its kind says nothing of it. */
const opensOf = (drawn: MessagingDrawn | undefined, thing: MessagingThing) => drawn?.opens?.(thing) ?? (drawn?.opened ? { kind: 'thing' as const, id: thing.id } : null);

/** The card of something made, in a conversation: what it is on one line, its facts under it, and its acts where it does not open. */
export function ThingCard({ desk, thing, kinds }: { desk: MessagingDesk; thing: MessagingThing; kinds: Kinds }) {
  const drawn = kinds[thing.kind];
  if (drawn?.card) return <div data-thing={thing.id}>{drawn.card(thing, handsOf(desk))}</div>;
  if (!drawn) return <p class="msg-quiet" data-thing={thing.id}>{thing.title}</p>;
  const opens = opensOf(drawn, thing);
  const said = drawn.says ? drawn.says(thing) : thing.says;
  const person = thing.kind === 'joined' ? personOf(desk, thing.person) : undefined;
  const line = (
    <>
      <span class="msg-card-mark" aria-hidden="true">
        {person ? <Avatar who={person} size="small" initials={letterOf} /> : <Glyph name={drawn.glyph ?? 'page'} />}
      </span>
      <span class="msg-card-title">{thing.title}</span>
      {said && <span class="msg-card-said">{said}</span>}
    </>
  );
  return (
    <div class="msg-card" data-thing={thing.id}>
      {opens ? (
        <button type="button" class="msg-card-line" onClick={() => desk.open(opens)}>
          {line}
        </button>
      ) : (
        <div class="msg-card-line">{line}</div>
      )}
      {thing.facts && thing.facts.length > 0 && <Facts facts={thing.facts} />}
      {!opens && <Acts desk={desk} thing={thing} />}
    </div>
  );
}

/** A board of tasks, as they stand: in the middle from the list, at the right from a message's card. */
export function Tasks({ desk, id, label, reveal }: { desk: MessagingDesk; id: string; label: string; reveal?: string | null }) {
  const source = useMemo<ReadOnlyBoardSource>(() => {
    const now = (): MessagingTasks | null => {
      const thing = desk.source.thing(id);
      return thing?.kind === 'tasks' ? thing : null;
    };
    return {
      stands: () => 'here',
      columns: () => now()?.columns ?? [],
      cards: (column) => (now()?.tasks ?? []).filter((one) => one.column === column).map((one) => ({ id: one.id, title: one.title, column, assignee: personOf(desk, one.who)?.name ?? null })),
      listen: (heard) => desk.source.listen(heard),
    };
  }, [desk, id]);
  return (
    <Board
      source={source}
      readOnly="The tasks move as the work does. Say in the conversation what should come first."
      label={label}
      columns="open"
      fit="face"
      reveal={reveal}
      onRefused={desk.say}
      face={(card) => (
        <>
          <span class="msg-task" data-card-title="">
            {card.title}
          </span>
          {card.assignee && <span class="msg-task-who">{card.assignee}</span>}
        </>
      )}
    />
  );
}

function Document({ desk, thing }: { desk: MessagingDesk; thing: MessagingDocument }) {
  const comments = desk.source.comments?.(thing.id);
  const page = <Prose source={thing.text} id={`made-${thing.id}`} onLink={(href) => desk.follow(href)} />;
  if (!comments) return page;
  const people = desk.source.people();
  return (
    <CommentedProse source={comments} drafts={desk.commentDrafts(thing.id)} label={thing.title} layout="under" people={people.map((one) => one.name)} me={personOf(desk, desk.source.me())?.name ?? 'You'}>
      {page}
    </CommentedProse>
  );
}

/** Whether somebody is there: a word, and a mark whose shape tells it too. Not known, it says so and has no mark. */
export function HereNow({ person }: { person: MessagingPerson }) {
  return (
    <span class="msg-here" data-here={person.here}>
      {hereSaid(person.here)}
    </span>
  );
}

/** Somebody, opened at the right: who they are, and what is known of them. */
export function Person({ person }: { person: MessagingPerson }): ComponentChildren {
  return (
    <div class="msg-person">
      <div class="msg-person-head">
        <Avatar who={person} size="large" />
        <HereNow person={person} />
      </div>
      {person.says && <p class="msg-person-says">{person.says}</p>}
      {person.facts && person.facts.length > 0 && <Facts facts={person.facts} />}
    </div>
  );
}

/** The template's own kinds, each registered as an app registers one. */
export function messagingKinds(desk: MessagingDesk, own: Kinds = {}): Kinds {
  const kinds = {
    document: { glyph: 'page', opened: (thing) => <Document desk={desk} thing={thing} /> } satisfies MessagingDrawn<MessagingDocument>,
    tasks: {
      glyph: 'board',
      says: tasksSaid,
      opened: (thing) => <Tasks desk={desk} id={thing.id} label={thing.title} />,
      board: (thing, _, { mark }) => <Tasks desk={desk} id={thing.id} label={desk.nameOf({ at: 'board', board: thing.id })} reveal={mark} />,
    } satisfies MessagingDrawn<MessagingTasks>,
    joined: { glyph: 'person', says: (thing) => thing.says ?? personOf(desk, thing.person)?.says, opens: (thing) => ({ kind: 'person', id: thing.person }) } satisfies MessagingDrawn<MessagingJoined>,
    question: {
      card: (thing) => (
        <div class="msg-question-card">
          <p class="msg-asks">{thing.title}</p>
          {thing.facts && thing.facts.length > 0 && <Facts facts={thing.facts} />}
          <Acts desk={desk} thing={thing} />
        </div>
      ),
    } satisfies MessagingDrawn<MessagingQuestion>,
  };
  // Each is given only things of its own kind. An app that says of tasks neither `board` nor `opened` (a sign of its own, say)
  // has the template's board in the middle still, and never an empty one.
  const all: Kinds = { ...(kinds as unknown as Kinds), ...own };
  const { tasks } = own;
  return tasks && !tasks.board && !tasks.opened ? { ...all, tasks: { ...tasks, board: (kinds as unknown as Kinds).tasks!.board } } : all;
}
