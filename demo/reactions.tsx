// The demo's Reactions (Alt+Shift+Z): three things said on the line, each with its reactions: chips with their counts,
// who put each in their tips, the reader's own lit, turned on and off at once; one the stand-in refuses after a moment
// (a rocket on the morning's note), put back with its sentence said. + opens the emoji picker: found by name, the
// recent first, the app's own emoji (a gear-shaped "shipit" drawn as a picture) among them, and the keys about its grid.

import { useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { Reaction } from '../src/core/emoji.ts';
import { ownEmoji, Reactions } from '../src/preact/index.ts';

const SHIPIT = ownEmoji('shipit', `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><rect x="1" y="1" width="14" height="14" fill="#46e3ff"/><path d="M4 8h8M8 4v8" stroke="#05070e" stroke-width="2"/></svg>')}`, ['ship', 'release']);

const SAID: { id: string; who: string; words: string; reactions: Reaction[] }[] = [
  { id: 'morning', who: 'Ana Lima', words: 'Body line is running again after the morning stop.', reactions: [{ emoji: '👍', count: 3, who: ['Ben Ode', 'Cleo Park', 'me'], mine: true }, { emoji: '🎉', count: 1, who: ['Ben Ode'], mine: false }] },
  { id: 'paint', who: 'Ben Ode', words: 'Paint booth two needs a new filter before Friday.', reactions: [{ emoji: '👀', count: 2, who: ['Ana Lima', 'Dan Roy'], mine: false }] },
  { id: 'doors', who: 'Cleo Park', words: 'Doors check passes on every car this week.', reactions: [] },
];

function Said({ app, one }: { app: MoonGlass; one: (typeof SAID)[number] }) {
  const [reactions, setReactions] = useState(one.reactions);
  const [recent, setRecent] = useState<string[]>(['👍']);
  return (
    <article class="demo-reacted" data-said={one.id}>
      <p class="demo-reacted-words">
        <strong>{one.who}</strong> {one.words}
      </p>
      <Reactions
        label={`Reactions to ${one.who}`}
        reactions={reactions}
        me="me"
        own={[SHIPIT]}
        recent={recent}
        onRecent={setRecent}
        onToggle={(emoji, on) =>
          new Promise((done) =>
            setTimeout(() => {
              if (one.id === 'morning' && emoji === '🚀') return done('A rocket is kept for releases on this line.');
              setReactions((was) => {
                const had = was.find((each) => each.emoji === emoji);
                if (!had) return [...was, { emoji, count: 1, who: ['me'], mine: true }];
                return was.map((each) => (each === had ? { ...had, count: had.count + (on ? 1 : -1), who: on ? [...had.who, 'me'] : had.who.filter((who) => who !== 'me'), mine: on } : each)).filter((each) => each.count > 0);
              });
              app.toasts.add(`${on ? 'Reacted' : 'Took back'} ${emoji}`);
              done(undefined);
            }, 200),
          )
        }
      />
    </article>
  );
}

/** Registers the Reactions. */
export function addReactions(app: MoonGlass): void {
  app.views.add({
    id: 'reactions',
    title: 'Reactions',
    glyph: 'list',
    home: 'main',
    body: {
      kind: 'custom',
      component: () => (
        <div class="demo-reactions">
          {SAID.map((one) => (
            <Said key={one.id} app={app} one={one} />
          ))}
        </div>
      ),
    },
  });
}
