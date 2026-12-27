// A diagram drawn from what the app read its text into (moonglass-126, M8; decision 0171), as Mythwright's client draws a
// `mermaid` block (`views/diagram.tsx`, `pictures.css`, `prosetables.css`): laid out by the kit in layers and drawn as
// elements, in the page's colours with the eight hues told apart; as it is where it fits its column, made as small as
// the column up to 1.6 times its width where its words still read, else as large as it is and scrolled. Pressed, or by
// Open under it, it opens whole over the page, panned and zoomed by the keys and gestures every surface has (`ZoomArea`,
// 0 to fit); Full screen has it fill the screen; Code shows what it was drawn from. One the app could not read is its
// code with a line saying why.
//
//   <DiagramView diagram={read(text)} source={text} app={app} />

import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../core/app.ts';
import type { Diagram, LaidDiagram } from '../core/diagram.ts';
import { diagramFault, diagramSaid, diagramWidth, layDiagram, ON_COLOUR, toneColour } from '../core/diagram.ts';
import { ZoomArea } from '../nav/zoomarea.ts';
import { useCutEdges } from './cutedges.ts';
import { CodeView } from './code.tsx';
import { Dialog } from './dialog.tsx';
import { FullBox, FullButton, useFullScreen } from './frames.tsx';
import { Presence } from './presence.tsx';

export interface DiagramViewProps {
  /** Buttons below the drawing, in their usual order. An empty list leaves no row. */
  actions?: readonly ('open' | 'full' | 'code')[];
  /** Try two lines in long boxes when the drawing exceeds its column. */
  wrap?: boolean;
  /** Centre this node until the reader scrolls the drawing. */
  opensAt?: string;
  /** What the app read the diagram's text into, or null where it could not read it. */
  diagram: Diagram | null;
  /** The text it was drawn from: Code under it shows it. */
  source?: string;
  /** Its language, for the code's colours. */
  lang?: string;
  /** Why the app could not read it, said under its code where `diagram` is null. */
  failed?: string | null;
  /** The app, for the keys of the diagram opened whole. */
  app?: MoonGlass;
}

/** The size its words are drawn at, before the look's `--mg-size`. */
const TEXT = 13;
let ruler: CanvasRenderingContext2D | null = null;

/** Measures words in the page's own letters at the size given. */
function measurer(size: number, family: string): (label: string) => { width: number; height: number } {
  ruler ??= document.createElement('canvas').getContext('2d');
  return (label) => {
    if (!ruler) return { width: label.length * size * 0.55, height: size * 1.3 };
    ruler.font = `${size}px ${family}`;
    return { width: ruler.measureText(label).width, height: size * 1.3 };
  };
}

