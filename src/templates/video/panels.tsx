// The video editor's panels beside the timeline: the preview with its transport, the media library, the effects, the
// inspector and the audio meters. Each reads the model and hears it change; edits go through the model.

import { leastWords } from '../../preact/scale.ts';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../../core/app.ts';
import { propertyGrid } from '../../core/props.ts';
import type { PropertyGrid } from '../../core/props.ts';
import { idOf } from '../../core/selection.ts';
import type { Clip } from '../../core/timeline.ts';
import { clipsAt, shownAt, trackOf, trimClip } from '../../core/timeline.ts';
import { TransportBar, useHeard } from '../../preact/index.ts';
import { keptOf, underBody } from '../../nav/index.ts';
import { atLeast, drawLook, thumbOf, waveOf } from './looks.ts';
import { EFFECTS, entering, TRANSITIONS } from './info.ts';
import type { VideoModel } from './model.ts';
import { clock } from './model.ts';
import { tooltip } from '../../core/tooltip.ts';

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
    // A transition coming in: how far it has come, 0 to 1, and what it does to the clip.
    const t = entering(clip, model.at, model.transitionSeconds);
    const kind = t === null ? null : clip.transition;
    g.save();
    g.globalAlpha = (clip.opacity ?? 1) * (kind === 'dissolve' ? t! : kind === 'dip-black' || kind === 'dip-white' ? Math.max(0, t! * 2 - 1) : 1);
    if (kind === 'wipe') {
      g.beginPath();
      g.rect(0, 0, w * t!, h);
      g.clip();
    }
    if (kind === 'slide') g.translate(w * (1 - t!), 0);
    const filters = (clip.effects ?? []).map((id) => EFFECTS.find((one) => one.id === id)?.filter).filter(Boolean);
    if (filters.length && 'filter' in g) g.filter = filters.join(' ');
    drawLook(g, media.look, w, h, clip.in + (model.at - clip.start), media.hue);
    if (clip.effects?.includes('vignette')) {
      g.filter = 'none';
      const shade = g.createRadialGradient(w / 2, h / 2, atLeast(0, h * 0.3), w / 2, h / 2, atLeast(0, h * 0.85));
      shade.addColorStop(0, 'rgba(0,0,0,0)');
      shade.addColorStop(1, 'rgba(0,0,0,0.75)');
      g.fillStyle = shade;
      g.fillRect(0, 0, w, h);
    }
    g.restore();
    // A dip: the first half goes to black (or white) over what is beneath, the second half comes up from it.
    if (kind === 'dip-black' || kind === 'dip-white') {
      g.save();
      g.globalAlpha = 1 - Math.abs(t! * 2 - 1);
      g.fillStyle = kind === 'dip-black' ? '#000' : '#fff';
      g.fillRect(0, 0, w, h);
      g.restore();
    }
  }
}

