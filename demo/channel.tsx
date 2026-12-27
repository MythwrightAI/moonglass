// The demo's Channel (Alt+Shift+M), a message list as Mythwright's channel draws one (decision 0082): 1,200 messages
// over four days, the newest 80 first and older ones fetched 80 at a time as the list nears its top; messages carried
// on by their author within minutes, a line for each day and one before what came since the person last read; words in
// Markdown with mentions marked; a message's thread beside the list; Pin and Remove answered by the source, Remove
// refused for another's message; and a composer under it whose message is drawn faint until it is sent, or refused.

import { useEffect, useMemo, useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { Message, MessageSource } from '../src/core/messages.ts';
import { mergeMessages } from '../src/core/messages.ts';
import type { ProseMark } from '../src/preact/index.ts';
import { Composer, firstWordsInitials, IconButton, MentionChip, MessageList } from '../src/preact/index.ts';

/** The demo's now, so its days and shots stay as they are: 13 December 2026, 15:00 on the person's clock. */
export const CHANNEL_NOW = new Date(2026, 11, 13, 15, 0).getTime();
const PAGE = 80;
const WHO = [
  { author: 'ana', name: 'ana-lima' },
  { author: 'ben', name: 'ben-okafor' },
  { author: 'cleo', name: 'cleo-varga' },
  { author: 'bot', name: 'line-bot', kind: 'bot', nameInk: 'var(--mg-info)' },
  { author: 'me', name: 'You' },
];
const SAID = [
  'The weld cell is back up after the tip change.',
  'Paint booth 2 is **down** for twenty minutes; booth 1 takes the hatches.',
  '@ben can you look at the sill seams on `VF-01012`?',
  'Throughput this hour: 42 cars.\n\n- Frame: 44\n- Paint: 31\n- Wheels: 44',
  'On it.',
  'Torque checks passed for the last ten.',
  'The night cover starts at 22:00 today, not 21:30.',
  'Moving the doors check before the wheels for the rest of the shift.',
  '@cleo the colours for Lyon came in.',
  'Thanks!',
];

/** Every message the channel has ever held, said one to three minutes apart and in runs by one author. */
function history(): Message[] {
  const out: Message[] = [];
  for (let n = 0; n < 1200; n += 1) {
    const who = WHO[Math.floor(n / 3) % WHO.length]!;
    // Runs of three by one author a minute apart, a run every fourteen minutes, the last ending five minutes ago.
    const at = CHANNEL_NOW - 5 * 60_000 - (399 - Math.floor(n / 3)) * 14 * 60_000 + ((n % 3) - 2) * 70_000;
    out.push({ id: `m${String(n).padStart(4, '0')}`, author: who.author, name: who.name, kind: who.kind, nameInk: who.nameInk, at, text: SAID[n % SAID.length]!, replies: n % 7 === 3 ? 1 + (n % 4) : undefined });
  }
  return out;
}

/** The channel as a server would answer it: the newest page first, older pages on asking, changes answered. */
function channelSource(): MessageSource & { send(text: string): void; repliesOf(id: string): Message[] } {
  const all = history();
  let from = all.length - PAGE;
  let shown: Message[] = all.slice(from);
  const heard = new Set<() => void>();
  const tell = () => heard.forEach((one) => one());
  const replace = (id: string, change: Partial<Message> | null) => {
    shown = change ? shown.map((one) => (one.id === id ? { ...one, ...change } : one)) : shown.filter((one) => one.id !== id);
    tell();
  };
  return {
    messages: () => shown,
    listen(one) {
      heard.add(one);
      return () => void heard.delete(one);
    },
    hasOlder: () => from > 0,
    older: () =>
      new Promise<void>((done) =>
        setTimeout(() => {
          const to = from;
          from = Math.max(0, from - PAGE);
          shown = mergeMessages(shown, all.slice(from, to));
          tell();
          done();
        }, 120),
      ),
    act: (id, action) =>
      new Promise((done) =>
        setTimeout(() => {
          const message = shown.find((one) => one.id === id);
          if (!message) return done('That message is gone.');
          if (action === 'remove') {
            if (message.author !== 'me') return done('Only whoever wrote a message may remove it.');
            replace(id, null);
          }
          if (action === 'pin') replace(id, { text: `**Pinned.** ${message.text.replace(/^\*\*Pinned\.\*\* /, '')}` });
          done(true);
        }, 60),
      ),
    send(text) {
      const id = `s${Date.now()}`;
      shown = mergeMessages(shown, [{ id, author: 'me', name: 'You', at: Math.max(CHANNEL_NOW, (shown.at(-1)?.at ?? 0) + 1000), text, sending: true }]);
      tell();
      setTimeout(() => replace(id, /refuse/i.test(text) ? { sending: false, refused: 'The channel refused this message: it says "refuse".' } : { sending: false }), 300);
    },
    repliesOf: (id) => {
      const root = all.find((one) => one.id === id) ?? shown.find((one) => one.id === id);
      if (!root) return [];
      return Array.from({ length: root.replies ?? 0 }, (_, n) => ({ id: `${id}-r${n}`, author: WHO[(n + 1) % 3]!.author, name: WHO[(n + 1) % 3]!.name, at: root.at + (n + 1) * 90_000, text: n === 0 ? 'Seen, thanks.' : 'Done on our side.' }));
    },
  };
}

/** A message the Channel is asked to bring into sight (the palette's Go to the channel's first message), and who hears. */
let asked: string | null = null;
const askers = new Set<() => void>();

/** An app's part under a message's words: a choice answered in place (growing the line by a sentence) and a count. */
function Asked({ message }: { message: Message }) {
  const [answer, setAnswer] = useState<string | null>(null);
  return (
    <div class="demo-asked">
      {answer ? (
        <p class="demo-asked-said">
          {answer} by You.
          <br />
          The line is told at the next change of shift.
        </p>
      ) : (
        <span class="demo-asked-choices" role="group" aria-label={`Answer ${message.name}`}>
          <button type="button" class="mg-button" onClick={() => setAnswer('Approved')}>
            Approve
          </button>
          <button type="button" class="mg-button" onClick={() => setAnswer('Held')}>
            Hold
          </button>
        </span>
      )}
    </div>
  );
}

/** The thread's times as an app may write them, on a twelve-hour clock with its zone (gap 83). */
const threadTime = (at: number) => new Date(at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'UTC', timeZoneName: 'short' });

