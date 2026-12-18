// The demo's Faces (from the palette, moonglass-193): a person, an agent and a bot told by the ground of their face and after
// their name, as Mythwright tells them: alone in three sizes, in a stack where one lies over another, beside what each said
// in a list of messages (their face 30 px and its letters 12 there, as the demo says) and in replies. And each as a box in a
// list of members (moonglass-194): how an agent stands, what it is, what is said of it, opened by a press anywhere on it,
// with Make manager a button of its own.

import type { MoonGlass } from '../src/core/app.ts';
import type { Someone } from '../src/core/avatar.ts';
import type { Message, MessageSource } from '../src/core/messages.ts';
import type { Reply } from '../src/core/replies.ts';
import { Avatar, AvatarStack, MessageList, PanelLine, Replies } from '../src/preact/index.ts';
import { demoWhen } from './discussion.tsx';

const WHO: Someone[] = [
  { id: 'ana', name: 'Ana Moreno', kind: 'person' },
  { id: 'line-builder', name: 'line-builder', kind: 'agent' },
  { id: 'conductor', name: 'conductor', kind: 'bot' },
];
const MORE: Someone[] = [...WHO, { id: 'line-checker', name: 'line-checker', kind: 'agent' }, { id: 'ben', name: 'Ben Okafor' }];
const AT = Date.UTC(2026, 11, 12, 4, 34);
const WORDS = ['The arch needs another 4 mm at its lip.', 'The press can give it without a new die.', 'Body picked this up.'];

const said: Message[] = WHO.map((one, at) => ({ id: `face-${one.id}`, author: one.id, name: one.name, kind: one.kind === 'person' ? undefined : one.kind, faceKind: one.kind, at: AT + at * 60_000, text: WORDS[at]! }));
const messages: MessageSource = { messages: () => said };
const replies: Reply[] = WHO.map((one, at) => ({ seq: at + 1, parent: null, who: one.name, by: one.id, faceKind: one.kind, at: AT + at * 60_000, body: WORDS[at]! }));

function Faces({ app }: { app: MoonGlass }) {
  return (
    <div class="demo-faces">
      <div class="demo-faces-row" data-part="alone">
        {WHO.map((one) => (
          <Avatar key={one.id} who={one} />
        ))}
        {WHO.map((one) => (
          <Avatar key={`${one.id}-round`} who={one} size="large" round coloured />
        ))}
      </div>
      <div class="demo-faces-row" data-part="stack">
        <AvatarStack people={MORE} most={4} size="medium" label="Here" coloured={false} />
      </div>
      <div class="demo-faces-messages" data-part="messages">
        <MessageList source={messages} label="What was said" now={AT} time={demoWhen} />
      </div>
      <div class="demo-faces-replies" data-part="replies">
        <Replies label="Replies" replies={replies} faces heads={false} time={demoWhen} />
      </div>
      <div class="demo-faces-members" data-part="members">
        <PanelLine look="member-box" badge={<Avatar who={WHO[0]!} />} title="Ana Moreno" what="person" said="Leads the line" />
        <PanelLine
          look="member-box"
          badge={<Avatar who={WHO[1]!} />}
          kind="agent"
          title="line-builder"
          what="agent"
          stands={{ tone: 'good', says: 'Working' }}
          said={['Builds for the line', 'On SO-52041 for 12 minutes']}
          onOpen={() => app.toasts.add('line-builder: opened')}
          action={
            <button type="button" class="mg-button ghost" onClick={() => app.toasts.add('line-builder: made manager')}>
              Make manager
            </button>
          }
        />
        <PanelLine look="member-box" badge={<Avatar who={WHO[2]!} />} kind="bot" title="conductor" what="bot" said="Moves the cards" onOpen={() => app.toasts.add('conductor: opened')} />
      </div>
    </div>
  );
}

export function addFaces(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.faces', name: 'Open view: Faces', paletteOnly: true, run: () => app.openView('faces') });
  app.views.add({ id: 'faces', title: 'Faces', glyph: 'page', home: 'main', body: { kind: 'custom', component: () => <Faces app={app} /> } });
}
