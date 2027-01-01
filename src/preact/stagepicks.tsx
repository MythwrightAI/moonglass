// StagePicks (decision 0237, moonglass-448): laid over a stage the app draws (a canvas, an SVG, a `SceneView`), so that
// the things on it can be picked, carried and pulled larger (or sized by Ctrl or ⌘ and an arrow), also while it plays. It
// draws nothing of the stage, only the outline, the handles and the guides (`CanvasMarks`), and keeps nothing of it:
// `things()` says what is there now, and is asked on a press, as the pointer moves, in the frames of a drag and for a few
// frames after it is drawn anew, never at rest. The stage is its child and inert under it: one stop of Tab, and one that
// hears the pointer.
//
// What is moved is told the app (`onShow` as it goes, `onChange` once let go) and held until the app answers. A press on
// the ground, and every key and gesture the part has no use for, go on to what is round it (a `ZoomArea`).
//
//   <StagePicks app={app} label="Plan" field={{ width: 800, height: 500 }} things={() => things} chosen={chosen}
//     onChoose={setChosen} onShow={setShown} onChange={(changes, what) => keep(changes, what)}>
//     <svg viewBox="0 0 800 500">…</svg>
//   </StagePicks>

import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../core/app.ts';
import type { FrameChange } from '../core/frameboard.ts';
import { changesOf, chosenBy, nudged, refusalOf } from '../core/frameboard.ts';
import type { Box, Guide, Handle } from '../core/snapping.ts';
import type { Point, Size, StageThing } from '../core/stagepicks.ts';
import { carried, fittedIn, grown, handleAt, pulled, STAGE, thingAt, turned } from '../core/stagepicks.ts';
import { CanvasMarks } from './canvasmarks.tsx';
import type { FrameAnswer } from './framecanvas.tsx';
import { useKeptEsc } from './savedtext.ts';

export interface StagePicksProps {
  app: MoonGlass;
  /** The stage, read out. */
  label: string;
  /** The stage's own width and height, in the units of its things: it stands whole and in the middle, as a scene's do. */
  field: Size;
  /** What is there now, from back to front. Asked whenever somebody wants to know, never at rest. */
  things: () => readonly StageThing[];
  /** The stage as the app draws it, filling the room. */
  children?: ComponentChildren;
  chosen: readonly string[];
  onChoose: (ids: string[]) => void;
  /**
   * All that is to be drawn elsewhere than the app holds it, at most once a frame: what is in the hand, and what was let
   * go and not answered yet. Null as soon as nothing is.
   */
  onShow?: (changes: FrameChange[] | null) => void;
  /**
   * What was moved or resized, once as it is let go, and what was done (`Move`, `Resize`, `Nudge`): kept where the app
   * answers nothing, refused with a sentence, at once or later. With none, things can only be chosen.
   */
  onChange?: (changes: FrameChange[], what: string) => FrameAnswer;
  /** The stage plays: the outline of what is chosen or pointed at goes along with it. */
  plays?: boolean;
  /** What may be dropped on it (a type of `DataTransfer`), and told as it is, where, and onto which thing. */
  accepts?: string;
  onDropped?: (data: string, point: Point, id: string | null) => void;
  /** The smallest part of a unit of the field a move goes by (1): an arrow is one step, ten with Shift. */
  step?: number;
}

/** A thing in the hand: how it stood as it was taken, and how far the pointer is from where it took it, in the field. */
interface Held {
  pointer: number;
  id: string;
  ids: string[];
  side: Handle | null;
  base: ReadonlyMap<string, StageThing>;
  from: Point;
  dx: number;
  dy: number;
  dragging: boolean;
  /** Shift on one already chosen: taken away if it is let go where it was. */
  leaving: boolean;
  /** Where it is, worked out in the last frame. */
  boxes: ReadonlyMap<string, Box>;
  guides: readonly Guide[];
}

interface Marks {
  zoom: number;
  hover: { box: Box; name: string; angle?: number } | null;
  selected: { id: string; box: Box; name: string; angle?: number }[];
  handles: boolean;
  guides: Guide[];
}

