// The demo's Atlas (Alt+Shift+A): the line's handbook as a graph drawn as Mythwright's graph is (gap 65), its guides,
// specs, orders and checks and what links them. The head is the page's own on one row (2D and 3D, the station, each
// kind with its dot and count, a filter), the kit's row of tools hidden; the stage a box with a status line at its foot;
// each thing a round dot sized by its links with its title under it, laid out close; 3D through the three module,
// loaded as first asked for. A thing chosen says where it lives in the status line; one opened says so in a toast.

import { useMemo, useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { GraphLink, GraphNode, GraphSource } from '../src/core/graph.ts';
import { GraphCanvas, PageHead, Segmented, Select } from '../src/preact/index.ts';

const KINDS = ['guide', 'spec', 'order', 'check'] as const;
type Kind = (typeof KINDS)[number];
const CALLED: Record<Kind, string> = { guide: 'Guides', spec: 'Specs', order: 'Orders', check: 'Checks' };
/** Each kind's colour: quiet inks, as Mythwright's graph draws its kinds, the checks in the look's record ink. */
const INK: Record<Kind, string> = { guide: '#3b82f6', spec: '#16a34a', order: '#eab308', check: 'var(--mg-record)' };
const STATIONS = ['Body', 'Paint', 'Wheels'] as const;

interface AtlasNode extends GraphNode {
  kind: Kind;
  station: (typeof STATIONS)[number];
}

/** The handbook: a guide for each station, specs under it, orders and checks citing them, the same each time. */
function handbook(): { nodes: AtlasNode[]; links: GraphLink[] } {
  const nodes: AtlasNode[] = [];
  const links: GraphLink[] = [];
  nodes.push({ id: 'g-line', label: 'Safety on the line', kind: 'guide', station: 'Body' });
  STATIONS.forEach((station, s) => {
    const guide = `g-${station}`;
    nodes.push({ id: guide, label: `${station}: overview`, kind: 'guide', station });
    links.push({ from: guide, to: 'g-line' });
    for (let k = 0; k < 3; k += 1) {
      const spec = `s-${station}-${k}`;
      nodes.push({ id: spec, label: `${station} spec ${k + 1}`, kind: 'spec', station });
      links.push({ from: spec, to: guide });
      const order = `o-${station}-${k}`;
      nodes.push({ id: order, label: `VF-${1000 + s * 10 + k}`, kind: 'order', station });
      links.push({ from: order, to: spec });
      if (k === 1) links.push({ from: order, to: `s-${station}-0` });
    }
    const check = `c-${station}`;
    nodes.push({ id: check, label: `${station} check`, kind: 'check', station });
    links.push({ from: check, to: `s-${station}-2` }, { from: check, to: guide });
  });
  links.push({ from: 's-Paint-0', to: 's-Body-2' }, { from: 'c-Wheels', to: 'g-line' });
  return { nodes, links };
}

const ALL = handbook();

function Atlas({ app }: { app: MoonGlass }) {
  const [dims, setDims] = useState<'2' | '3'>('2');
  const [station, setStation] = useState('');
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  const [words, setWords] = useState('');
  // One source for each station chosen: the graph lays a new one out from its first places.
  const source = useMemo<GraphSource>(() => {
    const nodes = station ? ALL.nodes.filter((one) => one.station === station || one.id === 'g-line') : ALL.nodes;
    const ids = new Set(nodes.map((one) => one.id));
    const links = ALL.links.filter((one) => ids.has(one.from) && ids.has(one.to));
    return { nodes: () => nodes, links: () => links };
  }, [station]);
  const counts = Object.fromEntries(KINDS.map((kind) => [kind, source.nodes().filter((one) => one.kind === kind).length]));
  const toggle = (kind: Kind) => setHidden((was) => (was.has(kind) ? new Set([...was].filter((one) => one !== kind)) : new Set([...was, kind])));
  return (
    <div class="demo-atlas">
      <PageHead
        look="compact"
        title="Atlas"
        said="Body line"
        label="Atlas"
        actionsAt="title"
        actions={
          <>
            <Segmented label="Dimensions" options={['2', '3'] as const} value={dims} onChange={setDims} names={{ '2': '2D', '3': '3D' }} height={24} />
            <Select label="Station" value={station} options={[{ value: '', label: 'Every station' }, ...STATIONS.map((one) => ({ value: one, label: one }))]} onChange={setStation} />
            <div class="demo-atlas-kinds" role="group" aria-label="Kinds">
              {KINDS.map((kind) => (
                <button key={kind} type="button" class="mg-control mg-button chip demo-atlas-kind" data-kind={kind} aria-pressed={!hidden.has(kind)} onClick={() => toggle(kind)}>
                  <span class="mg-chip-dot" style={{ background: INK[kind] }} />
                  {CALLED[kind]}
                  <span class="mg-chip-count">{counts[kind]}</span>
                </button>
              ))}
            </div>
            <input spellcheck={false} class="mg-input demo-atlas-filter" type="search" placeholder="Filter by title" aria-label="Filter by title" value={words} onInput={(event) => setWords(event.currentTarget.value)} />
          </>
        }
      >
      <GraphCanvas
        app={app}
        source={source}
        label={`The handbook: ${source.nodes().length} things, ${source.links().length} links`}
        tools={false}
        words={words}
        hidden={hidden}
        look="boxed"
        marks="dots"
        titles="under"
        forces={{ spacing: 34, push: 520, centre: 0.01 }}
        dims={dims === '3' ? 3 : 2}
        deep={() => import('../src/three/graph.ts').then((made) => made.graphIn3d)}
        colourOf={(kind) => INK[kind as Kind] ?? '#888'}
        mark={
          <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">
            <path d="M4 3.2a1.6 1.6 0 1 0 0 3.2a1.6 1.6 0 1 0 0-3.2zM12 5.2a1.6 1.6 0 1 0 0 3.2a1.6 1.6 0 1 0 0-3.2zM6.6 10.6a1.6 1.6 0 1 0 0 3.2a1.6 1.6 0 1 0 0-3.2zM5.6 5.2l4.8 1.2M4.6 6.4l1.4 4.3M10.8 7.9l-2.9 3.1" />
          </svg>
        }
        onOpen={(node) => app.toasts.add(`${node.label}: opened`)}
        onSettled={(places) => ((window as unknown as { moonglassAtlas: unknown }).moonglassAtlas = { places: Object.fromEntries([...places].map(([id, at]) => [id, { ...at }])), links: source.links() })}
        status={(node) =>
          node ? (
            <>
              <span class="mg-graph-dot" style={{ background: INK[node.kind as Kind] }} />
              <strong class="mg-graph-status-name">{node.label}</strong>
              <span class="mg-graph-status-quiet">{(node as AtlasNode).station} station</span>
            </>
          ) : (
            <span class="mg-graph-status-quiet">{dims === '3' ? 'Drag to turn · scroll to zoom · arrows go from thing to thing' : 'Drag to move · scroll to zoom · arrows go from thing to thing'}</span>
          )
        }
      />
      </PageHead>
    </div>
  );
}

/** Registers the Atlas. */
export function addAtlas(app: MoonGlass): void {
  app.views.add({ id: 'atlas', title: 'Atlas', glyph: 'stations', home: 'main', body: { kind: 'custom', component: () => <Atlas app={app} /> } });
}
