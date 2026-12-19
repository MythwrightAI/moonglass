// A timeline (moonglass-165, decision 0183): tracks with their heads down the left, a ruler over them, and spans on them,
// dragged across tracks of their kind, trimmed at either edge, free or rippling, snapping to each other and the playhead. A
// stretch of time is marked on the ruler. It is a navigable surface (decision 0005): zoom with Ctrl and the wheel or = and -,
// fit with 0, pan with the wheel or a drag on an empty lane; the arrows nudge the span chosen a step (ten with Shift; up and
// down move it a track), Page Up and Page Down go from span to span, Esc calls a drag off. A drag on the ruler moves the
// playhead, with Shift it marks a stretch; I and O mark where one begins and ends. The playhead and the ruler are drawn in
// the app's frames; the spans only as they change, and of many only those in sight.
//
// The edits are plain functions of plain data (`src/core/timeline.ts`). With no `onChange` it is only looked at.
//
//   <TimelineView app={app} label="The run" line={line} at={at} onAt={setAt} chosen={chosen} onChoose={setChosen}
//     onChange={(next, what) => steps.push(next, what)} marked={marked} onMarked={setMarked} />

import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../core/app.ts';
import type { NavTarget, View2D } from '../core/navigate.ts';
import { zoomAbout } from '../core/navigate.ts';
import type { EditMode, Span, Stretch, Timeline, Track } from '../core/timeline.ts';
import { clipOf, lengthOf, moveClip, onFrame, rulerMarks, snapPoints, snapTo, spanBeside, stretchOf, timeSaid, trackOf, trimClip } from '../core/timeline.ts';
import { tooltip } from '../core/tooltip.ts';
import { navigate } from '../nav/controller.ts';
import { leastWords } from './scale.ts';

/** The ruler's height, and how near an edge is pressed as the edge, in pixels. */
export const TIMELINE_RULER = 28;
const EDGE = 7;
/** Past this many spans only those in sight are drawn. */
const MANY = 300;

export interface TimelineViewProps<S extends Span = Span> {
  app: MoonGlass;
  label: string;
  /** The tracks, top to bottom, and the spans on them; its `fps` says how many steps a second has (1 for whole steps). */
  line: Timeline<S>;
  /** Where the playhead is; a function where it moves by itself, read in each frame the app asks for. None is drawn without. */
  at?: number | (() => number);
  /** Told where the playhead is taken, by a press or a drag on the ruler. */
  onAt?: (at: number) => void;
  /** The span chosen, by its id. */
  chosen?: string | null;
  onChoose?: (id: string | null) => void;
  /** The span under the pointer, or none: for what the app says of it beside the timeline. */
  onPoint?: (span: S | null) => void;
  /** The line as it is after an edit, and what was done, as Undo would say it. With none, the spans are only looked at. */
  onChange?: (line: Timeline<S>, what: string) => void;
  /** The line as it is while a drag goes on, to be drawn and not kept; without it the timeline draws it itself. */
  onShow?: (line: Timeline<S>) => void;
  /** A stretch of time marked on the ruler, and told as it is. */
  marked?: Stretch | null;
  onMarked?: (marked: Stretch | null) => void;
  /** `free` (a span goes where it is put, never over another), or `ripple` (what comes after moves to close or make room). */
  mode?: EditMode;
  /** A drag sticks to the other spans' edges and the playhead (the usual). */
  snapping?: boolean;
  /** How a time is said: minutes and seconds where none is given. */
  says?: (at: number) => string;
  /** A track's height in pixels (46). */
  tall?: (track: Track) => number;
  /** What a span draws: its name in its colour where none is given. */
  span?: (span: S, box: { width: number; height: number; scale: number; track: Track }) => ComponentChildren;
  /** A span's own class and style, beside the kit's. */
  spanClass?: (span: S, track: Track) => string;
  spanStyle?: (span: S, track: Track) => Record<string, string>;
  /** What stands in a track's head after its name: its buttons. */
  trackEnd?: (track: Track) => ComponentChildren;
  /** How wide the heads are (128); none are drawn at 0. */
  heads?: number;
  /** What may be dropped on a lane (a type of `DataTransfer`), and told as it is, with the track and the time. */
  accepts?: string;
  onDropped?: (data: string, track: string | null, at: number) => void;
  /** Told how many pixels a second is, as it is zoomed. */
  onScale?: (scale: number) => void;
  /** Pixels a second to begin with; where none is said the whole line is fitted. */
  scale?: number;
}

