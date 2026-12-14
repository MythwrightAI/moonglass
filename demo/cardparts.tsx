// The demo's Card parts (from the palette): the small parts a card's page and a board's settings are made of, as
// Mythwright draws them. The board's card types as its settings list lines them (gap 133: `PanelLine look="list"`), a
// card's Times and a release's Cards under a small heading in capitals (gap 132: `SmallHeading`), the release's cards a
// column of links each a button tall (`mg-button link`), and a message's files with the app's act beside each that is
// no project's file yet, Add to project…, and one that is a project's file opened beside the channel (gap 131).

import { useMemo, useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { Viewable } from '../src/preact/index.ts';
import { Attachments, Panel, PanelLine, SmallHeading, ToneMark } from '../src/preact/index.ts';

const TYPES = [
  { name: 'Defect', says: 'Something on the line that is not as the spec says', tone: 5 },
  { name: 'Change', says: 'A change to a station asked for', tone: 4 },
  { name: 'Check', says: 'An inspection to be made · part of Change', tone: 3 },
];

const TIMES = [
  { column: 'Ready', took: '2 h' },
  { column: 'Doing', took: '1 d 4 h' },
  { column: 'Review', took: '35 min' },
];

const RELEASE = [
  { column: 'Done', cards: [{ id: 'line-12', title: 'Torque check at station 4' }, { id: 'line-15', title: 'Door seal spec' }] },
  { column: 'Doing', cards: [{ id: 'line-19', title: 'Paint booth humidity' }] },
];

function CardParts({ app }: { app: MoonGlass }) {
  const files = useMemo<Viewable[]>(
    () => [
      { name: 'torque-log.csv', type: 'text/csv', size: 1840, file: new Blob(['station,torque\n4,92\n'], { type: 'text/csv' }) },
      { name: 'seal-spec.md', type: 'text/markdown', size: 920, file: new Blob(['# Door seal\n'], { type: 'text/markdown' }) },
      { name: 'booth-notes.txt', type: 'text/plain', size: 310, file: new Blob(['Humidity at 61%.\n'], { type: 'text/plain' }) },
    ],
    [],
  );
  // The first is a project's file already: where it is kept is said under its name, and it opens beside the channel.
  const [placed, setPlaced] = useState<Record<number, string>>({ 0: 'body-line/logs/torque-log.csv' });
  return (
    <div class="demo-cardparts">
      <div data-demo-types>
        <Panel title="Card types" count={TYPES.length} end={<button type="button" class="mg-control mg-button">New type</button>}>
          {TYPES.map((one) => (
            <PanelLine
              key={one.name}
              look="list"
              badge={<ToneMark tone={one.tone} />}
              title={one.name}
              said={one.says}
            />
          ))}
        </Panel>
      </div>
      <section class="demo-cardparts-times" data-demo-times aria-label="Times">
        <SmallHeading size={13}>Times</SmallHeading>
        <p class="demo-cardparts-said">In Review since this morning, 1 d 6 h from Ready.</p>
        <table class="demo-cardparts-columns">
          <tbody>
            {TIMES.map((one) => (
              <tr key={one.column}>
                <th scope="row">{one.column}</th>
                <td>{one.took}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section class="demo-cardparts-release" data-demo-release aria-label="Its cards">
        <SmallHeading>Cards</SmallHeading>
        {RELEASE.map((one) => (
          <div key={one.column} class="demo-cardparts-column" data-column={one.column}>
            <span class="demo-cardparts-faint">
              {one.column} · {one.cards.length}
            </span>
            <ul>
              {one.cards.map((card) => (
                <li key={card.id}>
                  <button type="button" class="mg-control mg-button link" data-card={card.id} onClick={() => app.toasts.add(`${card.id} opened on its board`)}>
                    <span class="demo-cardparts-faint">{card.id}</span>&nbsp;{card.title}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>
      <section class="demo-cardparts-files" data-demo-files aria-label="A message's files">
        <SmallHeading>Files</SmallHeading>
        <Attachments
          items={files}
          label="Attached to Rowan's message"
          note={(i) => placed[i]}
          onOpen={(i) => (placed[i] ? (app.toasts.add(`${placed[i]} opened beside the channel`), true) : false)}
          acts={(i) =>
            placed[i]
              ? null
              : [{ label: 'Add to project…', tip: "Write it among a project's files, so that this message names that file", run: () => (setPlaced({ ...placed, [i]: `body-line/files/${files[i]!.name}` }), app.toasts.add(`${files[i]!.name} added to body-line`)) }]
          }
        />
      </section>
    </div>
  );
}

export function addCardParts(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.card-parts', name: 'Open view: Card parts', paletteOnly: true, run: () => app.openView('card-parts') });
  app.views.add({ id: 'card-parts', title: 'Card parts', glyph: 'list', home: 'main', body: { kind: 'custom', component: () => <CardParts app={app} /> } });
}
