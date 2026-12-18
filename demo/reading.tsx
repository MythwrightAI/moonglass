// The demo's Reading (from the palette): what a card's peek holds as Mythwright draws it. Who is on the work, each a line
// boxed on its own, a name over what they are at 11.5 px (gap 168); and an article opened beside the list, Open in
// browser on the peek's own head line (gap 143), its words read as Mythwright's drawer reads an article (gap 144). What was
// said on the card as Mythwright's card draws it (gap 167): the box to say something with Public beside Say, each comment
// boxed with its face, "said · the time", a mark "public" after one's time (gap 233) and its reactions, a reply under one,
// and Reply under each thread; over the box, the faces of who is here and how many (gap 233). Its path drawn
// as Mythwright's Stages draw it (gap 169): where it has been, where it is and where it is expected to go, each step
// opening what happened there in place. And the box it is described in, with the classic client's nine tools over it
// (moonglass-210).

import { useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import { type Reaction, toggled } from '../src/core/emoji.ts';
import type { Reply } from '../src/core/replies.ts';
import type { PathStep } from '../src/core/stepspath.ts';
import type { FormatTool } from '../src/preact/index.ts';
import { Avatar, AvatarStack, CARD_TOOLS, ComposerTools, formatWritten, PanelLine, PathSteps, peekLink, Prose, Reactions, Replies } from '../src/preact/index.ts';
import { demoWhen } from './discussion.tsx';

const MEMBERS = [
  { id: 'ana', name: 'Ana Moreno', said: 'human · follows it' },
  { id: 'line-worker-1', name: 'line-worker-1', said: 'agent · works it, 3 turns' },
  { id: 'line-reviewer', name: 'line-reviewer', said: 'agent · reviews it' },
];

const ARTICLE = `Rim widths change what an arch must clear, and the coupe's arch was drawn for the narrower rim.

## What the wider rim needs

The arch needs another 4 mm at its lip, which the press can give without a new die.

### On the line

Paint takes the arch as it is; only Body's check changes, by one gauge.

The first cars with the wider rim leave on Monday.`;

const AT = Date.UTC(2026, 11, 12, 4, 34);
const COMMENTS: Reply[] = [
  { seq: 1, parent: null, who: 'Ana Moreno', by: 'ana', at: AT, body: 'The arch needs another 4 mm at its lip.' },
  { seq: 2, parent: null, who: 'line-worker-1', by: 'line-worker-1', at: AT + 9 * 60_000, body: 'The press can give it without a new die.', mark: { words: 'public', says: 'Marked public by whoever said it: it may be told outside the factory.' } },
  { seq: 3, parent: 2, who: 'Ana Moreno', by: 'ana', at: AT + 14 * 60_000, body: 'Then the die stays.' },
];

/** What was said on the card, as Mythwright's card draws it, who is here over it (gap 233). */
function CardComments({ app }: { app: MoonGlass }) {
  const [comments, setComments] = useState(COMMENTS);
  const [open, setOpen] = useState(false);
  const [reacted, setReacted] = useState<Record<number, readonly Reaction[]>>({ 2: [{ emoji: '👍', count: 1, mine: false, who: ['Ana Moreno'] }] });
  return (
    <section class="demo-reading-comments" data-part="comments" aria-label="Comments">
      <Replies
        look="card"
        label="Comments"
        emoji
        replies={comments}
        time={demoWhen}
        postLabel="Say something on this card"
        postSaid={{ placeholder: 'Say something on this card. Name somebody with @ and they are told in their inbox.', send: 'Say', sending: 'Saying…' }}
        above={
          <button type="button" class="mg-button ghost demo-reading-here" aria-label={`${MEMBERS.length} members are here`} onClick={() => app.toasts.add('Who is here')}>
            <AvatarStack people={MEMBERS.map((one) => ({ id: one.id, name: one.name }))} most={3} />
            <span>{MEMBERS.length} members are here</span>
          </button>
        }
        postBeside={
          <label class="demo-reading-public">
            <input type="checkbox" checked={open} onChange={(event) => setOpen(event.currentTarget.checked)} />
            Public
          </label>
        }
        after={(reply) => (
          <Reactions
            label={`Reactions to ${reply.who}`}
            reactions={reacted[reply.seq] ?? []}
            me="You"
            onToggle={(emoji) => setReacted({ ...reacted, [reply.seq]: toggled(reacted[reply.seq] ?? [], emoji, 'You') })}
          />
        )}
        onReply={(words, parent) => {
          const seq = Math.max(...comments.map((one) => one.seq)) + 1;
          setComments([...comments, { seq, parent, who: 'You', by: 'you', at: AT + seq * 60 * 60_000, body: words }]);
        }}
      />
    </section>
  );
}

const KINDS = [
  { value: 'text', label: 'Text' },
  { value: 'h1', label: 'Heading 1' },
  { value: 'h2', label: 'Heading 2' },
];

/** The box the card is described in, as the classic client's: its tools in one row and Source at its end. */
function CardDetails() {
  const area = useRef<HTMLTextAreaElement>(null);
  const use = (tool: FormatTool) => {
    const box = area.current;
    if (!box) return;
    const made = formatWritten({ text: box.value, start: box.selectionStart, end: box.selectionEnd }, tool);
    box.value = made.text;
    box.focus();
    box.setSelectionRange(made.start, made.end);
  };
  return (
    <section class="demo-reading-details" data-part="details" aria-label="Details">
      <div class="demo-reading-details-bar">
        <ComposerTools look="box" groups={CARD_TOOLS} kinds={KINDS} kind="text" onKind={(kind) => use(kind as FormatTool)} use={use} />
        <button type="button" class="mg-button ghost">
          Source
        </button>
      </div>
      <textarea spellcheck={false} ref={area} class="demo-reading-details-words" aria-label="Details" defaultValue="The arch needs another 4 mm at its lip." />
    </section>
  );
}

const PATH: PathStep[] = [
  { id: 'backlog', title: 'Backlog', tense: 'past', right: '564ms', sub: 'added by Ana Moreno' },
  { id: 'ready', title: 'Ready', tense: 'past', right: '15ms' },
  {
    id: 'doing',
    title: 'Doing',
    tense: 'now',
    right: '2m 53s',
    sub: 'held by line-worker-1',
    mark: 'left for a person',
    tone: 'error',
    said: 'worked by line-worker-1',
    branches: [{ id: 'asks', title: 'Asks', sub: 'asks on the card; in the channel after 1h, naming its lead', when: 'while it waits on an answer' }],
  },
  { id: 'review', title: 'Review', tense: 'ahead', sub: 'waits for a person: nobody is in the reviewer role', into: 'once it is worked' },
  { id: 'done', title: 'Done', tense: 'ahead', sub: 'finished', into: 'a person moves it to Done' },
];

/** The card's path, each step opening what happened there. */
function CardPath() {
  const [chosen, setChosen] = useState<string | null>(null);
  const step = PATH.flatMap((one) => [one, ...(one.branches ?? []).map((branch) => ({ ...branch, tense: 'ahead' as const }))]).find((one) => one.id === chosen);
  return (
    <section class="demo-reading-path" data-part="path" aria-label="Path">
      <PathSteps
        label="Its stages"
        steps={PATH}
        legend={{ past: 'where it has been', ahead: "where it is expected to go, as its board's rules say" }}
        chosen={chosen}
        onChoose={setChosen}
        opened={
          step && (
            <div class="demo-reading-opened">
              <strong>{step.title}</strong> {step.tense === 'ahead' ? 'is to happen next.' : 'is where it was.'}
              <button type="button" class="mg-button ghost" onClick={() => setChosen(null)}>
                Close
              </button>
            </div>
          )
        }
      />
    </section>
  );
}

function Reading({ app }: { app: MoonGlass }) {
  return (
    <div class="demo-reading">
      <section class="demo-reading-members" data-part="members" aria-label="Members">
        {MEMBERS.map((one) => (
          <PanelLine key={one.id} look="member" badge={<Avatar who={{ id: one.id, name: one.name }} size="small" round />} title={one.name} said={one.said} />
        ))}
      </section>
      <CardComments app={app} />
      <CardDetails />
      <CardPath />
      <p>
        <a class="demo-reading-link" {...peekLink(app, '/reading/wider-rim')}>
          The wider rim, on the coupe
        </a>
      </p>
    </div>
  );
}

export function addReading(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.reading', name: 'Open view: Reading', paletteOnly: true, run: () => app.openView('reading') });
  app.views.add({ id: 'reading', title: 'Reading', glyph: 'page', home: 'main', body: { kind: 'custom', component: () => <Reading app={app} /> } });
  app.places.routes.add({ id: 'reading', path: '/reading', title: () => 'Reading', view: 'reading' });
  app.places.routes.add({
    id: 'reading-article',
    path: '/reading/:article',
    title: () => 'The wider rim, on the coupe',
    glyph: 'page',
    make: () => ({ kind: 'custom', component: () => (
        <div class="demo-reading-article">
          <Prose source={ARTICLE} look="article" />
        </div>
      ) }),
    headActs: () => (
      <>
        <button type="button" class="mg-button ghost" onClick={() => app.toasts.add('Opened in a browser')}>
          Open in browser
        </button>
      </>
    ),
    up: () => '/reading',
  });
}
