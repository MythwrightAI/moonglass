// The demo's Design (from the palette): a board of two frames, as Mythwright's Design page, with the kit's marks over
// them (road step 10). On the Card frame the boxes stand where they are put: one carried or resized from a handle is
// brought onto the edges and middles of the others and of the frame within six pixels on the screen, with the guides
// where they met and the room to its nearest neighbours. On the Row frame the boxes are laid out in a row: one carried
// lands among the others at a line. The arrows move the one chosen a pixel (Shift, ten), Esc lets it go, + and −
// zoom between 100% and 200%.

import { useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { Box, Gap, Guide, Handle } from '../src/core/snapping.ts';
import { dropLine, gaps, placeAmong, resizedFrom, shiftBox, shiftGaps, shiftGuides, snapped, snapWithin } from '../src/core/snapping.ts';
import { CanvasMarks } from '../src/preact/index.ts';

interface Thing {
  id: string;
  name: string;
  box: Box;
}

/** The frames on the board, in its pixels. */
const CARD = { x: 40, y: 40, width: 520, height: 320 };
const ROW = { x: 620, y: 40, width: 380, height: 120 };
const ROW_PAD = 16;
const ROW_GAP = 12;

const START: Thing[] = [
  { id: 'title', name: 'Title', box: { x: 24, y: 24, width: 240, height: 40 } },
  { id: 'picture', name: 'Picture', box: { x: 296, y: 24, width: 200, height: 160 } },
  { id: 'words', name: 'Words', box: { x: 24, y: 88, width: 200, height: 96 } },
  { id: 'button', name: 'Button', box: { x: 24, y: 232, width: 120, height: 40 } },
];

const ROW_START: Thing[] = [
  { id: 'one', name: 'One', box: { x: 0, y: 0, width: 80, height: 88 } },
  { id: 'two', name: 'Two', box: { x: 0, y: 0, width: 110, height: 88 } },
  { id: 'three', name: 'Three', box: { x: 0, y: 0, width: 90, height: 88 } },
];

/** A row's boxes laid out in their order, as a row's layout would. */
function laidInRow(things: readonly Thing[]): Thing[] {
  let x = ROW_PAD;
  return things.map((one) => {
    const box = { ...one.box, x, y: ROW_PAD };
    x += one.box.width + ROW_GAP;
    return { ...one, box };
  });
}

type Held =
  | { kind: 'move'; id: string; from: { x: number; y: number }; start: Box; others: Box[]; started: boolean }
  | { kind: 'resize'; id: string; side: Handle; from: { x: number; y: number }; start: Box; others: Box[] }
  | { kind: 'row'; id: string; from: { x: number; y: number }; at: number; place: number; started: boolean };

interface Marks {
  guides: Guide[];
  gaps: Gap[];
  drop: Box | null;
}

const NONE: Marks = { guides: [], gaps: [], drop: null };

function Design() {
  const [things, setThings] = useState(START);
  const [row, setRow] = useState(() => laidInRow(ROW_START));
  const [chosen, setChosen] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [marks, setMarks] = useState<Marks>(NONE);
  const held = useRef<Held | null>(null);
  const board = useRef<HTMLDivElement>(null);

  const frameBox = { x: 0, y: 0, width: CARD.width, height: CARD.height };
  const othersOf = (id: string) => [...things.filter((one) => one.id !== id).map((one) => one.box), frameBox];
  const onBoard = (id: string): { box: Box; name: string } | null => {
    const card = things.find((one) => one.id === id);
    if (card) return { box: shiftBox(card.box, CARD), name: card.name };
    const inRow = row.find((one) => one.id === id);
    return inRow ? { box: shiftBox(inRow.box, ROW), name: inRow.name } : null;
  };
  const put = (id: string, box: Box) => setThings((was) => was.map((one) => (one.id === id ? { ...one, box } : one)));
  // What is said around a box of the Card as it stands: the room to its neighbours, the frame left out.
  const gapsOf = (id: string, box: Box) => shiftGaps(gaps(box, othersOf(id).slice(0, -1)), CARD);

  const down = (event: PointerEvent, id: string) => {
    if (event.button !== 0) return;
    event.preventDefault();
    board.current?.setPointerCapture(event.pointerId);
    setChosen(id);
    const from = { x: event.clientX, y: event.clientY };
    const card = things.find((one) => one.id === id);
    if (card) held.current = { kind: 'move', id, from, start: card.box, others: othersOf(id), started: false };
    else held.current = { kind: 'row', id, from, at: row.findIndex((one) => one.id === id), place: row.findIndex((one) => one.id === id), started: false };
  };
  const startResize = (side: Handle, id: string, event: PointerEvent) => {
    const card = things.find((one) => one.id === id);
    if (!card || event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    board.current?.setPointerCapture(event.pointerId);
    held.current = { kind: 'resize', id, side, from: { x: event.clientX, y: event.clientY }, start: card.box, others: othersOf(id) };
  };
  const move = (event: PointerEvent) => {
    const now = held.current;
    if (!now) return;
    const [dx, dy] = [(event.clientX - now.from.x) / zoom, (event.clientY - now.from.y) / zoom];
    const within = snapWithin(zoom);
    if (now.kind === 'move') {
      if (!now.started && Math.hypot(dx, dy) * zoom < 3) return;
      now.started = true;
      const met = snapped({ ...now.start, x: now.start.x + dx, y: now.start.y + dy }, { x: 'both', y: 'both' }, now.others, within);
      put(now.id, met.box);
      setMarks({ guides: shiftGuides(met.guides, CARD), gaps: gapsOf(now.id, met.box), drop: null });
    } else if (now.kind === 'resize') {
      const sized = resizedFrom(now.start, now.side, dx, dy);
      const met = snapped(sized.box, sized.moving, now.others, within);
      put(now.id, met.box);
      setMarks({ guides: shiftGuides(met.guides, CARD), gaps: gapsOf(now.id, met.box), drop: null });
    } else {
      if (!now.started && Math.hypot(dx, dy) * zoom < 3) return;
      now.started = true;
      const plane = board.current!.getBoundingClientRect();
      const pointer = (event.clientX - plane.left + board.current!.scrollLeft) / zoom - ROW.x;
      now.place = placeAmong(pointer, row.map((one) => one.box), 'x', now.at);
      setMarks({ guides: [], gaps: [], drop: shiftBox(dropLine(row.map((one) => one.box), now.at, now.place, 'x'), ROW) });
    }
  };
  const up = () => {
    const now = held.current;
    held.current = null;
    if (now?.kind === 'row' && now.started) {
      const rest = row.filter((_, index) => index !== now.at);
      rest.splice(now.place, 0, row[now.at]!);
      setRow(laidInRow(rest));
    }
    setMarks(NONE);
  };
  const keys = (event: KeyboardEvent) => {
    const step = event.shiftKey ? 10 : 1;
    const by: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    const card = things.find((one) => one.id === chosen);
    if (by[event.key] && card && !event.altKey && !event.ctrlKey && !event.metaKey) {
      event.preventDefault();
      const [dx, dy] = by[event.key]!;
      const box = { ...card.box, x: card.box.x + dx, y: card.box.y + dy };
      put(card.id, box);
      setMarks({ guides: [], gaps: gapsOf(card.id, box), drop: null });
    } else if (event.key === 'Escape' && chosen) {
      event.preventDefault();
      setChosen(null);
      setMarks(NONE);
    } else if ((event.key === '+' || event.key === '=') && zoom < 2) setZoom(2);
    else if (event.key === '-' && zoom > 1) setZoom(1);
  };

  const pointed = hover && hover !== chosen && !held.current ? onBoard(hover) : null;
  const picked = chosen ? onBoard(chosen) : null;
  return (
    <div class="demo-design">
      <div class="demo-design-bar">
        <span>Design</span>
        <span class="demo-design-zoom" role="group" aria-label="Zoom">
          {[1, 2].map((one) => (
            <button key={one} type="button" class="mg-control mg-button" aria-pressed={zoom === one} onClick={() => setZoom(one)}>
              {one * 100}%
            </button>
          ))}
        </span>
      </div>
      <div class="demo-design-board" ref={board} tabIndex={0} aria-label="Board" onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={keys}>
        <div class="demo-design-plane" style={{ transform: `scale(${zoom})` }}>
          <div class="demo-design-frame" data-frame="card" style={{ left: `${CARD.x}px`, top: `${CARD.y}px`, width: `${CARD.width}px`, height: `${CARD.height}px` }}>
            <span class="demo-design-frame-name">Card</span>
            {things.map((one) => (
              <div
                key={one.id}
                class="demo-design-thing"
                data-thing={one.id}
                role="button"
                tabIndex={-1}
                aria-pressed={chosen === one.id}
                style={{ left: `${one.box.x}px`, top: `${one.box.y}px`, width: `${one.box.width}px`, height: `${one.box.height}px` }}
                onPointerDown={(event) => down(event, one.id)}
                onPointerEnter={() => setHover(one.id)}
                onPointerLeave={() => setHover((was) => (was === one.id ? null : was))}
              >
                {one.name}
              </div>
            ))}
          </div>
          <div class="demo-design-frame" data-frame="row" style={{ left: `${ROW.x}px`, top: `${ROW.y}px`, width: `${ROW.width}px`, height: `${ROW.height}px` }}>
            <span class="demo-design-frame-name">Row</span>
            {row.map((one) => (
              <div
                key={one.id}
                class="demo-design-thing"
                data-thing={one.id}
                role="button"
                tabIndex={-1}
                aria-pressed={chosen === one.id}
                style={{ left: `${one.box.x}px`, top: `${one.box.y}px`, width: `${one.box.width}px`, height: `${one.box.height}px` }}
                onPointerDown={(event) => down(event, one.id)}
                onPointerEnter={() => setHover(one.id)}
                onPointerLeave={() => setHover((was) => (was === one.id ? null : was))}
              >
                {one.name}
              </div>
            ))}
          </div>
          <CanvasMarks
            zoom={zoom}
            hover={pointed ? { box: pointed.box, name: pointed.name } : null}
            selected={picked && chosen ? [{ id: chosen, box: picked.box, name: picked.name }] : []}
            handles={!!chosen && things.some((one) => one.id === chosen)}
            guides={marks.guides}
            gaps={marks.gaps}
            drop={marks.drop}
            onHandle={startResize}
          />
        </div>
      </div>
    </div>
  );
}

/** Registers the Design, opened from the palette. */
export function addDesign(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.design', name: 'Open view: Design', paletteOnly: true, run: () => app.openView('design') });
  app.views.add({ id: 'design', title: 'Design', glyph: 'grid', home: 'main', body: { kind: 'custom', component: () => <Design /> } });
}
