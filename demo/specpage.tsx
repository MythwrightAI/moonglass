// The demo's Spec page (gap 101): the body line's spec written in Markdown and drawn by Prose, with comments in its
// margin found by their quote, the words either side and the headings over them, as Mythwright's pages have them.
// "Edit the page" writes it again as another program would: a section moved and words changed, the threads following
// their words, or standing under the rest where theirs are gone.

import { useMemo, useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { Anchor, CommentSource, Thread } from '../src/core/comments.ts';
import { strangersIn } from '../src/core/comments.ts';
import type { OpenThread } from '../src/preact/index.ts';
import { CommentedProse, IconButton, Prose, useHeard } from '../src/preact/index.ts';
import { PEOPLE, specOffers } from './spec.tsx';

export const PAGE = `# The body line

## Stations

The body line takes a **painted shell** from the paint line and makes it a car in five stations: frame, drivetrain, body, paint check and wheels.

- Each station holds one car at a time.
- A car waits at the end of a station until the next is free.

## Pace

The line runs at one car every seven minutes. A station that is slower than that holds every car behind it, so the slowest station sets the pace of the whole line.

## Checks

The paint check looks at every panel under a bright light, and sends a car back to the paint line when a panel is marked.

Wheels are fitted last, and a car leaves the line on its own wheels.`;

/** The page as another program writes it again: the pace moved after the checks, the shell no longer said to be painted. */
const PACE = '## Pace\n\nThe line runs at one car every seven minutes. A station that is slower than that holds every car behind it, so the slowest station sets the pace of the whole line.\n\n';
export const EDITED = `${PAGE.replace(PACE, '').replace('**painted shell**', '**shell**')}\n\n${PACE.trim()}`;

const on = (quote: string, before: string, after: string, under: string[]): Anchor => ({ start: 0, end: quote.length, quote, before, after, under });

function firstThreads(): Thread[] {
  return [
    { id: 'p1', anchor: on('one car every seven minutes', 'The line runs at ', '. A station that', ['The body line', 'Pace']), resolved: false, said: [{ id: 'p1a', who: 'Ada', text: 'Is seven still right after the new jig?', at: '09:02' }] },
    { id: 'p2', anchor: on('painted shell', 'The body line takes a ', ' from the paint line', ['The body line', 'Stations']), resolved: false, said: [{ id: 'p2a', who: 'Lin', text: 'Primed, not painted.', at: '09:30' }] },
    { id: 'p3', anchor: on('sends a car back to the paint line', 'a bright light, and ', ' when a panel is m', ['The body line', 'Checks']), resolved: false, said: [{ id: 'p3a', who: 'Sam', text: 'How many a day? @Lin would know.', at: '10:03' }] },
    {
      id: 'p4',
      anchor: on('Each station holds one car at a time.\nA car waits at the end', '', ' of a station until', ['The body line', 'Stations']),
      resolved: false,
      said: [{ id: 'p4a', who: 'Ada', text: 'Both hold for the paint check too.', at: '10:40' }],
    },
  ];
}

/** A source's answers let go by hand, for a check: `hold()` keeps them until `answer()` has let each go, the oldest first. */
interface ByHand {
  hold(): void;
  /** How many answers wait to be let go. */
  held(): number;
  answer(): void;
}

/** The page's comments, kept in memory, answering after 300 ms and refusing a mention of someone not on the project. */
export function pageComments(first: () => Thread[] = firstThreads): CommentSource & ByHand & { reset(): void } {
  let threads = first();
  let holding = false;
  const waiting: (() => void)[] = [];
  let made = 0;
  const heard = new Set<() => void>();
  const tell = () => heard.forEach((one) => one());
  const kept = (files: readonly File[]) => files.map((file) => ({ name: file.name, type: file.type, size: file.size, file }));
  const later = <T,>(work: () => T) =>
    new Promise<T>((done) => {
      const answer = () => done(work());
      if (holding) waiting.push(answer);
      else setTimeout(answer, 300);
    });
  const refusal = (text: string) => {
    const strangers = strangersIn(text, PEOPLE);
    return strangers.length ? `@${strangers[0]} is not on this project: mention someone who is.` : null;
  };
  return {
    threads: () => threads,
    // Files are kept in memory here, so they are drawn from their own bytes; the plain Spec's comments take none.
    takesFiles: true,
    start: (anchor, text, files) =>
      later(() => {
        const no = refusal(text);
        if (no) return no;
        made += 1;
        threads = [...threads, { id: `q${made}`, anchor, resolved: false, said: [{ id: `qs${made}`, who: 'Ada', text, at: '12:00', files: kept(files) }] }];
        tell();
      }),
    reply: (thread, text, files) =>
      later(() => {
        const no = refusal(text);
        if (no) return no;
        made += 1;
        threads = threads.map((one) => (one.id === thread ? { ...one, said: [...one.said, { id: `qs${made}`, who: 'Ada', text, at: '12:00', files: kept(files) }] } : one));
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
      threads = first();
      tell();
    },
    hold: () => void (holding = true),
    held: () => waiting.length,
    answer() {
      waiting.shift()?.();
      holding = waiting.length > 0;
    },
  };
}

function SpecPage() {
  const source = useMemo(() => {
    const comments = pageComments();
    (window as unknown as { moonglassSpecPage: ByHand }).moonglassSpecPage = comments;
    return comments;
  }, []);
  const [edited, setEdited] = useState(false);
  return (
    <div class="demo-specpage">
      <div class="demo-specpage-bar">
        <button type="button" class="mg-button" onClick={() => setEdited(!edited)}>
          {edited ? 'Put the page back' : 'Edit the page'}
        </button>
      </div>
      <CommentedProse source={source} label="Spec page" people={PEOPLE} offers={specOffers} me="Ada">
        <Prose source={edited ? EDITED : PAGE} id="specpage" />
      </CommentedProse>
    </div>
  );
}

/** The same page in a narrow place (gap 183): its threads listed after the words, the one opened held at the foot. */
function SpecNarrow() {
  const source = useMemo(pageComments, []);
  return (
    <div class="demo-specpage demo-spec-narrow">
      <CommentedProse layout="list" listHeading="Comments on this article" source={source} label="Spec, narrow" people={PEOPLE} offers={specOffers} me="Ada">
        <Prose source={PAGE} id="specnarrow" />
      </CommentedProse>
    </div>
  );
}

/** A page with everything a thread can stand under (decision 0234): lists, a table, code, a quote and a footnote. */
export const UNDER_PAGE = `# The paint line

The paint line takes a bare shell and hands the body line a painted one.

## Ovens

- The first oven runs at **180 degrees** for twenty minutes.
  - A shell that leaves early goes back to the queue.
- The second oven only dries.

| Coat | Minutes |
| --- | --- |
| Primer | 12 |
| Colour | 18 |

\`\`\`
oven.hold(minutes=20)
\`\`\`

> A car painted twice is a car lost.

The booth is cleaned every night.[^night]

[^night]: By whoever closes the line.`;

const UNDER_EDITED = UNDER_PAGE.replace('## Ovens', 'Both ovens are gas.\n\n## Ovens');

const said = (id: string, who: string, text: string) => ({ id, who, text, at: '09:00' });
const thread = (id: string, quote: string, who: string[], resolved = false): Thread => ({ id, anchor: on(quote, '', '', []), resolved, said: who.map((one, at) => said(`${id}-${at}`, one, `Said by ${one}.`)) });

/** The threads of that page: two on one paragraph, one on each other kind of block, one on words gone and one resolved. */
function underThreads(): Thread[] {
  return [
    thread('u1', 'a bare shell', ['Ada', 'Lin']),
    thread('u2', 'a painted one', ['Sam']),
    thread('u3', '180 degrees', ['Ada']),
    thread('u4', 'goes back to the queue', ['Konstantina Papadimitriou-Vasquez']),
    thread('u5', 'back to the queue', ['Lin']),
    thread('u6', 'Primer', ['Lin']),
    thread('u7', 'minutes=20', ['Sam']),
    thread('u8', 'a car lost', ['Sam']),
    thread('u9', 'whoever closes the line', ['Lin']),
    thread('g1', 'words nobody kept', ['Sam']),
    thread('r1', 'only dries', ['Lin'], true),
  ];
}

/** The page in a narrow place with its threads under their words. */
function SpecUnder() {
  const source = useMemo(() => pageComments(underThreads), []);
  const [edited, setEdited] = useState(false);
  return (
    <div class="demo-specpage demo-spec-under">
      <div class="demo-specpage-bar" onMouseDown={(event) => event.preventDefault()}>
        <button type="button" class="mg-button demo-under-edit" onClick={() => setEdited(!edited)}>
          {edited ? 'Put the page back' : 'Edit the page'}
        </button>
      </div>
      <div class="demo-under-column">
        <CommentedProse layout="under" source={source} label="Spec, under" people={PEOPLE} offers={specOffers} me="Ada">
          <Prose source={edited ? UNDER_EDITED : UNDER_PAGE} id="specunder" />
        </CommentedProse>
      </div>
    </div>
  );
}

/**
 * The same page under a bar of the app's with a Comment of its own (moonglass-91, gap 250): the page offers no Comment
 * beside words chosen, and the bar's begins a thread on them through the handle the page gives. The bar lists the threads
 * too, each opened on the page by its id (moonglass-148).
 */
function SpecBar({ app }: { app: MoonGlass }) {
  const source = useMemo(pageComments, []);
  const begin = useRef<(() => boolean) | null>(null);
  const open = useRef<OpenThread | null>(null);
  useHeard((heard) => source.listen!(heard));
  return (
    <div class="demo-specpage demo-spec-bar">
      <div class="demo-specpage-bar" onMouseDown={(event) => event.preventDefault()}>
        <IconButton look="worded" icon="chat" words="Comment" label="Comment on the words chosen" keys="Ctrl+Alt+M" onPress={() => begin.current?.() || app.toasts.add('Choose words of the page to comment on them.')} />
        {source.threads().map((one) => (
          <button key={one.id} type="button" class="mg-control mg-button ghost" data-opens={one.id} onClick={() => open.current?.(one.id, { focus: true })}>
            {one.anchor.quote.slice(0, 24)}
          </button>
        ))}
      </div>
      <CommentedProse source={source} label="Spec with a bar" people={PEOPLE} offers={specOffers} me="Ada" ownComment={false} onReady={(handle) => (begin.current = handle)} onOpens={(handle) => (open.current = handle)}>
        <Prose source={PAGE} id="specbar" />
      </CommentedProse>
    </div>
  );
}

/** Registers the Spec page, opened from the palette, the same page in a narrow place, and under a bar of the app's. */
export function addSpecPage(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.specbar', name: 'Open view: Spec with a bar', paletteOnly: true, run: () => app.openView('specbar') });
  app.views.add({ id: 'specbar', title: 'Spec with a bar', glyph: 'page', home: 'main', body: { kind: 'custom', component: () => <SpecBar app={app} /> } });
  app.commands.add({ id: 'view.open.specnarrow', name: 'Open view: Spec, narrow', paletteOnly: true, run: () => app.openView('specnarrow') });
  app.views.add({ id: 'specnarrow', title: 'Spec, narrow', glyph: 'page', home: 'main', body: { kind: 'custom', component: () => <SpecNarrow /> } });
  app.commands.add({ id: 'view.open.specunder', name: 'Open view: Spec, under', paletteOnly: true, run: () => app.openView('specunder') });
  app.views.add({ id: 'specunder', title: 'Spec, under', glyph: 'page', home: 'main', body: { kind: 'custom', component: () => <SpecUnder /> } });
  app.commands.add({ id: 'view.open.specpage', name: 'Open view: Spec page', paletteOnly: true, run: () => app.openView('specpage') });
  app.views.add({ id: 'specpage', title: 'Spec page', glyph: 'page', home: 'main', body: { kind: 'custom', component: () => <SpecPage /> } });
}
