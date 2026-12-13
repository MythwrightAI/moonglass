// The video editor's state: the media, the timeline (pure edits from core/timeline.ts) with its undo history, the
// playhead and playback, and the modes (ripple, snapping). Views read it and hear it change; edits go through here.

import type { MoonGlass } from '../../core/app.ts';
import { History } from '../../core/history.ts';
import { idOf } from '../../core/selection.ts';
import type { Clip, EditMode, Timeline, Track } from '../../core/timeline.ts';
import { clipOf, insertClip, lengthOf, onFrame, removeClips, splitAt, trackOf } from '../../core/timeline.ts';
import type { TransportModel } from '../../core/transport.ts';
import type { Effect, Look, MediaItem, Transition, VideoOptions } from './info.ts';
import { EFFECTS, listed, LOOKS, TRANSITIONS } from './info.ts';

export interface Media extends Required<MediaItem> {
  id: string;
  hue: number;
}

const SAMPLE: MediaItem[] = [
  { name: 'Harbour wide', kind: 'video', seconds: 14, bin: 'Footage', look: 'city' },
  { name: 'Bars and tone', kind: 'video', seconds: 10, bin: 'Footage', look: 'bars' },
  { name: 'Aurora drift', kind: 'video', seconds: 18, bin: 'Footage', look: 'gradient' },
  { name: 'Surf close', kind: 'video', seconds: 12, bin: 'Footage', look: 'waves' },
  { name: 'Leader', kind: 'video', seconds: 6, bin: 'Footage', look: 'countdown' },
  { name: 'Lower third', kind: 'graphic', seconds: 8, bin: 'Graphics', look: 'title' },
  { name: 'Score: Night swim', kind: 'audio', seconds: 40, bin: 'Audio', look: 'tone' },
  { name: 'Room tone', kind: 'audio', seconds: 30, bin: 'Audio', look: 'tone' },
];

const hueOf = (text: string) => [...text].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);

/** The media of the options (or the sample's), each with an id, a bin, a look and a colour. */
export function mediaOf(options: VideoOptions): Media[] {
  const given = options.media.length ? options.media : SAMPLE;
  return given.map((one, i) => {
    const look: Look = one.look && LOOKS.includes(one.look) ? one.look : one.kind === 'audio' ? 'tone' : one.kind === 'graphic' ? 'title' : LOOKS[hueOf(one.name) % 5]!;
    return { id: `m${i + 1}`, name: one.name, kind: one.kind, seconds: Math.max(1, one.seconds), bin: one.bin ?? (one.kind === 'audio' ? 'Audio' : one.kind === 'graphic' ? 'Graphics' : 'Footage'), look, hue: hueOf(one.name) };
  });
}

/** The tracks the options ask for: V1… with the highest on top, then A1…. */
export function tracksOf(options: VideoOptions): Track[] {
  const video = Math.max(1, Math.min(8, Math.round(options.tracks.video)));
  const audio = Math.max(0, Math.min(8, Math.round(options.tracks.audio)));
  return [...Array.from({ length: video }, (_, i) => ({ id: `V${video - i}`, kind: 'video' as const, name: `V${video - i}` })), ...Array.from({ length: audio }, (_, i) => ({ id: `A${i + 1}`, kind: 'audio' as const, name: `A${i + 1}` }))];
}

/** The sample's cut: a short sequence on V1, a title over it on V2, music and room tone below. */
function sampleClips(media: Media[], tracks: Track[], fps: number): Timeline {
  let line: Timeline = { tracks, clips: [], fps, next: 1 };
  const put = (name: string, track: string, at: number, inAt: number, duration: number) => {
    const one = media.find((m) => m.name === name);
    if (!one || !trackOf(line, track)) return;
    line = insertClip(line, { duration, in: inAt, length: one.seconds, source: one.id, name: one.name, hue: one.hue, ...(one.kind === 'audio' ? { gain: 0 } : { opacity: 1 }) }, track, at, 'free').line;
  };
  put('Leader', 'V1', 0, 2, 3);
  put('Harbour wide', 'V1', 3, 1, 6);
  put('Aurora drift', 'V1', 9, 3, 5);
  put('Surf close', 'V1', 14, 0, 4.5);
  put('Bars and tone', 'V1', 20, 0, 3);
  put('Lower third', 'V2', 4.5, 0, 4);
  put('Lower third', 'V2', 15, 1, 3);
  put('Score: Night swim', 'A1', 3, 0, 20.5);
  put('Room tone', 'A2', 0, 4, 9);
  put('Room tone', 'A2', 12, 0, 11);
  return line;
}

