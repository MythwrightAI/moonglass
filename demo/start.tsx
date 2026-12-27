// The demo's Start (Alt+Shift+H), laid out as Mythwright's start page (decision 0078): the search of everything placed
// in the page, a boxed panel of steps each with its status badge, and tags in their tones, chosen or from their names.
// And a Guide (Alt+Shift+G) as Mythwright draws a page (decision 0079): its top row, and the pages under it as blocks.

import type { MoonGlass } from '../src/core/app.ts';
import { useState } from 'preact/hooks';
import { Badge, Composer, Glyph, IconButton, PageHead, Panel, PanelLine, Pill, Prose, SearchInPage } from '../src/preact/index.ts';

const STEPS = [
  { title: 'Square the frame jig', said: 'The jig is checked against its gauge before the first frame goes on.', state: 'done' as const },
  { title: 'Read the board', said: 'Anything held is said at the board before the line starts.', state: 'next' as const },
  { title: 'Walk the paint booth', said: 'The booth is aired and its filters looked at.', state: 'later' as const },
  { title: 'Check the torque wrenches', said: 'Two wrenches are out of their dates.', state: 'late' as const },
  { title: 'Order wheel nuts', said: 'The supplier refused the order: it needs a new number.', state: 'refused' as const },
];
const TONE = { done: 'good', next: 'neutral', later: 'neutral', late: 'warn', refused: 'error' } as const;
const KINDS = ['coupe', 'estate', 'hatch', 'roadster', 'van'];

function Start({ app }: { app: MoonGlass }) {
  return (
    <div class="demo-start">
      <div class="demo-start-column">
        <SearchInPage kinds={[{ value: 'order', name: 'Orders' }, { value: 'part', name: 'Parts' }]} count over="Production records" foot="Search orders and parts" app={app} today="2026-12-13" />
        <Panel title="Setup guide" end={<span>1 of 5 done</span>}>
          {STEPS.map((one) => (
            <PanelLine
              key={one.title}
              badge={<Badge tone={TONE[one.state]}>{one.state}</Badge>}
              title={one.title}
              said={one.said}
              action={
                one.state !== 'done' && (
                  <button type="button" class="mg-button" onClick={() => app.toasts.add(one.title)}>
                    {one.state === 'refused' ? 'Ask again' : 'Open'}
                  </button>
                )
              }
            />
          ))}
        </Panel>
        <Panel title="Tags">
          <div class="demo-start-tags" aria-label="Tags from their names">
            {KINDS.map((one) => (
              <Pill key={one} tag={one}>
                {one}
              </Pill>
            ))}
          </div>
          <div class="demo-start-tags" aria-label="Tags in the tones chosen">
            {Array.from({ length: 9 }, (_, tone) => (
              <Pill key={tone} tag={tone}>
                tone {tone}
              </Pill>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  );
}

const UNDER: Record<string, string> = { '#/guides/walk': 'Walking the line', '#/guides/cord': 'When the cord is pulled', '#/guides/paint': 'The paint booth' };
const guideOf = (titles: Record<string, string>) => `Everyone on the line reads these before a first shift.

## Before the line starts

Walk the line with the lead of the shift before, and read the board. See [the supplier's sheet](https://example.com/sheet).

### Pages in it

${Object.entries(titles)
  .map(([href, title]) => `[${title}](${href})`)
  .join('\n\n')}
`;

/** A page as Mythwright draws one: its top row (where it is, its icon and title, what it offers), its pages as blocks. */
function Guide({ app }: { app: MoonGlass }) {
  const [titles, setTitles] = useState(UNDER);
  return (
    <PageHead
      look="top"
      label="Safety on the line"
      where={[{ title: 'Line', link: { href: '#line', onClick: (event: MouseEvent) => (event.preventDefault(), app.toasts.add('The line')) } }, { title: 'Guides', link: { href: '#guides', onClick: (event: MouseEvent) => (event.preventDefault(), app.toasts.add('The guides')) } }]}
      sep="/"
      icon={<Glyph name="page" />}
      title="Safety on the line"
      actions={
        <>
          <button type="button" class="mg-icon-button mg-icon-worded" onClick={() => app.toasts.add('Design')}>
            Design
          </button>
          <IconButton label="Copy link" icon="link" onPress={() => app.toasts.add('Link copied')} />
          <IconButton label="Details, comments and history" icon="gear" onPress={() => app.toasts.add('Details')} />
        </>
      }
    >
      <div class="demo-guide">
        <Prose
          id="guide"
          source={guideOf(titles)}
          pageBlock={(href) => (titles[href] ? { title: titles[href]! } : null)}
          onLink={(href) => (titles[href] ? (app.toasts.add(`Open ${titles[href]}`), true) : false)}
          onNewPage={() => setTitles({ ...titles, [`#/guides/new-${Object.keys(titles).length}`]: 'Untitled' })}
        />
        {/* A comment on the page (gap 16): the composer drawn flush, its formatting tools over the words. */}
        <div class="demo-guide-comment">
          <Composer look="flush" tools label="A comment on this page" placeholder="Write a comment" onSend={(sent) => void app.toasts.add(`Commented: ${sent.text}`)} />
        </div>
      </div>
    </PageHead>
  );
}

/** Registers the Start and Guide pages. */
export function addStart(app: MoonGlass): void {
  app.views.add({ id: 'start', title: 'Start', glyph: 'note', home: 'main', body: { kind: 'custom', component: () => <Start app={app} /> } });
  app.views.add({ id: 'guide', title: 'Guide', glyph: 'note', home: 'main', body: { kind: 'custom', component: () => <Guide app={app} /> } });
}
