// The demo's Design (from the palette): a board of two frames in the kit's canvas frame, as Mythwright's Design page,
// with the layers at its left, Insert and the inspector at its right, and the kit's marks over the board (road step 10). On the Card frame the boxes stand where they are put: one carried or resized from a handle is
// brought onto the edges and middles of the others and of the frame within six pixels on the screen, with the guides
// where they met and the room to its nearest neighbours. On the Row frame the boxes are laid out in a row: one carried
// lands among the others at a line. The arrows move the one chosen a pixel (Shift, ten), Esc lets it go, + and −
// zoom between 100% and 200%. A line of the layers chooses what it names; the inspector writes the one chosen's name,
// size, place, fill and opacity, refusing what cannot be; Insert puts a new box in the Card.

import { useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { Box, Gap, Guide, Handle } from '../src/core/snapping.ts';
import { dropLine, gaps, placeAmong, resizedFrom, shiftBox, shiftGaps, shiftGuides, snapped, snapWithin } from '../src/core/snapping.ts';
import type { BoardFrame, InspectPart, LayerNode } from '../src/preact/index.ts';
import { CanvasFrame, CanvasMarks, FrameCanvas, Inspector, InsertTiles, LayersTree } from '../src/preact/index.ts';

interface Thing {
  id: string;
  name: string;
  box: Box;
  kind?: 'text' | 'image' | 'box';
  fill?: string;
  opacity?: number;
  sized?: 'fixed' | 'hug' | 'fill';
  text?: string;
}

/** The frames on the board, in its pixels. */
const FRAMES: BoardFrame[] = [
  { id: 'card', name: 'Card', box: { x: 0, y: 0, width: 520, height: 320 } },
  { id: 'row', name: 'Row', box: { x: 0, y: 380, width: 380, height: 120 } },
];
const ROW_PAD = 16;
const ROW_GAP = 12;

const START: Thing[] = [
  { id: 'title', name: 'Title', kind: 'text', box: { x: 24, y: 24, width: 240, height: 40 } },
  { id: 'picture', name: 'Picture', kind: 'image', box: { x: 296, y: 24, width: 200, height: 160 } },
  { id: 'words', name: 'Words', kind: 'text', box: { x: 24, y: 88, width: 200, height: 96 } },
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

function Design({ app }: { app: MoonGlass }) {
  const [frames, setFrames] = useState(FRAMES);
  const CARD = frames[0]!.box;
  const ROW = frames[1]!.box;
  const [things, setThings] = useState(START);
  const [row, setRow] = useState(() => laidInRow(ROW_START));
  const [chosen, setChosen] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [view, setView] = useState({ x: -40, y: -40, scale: 1, zoomTo: (_scale: number) => {} });
  const { scale: zoom, zoomTo: setZoom } = view;
  const page = frames.find((one) => one.id === chosen);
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
      const pointer = (event.clientX - plane.left) / zoom + view.x - ROW.x;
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
    if (event.defaultPrevented || (event.target as Element).closest('[data-frame]')) return;
    const step = event.shiftKey ? 10 : 1;
    const by: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    const card = things.find((one) => one.id === chosen);
    if (by[event.key] && card && !event.altKey && !event.ctrlKey && !event.metaKey) {
      event.preventDefault();
      const [dx, dy] = by[event.key]!;
      const box = { ...card.box, x: card.box.x + dx, y: card.box.y + dy };
      put(card.id, box);
      setMarks({ guides: [], gaps: gapsOf(card.id, box), drop: null });
    } else if (event.key === 'Escape' && chosen && !page) {
      event.preventDefault();
      setChosen(null);
      setMarks(NONE);
    } else if ((event.key === '+' || event.key === '=') && zoom < 2) { event.preventDefault(); setZoom(2); }
    else if (event.key === '-' && zoom > 1) { event.preventDefault(); setZoom(1); }
  };

  const pointed = hover && hover !== chosen && !held.current ? onBoard(hover) : null;
  const picked = chosen ? onBoard(chosen) : null;
  const layers: LayerNode[] = [
    { id: 'card', name: 'Card', children: things.map((one) => ({ id: one.id, name: one.name })) },
    { id: 'row', name: 'Row', faint: '· a row', children: row.map((one) => ({ id: one.id, name: one.name })) },
  ];
  const kindOf = (id: string) => [...things, ...row].find((one) => one.id === id)?.kind ?? 'box';
  const card = things.find((one) => one.id === chosen) ?? null;
  const parts: InspectPart[] = card
    ? [
        // Its own fields first, under no heading, its kind and id between them (gap 120).
        {
          fields: [
            { id: 'name', label: 'Name', value: card.name },
            { id: 'kind', line: `${card.kind ?? 'box'} · ${card.id}` },
            ...(card.kind === 'text' ? [{ id: 'text', label: 'Text', value: card.text ?? card.name }] : []),
          ],
        },
        {
          title: 'Size',
          fields: [
            { id: 'width', label: 'Width', value: String(Math.round(card.box.width)), beside: { id: 'sized', label: 'Width as', kind: 'choice', value: card.sized ?? 'fixed', options: [{ value: 'fixed', label: 'Fixed' }, { value: 'hug', label: 'Hug' }, { value: 'fill', label: 'Fill' }] } },
            { id: 'height', label: 'Height', value: String(Math.round(card.box.height)) },
          ],
        },
        { title: 'Position', fields: [[{ id: 'x', label: 'Left', value: String(Math.round(card.box.x)) }, { id: 'y', label: 'Top', value: String(Math.round(card.box.y)) }]] },
        { title: 'Fill', fields: [{ id: 'fill', label: 'Background', kind: 'colour', value: card.fill ?? '#eef0f5', offers: ['#eef0f5', '#ffd8a8', '#c3fae8'], marked: card.fill !== undefined }] },
        { title: 'Effects', fields: [{ id: 'opacity', label: 'Opacity', value: String(Math.round((card.opacity ?? 1) * 100)), suffix: '%' }] },
      ]
    : page
      ? [{ fields: [
          { id: 'size', line: `${Math.round(page.box.width)} × ${Math.round(page.box.height)} px` },
          { id: 'place', line: `Left ${Math.round(page.box.x)}, top ${Math.round(page.box.y)}` },
        ] }]
      : [];
  const write = (id: string, value: string): string | null => {
    if (!card) return null;
    const number = Number(value);
    const whole = /^-?[0-9]+(\.[0-9]+)?$/.test(value);
    const box = { ...card.box };
    switch (id) {
      case 'name':
        if (!value.trim()) return 'A layer needs a name.';
        setThings((was) => was.map((one) => (one.id === card.id ? { ...one, name: value.trim() } : one)));
        return null;
      case 'text':
        setThings((was) => was.map((one) => (one.id === card.id ? { ...one, text: value } : one)));
        return null;
      case 'width':
      case 'height':
        if (!whole || number < 1) return `A ${id} is a number of pixels, 1 or more.`;
        box[id] = number;
        break;
      case 'x':
      case 'y':
        if (!whole) return 'A place is a number of pixels from the frame\'s edge.';
        box[id] = number;
        break;
      case 'opacity':
        if (!whole || number < 0 || number > 100) return 'An opacity is a percentage from 0 to 100.';
        setThings((was) => was.map((one) => (one.id === card.id ? { ...one, opacity: number / 100 } : one)));
        return null;
      case 'fill':
        if (!CSS.supports('color', value)) return `${value} is not a colour: write one as #rrggbb or by its name.`;
        setThings((was) => was.map((one) => (one.id === card.id ? { ...one, fill: value } : one)));
        return null;
      case 'sized':
        setThings((was) => was.map((one) => (one.id === card.id ? { ...one, sized: value as Thing['sized'] } : one)));
        return null;
    }
    put(card.id, box);
    return null;
  };
  const insert = (kind: string) => {
    const count = things.filter((one) => one.kind === kind || (kind === 'frame' && one.kind === 'box')).length + 1;
    const name = `${kind === 'frame' ? 'Frame' : kind === 'text' ? 'Text' : 'Image'} ${count}`;
    const id = `new-${things.length + 1}`;
    setThings((was) => [...was, { id, name, kind: kind === 'frame' ? 'box' : (kind as Thing['kind']), box: { x: 296, y: 232, width: 120, height: 40 } }]);
    setChosen(id);
  };
  const zoomTools = (
    <span class="demo-design-zoom" role="group" aria-label="Zoom">
      {[1, 2].map((one) => (
        <button key={one} type="button" class="mg-control mg-button" aria-pressed={zoom === one} onClick={() => setZoom(one)}>
          {one * 100}%
        </button>
      ))}
    </span>
  );
  return (
    <div class="demo-design">
      <CanvasFrame
        title="Shop"
        end={zoomTools}
        layers={
          <LayersTree
            layers={layers}
            chosen={chosen ? [chosen] : []}
            onChoose={setChosen}
            mark={(node, depth) => (depth === 0 ? '#' : kindOf(node.id) === 'text' ? 'T' : kindOf(node.id) === 'image' ? '▣' : '▫')}
          />
        }
        side={
          <>
            <InsertTiles
              tiles={[
                { id: 'frame', name: 'Frame', mark: '#', title: 'Put in a frame' },
                { id: 'text', name: 'Text', mark: 'T', title: 'Put in a text' },
                { id: 'image', name: 'Image', mark: '▣', title: 'Put in an image' },
              ]}
              onInsert={insert}
            />
            <Inspector thing={chosen ?? 'nothing'} title={page ? page.name : card ? card.name : chosen ? (onBoard(chosen)?.name ?? '') : 'Nothing selected'} parts={parts} onChange={write} onReset={(id) => id === 'fill' && setThings((was) => was.map((one) => (one.id === card?.id ? { ...one, fill: undefined } : one)))} empty="Select a box on a frame to see and change it here." />
          </>
        }
      >
        <div class="demo-design-board" ref={board} tabIndex={-1} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={keys}>
          <div class="demo-design-plane" style={{ left: `${-view.x * zoom}px`, top: `${-view.y * zoom}px`, transform: `scale(${zoom})` }}>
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
          <FrameCanvas
            app={app}
            label="Board"
            rulers={false}
            frames={frames}
            chosen={page ? [page.id] : []}
            onChoose={(ids) => { setChosen(ids.at(-1) ?? null); setMarks(NONE); }}
            onChange={(changes) => setFrames((was) => was.map((frame) => ({ ...frame, box: changes.find((change) => change.id === frame.id)?.box ?? frame.box })))}
            onView={setView}
            face={(frame) => (
              <div class="demo-design-frame">
                {(frame.id === 'card' ? things : row).map((one) => (
                  <Drawn key={one.id} thing={one} chosen={chosen === one.id} down={down} setHover={setHover} />
                ))}
              </div>
            )}
          />
        </div>
      </CanvasFrame>
    </div>
  );
}

/** A box on a frame, carried by the pointer. */
function Drawn({ thing, chosen, down, setHover }: { thing: Thing; chosen: boolean; down: (event: PointerEvent, id: string) => void; setHover: (set: (was: string | null) => string | null) => void }) {
  return (
    <div
      class="demo-design-thing"
      data-own-press=""
      data-thing={thing.id}
      role="button"
      tabIndex={-1}
      aria-pressed={chosen}
      style={{ left: `${thing.box.x}px`, top: `${thing.box.y}px`, width: `${thing.box.width}px`, height: `${thing.box.height}px`, background: thing.fill, opacity: thing.opacity }}
      onPointerDown={(event) => down(event, thing.id)}
      onPointerEnter={() => setHover(() => thing.id)}
      onPointerLeave={() => setHover((was) => (was === thing.id ? null : was))}
    >
      {thing.name}
    </div>
  );
}

/** Registers the Design, opened from the palette. */
export function addDesign(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.design', name: 'Open view: Design', paletteOnly: true, run: () => app.openView('design') });
  app.views.add({ id: 'design', title: 'Design', glyph: 'grid', home: 'main', body: { kind: 'custom', component: () => <Design app={app} /> } });
}
