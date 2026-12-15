// The demo's Mentions (from the palette, moonglass-126 M8): mentions as Mythwright's client draws them, in a message's
// words drawn by Prose (its marks drawing each a `MentionChip`) and in a field's value: a person and an agent named with
// `@`, their card shown as they are pointed at or have the keyboard; a page and a card as chips of their icon and title,
// opened by a press, Enter or Space (said in a toast here).

import type { MoonGlass } from '../src/core/app.ts';
import type { ProseMark } from '../src/preact/index.ts';
import { MentionChip, Prose } from '../src/preact/index.ts';

const WORDS = 'Ask @ada and @builder about [[Paint booths]] before shop-7 goes to review.';

/** Who each name is, as the app knows them. */
const PEOPLE: Readonly<Record<string, { kind: 'person' | 'agent'; name: string; is: string }>> = {
  ada: { kind: 'person', name: 'Ada Quarry', is: 'a person, the line lead' },
  builder: { kind: 'agent', name: 'builder', is: 'an agent, working shop-9' },
};

function WhoCard({ name, is }: { name: string; is: string }) {
  return (
    <span class="demo-who-card">
      <strong>{name}</strong>
      <span>{is}</span>
    </span>
  );
}

/** A page's icon, the app's own. */
const pageIcon = (
  <svg viewBox="0 0 14 14" width="14" height="14" aria-hidden="true">
    <path d="M3 1.5h5l3 3v8H3z" fill="none" stroke="currentColor" stroke-width="1.2" />
  </svg>
);

function Mentions({ app }: { app: MoonGlass }) {
  const open = (what: string) => app.toasts.add(`${what}: opened`);
  const marks: ProseMark[] = [
    {
      id: 'who',
      pattern: /@([a-z]+)/,
      draw: (match) => {
        const one = PEOPLE[match[1]!];
        return one ? <MentionChip kind={one.kind} label={match[0]!} says={`${one.name}, ${one.is}`} card={<WhoCard name={one.name} is={one.is} />} /> : match[0];
      },
    },
    { id: 'page', pattern: /\[\[([^\]]+)\]\]/, draw: (match) => <MentionChip kind="page" label={match[1]!} icon={pageIcon} says="A page of the line's library" onOpen={() => open(match[1]!)} /> },
    { id: 'card', pattern: /\b(shop-\d+)\b/, draw: (match) => <MentionChip kind="card" label={match[1]!} says="A card on the Shop's board" onOpen={() => open(match[1]!)} /> },
  ];
  return (
    <div class="demo-mentions">
      <Prose source={WORDS} id="mentions" compact marks={marks} />
      <div class="demo-mentions-field">
        <span class="mg-field-label">Given to</span>
        <span class="demo-mentions-value">
          <MentionChip kind="person" label="@ada" says="Ada Quarry, a person, the line lead" card={<WhoCard name="Ada Quarry" is="a person, the line lead" />} />
          {' and '}
          <MentionChip kind="card" label="shop-7" says="A card on the Shop's board" onOpen={() => open('shop-7')} />
        </span>
      </div>
    </div>
  );
}

export function addMentions(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.mentions', name: 'Open view: Mentions', paletteOnly: true, run: () => app.openView('mentions') });
  app.views.add({ id: 'mentions', title: 'Mentions', glyph: 'page', home: 'main', body: { kind: 'custom', component: () => <Mentions app={app} /> } });
}
