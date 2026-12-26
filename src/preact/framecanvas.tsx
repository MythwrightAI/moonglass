// FrameCanvas (decision 0068, moonglass-12): an endless board of frames the app hands in, each drawn as its own HTML, a
// web page and never a picture of one. Zoomed and panned by `navigate` with the keys and gestures every surface has; a
// press chooses a frame (Shift adds), a drag carries what is chosen and a handle resizes it, brought onto the other
// frames' edges and middles with the guides and the room to them shown (`CanvasMarks`); the arrows move it a pixel
// (Shift, ten); Tab leaves, Enter chooses or enters a page; Esc puts a drag back, then lets the choice go. Rulers
// along the top and left say where the view stands, what is chosen marked on them. Only the frames in sight are drawn.
//
// It keeps no frame of its own. What is moved is shown where it was put and told the app (`onChange`), whose answer may
// come later: nothing (kept), or a sentence (refused), when the frames go back to where the app has them and the
// sentence is said under the board; a failure with no words of its own is refused too (`refusalOf`). The root says how
// many changes still wait to stand where the app has them (`data-waiting`), for whatever waits on it. A frame's own
// controls keep their presses.
//
// What a frame's face draws on the GPU is a `FrameLayer` in it, anywhere among its HTML, drawn by the one engine `layers`
// makes for the board (`boardLayers` of src/gpu, handed in so that a board with none carries none of it; decision 0193).
//
//   <FrameCanvas app={app} label="Board" frames={frames} face={(frame) => <Page id={frame.id} />}
//     chosen={chosen} onChoose={setChosen} onChange={(changes) => save(changes)} />

import type { ComponentChildren } from 'preact';
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { keysOf, keysSaid } from '../core/commands.ts';
import { mac } from './palette.tsx';
import type { MoonGlass } from '../core/app.ts';
import type { BoardFrame, FrameChange, Moved, Told } from '../core/frameboard.ts';
import { BOARD, boundsOf, changesOf, chosenBy, frameAt, inSight, movedBy, nearestFrame, nudged, refusalOf, resizedBy, rulerTicks, standing, stillWaiting } from '../core/frameboard.ts';
import type { NavTarget, View2D } from '../core/navigate.ts';
import { actualSize, fitBox, panBy, toContent, zoomAbout } from '../core/navigate.ts';
import type { Box, Handle } from '../core/snapping.ts';
import type { BoardLayers } from '../gpu/boardlayers.ts';
import { navigate } from '../nav/index.ts';
import { typesText } from '../core/keyboard.ts';
import { focusablesIn } from './drawer.tsx';
import { CanvasMarks } from './canvasmarks.tsx';
import { LayersContext } from './framelayer.tsx';

/** What the app answers a change: nothing where it is kept, or a sentence saying why it is not; now or later. */
export type FrameAnswer = string | null | void | Promise<string | null | void>;

export interface FrameCanvasProps {
  app: MoonGlass;
  /** The board, read out. */
  label: string;
  frames: readonly BoardFrame[];
  /** A frame's HTML: the app's own page. */
  face: (frame: BoardFrame) => ComponentChildren;
  chosen: readonly string[];
  onChoose: (ids: string[]) => void;
  /** Frames moved or resized, a change each: kept where the app answers nothing, refused with a sentence. */
  onChange: (changes: FrameChange[]) => FrameAnswer;
  /** Rulers along the top and left; shown where none is said. */
  rulers?: boolean;
  /** Told the origin and scale as they change, how to set the scale and how to show the whole board. */
  onView?: (view: View2D & { whole: () => void; zoomTo: (scale: number) => void }) => void;
  /**
   * Makes what draws the `FrameLayer`s of the faces: `() => boardLayers(app.frames)`. Asked once as the board is put up,
   * and let go of with it.
   */
  layers?: () => BoardLayers;
}

/** Controls in a frame's face that keep their own presses. */
const OWN = 'input, textarea, select, button, a[href], label, summary, [contenteditable="true"], [data-own-press]';
const RULER = 20;

type Held =
  | { kind: 'move'; ids: string[]; id: string; shift: boolean; moved: number; dx: number; dy: number }
  | { kind: 'resize'; id: string; side: Handle; dx: number; dy: number }
  | { kind: 'ground'; shift: boolean; moved: number };

