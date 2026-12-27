// The demo's Discussion (from the palette): a page's replies drawn as a tree (gap 106), as Mythwright's page discussion
// draws them. A question about the paint shop with its replies a few steps deep, one chain long enough to start folded
// past its third reply, one reply marked as what answered it, one taken away, and a reply with an address in it refused
// as a server would, its words kept. Its boxes offer emoji, by a button and by `:` and a name, and take a file, written in as
// `attachment:<n>` as Mythwright writes one; a file over 5 MB refused in a sentence (moonglass-198). A face before Reply puts an
// emoji on one, and each time says whose clock it is on (moonglass-210).

import { useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { Reply } from '../src/core/replies.ts';
import { type Reaction, toggled } from '../src/core/emoji.ts';
import { Reactions, Replies } from '../src/preact/index.ts';

const AT = Date.UTC(2026, 11, 12, 9, 0);
const said = (seq: number, parent: number | null, who: string, minutes: number, body: string, extra: Partial<Reply> = {}): Reply => ({ seq, parent, who, by: who.toLowerCase(), at: AT + minutes * 60_000, body, ...extra });

export const FIRST: Reply[] = [
  said(1, null, 'Ada', 2, 'Two shifts would take the paint shop to sixteen hours. Is the booth able to hold that?'),
  said(2, 1, 'Planner', 9, 'The booth is rated for twenty hours a day; the filters are what wear.'),
  said(3, 2, 'Ada', 14, 'How often would the filters be changed then?'),
  said(4, 3, 'Planner', 21, 'Every four days in place of every six.'),
  said(5, 4, 'Ada', 25, 'And who changes them on the late shift?'),
  said(6, 5, 'Mo', 31, 'The line lead, as on the early shift.'),
  said(7, 6, 'Ada', 33, 'Then that settles the booth.'),
  said(8, 1, 'Mo', 40, 'The cure ovens are the real limit: they need an hour to warm up.'),
  said(9, null, 'Planner', 52, 'Two shifts from January, with the ovens kept warm between them. The cost is in the sheet.'),
  said(10, 9, 'Ada', 58, 'Agreed.'),
  said(11, null, 'Mo', 64, 'A note I wrote too soon.', { deleted: true }),
];

/** The time of a reply as the demo writes it, the same on every machine: `Dec 12, 09:25`. */
export function demoWhen(at: number): string {
  const date = new Date(at);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `Dec ${date.getUTCDate()}, ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}`;
}

function Discussion() {
  const [replies, setReplies] = useState(FIRST);
  const [answer, setAnswer] = useState<number | null>(9);
  const [kept, setKept] = useState(0);
  const [reacted, setReacted] = useState<Record<number, readonly Reaction[]>>({ 9: [{ emoji: '👍', count: 2, mine: false, who: ['Ada', 'Mo'] }] });
  return (
    <div class="demo-discussion">
      <article class="demo-discussion-page">
        <h1>Should the paint shop run two shifts?</h1>
        <p>The body line can take a car every seven minutes; the paint shop holds it to one every nine. Say what a second shift would need.</p>
        <Replies
          replies={replies}
          answer={answer}
          clock={{ zone: 'UTC' }}
          beforeActs={(reply) => (
            <Reactions label={`Reactions to ${reply.who}`} reactions={reacted[reply.seq] ?? []} me="You" onToggle={(emoji) => setReacted({ ...reacted, [reply.seq]: toggled(reacted[reply.seq] ?? [], emoji, 'You') })} />
          )}
          onReply={(words, parent) => {
            if (/https?:\/\//.test(words)) return 'Addresses are held for review on this page: write it without the address.';
            const seq = Math.max(...replies.map((one) => one.seq)) + 1;
            setReplies([...replies, said(seq, parent, 'You', 70 + seq, words)]);
          }}
          onMark={(seq) => setAnswer(seq)}
          offers={({ query }) => ['Ana', 'Andre', 'Ben'].filter((name) => name.toLowerCase().startsWith(query.toLowerCase())).map((name) => ({ id: name, label: name, insert: '@' + name }))}
          emoji
          onFile={(file) => {
            if (file.size > 5 * 1024 * 1024) return `${file.name} is over 5 MB, which this page does not keep: share a link to it.`;
            setKept(kept + 1);
            return { write: `attachment:${kept + 1}` };
          }}
        />
      </article>
    </div>
  );
}

/** Registers the Discussion, opened from the palette. */
export function addDiscussion(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.discussion', name: 'Open view: Discussion', paletteOnly: true, run: () => app.openView('discussion') });
  app.views.add({ id: 'discussion', title: 'Discussion', glyph: 'note', home: 'main', body: { kind: 'custom', component: () => <Discussion /> } });
}