function Drawing({ laid, light, size, label, scale = 1 }: { laid: LaidDiagram; light: boolean; size: number; label: string; scale?: number }) {
  const marker = useRef(`mg-diagram-arrow-${Math.random().toString(36).slice(2, 8)}`).current;
  return (
    <svg class="mg-diagram-svg" viewBox={`0 0 ${laid.width} ${laid.height}`} width={laid.width * scale} height={laid.height * scale} role="img" aria-label={label} style={{ fontSize: `${size}px` }}>
      <defs>
        <marker id={marker} viewBox="0 0 8 8" refX="8" refY="4" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
          <path d="M0 0 L8 4 L0 8 z" class="mg-diagram-head" />
        </marker>
      </defs>
      {laid.edges.map((one, at) => (
        <g key={`e${at}`} class="mg-diagram-link" data-from={one.from} data-to={one.to}>
          <polyline points={one.points.map((p) => p.join(',')).join(' ')} class="mg-diagram-line" data-dashed={one.dashed || undefined} marker-end={`url(#${marker})`} />
        </g>
      ))}
      {laid.nodes.map((one) => {
        const hue = toneColour(one.tone, light);
        const style = hue && one.hollow
          ? { '--mg-diagram-hue': toneColour(one.tone, false)!, '--mg-diagram-light': toneColour(one.tone, true)! }
          : hue ? { fill: hue } : undefined;
        const cx = one.x + one.width / 2;
        const cy = one.y + one.height / 2;
        return (
          <g key={one.id} class="mg-diagram-node" data-id={one.id} data-shape={one.shape ?? 'box'} data-hollow={one.hollow || undefined} data-tone={hue ? one.tone : undefined}>
            {one.shape === 'diamond' ? (
              <polygon points={`${cx},${one.y} ${one.x + one.width},${cy} ${cx},${one.y + one.height} ${one.x},${cy}`} class="mg-diagram-shape" style={style} />
            ) : (
              <rect x={one.x} y={one.y} width={one.width} height={one.height} rx={one.shape === 'round' ? one.height / 2 : 2} class="mg-diagram-shape" style={style} />
            )}
            <text x={cx} y={cy} class="mg-diagram-words" text-anchor="middle" dominant-baseline="central" style={hue && !one.hollow ? { fill: ON_COLOUR } : undefined}>
              {one.lines ? one.lines.map((line, i) => (
                <tspan x={cx} y={cy + (i - 0.5) * size * 1.3}>{line}</tspan>
              )) : one.label}
            </text>
          </g>
        );
      })}
      {laid.edges.map((one, at) => one.label && one.at && (
        <text key={`words${at}`} x={one.at[0]} y={one.at[1]} class="mg-diagram-link-words" text-anchor="middle" dominant-baseline="central">
          {one.label}
        </text>
      ))}
    </svg>
  );
}

/** Opened whole over the page: as large as it is, panned and zoomed by the keys and gestures every surface has. */
function Whole({ laid, light, size, label, name, app }: { laid: LaidDiagram; light: boolean; size: number; label: string; name: string; app: MoonGlass | undefined }) {
  const frame = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!app || !frame.current || !content.current) return;
    const area = new ZoomArea(app, frame.current, content.current, { bounds: () => ({ x: 0, y: 0, width: laid.width, height: laid.height }), fitMost: 1, fitLeast: 0.2, limits: { min: 0.2, max: 4 } });
    area.fit();
    return () => area.dispose();
  }, [app, laid]);
  return (
    <div class="mg-diagram-whole-box" ref={frame} tabIndex={0} data-autofocus role="group" aria-label={`${name}: drag or the arrows to pan, Ctrl and the wheel to zoom, 0 to fit`} data-zooms={app ? '' : undefined}>
      <div class="mg-diagram-whole-content" ref={content} style={{ width: `${laid.width}px`, height: `${laid.height}px` }}>
        <Drawing laid={laid} light={light} size={size} label={label} />
      </div>
    </div>
  );
}

/**
 * A flow diagram of boxes and arrows laid out by itself from plain data, opened whole, zoomed and panned.
 * @panel
 * @also flowchart, flow chart, boxes and arrows, process, org chart
 * @not draws a diagram from data; nothing in it is dragged.
 */