type Heard = () => void;

export class VideoModel implements TransportModel {
  readonly media: Media[];
  readonly history: History<Timeline>;
  line: Timeline;
  /** Where the playhead is, in seconds. */
  at = 0;
  mode: EditMode;
  snapping: boolean;
  readonly sequence: string;
  readonly speeds = [0.5, 1, 2, 4] as const;
  private rate = 1;
  /** Which way it plays: 1 forward, -1 back (J). */
  private direction = 1;
  private running = false;
  private heard = new Set<Heard>();
  private changes = new Set<Heard>();
  private readonly app: MoonGlass;
  /** The effects and transitions the Effects panel lists, as the options chose them. */
  readonly effects: readonly Effect[];
  readonly transitions: readonly Transition[];
  /** How long a transition takes, in seconds. */
  readonly transitionSeconds: number;

  constructor(app: MoonGlass, options: VideoOptions) {
    this.app = app;
    this.effects = listed(EFFECTS, options.effects);
    this.transitions = listed(TRANSITIONS, options.transitions);
    this.transitionSeconds = Number.isFinite(options.transitionSeconds) ? Math.max(0.1, Math.min(10, options.transitionSeconds)) : 1;
    this.media = mediaOf(options);
    const tracks = tracksOf(options);
    const fps = Math.max(1, Math.min(120, Math.round(options.fps)));
    this.line = options.sample && !options.media.length ? sampleClips(this.media, tracks, fps) : { tracks, clips: [], fps, next: 1 };
    this.history = new History(this.line, 'Open');
    this.mode = options.ripple ? 'ripple' : 'free';
    this.snapping = options.snapping;
    this.sequence = options.sequence;
    this.at = this.line.clips.length ? 5.2 : 0;
    app.frames.keepGoing(() => this.tick());
    app.selection.listen(() => this.tell());
  }

  /** Hears every change, the playhead moving in playback too (the transport, the preview, the timeline). */
  listen(heard: Heard): () => void {
    this.heard.add(heard);
    return () => this.heard.delete(heard);
  }

  /** Hears the edits, the selection and the modes, and not the playhead moving in playback (the inspector). */
  listenChanges(heard: Heard): () => void {
    this.changes.add(heard);
    return () => this.changes.delete(heard);
  }

  tell(): void {
    for (const one of this.heard) one();
    for (const one of this.changes) one();
    this.app.frames.invalidate();
  }

  /** The clip selected, if a clip is. */
  get chosen(): Clip | undefined {
    const pick = this.app.selection.current;
    return pick?.startsWith('clip:') ? clipOf(this.line, idOf(pick)) : undefined;
  }

  get end(): number {
    return Math.max(lengthOf(this.line), 1);
  }

  /** Shows a timeline while a drag is under way, without a step in the history. */
  show(line: Timeline): void {
    if (line === this.line) return;
    this.line = line;
    this.tell();
  }

  /** Makes a timeline the new state, one step in the history. */
  commit(line: Timeline, label: string): void {
    this.line = line;
    this.history.push(line, label);
    this.tell();
  }

  undo(): boolean {
    const back = this.history.undo();
    if (!back) return false;
    this.line = back;
    this.tell();
    return true;
  }

  redo(): boolean {
    const again = this.history.redo();
    if (!again) return false;
    this.line = again;
    this.tell();
    return true;
  }

  split(): boolean {
    const chosen = this.chosen;
    const only = chosen && chosen.start < this.at && this.at < chosen.start + chosen.duration ? [chosen.id] : [];
    const { line, made } = splitAt(this.line, this.at, only);
    if (!made.length) return false;
    this.commit(line, 'Split');
    return true;
  }

