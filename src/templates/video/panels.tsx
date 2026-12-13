// The video editor's panels beside the timeline: the preview with its transport, the media library, the effects, the
// inspector and the audio meters. Each reads the model and hears it change; edits go through the model.

import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../../core/app.ts';
import { propertyGrid } from '../../core/props.ts';
import type { PropertyGrid } from '../../core/props.ts';
import { idOf } from '../../core/selection.ts';
import type { Clip } from '../../core/timeline.ts';
import { clipsAt, shownAt, trackOf, trimClip } from '../../core/timeline.ts';
import { TransportBar, useHeard } from '../../preact/index.ts';
import { atLeast, drawLook, thumbOf, waveOf } from './looks.ts';
import type { VideoModel } from './model.ts';
import { clock } from './model.ts';

/** The effects a clip may be given, and what each does to the preview. */
export const EFFECTS: { id: string; name: string; filter?: string; about: string }[] = [
  { id: 'mono', name: 'Black and white', filter: 'grayscale(1) contrast(1.1)', about: 'Takes the colour out.' },
  { id: 'warm', name: 'Warm grade', filter: 'sepia(0.35) saturate(1.35) hue-rotate(-8deg)', about: 'A golden-hour grade.' },
  { id: 'cool', name: 'Cool grade', filter: 'saturate(1.2) hue-rotate(18deg) brightness(0.95)', about: 'A blue, night-time grade.' },
  { id: 'blur', name: 'Gaussian blur', filter: 'blur(6px)', about: 'Softens the picture.' },
  { id: 'vignette', name: 'Vignette', about: 'Darkens the corners.' },
];

const sizeOf = (canvas: HTMLCanvasElement, holder: HTMLElement) => {
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  const { width, height } = holder.getBoundingClientRect();
  if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
    canvas.width = Math.max(1, Math.round(width * ratio));
    canvas.height = Math.max(1, Math.round(height * ratio));
  }
  return { width, height, ratio };
};

/** Draws the frame at the playhead: each video track's clip there, the lowest first, with its effects. */
function drawFrame(g: CanvasRenderingContext2D, model: VideoModel, w: number, h: number): void {
  if (!(w >= 1 && h >= 1)) return;
  g.fillStyle = '#000';
  g.fillRect(0, 0, w, h);
  const layers = shownAt(model.line, model.at).reverse();
  if (!layers.length) {
    g.fillStyle = '#5a6488';
    g.font = `${Math.round(atLeast(1, h * 0.045))}px system-ui, sans-serif`;
    g.textAlign = 'center';
    g.fillText('No clip at the playhead', w / 2, h / 2);
    g.textAlign = 'start';
    return;
  }
  for (const clip of layers) {
    if (trackOf(model.line, clip.track)?.muted) continue;
    const media = model.media.find((one) => one.id === clip.source);
    if (!media) continue;
    g.save();
    g.globalAlpha = clip.opacity ?? 1;
    const filters = (clip.effects ?? []).map((id) => EFFECTS.find((one) => one.id === id)?.filter).filter(Boolean);
    if (filters.length && 'filter' in g) g.filter = filters.join(' ');
    drawLook(g, media.look, w, h, clip.in + (model.at - clip.start), media.hue);
    g.restore();
    if (clip.effects?.includes('vignette')) {
      const shade = g.createRadialGradient(w / 2, h / 2, atLeast(0, h * 0.3), w / 2, h / 2, atLeast(0, h * 0.85));
      shade.addColorStop(0, 'rgba(0,0,0,0)');
      shade.addColorStop(1, 'rgba(0,0,0,0.75)');
      g.fillStyle = shade;
      g.fillRect(0, 0, w, h);
    }
  }
}

export function Preview({ app, model }: { app: MoonGlass; model: VideoModel }) {
  const holder = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  useHeard((heard) => model.listen(heard));
  useEffect(() => {
    const into = holder.current!;
    const surface = canvas.current!;
    const g = surface.getContext('2d')!;
    const draw = () => {
      const { width, height, ratio } = sizeOf(surface, into);
      g.setTransform(ratio, 0, 0, ratio, 0, 0);
      g.fillStyle = '#05070e';
      g.fillRect(0, 0, width, height);
      // The picture, 16:9, as large as fits; none in a box too small to hold one (hidden, or squeezed to nothing by the
      // timeline), whose sizes would be nought or negative.
      const fw = Math.min(width - 16, ((height - 16) * 16) / 9);
      const fh = (fw * 9) / 16;
      if (!(fw >= 1 && fh >= 1)) return;
      const [x, y] = [(width - fw) / 2, (height - fh) / 2];
      g.save();
      g.translate(x, y);
      g.beginPath();
      g.rect(0, 0, fw, fh);
      g.clip();
      drawFrame(g, model, fw, fh);
      g.restore();
      g.strokeStyle = 'rgba(130,160,255,0.18)';
      g.strokeRect(x - 0.5, y - 0.5, fw + 1, fh + 1);
    };
    const unframe = app.frames.onFrame(draw);
    const watch = new ResizeObserver(() => app.frames.invalidate());
    watch.observe(into);
    app.frames.invalidate();
    return () => {
      unframe();
      watch.disconnect();
    };
  }, []);
  const under = shownAt(model.line, model.at)[0];
  return (
    <div class="vp">
      <div class="vp-head">
        <span class="vp-name">Program · {model.sequence}</span>
        <span class="vp-clip">{under ? under.name : '—'}</span>
        <span class="vp-tc" data-timecode>
          {clock(model.at, model.line.fps)}
        </span>
      </div>
      <div class="vp-frame" ref={holder}>
        <canvas ref={canvas} aria-label="Program monitor" role="img" />
      </div>
      <div class="vp-transport">
        <TransportBar model={model} app={app} prefix="video" label="Playback" />
        <span class="vp-length">{clock(model.end, model.line.fps)}</span>
      </div>
    </div>
  );
}

