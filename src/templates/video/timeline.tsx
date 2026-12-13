// The timeline: track headers down the left, a ruler and the tracks' lanes, clips that are dragged (across tracks of
// their kind), trimmed at either edge and split at the playhead, free or rippling. It is a navigable surface (decision
// 0005): zoom with Ctrl and the wheel or = and -, fit with 0, pan with the wheel or a drag on an empty lane, nudge the
// selected clip a frame with the arrows (ten with Shift; up and down move it a track), Esc calls a drag off. A drag
// on the ruler scrubs. The playhead and the ruler are drawn in the app's frames; the clips only when the edit changes.

import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../../core/app.ts';
import type { NavTarget, View2D } from '../../core/navigate.ts';
import { zoomAbout } from '../../core/navigate.ts';
import { idOf } from '../../core/selection.ts';
import type { Clip, Timeline, Track } from '../../core/timeline.ts';
import { moveClip, snapPoints, snapTo, trackOf, trimClip } from '../../core/timeline.ts';
import { navigate } from '../../nav/index.ts';
import { Segmented, useHeard } from '../../preact/index.ts';
import { thumbCached, waveOf } from './looks.ts';
import type { VideoModel } from './model.ts';
import { clock } from './model.ts';
import { tooltip } from '../../core/tooltip.ts';

const RULER = 28;
const EDGE = 7;
const heightOf = (track: Track) => (track.kind === 'video' ? 54 : 46);

type Drag =
  | { kind: 'scrub'; from: number }
  | { kind: 'move'; id: string; before: Timeline; clip: Clip; y: number; dx: number; dy: number }
  | { kind: 'trim'; id: string; edge: 'start' | 'end'; before: Timeline; clip: Clip; dx: number };

/** Each track's top, from the top of the lanes. */
const topsOf = (tracks: readonly Track[]) => {
  let y = 0;
  return tracks.map((one) => {
    const top = y;
    y += heightOf(one);
    return top;
  });
};