/** The second send beside Send, as Mythwright's channels offer it where a message names two who talk things over. */
const DISCUSS = { label: 'Ask them to discuss', short: 'Discuss', tip: 'Send, asking those it names to talk it over in a thread' };

/** What the demo has read of pages outside, as an app keeps a page's headline once a link to it is written. */
const HEADLINES: Readonly<Record<string, string>> = { 'https://example.com/line/week-50': 'Line report, week 50' };
/** A site's small icon, drawn here as the app would draw the one it keeps. */
const siteIcon = (
  <svg class="demo-site-icon" viewBox="0 0 14 14" width="14" height="14" aria-hidden="true">
    <rect x="1" y="1" width="12" height="12" fill="var(--mg-info)" />
    <path d="M4 10V4h3a2 2 0 0 1 0 4H4" fill="none" stroke="var(--mg-bg)" stroke-width="1.5" />
  </svg>
);

const MARKS: ProseMark[] = [{ id: 'mention', pattern: /@([a-z]+)/, draw: (match) => <span class="demo-mention">{match[0]}</span> }];

function Channel({ app }: { app: MoonGlass }) {
  const source = useMemo(channelSource, []);
  const [read, setRead] = useState<string[]>([]);
  const [open, setOpen] = useState<Message | null>(null);
  const [reveal, setReveal] = useState<string | null>(() => asked);
  const [wide, setWide] = useState(false);
  useEffect(() => {
    // Asked again for the same message: let go of it a frame, so it is revealed again.
    const heard = () => {
      setReveal(null);
      requestAnimationFrame(() => setReveal(asked));
    };
    askers.add(heard);
    return () => void askers.delete(heard);
  }, []);
  const replies = useMemo<MessageSource>(() => {
    // The message the thread is about, then how many replies follow it across the list (gap 191), then the replies.
    const under = (one: Message): Message[] => {
      const said = source.repliesOf(one.id);
      return [{ ...one, after: said.length === 1 ? '1 reply' : `${said.length} replies` }, ...said];
    };
    return { messages: () => (open ? under(open) : []), stands: () => 'here' };
  }, [open]);
  return (
    <div class="demo-channel" data-read={read.join(' ')}>
      <MessageList
        source={source}
        label="Messages in #line"
        now={CHANNEL_NOW}
        lastRead={CHANNEL_NOW - 20 * 60_000}
        news={['m1155', 'm1176']}
        onRead={(ids) => setRead((was) => [...was, ...ids])}
        opensAt="new"
        newSaid={(count, more) => `${count}${more ? " or more" : ""} new messages`}
        below={(count) => `${count} unread further down`}
        me="me"
        marks={MARKS}
        links={(link) =>
          link.mention && /^https?:/.test(link.href) ? (
            <MentionChip kind="page" label={HEADLINES[link.href] ?? link.words} icon={siteIcon} says={`A page at ${new URL(link.href).host}`} onOpen={() => app.toasts.add(`Opened ${link.href}`)} />
          ) : null
        }
        actions={[
          { id: 'pin', label: 'Pin', icon: 'pin' },
          { id: 'remove', label: 'Remove', icon: 'more' },
        ]}
        onThread={(message) => setOpen(message)}
        onLink={(href) => (href.startsWith('/') ? (app.toasts.add(`Opened ${href} in place`), true) : false)}
        initials={firstWordsInitials}
        reveal={reveal}
        parts={(message) => (message.text.startsWith('Moving the doors check') ? <Asked message={message} /> : null)}
        threadOf={open?.id ?? null}
        thread={
          open && (
            <div class="demo-thread" onKeyDown={(event) => event.key === 'Escape' && (event.preventDefault(), setOpen(null))}>
              <div class="demo-thread-head">
                <strong>Thread</strong>
                <IconButton label="Close the thread" icon="collapse" onPress={() => setOpen(null)} />
              </div>
              <MessageList source={replies} label="The thread" now={CHANNEL_NOW} marks={MARKS} time={threadTime} />
            </div>
          )
        }
      />
      {/* The composer's bar as Mythwright's (gap 100): the emoji, its tools, Widen, and Ask them to discuss where two are named. */}
      <div class="demo-channel-composer" data-wide={wide || undefined}>
        <Composer
          layout="bar"
          tools
          emoji
          wide={wide}
          onWide={() => setWide(!wide)}
          second={(text) => ((text.match(/@[a-z]+/g) ?? []).length >= 2 ? DISCUSS : null)}
          label="Message #line"
          placeholder="Message #line. Type @ to ask one of them."
          clearAtOnce
          onSend={({ text, second }) => {
            source.send(text);
            if (second) app.toasts.add('Asked them to discuss it in a thread');
            if (wide) setWide(false);
          }}
        />
      </div>
    </div>
  );
}

/** Registers the Channel. */
export function addChannel(app: MoonGlass): void {
  app.commands.add({
    id: 'channel.first',
    name: "Go to the channel's first message",
    paletteOnly: true,
    run: () => {
      asked = 'm0000';
      app.openView('channel');
      askers.forEach((one) => one());
    },
  });
  app.views.add({ id: 'channel', title: 'Channel', glyph: 'list', home: 'main', body: { kind: 'custom', component: () => <Channel app={app} /> } });
}