export function DiagramView({ diagram, source = '', lang = 'mermaid', failed = null, app, wrap, opensAt, actions = ['open', 'full', 'code'] }: DiagramViewProps) {
  const shown = useRef<HTMLDivElement>(null);
  const [column, setColumn] = useState(0);
  const [look, setLook] = useState({ light: false, size: TEXT, least: 12, family: 'sans-serif' });
  const [code, setCode] = useState(false);
  const [whole, setWhole] = useState(false);
  const full = useFullScreen();
  const hasOpen = actions.includes('open');
  const hasCode = actions.includes('code');
  useLayoutEffect(() => {
    if (!hasCode) setCode(false);
  }, [hasCode]);
  // Its column's width as it changes, and the page's light or dark and letters as it is drawn.
  useLayoutEffect(() => {
    const element = shown.current;
    if (!element) return;
    const read = () => {
      const style = getComputedStyle(element);
      const scale = parseFloat(style.getPropertyValue('--mg-size')) || 1;
      setColumn(element.clientWidth);
      setLook({ light: document.documentElement.dataset.light === 'true', size: TEXT * scale, least: parseFloat(style.getPropertyValue('--mg-least') || '12'), family: style.fontFamily });
    };
    read();
    const sized = new ResizeObserver(read);
    sized.observe(element);
    return () => sized.disconnect();
  }, []);
  const fault = diagram ? diagramFault(diagram) : (failed ?? 'The diagram could not be read.');
  if (!diagram || fault) {
    return (
      <div class="mg-diagram mg-diagram-failed" ref={shown}>
        <CodeView text={source} lang={lang} label="The diagram's code" find={false} />
        <p class="mg-diagram-said">{fault}</p>
      </div>
    );
  }
  const linkSize = Math.max(look.least, look.size * 0.92);
  const laid = layDiagram(diagram, measurer(look.size, look.family), measurer(linkSize, look.family), wrap ? column : 0);
  const name = diagram.name ?? 'Diagram';
  const openLabel = `Open ${name} whole`;
  const label = diagramSaid(diagram);
  const drawn = diagramWidth(laid.width, column, look.size);
  const target = drawn.scrolls && !full.on ? laid.nodes.find(node => node.id === opensAt) : undefined;
  const scale = drawn.width / laid.width;
  return (
    <div class="mg-diagram" ref={shown} data-scrolls={drawn.scrolls || undefined} data-fitted={!drawn.scrolls && scale < 1 ? '' : undefined}>
      <FullBox full={full} class="mg-diagram-full">
        <DiagramBox button={hasOpen || full.on ? undefined : { name: openLabel, description: label }} column={column} centre={target && target.x + target.width / 2} open={full.on ? undefined : () => setWhole(true)}>
          <Drawing laid={laid} light={look.light} size={look.size} label={label} scale={full.on ? 1 : scale} />
        </DiagramBox>
      </FullBox>
      {actions.length > 0 && (
        <div class="mg-diagram-foot">
          {hasOpen && (
            <button type="button" class="mg-diagram-act" aria-label={openLabel} onClick={() => setWhole(true)}>
              Open
            </button>
          )}
          {actions.includes('full') && <FullButton full={full} class="mg-diagram-act" />}
          {hasCode && (
            <button type="button" class="mg-diagram-act" aria-pressed={code} onClick={() => setCode(!code)}>
              Code
            </button>
          )}
        </div>
      )}
      <Presence show={code} kind="fade">
        <div class="mg-diagram-code">
          <CodeView text={source} lang={lang} label={`${name}'s code`} find={false} />
        </div>
      </Presence>
      <Dialog open={whole} onClose={() => setWhole(false)} label={name} size="large" class="mg-diagram-whole">
        <Whole laid={laid} light={look.light} size={look.size} label={label} name={name} app={app} />
      </Dialog>
    </div>
  );
}

// The box can first appear after a failed diagram has been corrected.
function DiagramBox({ open, button, children, column, centre }: { button?: { name: string; description: string }; column: number; centre: number | undefined; open?: () => void; children: ComponentChildren }) {
  const box = useRef<HTMLDivElement>(null);
  useCutEdges(box);
  const expected = useRef(0);
  const moved = useRef(false);
  useLayoutEffect(() => {
    const element = box.current;
    if (!element || !column || centre === undefined || moved.current) return;
    element.scrollLeft = centre - element.clientWidth / 2;
    // Scroll events arrive later. Keep the actual position after clamping and rounding.
    expected.current = element.scrollLeft;
  }, [column, centre]);
  const scrolled = () => {
    if (centre !== undefined && box.current?.scrollLeft !== expected.current) moved.current = true;
  };
  return (
    <div ref={box} onScroll={scrolled} class="mg-diagram-box" title={open ? 'Open it whole' : undefined}
      role={button ? 'button' : undefined} tabIndex={button ? 0 : undefined} aria-label={button?.name} aria-description={button?.description}
      onClick={open} onKeyDown={button ? event => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        open?.();
      } : undefined}>
      {children}
    </div>
  );
}