export function TimelineView({ app, model }: { app: MoonGlass; model: VideoModel }) {
  useHeard((heard) => model.listenChanges(heard));
  const area = useRef<HTMLDivElement>(null);
  const ruler = useRef<HTMLCanvasElement>(null);
  const head = useRef<HTMLDivElement>(null);
  const corner = useRef<HTMLSpanElement>(null);
  const [view, setView] = useState<View2D>({ x: -0.5, y: 0, scale: 46 });
  const live = useRef({ view, width: 800 });
  live.current.view = view;
  const line = model.line;
  const tops = topsOf(line.tracks);
  const chosen = model.chosen?.id;

  useEffect(() => {
    const element = area.current!;
    const look = (next: View2D) => {
      const scale = Math.max(3, Math.min(600, next.scale));
      setView({ x: Math.max(-2, next.x), y: 0, scale });
    };
    const local = (x: number) => live.current.view.x + x / live.current.view.scale;
    const trackAt = (y: number) => {
      let top = RULER;
      for (const one of model.line.tracks) {
        if (y >= top && y < top + heightOf(one)) return one;
        top += heightOf(one);
      }
      return null;
    };
    const clipAt = (at: { x: number; y: number }) => {
      const track = trackAt(at.y);
      if (!track) return null;
      const t = local(at.x);
      const px = 1 / live.current.view.scale;
      const clip = model.line.clips.find((one) => one.track === track.id && t >= one.start - EDGE * px * 0.5 && t <= one.start + one.duration + EDGE * px * 0.5);
      if (!clip) return null;
      const edge = Math.abs(t - clip.start) <= EDGE * px ? 'start' : Math.abs(t - (clip.start + clip.duration)) <= EDGE * px ? 'end' : null;
      return { clip, edge } as const;
    };
    const snapped = (time: number, points: number[]) => (model.snapping ? snapTo(time, points, 8 / live.current.view.scale) : time);
    let drag: Drag | null = null;
    const target: NavTarget = {
      zoomBy: (factor, at) => {
        const anchor = at?.x ?? ((model.at - live.current.view.x) * live.current.view.scale);
        look(zoomAbout(live.current.view, factor, { x: anchor, y: 0 }, { min: 3, max: 600 }));
      },
      panBy: (dx, dy) => look({ ...live.current.view, x: live.current.view.x - (dx || dy) / live.current.view.scale }),
      fit: () => look({ x: -0.3, y: 0, scale: (live.current.width - 24) / (model.end + 0.6) }),
      actualSize: () => look({ ...live.current.view, scale: 60 }),
      frameSelection: () => {
        const one = model.chosen;
        if (one) look({ x: one.start - one.duration * 0.25, y: 0, scale: live.current.width / (one.duration * 1.5) });
      },
      nudge: (dx, dy) => {
        const one = model.chosen;
        if (!one) return false;
        if (dy) {
          const at = model.line.tracks.findIndex((t) => t.id === one.track);
          const to = model.line.tracks[at + Math.sign(dy)];
          if (to && to.kind === trackOf(model.line, one.track)?.kind) model.commit(moveClip(model.line, one.id, one.start, to.id, model.mode), 'Move clip');
          return true;
        }
        const frames = Math.abs(dx) >= 10 ? 10 : 1;
        model.commit(moveClip(model.line, one.id, one.start + (Math.sign(dx) * frames) / model.line.fps, one.track, model.mode), 'Nudge clip');
        return true;
      },
      dragStart: (at) => {
        if (at.y < RULER) {
          drag = { kind: 'scrub', from: at.x };
          model.play(false);
          model.seek(local(at.x));
          return true;
        }
        const hit = clipAt(at);
        app.selection.select(hit ? `clip:${hit.clip.id}` : null, 'timeline');
        if (!hit || trackOf(model.line, hit.clip.track)?.locked) return false;
        drag = hit.edge ? { kind: 'trim', id: hit.clip.id, edge: hit.edge, before: model.line, clip: hit.clip, dx: 0 } : { kind: 'move', id: hit.clip.id, before: model.line, clip: hit.clip, y: at.y, dx: 0, dy: 0 };
        return true;
      },
      dragMove: (dx, dy) => {
        if (!drag) return;
        if (drag.kind === 'scrub') {
          drag.from += dx;
          model.seek(local(drag.from));
          return;
        }
        const scale = live.current.view.scale;
        drag.dx += dx;
        if (drag.kind === 'trim') {
          const was = drag.edge === 'start' ? drag.clip.start : drag.clip.start + drag.clip.duration;
          const to = snapped(was + drag.dx / scale, snapPoints(drag.before, model.at, [drag.id]));
          model.show(trimClip(drag.before, drag.id, drag.edge, to, model.mode));
          return;
        }
        drag.dy += dy;
        const over = trackAt(drag.y + drag.dy);
        const track = over && over.kind === trackOf(drag.before, drag.clip.track)?.kind ? over.id : drag.clip.track;
        const points = snapPoints(drag.before, model.at, [drag.id]);
        const start = drag.clip.start + drag.dx / scale;
        const byStart = snapped(start, points);
        const byEnd = snapped(start + drag.clip.duration, points) - drag.clip.duration;
        const best = Math.abs(byStart - start) <= Math.abs(byEnd - start) && byStart !== start ? byStart : byEnd !== start ? byEnd : byStart;
        model.show(moveClip(drag.before, drag.id, best, track, model.mode));
      },
      dragEnd: () => {
        if (drag && drag.kind !== 'scrub' && model.line !== drag.before) model.commit(model.line, drag.kind === 'trim' ? 'Trim' : 'Move clip');
        drag = null;
      },
      dragCancel: () => {
        if (drag && drag.kind !== 'scrub') model.show(drag.before);
        drag = null;
      },
    };
    const unnavigate = navigate(app, element, target, { wheel: 'pan', leftPans: true });
    const hover = (event: PointerEvent) => {
      if (event.buttons) return;
      const box = element.getBoundingClientRect();
      const at = { x: event.clientX - box.left, y: event.clientY - box.top };
      const hit = at.y < RULER ? null : clipAt(at);
      element.style.cursor = at.y < RULER ? 'col-resize' : hit?.edge ? 'ew-resize' : hit ? 'grab' : '';
    };
    element.addEventListener('pointermove', hover);
    // A media tile dropped on a lane goes there, at the time it was dropped.
    const over = (event: DragEvent) => {
      if (event.dataTransfer?.types.includes('text/x-moonglass-media')) event.preventDefault();
    };
    const drop = (event: DragEvent) => {
      const id = event.dataTransfer?.getData('text/x-moonglass-media');
      if (!id) return;
      event.preventDefault();
      const box = element.getBoundingClientRect();
      model.insert(id, trackAt(event.clientY - box.top)?.id, local(event.clientX - box.left));
    };
    element.addEventListener('dragover', over);
    element.addEventListener('drop', drop);
    // Space plays, here as everywhere: the hand that pans is a middle drag, the wheel, or a drag on an empty lane.
    const holder = element.parentElement!;
    const space = (event: KeyboardEvent) => {
      if (event.key !== ' ' || event.ctrlKey || event.metaKey || event.altKey) return;
      event.preventDefault();
      event.stopPropagation();
      app.run('video.play');
    };
    holder.addEventListener('keydown', space, true);
    const watch = new ResizeObserver(() => {
      live.current.width = element.clientWidth;
      app.frames.invalidate();
    });
    watch.observe(element);
    return () => {
      unnavigate();
      watch.disconnect();
      element.removeEventListener('pointermove', hover);
      element.removeEventListener('dragover', over);
      element.removeEventListener('drop', drop);
      holder.removeEventListener('keydown', space, true);
    };
  }, []);

  // The ruler and the playhead, drawn in the app's frames.
  useEffect(() => {
    const canvas = ruler.current!;
    const g = canvas.getContext('2d')!;
    const draw = () => {
      const { view: v, width } = live.current;
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      // A canvas's width is never negative (a width set below nought wraps round to an enormous one).
      const pixels = Math.max(1, Math.round(width * ratio));
      if (canvas.width !== pixels) canvas.width = pixels;
      if (!(width >= 1)) return;
      if (canvas.height !== RULER * ratio) canvas.height = RULER * ratio;
      g.setTransform(ratio, 0, 0, ratio, 0, 0);
      g.clearRect(0, 0, width, RULER);
      const steps = [1 / model.line.fps, 0.2, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300];
      const major = steps.find((one) => one * v.scale >= 80) ?? 600;
      const minor = major / (major >= 1 ? 5 : 4);
      g.fillStyle = 'rgba(139,150,185,0.55)';
      for (let t = Math.floor(v.x / minor) * minor; t < v.x + width / v.scale; t += minor) {
        const x = Math.round((t - v.x) * v.scale) + 0.5;
        const big = Math.abs(t / major - Math.round(t / major)) < 1e-6;
        g.fillRect(x, big ? 12 : 20, 1, big ? 16 : 8);
        if (big && t >= 0) {
          g.font = '10px ui-monospace, monospace';
          g.fillStyle = '#8b96b9';
          g.fillText(clock(t, model.line.fps), x + 4, 11);
          g.fillStyle = 'rgba(139,150,185,0.55)';
        }
      }
      const x = (model.at - v.x) * v.scale;
      if (head.current) head.current.style.transform = `translateX(${x}px)`;
      if (corner.current) corner.current.textContent = clock(model.at, model.line.fps);
      g.fillStyle = '#ff5a5a';
      g.beginPath();
      g.moveTo(x - 6, 14);
      g.lineTo(x + 6, 14);
      g.lineTo(x + 6, 20);
      g.lineTo(x, 27);
      g.lineTo(x - 6, 20);
      g.fill();
    };
    const unframe = app.frames.onFrame(draw);
    const unlisten = model.listen(app.frames.invalidate);
    app.frames.invalidate();
    return () => {
      unframe();
      unlisten();
    };
  }, []);
  useLayoutEffect(() => app.frames.invalidate(), [view]);

  const total = tops.length ? tops.at(-1)! + heightOf(line.tracks.at(-1)!) : 0;
  return (
    <div class="vt" data-mode={model.mode}>
      <div class="vt-grid">
        <div class="vt-corner">
          <span class="vt-tc" ref={corner}>
            {clock(model.at, line.fps)}
          </span>
        </div>
        <div class="vt-headers">
          {line.tracks.map((track, i) => (
            <div key={track.id} class={`vt-track vt-track-${track.kind}`} style={{ top: `${tops[i]}px`, height: `${heightOf(track)}px` }} data-track={track.id}>
              <span class="vt-track-name">{track.name}</span>
              <button type="button" class="vt-toggle" aria-pressed={!track.muted} {...tooltip(track.kind === 'video' ? 'Show or hide this track' : 'Mute or unmute this track')} onClick={() => model.toggleTrack(track.id, 'muted')}>
                {track.kind === 'video' ? (track.muted ? '◌' : '◉') : track.muted ? 'M' : '♪'}
              </button>
              <button type="button" class="vt-toggle" aria-pressed={Boolean(track.locked)} {...tooltip('Lock or unlock this track')} onClick={() => model.toggleTrack(track.id, 'locked')}>
                {track.locked ? '🔒︎' : '⊡'}
              </button>
            </div>
          ))}
        </div>
        <div class="vt-area" ref={area} aria-label="Timeline" role="application" style={{ '--vt-total': `${total}px` }}>
          <canvas class="vt-ruler" ref={ruler} style={{ height: `${RULER}px` }} />
          <div class="vt-lanes" style={{ height: `${total}px` }}>
            {line.tracks.map((track, i) => (
              <div key={track.id} class={`vt-lane vt-lane-${track.kind}${track.locked ? ' vt-locked' : ''}${track.muted ? ' vt-muted' : ''}`} style={{ top: `${tops[i]}px`, height: `${heightOf(track)}px` }} />
            ))}
            {line.clips.map((clip) => {
              const i = line.tracks.findIndex((one) => one.id === clip.track);
              const track = line.tracks[i];
              if (!track) return null;
              return <ClipView key={clip.id} clip={clip} track={track} top={tops[i]!} view={view} chosen={clip.id === chosen} model={model} />;
            })}
          </div>
          <div class="vt-head" ref={head} />
        </div>
      </div>
      <div class="vt-foot">
        <Segmented label="Edit mode" options={['free', 'ripple'] as const} value={model.mode} onChange={(mode) => ((model.mode = mode), model.tell())} names={{ free: 'Free', ripple: 'Ripple' }} />
        <button type="button" class="vt-chip" aria-pressed={model.snapping} onClick={() => ((model.snapping = !model.snapping), model.tell())} {...tooltip('Snapping', 'N')}>
          Snapping
        </button>
        <span class="vt-hint">S split · Del delete · Shift+Del ripple delete · R ripple · drag edges to trim</span>
        <span class="vt-zoom">{Math.round(view.scale)} px/s</span>
      </div>
    </div>
  );
}

