// The video editor's timeline: the kit's (`TimelineView`) over clips of media, with their strips and waves, each track's
// Show and Lock, and under it the edit mode, snapping and the zoom. Space plays, here as everywhere in the editor.

import { useEffect, useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../../core/app.ts';
import { idOf } from '../../core/selection.ts';
import type { Clip, Track } from '../../core/timeline.ts';
import { tooltip } from '../../core/tooltip.ts';
import { Segmented, TimelineView, useHeard } from '../../preact/index.ts';
import { thumbCached, waveOf } from './looks.ts';
import type { VideoModel } from './model.ts';
import { clock } from './model.ts';

const heightOf = (track: Track) => (track.kind === 'video' ? 54 : 46);
/** What an edit is called in the history, in a video editor's words. */
const CALLED: Record<string, string> = { Move: 'Move clip', Nudge: 'Nudge clip' };
/** Pixels a second as it opens. */
const SCALE = 46;

export function VideoTimeline({ app, model }: { app: MoonGlass; model: VideoModel }) {
  useHeard((heard) => model.listenChanges(heard));
  const holder = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(SCALE);
  const says = (at: number) => clock(at, model.line.fps);

  // The playhead moves in playback by the app's frames, and draws nothing else again.
  useEffect(() => model.listen(app.frames.invalidate), []);
  // Space plays: the hand that pans is a middle drag, the wheel, or a drag on an empty lane.
  useEffect(() => {
    const at = holder.current!;
    const space = (event: KeyboardEvent) => {
      if (event.key !== ' ' || event.ctrlKey || event.metaKey || event.altKey || (event.target as Element).closest('button')) return;
      event.preventDefault();
      event.stopPropagation();
      app.run('video.play');
    };
    at.addEventListener('keydown', space, true);
    return () => at.removeEventListener('keydown', space, true);
  }, []);

  const mark = (track: Track) => (track.kind === 'video' ? (track.muted ? '◌' : '◉') : track.muted ? 'M' : '♪');
  return (
    <div class="vt" data-mode={model.mode} ref={holder}>
      <TimelineView<Clip>
        app={app}
        label="Timeline"
        line={model.line}
        at={() => model.at}
        onAt={(at) => (model.play(false), model.seek(at))}
        chosen={model.chosen?.id ?? null}
        onChoose={(id) => app.selection.select(id ? `clip:${id}` : null, 'timeline')}
        onShow={(line) => model.show(line)}
        onChange={(line, what) => model.commit(line, CALLED[what] ?? what)}
        mode={model.mode}
        snapping={model.snapping}
        says={says}
        tall={heightOf}
        scale={SCALE}
        onScale={setScale}
        accepts="text/x-moonglass-media"
        onDropped={(id, track, at) => model.insert(id, track ?? undefined, at)}
        trackEnd={(track) => (
          <>
            <button type="button" class="vt-toggle" aria-pressed={!track.muted} {...tooltip(track.kind === 'video' ? 'Show or hide this track' : 'Mute or unmute this track')} onClick={() => model.toggleTrack(track.id, 'muted')}>
              {mark(track)}
            </button>
            <button type="button" class="vt-toggle" aria-pressed={Boolean(track.locked)} {...tooltip('Lock or unlock this track')} onClick={() => model.toggleTrack(track.id, 'locked')}>
              {track.locked ? '🔒︎' : '⊡'}
            </button>
          </>
        )}
        spanClass={(_, track) => `vt-clip vt-clip-${track.kind}`}
        spanStyle={(clip) => ({ '--hue': String(clip.hue) })}
        span={(clip, { width, height, track }) => <ClipFace clip={clip} track={track} width={width} height={height} scale={scale} model={model} />}
      />
      <div class="vt-foot">
        <Segmented label="Edit mode" options={['free', 'ripple'] as const} value={model.mode} onChange={(mode) => ((model.mode = mode), model.tell())} names={{ free: 'Free', ripple: 'Ripple' }} />
        <button type="button" class="vt-chip" aria-pressed={model.snapping} onClick={() => ((model.snapping = !model.snapping), model.tell())} {...tooltip('Snapping', 'N')}>
          Snapping
        </button>
        <span class="vt-hint">S split · Del delete · Shift+Del ripple delete · R ripple · drag edges to trim</span>
        <span class="vt-zoom">{Math.round(scale)} px/s</span>
      </div>
    </div>
  );
}

/** What a clip draws: its strip or its wave, how it comes in, and its name. */
function ClipFace({ clip, track, width, height, scale, model }: { clip: Clip; track: Track; width: number; height: number; scale: number; model: VideoModel }) {
  const media = model.media.find((one) => one.id === clip.source);
  return (
    <>
      {track.kind === 'video' ? <span class="vt-strip" data-look={media?.look} style={media ? { backgroundImage: `url(${thumbCached(media.look, media.hue)})` } : undefined} /> : <Wave clip={clip} width={width} height={height} />}
      {clip.transition ? <span class="vt-in" data-transition={clip.transition} style={{ width: `${Math.min(clip.duration / 2, model.transitionSeconds) * scale}px` }} /> : null}
      <span class="vt-label">
        {clip.effects?.length ? <b class="vt-fx">fx</b> : null}
        {clip.name}
      </span>
    </>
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
