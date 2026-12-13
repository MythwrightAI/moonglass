// The demo's Spec (decision 0037): a page of the body line's spec with comments on its words, as plain data through a
// `CommentSource` that answers after a moment, as a server would, and refuses a mention of someone not on the project.

import type { Anchor, CommentSource, Said, Thread } from '../src/core/comments.ts';
import { anchorOf, strangersIn } from '../src/core/comments.ts';
import type { Offer } from '../src/core/compose.ts';
import { CommentedText } from '../src/preact/index.ts';

export const SPEC = `The body line takes a painted shell from the paint line and makes it a car in five stations: frame, drivetrain, body, paint check and wheels. Each station holds one car at a time, and a car waits at the end of a station until the next is free.

The line runs at one car every seven minutes. A station that is slower than that holds every car behind it, so the slowest station sets the pace of the whole line, whatever the others can do.

The paint check looks at every panel under a bright light, and sends a car back to the paint line when a panel is marked. A car sent back takes its place in the paint line's queue again, so the body line keeps moving.

Wheels are fitted last, and a car leaves the line on its own wheels to be tested on the track beside the factory.`;

export const PEOPLE = ['Ada', 'Lin', 'Sam', 'Planner', 'Builder'];
const ROLES: Record<string, string> = { Ada: 'Line lead', Lin: 'Paint', Sam: 'Quality', Planner: 'An agent: plans the work', Builder: 'An agent: builds it' };

/** What `@` offers in a comment: the people and agents on the project. */
export function specOffers({ trigger, query }: { trigger: string; query: string }): readonly Offer[] {
  if (trigger !== '@') return [];
  return PEOPLE.filter((one) => one.toLowerCase().startsWith(query.toLowerCase())).map((one) => ({ id: one, label: one, insert: `@${one}`, hint: ROLES[one] }));
}

const on = (quote: string): Anchor => {
  const at = SPEC.indexOf(quote);
  return anchorOf(SPEC, at, at + quote.length)!;
};

function firstThreads(): Thread[] {
  const said = (who: string, text: string, at: string): Said => ({ id: `${who}-${at}-${text.length}`, who, text, at });
  return [
    {
      id: 't1',
      anchor: on('one car every seven minutes'),
      resolved: false,
      said: [
        said('Ada', 'Is seven minutes still right after the new frame jig?', '09:02'),
        said('Lin', 'Paint can keep up with six.', '09:10'),
        said('Sam', 'Quality cannot: the paint check takes six and a half on a dark colour.', '09:14'),
        said('Ada', '@Planner can you measure the paint check over a week?', '09:20'),
        said('Planner', 'Measured: 6.4 minutes on average, 7.1 at the slowest hour.', '11:45'),
        said('Ada', 'Then seven stays until the second light is fitted.', '11:52'),
      ],
    },
    { id: 't2', anchor: on('sends a car back to the paint line'), resolved: false, said: [said('Sam', 'How many a day? @Lin would know.', '10:03')] },
    { id: 't3', anchor: on('on its own wheels'), resolved: true, said: [said('Builder', 'The tyres are fitted before the wheels go on.', 'Yesterday')] },
  ];
}

/** The comments, kept in memory, answering after 300 ms and refusing a mention of someone not on the project. */
export function specComments(): CommentSource & { reset(): void } {
  let threads = firstThreads();
  let made = 0;
  const heard = new Set<() => void>();
  const tell = () => heard.forEach((one) => one());
  const later = <T,>(work: () => T) => new Promise<T>((done) => setTimeout(() => done(work()), 300));
  const refusal = (text: string) => {
    const strangers = strangersIn(text, PEOPLE);
    return strangers.length ? `@${strangers[0]} is not on this project: mention someone who is.` : null;
  };
  const now = () => new Date(Date.UTC(2026, 11, 13, 12, made)).toISOString().slice(11, 16);
  return {
    threads: () => threads,
    start: (anchor, text) =>
      later(() => {
        const no = refusal(text);
        if (no) return no;
        made += 1;
        threads = [...threads, { id: `n${made}`, anchor, resolved: false, said: [{ id: `s${made}`, who: 'Ada', text, at: now() }] }];
        tell();
      }),
    reply: (thread, text) =>
      later(() => {
        const no = refusal(text);
        if (no) return no;
        made += 1;
        threads = threads.map((one) => (one.id === thread ? { ...one, said: [...one.said, { id: `s${made}`, who: 'Ada', text, at: now() }] } : one));
        tell();
      }),
    resolve: (thread, resolved) =>
      later(() => {
        threads = threads.map((one) => (one.id === thread ? { ...one, resolved } : one));
        tell();
      }),
    listen(one) {
      heard.add(one);
      return () => void heard.delete(one);
    },
    reset() {
      threads = firstThreads();
      tell();
    },
  };
}

/** The Spec view. */
export function SpecView({ source }: { source: CommentSource }) {
  return <CommentedText text={SPEC} source={source} label="Spec" people={PEOPLE} offers={specOffers} me="Ada" />;
}