function ClipView({ clip, track, top, view, chosen, model }: { clip: Clip; track: Track; top: number; view: View2D; chosen: boolean; model: VideoModel }) {
  const left = (clip.start - view.x) * view.scale;
  const width = Math.max(2, clip.duration * view.scale);
  const height = heightOf(track) - 6;
  const media = model.media.find((one) => one.id === clip.source);
  const style: Record<string, string> = { transform: `translate(${left}px, ${top + 3}px)`, width: `${width}px`, height: `${height}px`, '--hue': String(clip.hue) };
  return (
    <div class={`vt-clip vt-clip-${track.kind}${chosen ? ' vt-chosen' : ''}`} style={style} data-clip={clip.id} {...tooltip(`${clip.name} · ${clock(clip.duration, model.line.fps)}`)}>
      {track.kind === 'video' ? <span class="vt-strip" data-look={media?.look} style={media ? { backgroundImage: `url(${thumbCached(media.look, media.hue)})` } : undefined} /> : <Wave clip={clip} width={width} height={height} />}
      {clip.transition ? <span class="vt-in" data-transition={clip.transition} style={{ width: `${Math.min(clip.duration / 2, model.transitionSeconds) * view.scale}px` }} {...tooltip('Transition')} /> : null}
      <span class="vt-label">
        {clip.effects?.length ? <b class="vt-fx">fx</b> : null}
        {clip.name}
      </span>
    </div>
  );
}

function Wave({ clip, width, height }: { clip: Clip; width: number; height: number }) {
  const count = Math.max(4, Math.min(400, Math.floor(width / 3)));
  const wave = waveOf(Number(idOf(clip.source).replace(/\D/g, '')) || 1, clip.in, clip.duration, count);
  const mid = height / 2 + 4;
  const reach = (height - 14) / 2;
  const path = wave.map((v, i) => `M${((i + 0.5) / count) * width} ${mid - v * reach}V${mid + v * reach}`).join('');
  return (
    <svg class="vt-wave" width={width} height={height} aria-hidden="true">
      <path d={path} />
    </svg>
  );
}