export function Preview({ app, model }: { app: MoonGlass; model: VideoModel }) {
  const holder = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const head = useRef<HTMLDivElement>(null);
  const foot = useRef<HTMLDivElement>(null);
  useHeard((heard) => model.listen(heard));
  useEffect(() => {
    const into = holder.current!;
    const surface = canvas.current!;
    const g = surface.getContext('2d')!;
    const draw = () => {
      const { width, height, ratio } = sizeOf(surface, into);
      g.setTransform(ratio, 0, 0, ratio, 0, 0);
      // The monitor's dark ground: the whole monitor beside the panels; under them, only the room no panel covers,
      // which `.vp-ground` darkens, so the gaps between panels show the page as they did.
      const under = underBody(into) !== null;
      g.clearRect(0, 0, width, height);
      if (!under) {
        g.fillStyle = '#05070e';
        g.fillRect(0, 0, width, height);
      }
      // The picture, 16:9, as large as fits in the room it was fitted into: where the panels lie over the monitor
      // (decision 0164), the room no panel covered then, between the head and the transport, kept as panels move;
      // beside them, the whole monitor. None in a box too small to hold one (hidden, or squeezed to nothing by the
      // timeline), whose sizes would be nought or negative.
      const room = keptOf(into);
      const above = under ? (head.current?.offsetHeight ?? 0) : 0;
      const below = under ? (foot.current?.offsetHeight ?? 0) : 0;
      const box = { x: room.x + 8, y: room.y + above + 8, width: room.width - 16, height: room.height - above - below - 16 };
      const fw = Math.min(box.width, (box.height * 16) / 9);
      const fh = (fw * 9) / 16;
      if (!(fw >= 1 && fh >= 1)) return;
      const [x, y] = [box.x + (box.width - fw) / 2, box.y + (box.height - fh) / 2];
      surface.dataset.picture = [x, y, fw, fh].map((one) => one.toFixed(1)).join(' ');
      g.save();
      g.translate(x, y);
      g.beginPath();
      g.rect(0, 0, fw, fh);
      g.clip();
      drawFrame(g, model, fw, fh);
      g.restore();
      // On the monitor's own dark ground in every look, where a light look's line would be a bright frame.
      g.strokeStyle = 'rgba(255, 255, 255, 0.14)';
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
      <div class="vp-head" ref={head}>
        <span class="vp-name">Program · {model.sequence}</span>
        <span class="vp-clip">{under ? under.name : '—'}</span>
        <span class="vp-tc" data-timecode>
          {clock(model.at, model.line.fps)}
        </span>
      </div>
      <div class="vp-ground" aria-hidden="true" />
      <div class="vp-frame" ref={holder}>
        <canvas ref={canvas} aria-label="Program monitor" role="img" />
      </div>
      <div class="vp-transport" ref={foot}>
        <TransportBar model={model} app={app} prefix="video" label="Playback" duration={clock(model.end, model.line.fps)} />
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
        <input spellcheck={false} class="vm-filter" placeholder="Search media" value={filter} onInput={(event) => setFilter(event.currentTarget.value)} aria-label="Search media" />
        <div class="vm-tiles">
          {shown.map((one) => (
            <button
              key={one.id}
              type="button"
              class="vm-tile"
              data-media={one.id}
              draggable
              aria-pressed={app.selection.is(`media:${one.id}`)}
              {...tooltip(`${one.name}: double-click or Enter puts it at the playhead`)}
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

/** The effects and transitions the options chose: a click (or Enter) gives one to the selected clip, or takes it off. */
export function EffectsView({ model }: { app: MoonGlass; model: VideoModel }) {
  useHeard((heard) => model.listenChanges(heard));
  const clip = model.chosen;
  const visual = Boolean(clip) && trackOf(model.line, clip!.track)?.kind !== 'audio';
  const toggle = (id: string) => {
    if (!clip) return;
    const has = clip.effects?.includes(id);
    model.changeClip(clip.id, { effects: has ? clip.effects!.filter((one) => one !== id) : [...(clip.effects ?? []), id] }, has ? 'Remove effect' : 'Add effect');
  };
  const transition = (id: string) => {
    if (!clip) return;
    const has = clip.transition === id;
    model.changeClip(clip.id, { transition: has ? undefined : id }, has ? 'Remove transition' : 'Add transition');
  };
  const item = (id: string, name: string, about: string, on: boolean, pick: () => void, swatch: Record<string, string>) => (
    <li key={id}>
      <button type="button" class="ve-item" disabled={!visual} aria-pressed={on} onClick={pick}>
        <span class="ve-swatch" {...swatch} />
        <span>
          <b>{name}</b>
          <small>{about}</small>
        </span>
      </button>
    </li>
  );
  return (
    <div class="ve">
      <p class="ve-hint">{clip ? `Applied to ${clip.name}` : 'Select a clip on the timeline to give it an effect.'}</p>
      {model.effects.length > 0 && (
        <>
          <h3 class="ve-head">Effects</h3>
          <ul class="ve-list" data-list="effects">
            {model.effects.map((one) => item(one.id, one.name, one.about, Boolean(clip?.effects?.includes(one.id)), () => toggle(one.id), { 'data-effect': one.id, style: one.filter ? `filter: ${one.filter.replace(/blur\(\d+px\)/, 'blur(2px)')}` : '' }))}
          </ul>
        </>
      )}
      {model.transitions.length > 0 && (
        <>
          <h3 class="ve-head">Transitions</h3>
          <ul class="ve-list" data-list="transitions">
            {model.transitions.map((one) => item(one.id, one.name, one.about, clip?.transition === one.id, () => transition(one.id), { 'data-transition': one.id }))}
          </ul>
          <p class="ve-hint">A transition brings the clip in over its first {model.transitionSeconds} s.</p>
        </>
      )}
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
      if (!audio) g.read('Transition', () => TRANSITIONS.find((one) => one.id === clip.transition)?.name ?? 'none');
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
      g.font = `${Math.max(leastWords(g.canvas), 9)}px ui-monospace, monospace`;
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