/**
 * An endless board of frames, each the app's own HTML, zoomed and panned, chosen, carried and resized with snapping.
 * @panel
 * @also artboards, storyboard, endless board, frames on a board, design board, pages laid side by side, moodboard
 * @not a map of things inside things opened in place (that is `FrameMap`); a slate of shapes drawn by hand (that is `SketchCanvas`); a graph of nodes and links (that is `GraphView`).
 */
export function FrameCanvas(props: FrameCanvasProps) {
  const { frames, chosen, face, label } = props;
  const rulers = props.rulers ?? true;
  const description = useId();
  const end = useRef<HTMLSpanElement>(null);
  const [words, setWords] = useState('');
  const [bindings, setBindings] = useState(() => props.app.bindings());
  useLayoutEffect(() => props.app.keymaps.listen(() => setBindings(props.app.bindings())), [props.app]);
  const key = (action: string) => keysOf(bindings, 'board.' + action, mac).join(' or ') || 'unbound';
  const help = `${key('next')} and ${key('previous')} choose the next and previous pages, ${key('enter')} chooses the nearest or enters the choice, ${key('back')} returns, ${key('clear')} clears the choice and ${key('leave')} or ${keysSaid('shift+tab', mac)} leaves the board.`;
  const surface = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View2D>({ x: -40, y: -40, scale: 1 });
  const [room, setRoom] = useState({ width: 0, height: 0 });
  const [moving, setMoving] = useState<Moved | null>(null);
  const [told, setTold] = useState<ReadonlyMap<string, Told>>(new Map());
  const [refused, setRefused] = useState('');
  const [hover, setHover] = useState<string | null>(null);
  const layers = useMemo(() => props.layers?.() ?? null, []);
  useEffect(() => () => layers?.dispose(), []);
  const latest = useRef({ props, view, moving, told });
  latest.current = { props, view, moving, told };

  // Where the frames are seen now: carried, else told and not yet standing there, else as the app has them.
  const shown = standing(frames, told).map((one) => ({ ...one, box: moving?.boxes.get(one.id) ?? one.box }));
  /** The same with nothing carried, as of now: what a press, a drag or a key goes on from. */
  const standingNow = () => standing(latest.current.props.frames, latest.current.told);

  useLayoutEffect(() => {
    const element = surface.current;
    if (!element) return;
    const sized = () => setRoom({ width: element.clientWidth, height: element.clientHeight });
    sized();
    const watch = new ResizeObserver(sized);
    watch.observe(element);
    return () => watch.disconnect();
  }, []);

  // What was told and answered goes once the app's frames come back, standing where the app put them.
  useLayoutEffect(() => {
    if (!told.size) return;
    const next = new Map([...told].filter(([id, one]) => stillWaiting(id, one, frames)));
    if (next.size !== told.size) setTold(next);
  }, [frames]);

  const whole = () => {
    const bounds = boundsOf(latest.current.props.frames.map((one) => one.box));
    const { clientWidth: width = 0, clientHeight: height = 0 } = surface.current ?? {};
    if (bounds && width && height) setView(fitBox(bounds, width, height, 40, { min: BOARD.min, max: 1 }));
  };
  useLayoutEffect(() => props.onView?.({
    ...view, whole,
    zoomTo: (scale) => setView((was) => ({ ...was, scale: Math.max(BOARD.min, Math.min(BOARD.max, scale)) })),
  }), [view]);

  /** Tells the app where frames are to stand, shows them there meanwhile, and hears its answer. */
  const tell = (boxes: ReadonlyMap<string, Box>) => {
    const as = latest.current.props.frames;
    const changes = changesOf(standingNow(), boxes);
    if (!changes.length) return;
    setRefused('');
    setTold((was) => new Map([...was, ...changes.map((one) => [one.id, { box: one.box, answered: false, frames: as }] as const)]));
    // The answer, or the failure, read as kept or refused (`refusalOf`).
    const heard = (answer: unknown, failed = false) => {
      const sentence = refusalOf(answer, failed);
      setTold((was) => {
        const next = new Map(was);
        for (const one of changes) {
          const now = next.get(one.id);
          if (!now || now.box !== one.box) continue;
          const kept = { ...now, answered: true };
          if (!sentence && stillWaiting(one.id, kept, latest.current.props.frames)) next.set(one.id, kept);
          else next.delete(one.id);
        }
        return next;
      });
      if (sentence) setRefused(sentence);
    };
    let answer: FrameAnswer;
    try {
      answer = latest.current.props.onChange(changes);
    } catch (error) {
      return heard(error, true);
    }
    Promise.resolve(answer).then(
      (said) => heard(said),
      (why) => heard(why, true),
    );
  };

  /** Brings a frame into the room, moving the view as little as there is to move. */
  const bring = (id: string) => {
    const frame = standingNow().find((one) => one.id === id);
    const element = surface.current;
    if (!frame || !element) return;
    setView((was) => {
      const { clientWidth: width, clientHeight: height } = element;
      const box = { x: (frame.box.x - was.x) * was.scale, y: (frame.box.y - was.y) * was.scale, w: frame.box.width * was.scale, h: frame.box.height * was.scale };
      if (box.w > width || box.h > height) return fitBox(frame.box, width, height, 40, { min: BOARD.min, max: was.scale });
      const dx = box.x < 0 ? box.x - 24 : box.x + box.w > width ? box.x + box.w - width + 24 : 0;
      const dy = box.y < 0 ? box.y - 24 : box.y + box.h > height ? box.y + box.h - height + 24 : 0;
      return dx || dy ? { ...was, x: was.x + dx / was.scale, y: was.y + dy / was.scale } : was;
    });
  };

  const [entering, setEntering] = useState<string | null>(null);
  // Bring may mount a distant page. Give it focus once its controls are in the document.
  useLayoutEffect(() => {
    const stage = surface.current;
    if (!entering || !stage) return;
    const page = [...stage.querySelectorAll<HTMLElement>('[data-frame]')].find((one) => one.dataset.frame === entering);
    if (page && document.activeElement === stage) (focusablesIn(page).find((one) => one.tabIndex >= 0) ?? page).focus({ preventScroll: true });
    setEntering(null);
  }, [entering]);

  useLayoutEffect(() => {
    const element = surface.current;
    if (!element) return;
    let held: Held | null = null;
    const shift = { now: false };
    const shifted = (event: PointerEvent | KeyboardEvent) => (shift.now = event.shiftKey);
    window.addEventListener('pointerdown', shifted, true);
    window.addEventListener('pointermove', shifted, true);
    const sizes = () => ({ width: element.clientWidth, height: element.clientHeight });
    const now = () => latest.current;
    const carriedOf = (h: Held): Moved | null => {
      const { view: v } = now();
      if (h.kind === 'move') return movedBy(standingNow(), h.ids, h.dx, h.dy, v.scale);
      if (h.kind === 'resize') return resizedBy(standingNow(), h.id, h.side, h.dx, h.dy, v.scale);
      return null;
    };
    const target: NavTarget = {
      zoomBy: (factor, at) => setView((was) => zoomAbout(was, factor, at ?? { x: sizes().width / 2, y: sizes().height / 2 }, { min: BOARD.min, max: BOARD.max })),
      panBy: (dx, dy) => setView((was) => panBy(was, dx, dy)),
      fit: whole,
      boardKey: (action) => {
        const { props: p, view: v } = now();
        const choose = (id: string) => {
          const index = p.frames.findIndex((frame) => frame.id === id);
          if (index < 0) return;
          bring(id);
          p.onChoose([id]);
          setRefused('');
          setWords(`${p.frames[index]!.name}, ${index + 1} of ${p.frames.length}`);
        };
        if (held) return false;
        if (action === 'back') {
          element.focus({ preventScroll: true });
        } else if (action === 'clear') {
          if (!p.chosen.length) return false;
          p.onChoose([]);
          setWords('Nothing chosen');
        } else if (action === 'leave') {
          end.current?.focus({ preventScroll: true });
        } else if (action === 'next' || action === 'previous') {
          const count = p.frames.length;
          if (!count) return false;
          const index = p.frames.findIndex((frame) => frame.id === p.chosen.at(-1));
          const next = action === 'next' ? index + 1 : (index < 0 ? count : index) - 1;
          choose(p.frames[(next + count) % count]!.id);
        } else {
          const { width, height } = sizes();
          const selected = p.chosen.at(-1);
          const id = selected ?? nearestFrame(standingNow(), toContent(v, width / 2, height / 2))?.id;
          if (!id) return false;
          if (selected) {
            bring(id);
            setEntering(id);
          } else choose(id);
        }
        return true;
      },
      actualSize: () => setView((was) => actualSize(was, sizes().width, sizes().height)),
      frameSelection: () => {
        const { props: p } = now();
        const bounds = boundsOf(standingNow().filter((one) => p.chosen.includes(one.id)).map((one) => one.box));
        const { width, height } = sizes();
        if (bounds && width && height) setView((was) => fitBox(bounds, width, height, 40, { min: BOARD.min, max: Math.max(1, was.scale) }));
      },
      nudge: (dx, dy) => {
        const { props: p } = now();
        const boxes = nudged(standingNow(), p.chosen, dx, dy);
        if (!boxes.size) return false;
        tell(boxes);
        return true;
      },
      dragStart: (at) => {
        const box = element.getBoundingClientRect();
        const under = document.elementFromPoint(box.left + at.x, box.top + at.y);
        const handle = under?.closest<HTMLElement>('[data-handle]');
        const marked = handle?.closest<HTMLElement>('[data-marked]')?.dataset.marked;
        if (handle && marked) {
          held = { kind: 'resize', id: marked, side: handle.dataset.handle as Handle, dx: 0, dy: 0 };
          return true;
        }
        const { props: p, view: v } = now();
        const point = toContent(v, at.x, at.y);
        const named = under?.closest<HTMLElement>('.mg-framecanvas-name')?.dataset.name;
        const frame = named ? (p.frames.find((one) => one.id === named) ?? null) : frameAt(standingNow(), point.x, point.y);
        if (!frame) {
          held = { kind: 'ground', shift: shift.now, moved: 0 };
          return true;
        }
        const ids = chosenBy(p.chosen, frame.id, shift.now);
        held = { kind: 'move', ids, id: frame.id, shift: shift.now, moved: 0, dx: 0, dy: 0 };
        return true;
      },
      dragMove: (dx, dy) => {
        if (!held) return;
        const scale = now().view.scale;
        if (held.kind === 'ground') {
          held.moved += Math.abs(dx) + Math.abs(dy);
          return setView((was) => panBy(was, dx, dy));
        }
        held.dx += dx / scale;
        held.dy += dy / scale;
        if (held.kind === 'move') {
          held.moved += Math.abs(dx) + Math.abs(dy);
          if (held.moved <= BOARD.still) return;
          // Shift pressed on one chosen takes it away; carrying it takes it back.
          if (held.shift && !held.ids.includes(held.id)) held.ids = [...held.ids, held.id];
          if (held.ids.join() !== now().props.chosen.join()) now().props.onChoose(held.ids);
        }
        setMoving(carriedOf(held));
      },
      dragEnd: () => {
        const done = held;
        held = null;
        if (!done) return;
        if (done.kind === 'ground') {
          if (done.moved <= BOARD.still) now().props.onChoose(chosenBy(now().props.chosen, null, done.shift));
          return;
        }
        if (done.kind === 'move' && done.moved <= BOARD.still) {
          setMoving(null);
          return now().props.onChoose(done.ids);
        }
        const carried = carriedOf(done);
        setMoving(null);
        if (carried) tell(carried.boxes);
      },
      dragCancel: () => {
        held = null;
        setMoving(null);
      },
    };
    const away = navigate(props.app, element, target, { wheel: 'pan' });
    return () => {
      away();
      window.removeEventListener('pointerdown', shifted, true);
      window.removeEventListener('pointermove', shifted, true);
    };
  }, [props.app]);

  const sight = inSight(shown, view, room.width, room.height);
  // After the faces' layers have been put: a layer's effects run before its board's.
  useLayoutEffect(() => layers?.look({ frames: sight, view, ...room, ratio: window.devicePixelRatio || 1 }));
  const picked = shown.filter((one) => chosen.includes(one.id));
  const one = picked.length === 1 ? picked[0]! : null;
  const pointed = hover && !moving && !chosen.includes(hover) ? shown.find((each) => each.id === hover) : undefined;
  const span = boundsOf(picked.map((each) => each.box));

  return (
    <div class={`mg-framecanvas ${rulers ? 'has-rulers' : ''}`} data-waiting={told.size} style={{ '--mg-zoom': String(view.scale), '--mg-ruler': `${RULER}px` }}>
      {rulers && <span class="mg-framecanvas-corner" aria-hidden="true" />}
      {rulers && <Ruler axis="x" origin={view.x} scale={view.scale} length={room.width} span={span && { from: span.x, to: span.x + span.width }} />}
      {rulers && <Ruler axis="y" origin={view.y} scale={view.scale} length={room.height} span={span && { from: span.y, to: span.y + span.height }} />}
      <div
        ref={surface}
        class="mg-framecanvas-stage"
        tabIndex={0}
        role="group"
        aria-label={label}
        aria-describedby={description}
        data-frame-board=""
        onKeyDown={(event) => {
          // Pointing at another surface since focus arrived must not send the board's keys there.
          props.app.navigation.enter(event.currentTarget);
          // Start native Tab after the pages, before a dialog checks its last stop.
          if (event.target === event.currentTarget && event.key === 'Tab' && !event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey && !event.defaultPrevented) {
            props.app.run('board.leave');
          }
          // Text fields normally keep every unmodified key, including Esc.
          if (event.key !== 'Escape' || !typesText(event.target as Element) || event.defaultPrevented || event.isComposing) return;
          if (!event.shiftKey && !event.ctrlKey && !event.altKey && !event.metaKey && props.app.press('escape', event.target as Element)) event.preventDefault();
        }}
        onPointerLeave={() => setHover(null)}
      >
        <div class="mg-framecanvas-world" style={{ transform: `translate(${-view.x * view.scale}px, ${-view.y * view.scale}px) scale(${view.scale})` }}>
          {sight.map((frame) => (
            <div
              key={frame.id}
              class={`mg-framecanvas-frame ${chosen.includes(frame.id) ? 'is-chosen' : ''} ${frame.locked ? 'is-locked' : ''}`}
              data-frame={frame.id}
              role="group"
              tabIndex={-1}
              aria-label={frame.name}
              aria-current={chosen.includes(frame.id) ? 'true' : undefined}
              style={{ left: `${frame.box.x}px`, top: `${frame.box.y}px`, width: `${frame.box.width}px`, height: `${frame.box.height}px` }}
              onPointerEnter={() => setHover(frame.id)}
              onPointerLeave={() => setHover((was) => (was === frame.id ? null : was))}
            >
              <span class="mg-framecanvas-name" data-name={frame.id} aria-hidden="true">
                {frame.name}
              </span>
              <div class="mg-framecanvas-face" onPointerDown={(event) => (event.target as Element).closest(OWN) && event.stopPropagation()}>
                <LayersContext.Provider value={layers && { frame: frame.id, layers }}>{face(frame)}</LayersContext.Provider>
              </div>
            </div>
          ))}
          <CanvasMarks
            zoom={view.scale}
            hover={pointed ? { box: pointed.box } : null}
            selected={picked.map((each) => ({ id: each.id, box: each.box }))}
            handles={!!one && !one.locked}
            guides={moving?.guides ?? []}
            gaps={moving?.gaps ?? []}
          />
        </div>
      </div>
      <span id={description} hidden>{help}</span>
      <span
        class="mg-framecanvas-end"
        ref={end}
        tabIndex={0}
        onFocus={(event) => {
          // Backwards from outside, skip every field and land on the board.
          if (event.relatedTarget !== surface.current) surface.current?.focus({ preventScroll: true });
        }}
      />
      <p class="mg-framecanvas-said" role="status" aria-live="polite">
        <span class={refused ? 'is-refused' : 'is-quiet'}>{refused || words}</span>
      </p>
    </div>
  );
}

/** A ruler along one side: round numbers of the board where the view stands, what is chosen marked along it. */
function Ruler({ axis, origin, scale, length, span }: { axis: 'x' | 'y'; origin: number; scale: number; length: number; span: { from: number; to: number } | null }) {
  const ticks = rulerTicks(origin, scale, length);
  const along = (at: number) => (axis === 'x' ? { left: `${at}px` } : { top: `${at}px` });
  return (
    <div class={`mg-framecanvas-ruler is-${axis}`} aria-hidden="true">
      {span && <span class="mg-framecanvas-span" style={axis === 'x' ? { left: `${(span.from - origin) * scale}px`, width: `${(span.to - span.from) * scale}px` } : { top: `${(span.from - origin) * scale}px`, height: `${(span.to - span.from) * scale}px` }} />}
      {ticks.map((tick) => (
        <span key={tick.value} class={`mg-framecanvas-tick ${tick.major ? 'is-major' : ''}`} style={along(tick.at)}>
          {tick.major && <span class="mg-framecanvas-number">{tick.value}</span>}
        </span>
      ))}
    </div>
  );
}