type Drag<S extends Span> =
  | { kind: 'scrub'; from: number }
  | { kind: 'mark'; start: number; x: number; was: Stretch | null }
  | { kind: 'move'; span: S; before: Timeline<S>; y: number; dx: number; dy: number }
  | { kind: 'trim'; span: S; edge: 'start' | 'end'; before: Timeline<S>; dx: number };

const RANGE = { min: 0.0005, max: 600 };

/**
 * A timeline of tracks: spans in colours on lanes, dragged, trimmed and snapped, a ruler, a playhead and a stretch marked.
 * @panel
 * @also tracks and clips, lanes, gantt, swimlanes, jobs by machine, mark a stretch of time, coloured spans, what each
 *   thread did, arrange clips
 * @not it plays nothing and has no keyframes or curves; a calendar's days are `CalendarView` and `WeekView`.
 */
export function TimelineView<S extends Span = Span>(props: TimelineViewProps<S>) {
  const { app, label, line: given, chosen = null, marked = null, says = (at: number) => timeSaid(at, given.fps > 1), tall = () => 46, span: draw, spanClass, spanStyle, trackEnd, heads = 128, scale: first } = props;
  // A drag draws the line it would make, unless the app draws it.
  const [own, setOwn] = useState<Timeline<S> | null>(null);
  const line = own ?? given;
  const area = useRef<HTMLDivElement>(null);
  const ruler = useRef<HTMLCanvasElement>(null);
  const head = useRef<HTMLDivElement>(null);
  const corner = useRef<HTMLSpanElement>(null);
  const [view, setView] = useState<View2D>({ x: -0.5, y: 0, scale: first ?? 0 });
  const [width, setWidth] = useState(0);
  const live = useRef({ props, line, view, width, says, tall });
  live.current = { props, line, view, width, says, tall };
  const atOf = () => (typeof live.current.props.at === 'function' ? live.current.props.at() : (live.current.props.at ?? 0));

  let y = 0;
  const tops = line.tracks.map((one) => ((y += tall(one)), y - tall(one)));
  const total = y;

  useEffect(() => {
    const element = area.current!;
    const look = (next: View2D) => {
      const scale = Math.max(RANGE.min, Math.min(RANGE.max, next.scale));
      const to = { x: Math.max(-40 / scale, next.x), y: 0, scale };
      if (scale !== live.current.view.scale) live.current.props.onScale?.(scale);
      live.current.view = to;
      setView(to);
    };
    const fit = () => {
      const long = Math.max(lengthOf(live.current.line), live.current.props.marked?.to ?? 0, 1 / live.current.line.fps);
      const scale = Math.min(RANGE.max, Math.max(1, live.current.width - 24) / (long * 1.02));
      look({ x: -8 / scale, y: 0, scale });
    };
    const local = (x: number) => live.current.view.x + x / live.current.view.scale;
    const trackAt = (at: number): Track | null => {
      let top = TIMELINE_RULER;
      for (const one of live.current.line.tracks) {
        if (at >= top && at < top + live.current.tall(one)) return one;
        top += live.current.tall(one);
      }
      return null;
    };
    const spanAt = (at: { x: number; y: number }) => {
      const track = trackAt(at.y);
      if (!track) return null;
      const t = local(at.x);
      const px = 1 / live.current.view.scale;
      const over = live.current.line.clips.filter((one) => one.track === track.id && t >= one.start - EDGE * px * 0.5 && t <= one.start + one.duration + EDGE * px * 0.5);
      // Where two meet, the one the pointer is in.
      const span = over.find((one) => t >= one.start && t < one.start + one.duration) ?? over[0];
      if (!span) return null;
      // A span too short to have a middle is moved, and not trimmed by a hand that meant to take it.
      const wide = span.duration * live.current.view.scale;
      const near = Math.min(EDGE, wide / 4);
      const edge = !live.current.props.onChange ? null : Math.abs(t - span.start) <= near * px ? 'start' : Math.abs(t - (span.start + span.duration)) <= near * px ? 'end' : null;
      return { span, edge } as const;
    };
    const snapped = (time: number, points: number[]) => (live.current.props.snapping === false ? time : snapTo(time, points, 8 / live.current.view.scale));
    const points = (before: Timeline<S>, except: string[]) => [...snapPoints(before, atOf(), except), ...(live.current.props.marked ? [live.current.props.marked.from, live.current.props.marked.to] : [])];
    const show = (next: Timeline<S>) => {
      live.current.line = next;
      if (live.current.props.onShow) live.current.props.onShow(next);
      else setOwn(next);
    };
    const commit = (next: Timeline<S>, what: string) => {
      setOwn(null);
      live.current.line = next;
      live.current.props.onChange?.(next, what);
    };
    const seek = (x: number) => live.current.props.onAt?.(Math.max(0, onFrame(local(x), live.current.line.fps)));
    let drag: Drag<S> | null = null;
    let shift = false;
    const held = (event: PointerEvent) => (shift = event.shiftKey);
    element.addEventListener('pointerdown', held, true);
    const chosenSpan = () => (live.current.props.chosen ? clipOf(live.current.line, live.current.props.chosen) : undefined);
    const target: NavTarget = {
      zoomBy: (factor, at) => {
        const anchor = at?.x ?? (live.current.props.at === undefined ? live.current.width / 2 : (atOf() - live.current.view.x) * live.current.view.scale);
        look(zoomAbout(live.current.view, factor, { x: anchor, y: 0 }, RANGE));
      },
      panBy: (dx, dy) => look({ ...live.current.view, x: live.current.view.x - (dx || dy) / live.current.view.scale }),
      fit,
      actualSize: () => look({ ...live.current.view, scale: 60 }),
      frameSelection: () => {
        const one = chosenSpan();
        if (one) look({ x: one.start - one.duration * 0.25, y: 0, scale: live.current.width / (one.duration * 1.5) });
      },
      nudge: (dx, dy) => {
        const one = chosenSpan();
        const { line, props } = live.current;
        if (!one || !props.onChange) return false;
        const mode = props.mode ?? 'free';
        if (dy) {
          const to = line.tracks[line.tracks.findIndex((t) => t.id === one.track) + Math.sign(dy)];
          if (to && to.kind === trackOf(line, one.track)?.kind) commit(moveClip(line, one.id, one.start, to.id, mode), 'Move');
          return true;
        }
        const steps = Math.abs(dx) >= 10 ? 10 : 1;
        commit(moveClip(line, one.id, one.start + (Math.sign(dx) * steps) / line.fps, one.track, mode), 'Nudge');
        return true;
      },
      dragStart: (at) => {
        const { props, line } = live.current;
        if (at.y < TIMELINE_RULER) {
          if (shift && props.onMarked) {
            drag = { kind: 'mark', start: local(at.x), x: at.x, was: props.marked ?? null };
            return true;
          }
          if (!props.onAt) return false;
          drag = { kind: 'scrub', from: at.x };
          seek(at.x);
          return true;
        }
        const hit = spanAt(at);
        props.onChoose?.(hit?.span.id ?? null);
        if (!hit || !props.onChange || trackOf(line, hit.span.track)?.locked) return false;
        drag = hit.edge ? { kind: 'trim', span: hit.span, edge: hit.edge, before: line, dx: 0 } : { kind: 'move', span: hit.span, before: line, y: at.y, dx: 0, dy: 0 };
        return true;
      },
      dragMove: (dx, dy) => {
        if (!drag) return;
        const { props, view } = live.current;
        const mode = props.mode ?? 'free';
        if (drag.kind === 'scrub') return seek((drag.from += dx));
        if (drag.kind === 'mark') {
          drag.x += dx;
          return props.onMarked?.(stretchOf(snapped(drag.start, points(live.current.line, [])), snapped(local(drag.x), points(live.current.line, [])), live.current.line.fps));
        }
        drag.dx += dx;
        if (drag.kind === 'trim') {
          const was = drag.edge === 'start' ? drag.span.start : drag.span.start + drag.span.duration;
          return show(trimClip(drag.before, drag.span.id, drag.edge, snapped(was + drag.dx / view.scale, points(drag.before, [drag.span.id])), mode));
        }
        drag.dy += dy;
        const over = trackAt(drag.y + drag.dy);
        const track = over && over.kind === trackOf(drag.before, drag.span.track)?.kind ? over.id : drag.span.track;
        const all = points(drag.before, [drag.span.id]);
        const start = drag.span.start + drag.dx / view.scale;
        const byStart = snapped(start, all);
        const byEnd = snapped(start + drag.span.duration, all) - drag.span.duration;
        const best = Math.abs(byStart - start) <= Math.abs(byEnd - start) && byStart !== start ? byStart : byEnd !== start ? byEnd : byStart;
        show(moveClip(drag.before, drag.span.id, best, track, mode));
      },
      dragEnd: () => {
        if (drag && (drag.kind === 'move' || drag.kind === 'trim')) {
          if (live.current.line !== drag.before && JSON.stringify(live.current.line.clips) !== JSON.stringify(drag.before.clips)) commit(live.current.line, drag.kind === 'trim' ? 'Trim' : 'Move');
          else setOwn(null);
        }
        // A press with Shift that went nowhere lets the stretch go.
        if (drag?.kind === 'mark' && Math.abs(local(drag.x) - drag.start) * live.current.view.scale < 3) live.current.props.onMarked?.(null);
        drag = null;
      },
      dragCancel: () => {
        if (drag && (drag.kind === 'move' || drag.kind === 'trim')) {
          live.current.line = drag.before;
          live.current.props.onShow?.(drag.before);
          setOwn(null);
        }
        if (drag?.kind === 'mark') live.current.props.onMarked?.(drag.was);
        drag = null;
      },
    };
    const unnavigate = navigate(app, element, target, { wheel: 'pan', leftPans: true });
    const hover = (event: PointerEvent) => {
      if (event.buttons) return;
      const box = element.getBoundingClientRect();
      const at = { x: event.clientX - box.left, y: event.clientY - box.top };
      const onRuler = at.y < TIMELINE_RULER;
      const hit = onRuler ? null : spanAt(at);
      element.style.cursor = onRuler ? (live.current.props.onAt ? 'col-resize' : '') : hit?.edge ? 'ew-resize' : hit && live.current.props.onChange ? 'grab' : '';
      point(hit?.span ?? null);
    };
    let pointed: S | null = null;
    const point = (span: S | null) => {
      if (span?.id !== pointed?.id) live.current.props.onPoint?.(span);
      pointed = span;
    };
    const left = () => point(null);
    element.addEventListener('pointermove', hover);
    element.addEventListener('pointerleave', left);
    const keys = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const { props, line } = live.current;
      if (event.key === 'PageDown' || event.key === 'PageUp') {
        if (!props.onChoose) return;
        const next = spanBeside(line, props.chosen ?? null, event.key === 'PageDown' ? 1 : -1, atOf());
        if (next) {
          props.onChoose(next.id);
          // Brought into sight, where it is out of it.
          const { view, width } = live.current;
          const [from, to] = [(next.start - view.x) * view.scale, (next.start + next.duration - view.x) * view.scale];
          if (from < 0 || to > width) look({ ...view, x: next.start - Math.max(0, (width / view.scale - next.duration) / 2) });
        }
      } else if ((event.key === 'i' || event.key === 'o') && props.onMarked && props.at !== undefined) {
        const at = atOf();
        const was = props.marked ?? null;
        const [from, to] = event.key === 'i' ? [at, was && was.to > at ? was.to : Math.max(lengthOf(line), at + 1 / line.fps)] : [was && was.from < at ? was.from : 0, at];
        props.onMarked(stretchOf(from, to, line.fps));
      } else return;
      event.preventDefault();
      event.stopPropagation();
    };
    element.addEventListener('keydown', keys);
    const over = (event: DragEvent) => {
      const kind = live.current.props.accepts;
      if (kind && event.dataTransfer?.types.includes(kind)) event.preventDefault();
    };
    const drop = (event: DragEvent) => {
      const { accepts, onDropped } = live.current.props;
      const data = accepts && event.dataTransfer?.getData(accepts);
      if (!data || !onDropped) return;
      event.preventDefault();
      const box = element.getBoundingClientRect();
      onDropped(data, trackAt(event.clientY - box.top)?.id ?? null, Math.max(0, local(event.clientX - box.left)));
    };
    element.addEventListener('dragover', over);
    element.addEventListener('drop', drop);
    const watch = new ResizeObserver(() => {
      live.current.width = element.clientWidth;
      setWidth(element.clientWidth);
      if (!live.current.view.scale && element.clientWidth > 0) fit();
      app.frames.invalidate();
    });
    watch.observe(element);
    return () => {
      unnavigate();
      watch.disconnect();
      element.removeEventListener('pointerdown', held, true);
      element.removeEventListener('pointermove', hover);
      element.removeEventListener('pointerleave', left);
      element.removeEventListener('keydown', keys);
      element.removeEventListener('dragover', over);
      element.removeEventListener('drop', drop);
    };
  }, []);

  // The ruler and the playhead, drawn in the app's frames.
  useEffect(() => {
    const canvas = ruler.current!;
    const g = canvas.getContext('2d')!;
    const paint = () => {
      const { view: v, width, line, says, props } = live.current;
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      // A canvas's width is never negative (a width set below nought wraps round to an enormous one).
      const pixels = Math.max(1, Math.round(width * ratio));
      if (canvas.width !== pixels) canvas.width = pixels;
      if (!(width >= 1) || !v.scale) return;
      if (canvas.height !== TIMELINE_RULER * ratio) canvas.height = TIMELINE_RULER * ratio;
      const css = getComputedStyle(canvas);
      const ink = (name: string) => css.getPropertyValue(name).trim();
      g.setTransform(ratio, 0, 0, ratio, 0, 0);
      g.clearRect(0, 0, width, TIMELINE_RULER);
      if (props.marked) {
        g.globalAlpha = 0.35;
        g.fillStyle = ink('--mg-accent');
        g.fillRect((props.marked.from - v.x) * v.scale, TIMELINE_RULER - 8, (props.marked.to - props.marked.from) * v.scale, 8);
        g.globalAlpha = 1;
      }
      g.font = `${Math.max(leastWords(canvas), 10)}px ${css.fontFamily}`;
      for (const { at, big } of rulerMarks(v.x, width, v.scale, line.fps)) {
        const x = Math.round((at - v.x) * v.scale) + 0.5;
        g.globalAlpha = 0.55;
        g.fillStyle = ink('--mg-dim');
        g.fillRect(x, big ? 12 : 20, 1, big ? 16 : 8);
        g.globalAlpha = 1;
        if (big) g.fillText(says(at), x + 4, 11);
      }
      if (props.at === undefined) return;
      const x = (atOf() - v.x) * v.scale;
      if (head.current) head.current.style.transform = `translateX(${x}px)`;
      if (corner.current) corner.current.textContent = says(atOf());
      g.fillStyle = ink('--mg-playhead') || ink('--mg-error');
      g.beginPath();
      g.moveTo(x - 6, 14);
      g.lineTo(x + 6, 14);
      g.lineTo(x + 6, 20);
      g.lineTo(x, 27);
      g.lineTo(x - 6, 20);
      g.fill();
    };
    const unframe = app.frames.onFrame(paint);
    // The look may change under it, which draws nothing of the app's again.
    const looks = new MutationObserver(() => app.frames.invalidate());
    looks.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-light', 'data-tier', 'style'] });
    app.frames.invalidate();
    return () => (unframe(), looks.disconnect());
  }, []);
  useLayoutEffect(() => app.frames.invalidate());

  const placed = new Map(line.tracks.map((track, i) => [track.id, { track, top: tops[i]!, i }]));
  const shown = line.clips.length <= MANY ? line.clips : line.clips.filter((one) => one.start + one.duration >= view.x - 40 / view.scale && one.start <= view.x + (width + 40) / view.scale);
  const one = chosen ? clipOf(line, chosen) : undefined;
  // Resize one containing block. Percentages move both edges without scaling the words or
  // the two-pixel minimum. Keep custom faces in pixels, and avoid losing subpixel precision
  // on very long lines by positioning relative to the viewport there too.
  const length = shown.length > MANY && !draw && !spanClass && !spanStyle ? lengthOf(line) : 0;
  const duration = length * view.scale <= 1_000_000 ? length : 0;
  const spans = view.scale > 0 && shown.map((span) => {
    const on = placed.get(span.track);
    if (!on) return null;
    // A narrow lane is nearly all span, and its words stand in the middle of it: else they would be cut through.
    const round = tall(on.track) < 30 ? 1 : 3;
    const box = { width: Math.max(2, span.duration * view.scale), height: tall(on.track) - 2 * round, scale: view.scale, track: on.track };
    const geometry = duration
      ? { left: `${100 * span.start / duration}%`, top: `${on.top + round}px`, width: `${100 * span.duration / duration}%`, minWidth: '2px' }
      : { transform: `translate(${(span.start - view.x) * view.scale}px, ${on.top + round}px)`, width: `${box.width}px` };
    return (
      <div
        key={span.id}
        class={`mg-timeline-span${spanClass ? ` ${spanClass(span, on.track)}` : ''}`}
        data-clip={span.id}
        data-chosen={span.id === chosen || undefined}
        data-muted={on.track.muted || undefined}
        data-narrow={round === 1 || undefined}
        style={{ ...geometry, height: `${box.height}px`, '--mg-span': `var(--mg-cat-${(((span.tone ?? on.i + 1) - 1) % 8) + 1})`, ...spanStyle?.(span, on.track) }}
      >
        {draw ? draw(span, box) : box.width > 18 && <span class="mg-timeline-says">{span.name}</span>}
      </div>
    );
  });
  return (
    <div class="mg-timeline" style={{ '--mg-timeline-heads': `${heads}px`, '--mg-timeline-total': `${total}px` }}>
      {heads > 0 && (
        <>
          <div class="mg-timeline-corner">{props.at !== undefined && <span class="mg-timeline-at" ref={corner} />}</div>
          <div class="mg-timeline-heads">
            {line.tracks.map((track, i) => (
              <div key={track.id} class="mg-timeline-head" data-track={track.id} data-kind={track.kind} style={{ top: `${tops[i]}px`, height: `${tall(track)}px` }}>
                <span class="mg-timeline-name" {...tooltip(track.name)}>
                  {track.name}
                </span>
                {trackEnd?.(track)}
              </div>
            ))}
          </div>
        </>
      )}
      <div class="mg-timeline-area" ref={area} role="application" aria-label={label} aria-roledescription="timeline">
        <canvas class="mg-timeline-ruler" ref={ruler} style={{ height: `${TIMELINE_RULER}px` }} aria-hidden="true" />
        <div class="mg-timeline-lanes" style={{ height: `${total}px` }}>
          {line.tracks.map((track, i) => (
            <div key={track.id} class="mg-timeline-lane" data-kind={track.kind} data-locked={track.locked || undefined} data-muted={track.muted || undefined} style={{ top: `${tops[i]}px`, height: `${tall(track)}px` }} />
          ))}
          {marked && view.scale > 0 && <div class="mg-timeline-marked" style={{ transform: `translateX(${(marked.from - view.x) * view.scale}px)`, width: `${(marked.to - marked.from) * view.scale}px` }} />}
          {duration ? (
            <div class="mg-timeline-geometry" style={{ width: `${duration * view.scale}px`, transform: `translateX(${-view.x * view.scale}px)` }}>
              {spans}
            </div>
          ) : spans}
        </div>
        {props.at !== undefined && <div class="mg-timeline-playhead" ref={head} />}
      </div>
      {/* Said to those who cannot see it: the span chosen and where it is, and the stretch marked. */}
      <p class="mg-timeline-said" role="status">
        {one && `${one.name}, ${placed.get(one.track)?.track.name ?? ''}, ${says(one.start)} to ${says(one.start + one.duration)}. `}
        {marked && `Marked from ${says(marked.from)} to ${says(marked.to)}.`}
      </p>
    </div>
  );
}
