// The demo's Readme (decision 0062): a document in Markdown drawn by `Prose`, with every part it draws: headings, a
// list and its tasks (ticked here, written back into the text), code in three languages with Copy, a table, a quote,
// links (one that would run, kept as words), a picture the app resolves and one it does not, HTML kept as text, and
// footnotes. Alt+D opens it; Alt+Shift+X the same as the page it is published as.

import { useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { ProseMark } from '../src/preact/index.ts';
import { Contents, Prose } from '../src/preact/index.ts';

/** A small car drawn here, so the picture comes from the page itself and nothing is fetched. */
const CAR = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="96" viewBox="0 0 240 96"><rect width="240" height="96" fill="#1a2340"/><path d="M30 62 L58 40 H150 L184 62 Z" fill="#46e3ff"/><rect x="24" y="60" width="176" height="14" fill="#46e3ff"/><circle cx="66" cy="76" r="12" fill="#0b0d12"/><circle cx="160" cy="76" r="12" fill="#0b0d12"/></svg>',
)}`;

const IMAGES: Record<string, string> = { 'car.svg': CAR };

export const README = `# The body line

The body line turns a **ladder frame** into a painted car in five stations, each with its own *crew* and \`queue\`.
Read [the stations](#stations) first, then [the kit's notes](https://example.org/moonglass "moon glass") or
[a link that would run](javascript:alert(1)). Questions go to <line@example.org>.[^crew]

![A coupe leaving paint](car.svg "Coupe GT")

## Stations

1. Frame: the ladder rail is laid and squared.
2. Drivetrain, with
   - the battery module,
   - the motor unit.
3. Body and paint, each its own booth.[^booths]

### Today

- [x] Calibrate the frame jig
- [ ] Replace the primer nozzle
- [ ] Walk the line with the night shift

## Throughput

| Station | Cars an hour | Note |
|:--------|------------:|:----:|
| Frame | 42 | steady |
| Paint | 31 | \`booth 2\` down |
| Wheels | 44 | ~~short~~ full |

> A line is as fast as its slowest station.
> Look there first.

## Code

\`\`\`ts
// Cars an hour from the slowest station.
export function rate(stations: Station[]): number {
  return Math.min(...stations.map((one) => one.perHour)); // 31
}
\`\`\`

\`\`\`python
def rate(stations):
    """The slowest station sets the pace."""
    return min(s.per_hour for s in stations) if stations else None
\`\`\`

\`\`\`json
{ "station": "paint", "perHour": 31, "down": true }
\`\`\`

<div onclick="alert(1)">Written as HTML, kept as text.</div>

![A plan nobody resolved](plan.png)

---

Written by the line's lead.

[^crew]: Each crew works one shift and hands over at the board.
[^booths]: Paint has two booths; one is down for a nozzle.
`;

/** The task at `index` among the text's tasks, ticked or not, written back into the text. */
export function tickTask(source: string, index: number, done: boolean): string {
  let at = -1;
  return source.replace(/^(\s*(?:[-+*]|\d+[.)])\s+)\[([ xX])\]/gm, (all, lead: string) => {
    at += 1;
    return at === index ? `${lead}[${done ? 'x' : ' '}]` : all;
  });
}

/** A message, drawn compact as a message list draws it, with the app's marks: people and cards (decision 0071). */
const MESSAGE = `Ask @ben about shop-12 before the night shift; @ana has the paint numbers. <b>not bold</b>

### What changed
- shop-7 moved to Friday
- the primer nozzle, \`booth 2\``;

function Readme({ app }: { app: MoonGlass }) {
  const [source, setSource] = useState(README);
  const marks: ProseMark[] = [
    { id: 'mention', pattern: /@([a-z]+)/, draw: (match) => <span class="demo-mention">{match[0]}</span> },
    {
      id: 'card',
      pattern: /\b(shop)-(\d+)\b/,
      draw: (match) => (
        <button type="button" class="demo-card-link" onClick={() => app.toasts.add(`${match[0]}: opened`)}>
          {match[0]}
        </button>
      ),
    },
  ];
  return (
    <div class="demo-readme">
      <aside class="demo-readme-contents">
        <Contents source={source} id="readme" />
      </aside>
      <Prose source={source} id="readme" resolveImage={(src) => IMAGES[src] ?? null} onTask={(index, done) => setSource((was) => tickTask(was, index, done))} />
      <h3 class="demo-readme-label">As a message</h3>
      <div class="demo-message">
        <Prose source={MESSAGE} id="message" compact marks={marks} />
      </div>
    </div>
  );
}

/** The same document as the page it is published as (gap 90): the page's ground, column and type. Alt+Shift+X opens it. */
function Published() {
  return <Prose source={README} id="published" look="page" resolveImage={(src) => IMAGES[src] ?? null} />;
}

/** Registers the Readme, and the same as it is published. */
export function addReadme(app: MoonGlass): void {
  app.views.add({ id: 'readme', title: 'Readme', glyph: 'note', home: 'main', body: { kind: 'custom', component: () => <Readme app={app} /> } });
  app.views.add({ id: 'published', title: 'Published', glyph: 'page', home: 'main', body: { kind: 'custom', component: () => <Published /> } });
}