const NO_MARKS: Marks = { zoom: 1, hover: null, selected: [], handles: false, guides: [] };
/** How far a press may move on the screen and still be a press. */
const STILL = 3;
/** How many frames in a row nothing has to move before the asking stops. */
const SETTLED = 4;
const ARROWS: Record<string, readonly [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

const clean = (value: number) => +value.toPrecision(12);
const cleanBox = ({ x, y, width, height }: Box): Box => ({ x: clean(x), y: clean(y), width: clean(width), height: clean(height) });
const sameAs = (a: StageThing, b: StageThing) =>
  a.box.x === b.box.x && a.box.y === b.box.y && a.box.width === b.box.width && a.box.height === b.box.height && (a.angle ?? 0) === (b.angle ?? 0);

/**
 * Things on a stage the app draws, picked, carried and made larger or smaller by the pointer, a finger and the keys,
 * also while the stage plays.
 * @panel
 * @also select and move shapes on a canvas, drag and resize on a stage, handles over a drawing, pick objects in an animation, hit testing
 * @not a stage of its own (that is `SceneView`, which can lie under it); a slate of shapes drawn by hand (that is `SketchCanvas`); a board of pages (that is `FrameCanvas`).
 */
export function StagePicks(props: StagePicksProps) {
  const root = useRef<HTMLDivElement>(null);
  const [marks, setMarks] = useState<Marks>(NO_MARKS);
  const [words, setWords] = useState('');
  const [refused, setRefused] = useState('');
  const latest = useRef(props);
  latest.current = props;
  const held = useRef<Held | null>(null);
  /** Let go and told the app, not answered yet. */
  const told = useRef(new Map<string, { box: Box; token: object }>());
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const shownAs = useRef('');
  const asking = useRef({ wanted: true, still: 0, seen: '', marks: '' });

  /** The things where they are seen: one told and not yet answered at the place told. */
  const standing = (): StageThing[] =>
    latest.current.things().map((one) => {
      const waits = told.current.get(one.id);
      return waits ? { ...one, box: waits.box } : one;
    });

  const wake = () => {
    asking.current.wanted = true;
    asking.current.still = 0;
    latest.current.app.frames.invalidate();
  };

  /** How the field stands in the part's own pixels, and those on the screen. */
  const measured = () => {
    const element = root.current;
    if (!element) return null;
    const fit = fittedIn(latest.current.field, { width: element.offsetWidth, height: element.offsetHeight });
    if (!fit) return null;
    const rect = element.getBoundingClientRect();
    const scaled = rect.width / element.offsetWidth || 1;
    return { fit, scaled, zoom: fit.scale * scaled, rect };
  };

  const pointAt = (event: { clientX: number; clientY: number }): Point | null => {
    const now = measured();
    if (!now) return null;
    const { fit, scaled, rect } = now;
    return { x: ((event.clientX - rect.left) / scaled - fit.x) / fit.scale, y: ((event.clientY - rect.top) / scaled - fit.y) / fit.scale };
  };

  const publish = () => {
    const out = new Map([...told.current].map(([id, one]) => [id, one.box]));
    if (held.current?.dragging) for (const [id, box] of held.current.boxes) out.set(id, box);
    const changes = out.size ? [...out].map(([id, box]) => ({ id, box })) : null;
    const key = changes ? JSON.stringify(changes) : '';
    if (key === shownAs.current) return;
    shownAs.current = key;
    latest.current.onShow?.(changes);
  };

  const drop = () => {
    const now = held.current;
    if (!now) return;
    held.current = null;
    if (root.current?.hasPointerCapture(now.pointer)) root.current.releasePointerCapture(now.pointer);
    publish();
    wake();
  };

  /** Where what is held has got to; nothing where one of them has gone from the stage. */
  const work = (now: Held, things: readonly StageThing[]): boolean => {
    const there = new Set(things.map((one) => one.id));
    if (!now.ids.every((id) => there.has(id))) return false;
    if (!now.dragging) return true;
    const zoom = measured()?.zoom ?? 1;
    // Only what stands where it stood as this was taken pulls at it.
    const others = things.filter((one) => {
      const was = now.base.get(one.id);
      return !now.ids.includes(one.id) && was && sameAs(was, one);
    });
    const list = [...others, ...now.ids.map((id) => now.base.get(id)!)];
    const step = latest.current.step ?? 1;
    const moved = now.side ? pulled(list, now.id, now.side, now.dx, now.dy, zoom, step) : carried(list, now.ids, now.dx, now.dy, zoom, step);
    now.boxes = moved.boxes;
    now.guides = moved.guides;
    return true;
  };

  /** Works out what is drawn over the stage, from where the things are now. */
  const look = (things: readonly StageThing[]) => {
    const now = measured();
    let next = NO_MARKS;
    if (now) {
      const { fit, scaled, zoom } = now;
      const own = (box: Box): Box => ({ x: fit.x + box.x * fit.scale, y: fit.y + box.y * fit.scale, width: box.width * fit.scale, height: box.height * fit.scale });
      const inHand = held.current;
      const chosen = inHand ? inHand.ids : latest.current.chosen;
      const picked = things.filter((one) => chosen.includes(one.id)).map((one) => ({ ...one, box: inHand?.boxes.get(one.id) ?? one.box }));
      const over = !inHand && pointer.current ? pointAt({ clientX: pointer.current.x, clientY: pointer.current.y }) : null;
      const pointed = over ? thingAt(things, over) : null;
      const one = picked.length === 1 ? picked[0]! : null;
      next = {
        zoom: scaled,
        hover: pointed && !chosen.includes(pointed.id) ? { box: own(pointed.box), name: pointed.name, angle: pointed.angle } : null,
        selected: picked.map((each) => ({ id: each.id, box: own(each.box), name: each.name, angle: each.angle })),
        handles: !!one && !one.locked && !!latest.current.onChange && zoom > 0,
        guides: (inHand?.dragging ? inHand.guides : []).map((guide) => {
          const across = guide.axis === 'x' ? fit.x : fit.y;
          const along = guide.axis === 'x' ? fit.y : fit.x;
          return { axis: guide.axis, at: across + guide.at * fit.scale, from: along + guide.from * fit.scale, to: along + guide.to * fit.scale };
        }),
      };
    }
    const key = JSON.stringify(next);
    if (key === asking.current.marks) return;
    asking.current.marks = key;
    setMarks(next);
  };

  /** One frame: asks what is there, where somebody wants to know. */
  const frame = () => {
    const state = asking.current;
    const follows = () => !!latest.current.plays && (latest.current.chosen.length > 0 || state.marks.includes('"hover":{'));
    if (!state.wanted && !follows()) return;
    const things = standing();
    const inHand = held.current;
    if (inHand && !work(inHand, things)) drop();
    // What is gone is no longer waited for.
    for (const id of told.current.keys()) if (!things.some((one) => one.id === id)) told.current.delete(id);
    publish();
    look(things);
    const seen = JSON.stringify(things.map((one) => [one.id, one.box, one.angle]));
    state.still = seen === state.seen ? state.still + 1 : 0;
    state.seen = seen;
    state.wanted = state.still < SETTLED;
    if (state.wanted || follows()) latest.current.app.frames.invalidate();
  };
  const onFrame = useRef(frame);
  onFrame.current = frame;

  useLayoutEffect(() => props.app.frames.onFrame(() => onFrame.current()), [props.app]);
  // Drawn anew by the app (never by what is drawn here): the stage may glide to its new picture.
  useLayoutEffect(wake, [props]);

  useKeptEsc(root, () => !!held.current || latest.current.chosen.length > 0);

  /** Tells the app where things are to stand, holds them there until it has answered, and hears the answer. */
  const tell = (changes: FrameChange[], what: string) => {
    const token = {};
    setRefused('');
    for (const one of changes) told.current.set(one.id, { box: one.box, token });
    publish();
    wake();
    const heard = (answer: unknown, failed = false) => {
      for (const one of changes) if (told.current.get(one.id)?.token === token) told.current.delete(one.id);
      const sentence = refusalOf(answer, failed);
      if (sentence) setRefused(sentence);
      publish();
      wake();
    };
    let answer: FrameAnswer;
    try {
      answer = latest.current.onChange!(changes, what);
    } catch (error) {
      return heard(error, true);
    }
    Promise.resolve(answer).then(
      (said) => heard(said),
      (why) => heard(why, true),
    );
  };

  const choose = (ids: string[]) => {
    if (ids.join('\n') !== latest.current.chosen.join('\n')) latest.current.onChoose(ids);
    wake();
  };

  useLayoutEffect(() => {
    const element = root.current;
    if (!element) return;
    let ground: { pointer: number; x: number; y: number; adding: boolean } | null = null;
    let space = false;
    // The fingers and buttons down anywhere: a second is a gesture of what is round the stage.
    const down = new Set<number>();
    const pressed = (event: PointerEvent) => {
      if (event.isPrimary) down.clear();
      down.add(event.pointerId);
      if (down.size > 1) drop();
    };

    const press = (event: PointerEvent) => {
      if (event.button !== 0 || space || down.size > 1 || held.current) return;
      const things = standing();
      const point = pointAt(event);
      const now = measured();
      if (!point || !now) return;
      element.focus({ preventScroll: true });
      const { chosen, onChange } = latest.current;
      const finger = event.pointerType === 'touch';
      const picked = things.filter((one) => chosen.includes(one.id));
      const alone = picked.length === 1 ? picked[0]! : null;
      const side = onChange && alone && !alone.locked && !turned(alone.angle) && !event.shiftKey ? handleAt(alone.box, point, (finger ? STAGE.finger : STAGE.pointer) / now.zoom, STAGE.small / now.zoom) : null;
      const thing = side ? alone : thingAt(things, point, finger ? STAGE.finger / now.zoom : 0);
      if (!thing) {
        ground = { pointer: event.pointerId, x: event.clientX, y: event.clientY, adding: event.shiftKey };
        return;
      }
      // The press is taken: what is round the stage neither pans nor takes the keyboard.
      event.preventDefault();
      event.stopPropagation();
      element.setPointerCapture(event.pointerId);
      const there = picked.map((one) => one.id);
      const leaving = !side && event.shiftKey && there.includes(thing.id);
      const ids = side ? [thing.id] : leaving ? there : chosenBy(there, thing.id, event.shiftKey);
      held.current = { pointer: event.pointerId, id: thing.id, ids, side, base: new Map(things.map((one) => [one.id, one])), from: { x: event.clientX, y: event.clientY }, dx: 0, dy: 0, dragging: false, leaving, boxes: new Map(), guides: [] };
      setRefused('');
      choose(ids);
    };

    const follow = (event: PointerEvent) => {
      const now = held.current;
      if (!now || now.pointer !== event.pointerId || !latest.current.onChange) return;
      const across = event.clientX - now.from.x;
      const downwards = event.clientY - now.from.y;
      now.dragging ||= Math.hypot(across, downwards) > STILL;
      if (!now.dragging) return;
      const zoom = measured()?.zoom ?? 1;
      now.dx = across / zoom;
      now.dy = downwards / zoom;
      wake();
    };

    const release = (event: PointerEvent) => {
      down.delete(event.pointerId);
      if (ground?.pointer === event.pointerId) {
        const { x, y, adding } = ground;
        ground = null;
        if (event.type === 'pointerup' && Math.hypot(event.clientX - x, event.clientY - y) <= STILL) choose(chosenBy(latest.current.chosen, null, adding));
        return;
      }
      const now = held.current;
      if (!now || now.pointer !== event.pointerId) return;
      if (event.type === 'pointercancel') return drop();
      follow(event);
      const things = standing();
      if (!work(now, things)) return drop();
      held.current = null;
      // On a stage that plays, let go where it was taken is a move too: it would stand elsewhere by now.
      const changes = !now.dragging ? [] : latest.current.plays ? [...now.boxes].map(([id, box]) => ({ id, box })) : changesOf([...now.base.values()], now.boxes);
      if (changes.length) return tell(changes, now.side ? 'Resize' : 'Move');
      if (now.leaving && !now.dragging) choose(chosenBy(now.ids, now.id, true));
      publish();
      wake();
    };

    const move = (event: PointerEvent) => {
      if (event.pointerType === 'touch' || held.current) return;
      pointer.current = { x: event.clientX, y: event.clientY };
      wake();
    };
    const left = () => {
      pointer.current = null;
      wake();
    };
    const key = (event: KeyboardEvent) => {
      if (event.key === ' ') space = event.type === 'keydown';
      // Esc calls a drag off wherever the keyboard is, before anything else hears it.
      if (event.type === 'keydown' && event.key === 'Escape' && held.current?.dragging) {
        event.preventDefault();
        event.stopPropagation();
        drop();
      }
    };
    const away = () => (space = false);
    // A finger on a thing or a handle carries it; one that began on the ground scrolls the page, as ever.
    const touched = (event: TouchEvent) => {
      if (held.current && event.cancelable) event.preventDefault();
    };

    window.addEventListener('pointerdown', pressed, true);
    element.addEventListener('pointerdown', press);
    window.addEventListener('pointermove', follow, true);
    window.addEventListener('pointerup', release, true);
    window.addEventListener('pointercancel', release, true);
    element.addEventListener('pointermove', move);
    element.addEventListener('pointerleave', left);
    window.addEventListener('keydown', key, true);
    window.addEventListener('keyup', key, true);
    window.addEventListener('blur', away);
    element.addEventListener('touchstart', touched, { passive: false });
    element.addEventListener('touchmove', touched, { passive: false });
    // Sized by the room, and scaled or hidden by what is round it.
    const sized = new ResizeObserver(wake);
    sized.observe(element);
    const restyled = new MutationObserver(wake);
    for (let above = element.parentElement; above; above = above.parentElement) restyled.observe(above, { attributes: true, attributeFilter: ['style', 'class', 'hidden', 'data-tier'] });
    return () => {
      window.removeEventListener('pointerdown', pressed, true);
      element.removeEventListener('pointerdown', press);
      window.removeEventListener('pointermove', follow, true);
      window.removeEventListener('pointerup', release, true);
      window.removeEventListener('pointercancel', release, true);
      element.removeEventListener('pointermove', move);
      element.removeEventListener('pointerleave', left);
      window.removeEventListener('keydown', key, true);
      window.removeEventListener('keyup', key, true);
      window.removeEventListener('blur', away);
      element.removeEventListener('touchstart', touched);
      element.removeEventListener('touchmove', touched);
      sized.disconnect();
      restyled.disconnect();
      if (shownAs.current) latest.current.onShow?.(null);
    };
  }, [props.app]);

  const keys = (event: KeyboardEvent) => {
    if (event.target !== event.currentTarget || event.defaultPrevented) return;
    // Ctrl or ⌘ with an arrow sizes what is chosen; every other key with Ctrl, Alt or ⌘ is for what is round the stage.
    const sizing = (event.ctrlKey || event.metaKey) && !event.altKey && !!ARROWS[event.key];
    if (!sizing && (event.ctrlKey || event.altKey || event.metaKey)) return;
    const things = standing();
    const picked = things.filter((one) => props.chosen.includes(one.id));
    const take = () => {
      event.preventDefault();
      event.stopPropagation();
    };
    const step = props.step ?? 1;
    // Said in whole steps: in a scene a place may have a dozen decimals.
    const whole = (value: number) => clean(Math.round(value / step) * step);
    if (sizing) {
      const one = picked.length === 1 ? picked[0]! : null;
      if (!one || !props.onChange) return;
      take();
      if (held.current) return;
      const by = (event.shiftKey ? 10 : 1) * step;
      const [x, y] = ARROWS[event.key]!;
      const changes = changesOf(things, grown(things, one.id, x * by, y * by, step));
      if (!changes.length) {
        setRefused('');
        return setWords(`${one.name}: ${one.locked ? 'locked' : turned(one.angle) ? 'turned, its size stays' : 'as small as it gets'}`);
      }
      const { width, height } = changes[0]!.box;
      setWords(`${one.name}, ${whole(width)} by ${whole(height)}`);
      tell(changes, 'Resize');
    } else if (event.key === 'PageDown' || event.key === 'PageUp') {
      if (!things.length) return;
      take();
      const at = things.findIndex((one) => one.id === picked.at(-1)?.id);
      const next = ((event.key === 'PageDown' ? at + 1 : (at < 0 ? 0 : at) - 1) + things.length) % things.length;
      setRefused('');
      choose([things[next]!.id]);
      setWords(`${things[next]!.name}, ${next + 1} of ${things.length}`);
    } else if (event.key === 'Escape') {
      if (!picked.length) return;
      take();
      choose([]);
      setRefused('');
      setWords('Nothing chosen');
    } else if (ARROWS[event.key]) {
      if (!picked.length || !props.onChange) return;
      take();
      const by = (event.shiftKey ? 10 : 1) * step;
      const [x, y] = ARROWS[event.key]!;
      const boxes = nudged(things, picked.map((one) => one.id), x * by, y * by);
      for (const [id, box] of boxes) boxes.set(id, cleanBox(box));
      const changes = changesOf(things, boxes);
      if (!changes.length) return setWords(`${picked.map((one) => one.name).join(', ')}: locked`);
      const moved = changes.at(-1)!;
      setWords(`${picked.find((one) => one.id === moved.id)!.name}, ${whole(moved.box.x)} by ${whole(moved.box.y)}`);
      tell(changes, 'Nudge');
    }
  };

  return (
    <div
      ref={root}
      class="mg-stagepicks"
      tabIndex={0}
      role="application"
      aria-label={props.label}
      onKeyDown={keys}
      onDragOver={(event) => {
        if (props.accepts && event.dataTransfer?.types.includes(props.accepts)) event.preventDefault();
      }}
      onDrop={(event) => {
        const data = props.accepts && event.dataTransfer?.getData(props.accepts);
        const point = pointAt(event);
        if (!data || !point || !props.onDropped) return;
        event.preventDefault();
        props.onDropped(data, point, thingAt(standing(), point)?.id ?? null);
      }}
    >
      <div class="mg-stagepicks-stage" inert>
        {props.children}
      </div>
      <CanvasMarks zoom={marks.zoom} hover={marks.hover} selected={marks.selected} handles={marks.handles} guides={marks.guides} />
      {refused && (
        <p class="mg-stagepicks-refused" aria-hidden="true">
          {refused}
        </p>
      )}
      <p class="mg-stagepicks-said" role="status" aria-live="polite">
        {refused || words}
      </p>
    </div>
  );
}