/** The media library: bins down the side, the media as test-card tiles; Enter or a double click puts one on the timeline. */
export function MediaView({ app, model }: { app: MoonGlass; model: VideoModel }) {
  useHeard((heard) => model.listenChanges(heard));
  const [bin, setBin] = useState('All media');
  const [filter, setFilter] = useState('');
  const thumbs = useMemo(() => new Map(model.media.map((one) => [one.id, thumbOf(one.look, one.hue)])), []);
  const bins = ['All media', ...new Set(model.media.map((one) => one.bin))];
  const shown = model.media.filter((one) => (bin === 'All media' || one.bin === bin) && one.name.toLowerCase().includes(filter.toLowerCase()));
  const used = (id: string) => model.line.clips.filter((one) => one.source === id).length;
  const move = (event: KeyboardEvent, id: string) => {
    const at = shown.findIndex((one) => one.id === id);
    const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 2, ArrowUp: -2 }[event.key];
    if (event.key === 'Enter') {
      model.insert(id);
      event.preventDefault();
    } else if (step) {
      const next = shown[Math.max(0, Math.min(shown.length - 1, at + step))];
      if (next) {
        app.selection.select(`media:${next.id}`, 'media');
        (event.currentTarget as HTMLElement).parentElement?.querySelector<HTMLElement>(`[data-media="${next.id}"]`)?.focus();
      }
      event.preventDefault();
    }
  };
  return (
    <div class="vm">
      <div class="vm-bins" role="tablist" aria-label="Bins">
        {bins.map((one) => (
          <button key={one} role="tab" aria-selected={one === bin} class="vm-bin" onClick={() => setBin(one)}>
            <span class="vm-folder" aria-hidden="true" />
            {one}
            <small>{one === 'All media' ? model.media.length : model.media.filter((m) => m.bin === one).length}</small>
          </button>
        ))}
      </div>
      <div class="vm-main">
        <input class="vm-filter" placeholder="Search media" value={filter} onInput={(event) => setFilter(event.currentTarget.value)} aria-label="Search media" />
        <div class="vm-tiles">
          {shown.map((one) => (
            <button
              key={one.id}
              type="button"
              class="vm-tile"
              data-media={one.id}
              draggable
              aria-pressed={app.selection.is(`media:${one.id}`)}
              title={`${one.name} · double-click or Enter puts it at the playhead`}
              onClick={() => app.selection.select(`media:${one.id}`, 'media')}
              onDblClick={() => model.insert(one.id)}
              onKeyDown={(event) => move(event, one.id)}
              onDragStart={(event) => event.dataTransfer?.setData('text/x-moonglass-media', one.id)}
            >
              <span class="vm-thumb">
                <img src={thumbs.get(one.id)} alt="" draggable={false} />
                <span class="vm-kind">{one.kind === 'audio' ? '♪' : one.kind === 'graphic' ? 'T' : '▶'}</span>
                <span class="vm-dur">{clock(one.seconds, model.line.fps)}</span>
              </span>
              <span class="vm-name">{one.name}</span>
              <span class="vm-used">{used(one.id) ? `used ${used(one.id)}×` : 'unused'}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/** The effects: Enter or a click gives the chosen one to the selected clip, or takes it off. */
export function EffectsView({ app, model }: { app: MoonGlass; model: VideoModel }) {
  useHeard((heard) => model.listenChanges(heard));
  const clip = model.chosen;
  const toggle = (id: string) => {
    if (!clip) return;
    const has = clip.effects?.includes(id);
    model.changeClip(clip.id, { effects: has ? clip.effects!.filter((one) => one !== id) : [...(clip.effects ?? []), id] }, has ? 'Remove effect' : 'Add effect');
  };
  return (
    <div class="ve">
      <p class="ve-hint">{clip ? `Applied to ${clip.name}` : 'Select a clip on the timeline to give it an effect.'}</p>
      <ul class="ve-list">
        {EFFECTS.map((one) => (
          <li key={one.id}>
            <button type="button" class="ve-item" disabled={!clip || (trackOf(model.line, clip.track)?.kind === 'audio')} aria-pressed={Boolean(clip?.effects?.includes(one.id))} onClick={() => toggle(one.id)}>
              <span class="ve-swatch" data-effect={one.id} />
              <span>
                <b>{one.name}</b>
                <small>{one.about}</small>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p class="ve-hint">{app.selection.kind() === 'clip' ? '' : 'Transitions and keyframes are not in this prototype.'}</p>
    </div>
  );
}

/** The inspector: the selected clip's properties, or the sequence's settings where no clip is selected. */
export function inspectorGrid(model: VideoModel): PropertyGrid {
  return propertyGrid(
    'Inspector',
    (g) => {
      const clip: Clip | undefined = model.chosen;
      if (!clip) {
        g.section(model.sequence);
        g.read('Frame rate', () => `${model.line.fps} fps`);
        g.read('Resolution', () => '1920 × 1080');
        g.read('Length', () => clock(model.end, model.line.fps));
        g.read('Clips', () => model.line.clips.length);
        g.toggle('Ripple edits', () => model.mode === 'ripple', (on) => ((model.mode = on ? 'ripple' : 'free'), model.tell()), 'R');
        g.toggle('Snapping', () => model.snapping, (on) => ((model.snapping = on), model.tell()), 'N');
        g.empty('Select a clip to see its properties.');
        return;
      }
      const audio = trackOf(model.line, clip.track)?.kind === 'audio';
      g.section(clip.name);
      g.text('Name', () => clip.name, (name) => model.changeClip(clip.id, { name }, 'Rename clip'));
      g.read('Track', () => clip.track);
      g.read('Start', () => clock(clip.start, model.line.fps));
      g.number('Duration', () => clip.duration, (duration) => model.show(trimClip(model.line, clip.id, 'end', clip.start + duration, model.mode)), {
        min: 1 / model.line.fps,
        max: clip.length - clip.in,
        step: 1 / model.line.fps,
        unit: 's',
        released: () => model.commit(model.line, 'Trim'),
      });
      g.read('Source in', () => clock(clip.in, model.line.fps));
      if (audio) g.number('Gain', () => clip.gain ?? 0, (gain) => model.changeClip(clip.id, { gain }, 'Gain', false), { min: -24, max: 12, step: 0.5, unit: 'dB', released: () => model.commit(model.line, 'Gain') });
      else g.number('Opacity', () => clip.opacity ?? 1, (opacity) => model.changeClip(clip.id, { opacity }, 'Opacity', false), { min: 0, max: 1, step: 0.01, percent: true, released: () => model.commit(model.line, 'Opacity') });
      if (!audio) g.read('Effects', () => clip.effects?.length ? clip.effects.map((id) => EFFECTS.find((one) => one.id === id)?.name ?? id).join(', ') : 'none');
      g.read('Source', () => model.media.find((one) => one.id === clip.source)?.name ?? '');
    },
    { listen: (heard) => model.listenChanges(heard) },
  );
}

/** Two meters, left and right, for the audio under the playhead, moving while it plays. */
export function Meters({ app, model }: { app: MoonGlass; model: VideoModel }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const surface = canvas.current!;
    const g = surface.getContext('2d')!;
    const held = [0, 0];
    const draw = () => {
      const { width, height, ratio } = sizeOf(surface, surface.parentElement!);
      g.setTransform(ratio, 0, 0, ratio, 0, 0);
      g.clearRect(0, 0, width, height);
      const audio = clipsAt(model.line, model.at).filter((one) => trackOf(model.line, one.track)?.kind === 'audio' && !trackOf(model.line, one.track)?.muted);
      const level = (side: number) => {
        if (!model.playing() || !audio.length) return 0;
        const sum = audio.reduce((total, one) => total + waveOf(Number(idOf(one.source).slice(1)) + side, one.in + model.at - one.start, 0.05, 1)[0]! * 10 ** ((one.gain ?? 0) / 20), 0);
        return Math.min(1, sum * 0.42);
      };
      const top = 16;
      const tall = height - top - 18;
      for (const side of [0, 1]) {
        held[side] = model.playing() ? Math.max(level(side), held[side]! * 0.9) : 0;
        const w = (width - 34) / 2;
        const x = 26 + side * (w + 4);
        g.fillStyle = '#0b1020';
        g.fillRect(x, top, w, tall);
        const lit = held[side]! * tall;
        const ramp = g.createLinearGradient(0, top + tall, 0, top);
        ramp.addColorStop(0, '#2fd18a');
        ramp.addColorStop(0.7, '#e8d23a');
        ramp.addColorStop(1, '#ff4a4a');
        g.fillStyle = ramp;
        g.fillRect(x, top + tall - lit, w, lit);
      }
      g.fillStyle = '#5a6488';
      g.font = '9px ui-monospace, monospace';
      for (const [db, k] of [[0, 1], [-12, 0.6], [-24, 0.3]] as const) g.fillText(String(db), 1, top + tall - k * tall + 3);
      g.fillText('L', 26 + (width - 34) / 4 - 3, height - 5);
      g.fillText('R', 30 + ((width - 34) * 3) / 4 - 3, height - 5);
    };
    const unframe = app.frames.onFrame(draw);
    app.frames.invalidate();
    return unframe;
  }, []);
  return (
    <div class="vmeter">
      <canvas ref={canvas} aria-label="Audio meters" role="img" />
    </div>
  );
}