  remove(ripple: boolean): boolean {
    const chosen = this.chosen;
    if (!chosen) return false;
    this.commit(removeClips(this.line, [chosen.id], ripple || this.mode === 'ripple' ? 'ripple' : 'free'), ripple ? 'Ripple delete' : 'Delete');
    this.app.selection.select(null);
    return true;
  }

  /** Puts a media item on the timeline at the playhead, on the first track of its kind (or `track`). */
  insert(id: string, track?: string, at = this.at): boolean {
    const one = this.media.find((m) => m.id === id);
    if (!one) return false;
    const kind = one.kind === 'audio' ? 'audio' : 'video';
    const target = track && trackOf(this.line, track)?.kind === kind ? track : (one.kind === 'graphic' ? this.line.tracks.find((t) => t.kind === 'video') : [...this.line.tracks].reverse().find((t) => t.kind === kind))?.id;
    if (!target) return false;
    const made = insertClip(this.line, { duration: Math.min(one.seconds, one.kind === 'audio' ? 12 : 5), in: 0, length: one.seconds, source: one.id, name: one.name, hue: one.hue, ...(kind === 'audio' ? { gain: 0 } : { opacity: 1 }) }, target, at, this.mode);
    if (!made.id) return false;
    this.commit(made.line, 'Insert');
    this.app.selection.select(`clip:${made.id}`, 'media');
    return true;
  }

  /** Changes the selected clip as the inspector asks; one step in the history once it is let go. */
  changeClip(id: string, change: Partial<Clip>, label = 'Change clip', step = true): void {
    const line = { ...this.line, clips: this.line.clips.map((one) => (one.id === id ? { ...one, ...change } : one)) };
    if (step) this.commit(line, label);
    else this.show(line);
  }

  toggleTrack(id: string, what: 'muted' | 'locked'): void {
    this.commit({ ...this.line, tracks: this.line.tracks.map((one) => (one.id === id ? { ...one, [what]: !one[what] } : one)) }, what === 'muted' ? 'Mute track' : 'Lock track');
  }

  // The transport.
  playing(): boolean {
    return this.running;
  }

  play(on: boolean): void {
    if (on && this.at >= this.end - 1e-6 && this.direction > 0) this.at = 0;
    this.running = on;
    if (on) this.app.frames.invalidate();
    this.tell();
  }

  /** J, K and L: back, stop, forward; pressed again, faster. */
  shuttle(way: -1 | 0 | 1): void {
    if (way === 0) return this.play(false);
    if (this.running && this.direction === way) this.rate = Math.min(4, this.rate * 2);
    else this.rate = 1;
    this.direction = way;
    this.play(true);
  }

  step(): void {
    this.running = false;
    this.seek(this.at + 1 / this.line.fps);
  }

  back(): void {
    this.running = false;
    this.seek(this.at - 1 / this.line.fps);
  }

  speed(): number {
    return this.rate;
  }

  setSpeed(speed: number): void {
    this.rate = speed;
    this.tell();
  }

  seek(at: number): void {
    this.at = Math.max(0, Math.min(this.end, onFrame(at, this.line.fps)));
    this.tell();
  }

  readonly timeline = {
    from: () => 0,
    to: () => this.end,
    at: () => this.at,
    seek: (at: number) => this.seek(at),
    label: (at: number) => clock(at, this.line.fps),
    step: 0.04,
  };

  private last = 0;
  /** A frame of playback; whether frames are to keep coming. */
  private tick(): boolean {
    if (!this.running) {
      this.last = 0;
      return false;
    }
    const now = performance.now();
    const dt = this.last ? Math.min(0.1, (now - this.last) / 1000) : 0;
    this.last = now;
    const next = this.at + dt * this.rate * this.direction;
    if (next >= this.end || next <= 0) {
      this.at = Math.max(0, Math.min(this.end, next));
      this.running = false;
      this.last = 0;
    } else this.at = next;
    for (const one of this.heard) one();
    return this.running;
  }
}

/** A time as the transport shows it, `MM:SS:FF`. */
export function clock(time: number, fps: number): string {
  const frames = Math.max(0, Math.round(time * fps));
  const s = Math.floor(frames / fps);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${two(Math.floor(s / 60))}:${two(s % 60)}:${two(frames % fps)}`;
}
