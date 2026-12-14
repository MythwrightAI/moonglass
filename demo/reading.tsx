// The demo's Reading (from the palette): what a card's peek holds as Mythwright draws it. Who is on the work, each a line
// boxed on its own, a name over what they are at 11.5 px (gap 168); and an article opened beside the list, Open in
// browser on the peek's own head line (gap 143), its words read as Mythwright's drawer reads an article (gap 144). What was
// said on the card as Mythwright's card draws it (gap 167): the box to say something with Public beside Say, each comment
// boxed with its face, "said · the time" and its reactions, a reply under one, and Reply under each thread.

import { useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import { type Reaction, toggled } from '../src/core/emoji.ts';
import type { Reply } from '../src/core/replies.ts';
import { Avatar, PanelLine, peekLink, Prose, Reactions, Replies } from '../src/preact/index.ts';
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
  { seq: 2, parent: null, who: 'line-worker-1', by: 'line-worker-1', at: AT + 9 * 60_000, body: 'The press can give it without a new die.' },
  { seq: 3, parent: 2, who: 'Ana Moreno', by: 'ana', at: AT + 14 * 60_000, body: 'Then the die stays.' },
];

/** What was said on the card, as Mythwright's card draws it. */
function CardComments() {
  const [comments, setComments] = useState(COMMENTS);
  const [open, setOpen] = useState(false);
  const [reacted, setReacted] = useState<Record<number, readonly Reaction[]>>({ 2: [{ emoji: '👍', count: 1, mine: false, who: ['Ana Moreno'] }] });
  return (
    <section class="demo-reading-comments" data-part="comments" aria-label="Comments">
      <Replies
        look="card"
        label="Comments"
        replies={comments}
        time={demoWhen}
        postLabel="Say something on this card"
        postSaid={{ placeholder: 'Say something on this card. Name somebody with @ and they are told in their inbox.', send: 'Say', sending: 'Saying…' }}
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

function Reading({ app }: { app: MoonGlass }) {
  return (
    <div class="demo-reading">
      <section class="demo-reading-members" data-part="members" aria-label="Members">
        {MEMBERS.map((one) => (
          <PanelLine key={one.id} look="member" badge={<Avatar who={{ id: one.id, name: one.name }} size="small" round />} title={one.name} said={one.said} />
        ))}
      </section>
      <CardComments />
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
