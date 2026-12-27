// The demo's Channel look (from the palette, moonglass-202): a channel and a thread beside it as Mythwright's classic client
// draws them: even room between messages whoever said them, what may be done with one beside its name (Reply only while it
// has no replies, Add a reaction opening the picker at its own button, Save and Pin filled while they are on), reactions
// with a smiling face beside them and nothing under a message that has none, a table, code, and how many replies it has.

import { useMemo, useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { Reaction } from '../src/core/emoji.ts';
import { toggled } from '../src/core/emoji.ts';
import type { Message, MessageSource } from '../src/core/messages.ts';
import type { MessageAction } from '../src/preact/index.ts';
import { EmojiPicker, MessageList, Reactions } from '../src/preact/index.ts';
import { demoWhen } from './discussion.tsx';

const AT = Date.UTC(2026, 11, 12, 18, 27);
const ANA = { author: 'ana', name: 'Ana Lima' };
const BEN = { author: 'ben', name: 'Ben Okafor' };
const SAID: Message[] = [
  { id: 'arch', ...ANA, at: AT, text: 'Morning. The new arch goes in **Friday**. Two things are left:\n\n- the sill seam\n- the lamp bracket' },
  { id: 'bracket', ...BEN, at: AT + 10_000, text: 'I can take the lamp bracket. Does it need a jig of its own?', replies: 3 },
  { id: 'sits', ...BEN, at: AT + 20_000, text: 'Here is how it sits now:' },
  { id: 'state', ...ANA, at: AT + 30_000, text: '| Part | State |\n| --- | --- |\n| Sill | ready |\n| Bracket | in review |' },
  { id: 'code', ...BEN, at: AT + 40_000, text: 'The press reads this:\n\n```ts\nconst torque = 42; // Nm\nsend("press-2", torque);\n```' },
  { id: 'plain', ...ANA, at: AT + 50_000, text: 'Let us keep it plain for now.' },
];
const THREAD: Message[] = [
  { ...SAID[1]!, id: 'about', replies: undefined, after: '3 replies' },
  { id: 'one', ...ANA, at: AT + 60_000, text: 'The one from the press will do.' },
  { id: 'two', ...ANA, at: AT + 70_000, text: 'Good, then it is done by noon.' },
  { id: 'three', ...BEN, at: AT + 80_000, text: 'Sent it for review.' },
];
const still = (messages: readonly Message[]): MessageSource => ({ messages: () => messages, act: () => true });

function ChannelLook({ app }: { app: MoonGlass }) {
  const [reactions, setReactions] = useState<Readonly<Record<string, readonly Reaction[]>>>({ arch: [{ emoji: '👍', count: 1, who: ['Ben Okafor'], mine: false }, { emoji: '👀', count: 2, who: ['Ben Okafor', 'Ana Lima'], mine: true }] });
  const [kept, setKept] = useState<ReadonlySet<string>>(() => new Set());
  const [channel, thread] = useMemo(() => {
    const turned = (id: string) => setKept((was) => new Set(was.has(id) ? [...was].filter((one) => one !== id) : [...was, id]));
    return [{ ...still(SAID), act: (id: string, action: string) => (turned(`${action}:${id}`), true) }, still(THREAD)];
  }, []);
  const react = (id: string, emoji: string) => setReactions((was) => ({ ...was, [id]: toggled(was[id] ?? [], emoji, 'Ana Lima') }));
  const actions = (message: Message): MessageAction[] => [
    {
      id: 'react',
      label: 'Add a reaction',
      icon: 'smile',
      opens: (close) => (
        <EmojiPicker
          label="Add a reaction"
          onClose={close}
          onChoose={(emoji) => {
            close();
            if (!reactions[message.id]?.some((one) => one.emoji === emoji && one.mine)) react(message.id, emoji);
          }}
        />
      ),
    },
    { id: 'save', label: 'Save', icon: 'bookmark', on: kept.has(`save:${message.id}`) },
    { id: 'pin', label: 'Pin', icon: 'pin', on: kept.has(`pin:${message.id}`) },
  ];
  return (
    <div class="demo-channellook">
      <div data-part="channel">
        <MessageList
          look="channel"
          source={channel}
          label="Messages in #arch"
          now={AT + 120_000}
          time={demoWhen}
          actions={actions}
          onThread={(message) => app.toasts.add(`The thread of "${message.text.slice(0, 12)}"`)}
          threadOf="bracket"
          parts={(message) => <Reactions label={`Reactions to ${message.name}`} reactions={reactions[message.id] ?? []} me="Ana Lima" adding="beside" onToggle={(emoji) => react(message.id, emoji)} />}
        />
      </div>
      <div data-part="thread">
        <MessageList look="channel" lastRead={AT} source={thread} label="The thread" now={AT + 120_000} time={demoWhen} />
      </div>
    </div>
  );
}

export function addChannelLook(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.channellook', name: 'Open view: Channel look', paletteOnly: true, run: () => app.openView('channellook') });
  app.views.add({ id: 'channellook', title: 'Channel look', glyph: 'list', home: 'main', body: { kind: 'custom', component: () => <ChannelLook app={app} /> } });
}
