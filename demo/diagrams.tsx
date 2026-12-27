// The demo's Diagrams (from the palette, moonglass-126): a page in Markdown whose `mermaid` blocks the app reads into
// things and links (a small part of the flowchart's words, read here: the kit reads none) and the kit lays out and
// draws: a flow down the page, one across it wider than its column, scrolled, and one with a link to nothing, left as
// its code with why under it.

import type { MoonGlass } from '../src/core/app.ts';
import type { Diagram, DiagramEdge, DiagramNode, ProseFence } from '../src/preact/index.ts';
import { DiagramView, Prose } from '../src/preact/index.ts';

const PAGE = `## The line, drawn

How a car goes down the line:

\`\`\`mermaid
flowchart TD
  accTitle: The body line
  frame[Frame]:::0 --> paint[Paint]:::1
  frame --> wheels[Wheels]:::2
  paint -- dry --> check{Check}
  wheels --> check
  check --> done(Done)
  check -.-> paint
\`\`\`

The week's deliveries, across:

\`\`\`mermaid
flowchart LR
  accTitle: The week's deliveries
  mon[Monday: steel from Northgate] -- inspected for strength --> tue[Tuesday: frames welded] --> wed[Wednesday: paint booths] --> thu[Thursday: wheels and rims] --> fri[Friday: checked and shipped] --> sat[Saturday: the yard counts]
\`\`\`

And one whose link goes nowhere:

\`\`\`mermaid
flowchart TD
  a[Frame] --> b[Paint]
  b --> ghost
\`\`\``;

/** Reads the few flowchart words the demo uses; null where it cannot. */
function read(text: string): { diagram: Diagram | null; failed: string | null } {
  const lines = text.split('\n').map((one) => one.trim()).filter(Boolean);
  const head = /^(?:flowchart|graph)\s+(TD|TB|LR)$/.exec(lines[0] ?? '');
  if (!head) return { diagram: null, failed: 'The first line says no flowchart (flowchart TD or flowchart LR).' };
  const nodes = new Map<string, DiagramNode>();
  const edges: DiagramEdge[] = [];
  let name: string | undefined;
  // A thing: its id, then its words in [ ], ( ) or { }, then :::n for a hue.
  const thing = (said: string): string | null => {
    const one = /^([A-Za-z]\w*)(?:\[([^\]]+)\]|\(([^)]+)\)|\{([^}]+)\})?(?::::(\d))?$/.exec(said.trim());
    if (!one) return null;
    const [, id, box, round, diamond, tone] = one;
    const was = nodes.get(id!);
    const label = box ?? round ?? diamond;
    if (!was || label) nodes.set(id!, { id: id!, label: label ?? was?.label ?? id!, shape: round ? 'round' : diamond ? 'diamond' : (was?.shape ?? 'box'), tone: tone !== undefined ? Number(tone) : was?.tone });
    return id!;
  };
  // A link only names a thing; one never given its words or a place of its own is no thing of the diagram.
  const named = new Set<string>();
  for (const line of lines.slice(1)) {
    const title = /^accTitle\s*:\s*(.+)$/.exec(line);
    if (title) {
      name = title[1];
      continue;
    }
    const parts = line.split(/\s*(-\.->|-->|--\s[^-]+\s-->)\s*/);
    let from: string | null = null;
    for (let at = 0; at < parts.length; at += 2) {
      const raw = parts[at]!;
      const words = /\[|\(|\{/.test(raw);
      const id = words ? thing(raw) : /^[A-Za-z]\w*$/.test(raw) ? raw : null;
      if (!id) return { diagram: null, failed: `The line "${line}" is not a link the demo reads.` };
      if (words) named.add(id);
      if (from !== null) {
        const arrow = parts[at - 1]!;
        const said = /^--\s(.+)\s-->$/.exec(arrow)?.[1];
        edges.push({ from, to: id, label: said, dashed: arrow === '-.->' || undefined });
      }
      from = id;
    }
  }
  return { diagram: { name, direction: head[1] === 'LR' ? 'right' : 'down', nodes: [...nodes.values()].filter((one) => named.has(one.id)), edges }, failed: null };
}

function Diagrams({ app }: { app: MoonGlass }) {
  const mermaid: ProseFence = ({ text }) => {
    const { diagram, failed } = read(text);
    return <DiagramView diagram={diagram} failed={failed} source={text} lang="mermaid" app={app} />;
  };
  return (
    <div class="demo-diagrams">
      <Prose source={PAGE} id="diagrams" fences={{ mermaid }} />
      <p>At the print shop, the hollow role is vacant.</p>
      <DiagramView app={app} diagram={{
        name: 'Print shop',
        nodes: [
          { id: 'owner', label: 'Owner', tone: 0 },
          { id: 'press', label: 'Press lead', tone: 2 },
          { id: 'buyer', label: 'Buyer', tone: 3, hollow: 'nobody in it' },
        ],
        edges: [{ from: 'owner', to: 'press' }, { from: 'owner', to: 'buyer' }],
      }} />
    </div>
  );
}

export function addDiagrams(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.diagrams', name: 'Open view: Diagrams', paletteOnly: true, run: () => app.openView('diagrams') });
  app.views.add({ id: 'diagrams', title: 'Diagrams', glyph: 'page', home: 'main', body: { kind: 'custom', component: () => <Diagrams app={app} /> } });
}
