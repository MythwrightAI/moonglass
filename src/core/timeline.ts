// A video editor's timeline as plain data and pure functions: tracks, clips cut from sources, and the edits people
// make with them (drag, trim at either edge, split at the playhead, delete), each in two modes: free (a clip goes
// where it is put, and never over another) and ripple (what comes after on the track moves up or down to close the
// gap or make room). Times are in seconds and land on frames.
//
// Each edit takes a timeline and gives a new one; a drag calls it again with the timeline from before the drag, so
// calling it off is giving that one back. The video template draws it (src/templates/video/).

export type TrackKind = 'video' | 'audio';
export type EditMode = 'free' | 'ripple';

export interface Track {
  id: string;
  kind: TrackKind;
  name: string;
  muted?: boolean;
  locked?: boolean;
}

export interface Clip {
  id: string;
  track: string;
  /** Where it starts on the timeline. */
  start: number;
  duration: number;
  /** Where in its source it starts. */
  in: number;
  /** How long its source is: a trim cannot reach past it. */
  length: number;
  source: string;
  name: string;
  /** A colour for it, as a hue. */
  hue: number;
  /** 0 to 1 (video). */
  opacity?: number;
  /** In decibels (audio). */
  gain?: number;
  /** Effects applied, by name. */
  effects?: string[];
  /** How it comes in over its first moments, by name (a cross dissolve, a dip to black). */
  transition?: string;
}

export interface Timeline {
  /** Top to bottom as drawn: the video tracks (the top one over the others), then the audio. */
  tracks: Track[];
  clips: Clip[];
  fps: number;
  /** The number the next clip made by a split or an insert is given. */
  next: number;
}

/** A time put on the nearest frame. */
export function onFrame(time: number, fps: number): number {
  return Math.round(time * fps) / fps;
}

/** The shortest a clip may be: one frame. */
export const least = (line: Timeline) => 1 / line.fps;

const end = (clip: Clip) => clip.start + clip.duration;
const tidy = (n: number, fps: number) => Number(onFrame(n, fps).toFixed(6));

/** A time as a timecode, `HH:MM:SS:FF`. */
export function timecode(time: number, fps: number): string {
  const frames = Math.max(0, Math.round(time * fps));
  const f = frames % fps;
  const s = Math.floor(frames / fps);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${two(Math.floor(s / 3600))}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}:${two(f)}`;
}

export const trackOf = (line: Timeline, id: string) => line.tracks.find((one) => one.id === id);
export const clipOf = (line: Timeline, id: string) => line.clips.find((one) => one.id === id);

/** The clips on a track, earliest first, leaving out `except`. */
export function onTrack(line: Timeline, track: string, except?: string): Clip[] {
  return line.clips.filter((one) => one.track === track && one.id !== except).sort((a, b) => a.start - b.start);
}

/** Where the last clip ends. */
export function lengthOf(line: Timeline): number {
  return line.clips.reduce((most, one) => Math.max(most, end(one)), 0);
}

/** The clips under a time. */
export function clipsAt(line: Timeline, time: number): Clip[] {
  return line.clips.filter((one) => one.start <= time + 1e-9 && time < end(one) - 1e-9);
}

/** The clip shown at a time: the one on the highest video track there. */
export function shownAt(line: Timeline, time: number): Clip[] {
  const at = clipsAt(line, time);
  return line.tracks.filter((one) => one.kind === 'video').flatMap((track) => at.filter((clip) => clip.track === track.id));
}

/** The times a drag sticks to: the start, the playhead, and each clip's edges but those of `except`. */
export function snapPoints(line: Timeline, playhead: number, except: readonly string[] = []): number[] {
  const points = new Set([0, playhead]);
  for (const one of line.clips) if (!except.includes(one.id)) points.add(one.start).add(end(one));
  return [...points].sort((a, b) => a - b);
}

/** The point nearest `time` within `within` seconds, or `time` itself. */
export function snapTo(time: number, points: readonly number[], within: number): number {
  let best = time;
  let gap = within;
  for (const one of points) {
    if (Math.abs(one - time) <= gap) {
      best = one;
      gap = Math.abs(one - time);
    }
  }
  return best;
}

/** The edit points, every clip's edges, for going from one to the next. */
export function editPoints(line: Timeline): number[] {
  return snapPoints(line, 0).filter((one, i, all) => i === 0 || one - all[i - 1]! > 1e-9);
}

/** The start nearest `start` where a clip `duration` long fits among `others` (on one track, earliest first). */
export function freePlace(others: readonly Clip[], start: number, duration: number): number {
  let best = Infinity;
  let place = Math.max(0, start);
  let from = 0;
  for (const gap of [...others.map((one) => ({ to: one.start, next: end(one) })), { to: Infinity, next: Infinity }]) {
    if (gap.to - from >= duration - 1e-9) {
      const at = Math.min(Math.max(start, from), gap.to - duration);
      if (Math.abs(at - start) < best) {
        best = Math.abs(at - start);
        place = at;
      }
    }
    from = Math.max(from, gap.next);
  }
  return place;
}

/** Clips on `track` starting at or after `from` moved by `by`. */
function shifted(clips: readonly Clip[], track: string, from: number, by: number, fps: number, except?: string): Clip[] {
  if (!by) return [...clips];
  return clips.map((one) => (one.track === track && one.id !== except && one.start >= from - 1e-9 ? { ...one, start: tidy(one.start + by, fps) } : one));
}

/** Where a ripple insert at `at` lands on a track: on the nearer edge of a clip it falls inside. */
function insertPoint(others: readonly Clip[], at: number): number {
  const inside = others.find((one) => one.start < at - 1e-9 && at < end(one) - 1e-9);
  if (!inside) return Math.max(0, at);
  return at - inside.start < end(inside) - at ? inside.start : end(inside);
}

/**
 * A clip moved to start at `start` on `track` (a track of its own kind; another is refused). Free: it lands in the
 * nearest place it fits. Ripple: the gap it leaves closes, and what comes after where it lands moves up to make room.
 */
export function moveClip(line: Timeline, id: string, start: number, track: string, mode: EditMode): Timeline {
  const clip = clipOf(line, id);
  const from = clip && trackOf(line, clip.track);
  const to = trackOf(line, track);
  if (!clip || !from || !to || from.kind !== to.kind || to.locked) return line;
  const wanted = Math.max(0, onFrame(start, line.fps));
  if (mode === 'free') {
    const at = tidy(freePlace(onTrack(line, track, id), wanted, clip.duration), line.fps);
    return { ...line, clips: line.clips.map((one) => (one.id === id ? { ...one, start: at, track } : one)) };
  }
  // Ripple: close the gap where it was, then open one where it goes.
  const closed = shifted(line.clips, clip.track, end(clip), -clip.duration, line.fps, id);
  const others = closed.filter((one) => one.track === track && one.id !== id).sort((a, b) => a.start - b.start);
  const at = tidy(insertPoint(others, wanted), line.fps);
  const opened = shifted(closed, track, at, clip.duration, line.fps, id);
  return { ...line, clips: opened.map((one) => (one.id === id ? { ...one, start: at, track } : one)) };
}

/**
 * A clip's edge moved to `to` (a time on the timeline), held to its source and to a frame at the least. Free: an edge
 * stops at the clip beside it. Ripple: the clip's start stays where it is and what comes after moves with the change.
 */
export function trimClip(line: Timeline, id: string, edge: 'start' | 'end', to: number, mode: EditMode): Timeline {
  const clip = clipOf(line, id);
  if (!clip || trackOf(line, clip.track)?.locked) return line;
  const min = least(line);
  const others = onTrack(line, clip.track, id);
  const time = onFrame(to, line.fps);
  let changed: Clip;
  let shift = 0;
  if (edge === 'end') {
    let most = clip.start + clip.length - clip.in;
    if (mode === 'free') most = Math.min(most, others.find((one) => one.start >= end(clip) - 1e-9)?.start ?? Infinity);
    const now = Math.min(most, Math.max(clip.start + min, time));
    changed = { ...clip, duration: tidy(now - clip.start, line.fps) };
    shift = mode === 'ripple' ? changed.duration - clip.duration : 0;
  } else if (mode === 'free') {
    const before = [...others].reverse().find((one) => end(one) <= clip.start + 1e-9);
    const lowest = Math.max(before ? end(before) : 0, clip.start - clip.in);
    const now = Math.max(lowest, Math.min(end(clip) - min, time));
    const by = now - clip.start;
    changed = { ...clip, start: tidy(now, line.fps), in: tidy(clip.in + by, line.fps), duration: tidy(clip.duration - by, line.fps) };
  } else {
    // The content's start is trimmed; the clip keeps its place and the rest closes up behind it.
    const by = Math.max(-clip.in, Math.min(clip.duration - min, time - clip.start));
    changed = { ...clip, in: tidy(clip.in + by, line.fps), duration: tidy(clip.duration - by, line.fps) };
    shift = -by;
  }
  const clips = shifted(line.clips, clip.track, end(clip), shift, line.fps, id).map((one) => (one.id === id ? changed : one));
  return { ...line, clips };
}

/**
 * The clips under `time` cut in two there: those named in `only` where any are named, else every clip there on a
 * track that is not locked. Each second half is a new clip; both halves keep at least a frame.
 */
export function splitAt(line: Timeline, time: number, only: readonly string[] = []): { line: Timeline; made: string[] } {
  const at = onFrame(time, line.fps);
  const min = least(line);
  let next = line.next;
  const made: string[] = [];
  const clips: Clip[] = [];
  for (const one of line.clips) {
    const cut = (!only.length || only.includes(one.id)) && !trackOf(line, one.track)?.locked && at - one.start >= min - 1e-9 && end(one) - at >= min - 1e-9;
    if (!cut) {
      clips.push(one);
      continue;
    }
    const first = tidy(at - one.start, line.fps);
    const id = `c${next}`;
    next += 1;
    made.push(id);
    clips.push({ ...one, duration: first }, { ...one, id, start: tidy(at, line.fps), in: tidy(one.in + first, line.fps), duration: tidy(one.duration - first, line.fps) });
  }
  return { line: { ...line, clips, next }, made };
}

/** Clips taken away. Free: their places stay empty. Ripple: what came after each moves up to close its gap. */
export function removeClips(line: Timeline, ids: readonly string[], mode: EditMode): Timeline {
  const going = line.clips.filter((one) => ids.includes(one.id) && !trackOf(line, one.track)?.locked).sort((a, b) => b.start - a.start);
  let clips = line.clips.filter((one) => !going.includes(one));
  if (mode === 'ripple') for (const one of going) clips = shifted(clips, one.track, end(one), -one.duration, line.fps);
  return { ...line, clips };
}

/** A new clip put on `track` at `at`, free or rippling what comes after; it is given the next id. */
export function insertClip(line: Timeline, clip: Omit<Clip, 'id' | 'track' | 'start'>, track: string, at: number, mode: EditMode): { line: Timeline; id: string } {
  const id = `c${line.next}`;
  const into = trackOf(line, track);
  if (!into || into.locked) return { line, id: '' };
  const others = onTrack(line, track);
  const wanted = Math.max(0, onFrame(at, line.fps));
  if (mode === 'free') {
    const start = tidy(freePlace(others, wanted, clip.duration), line.fps);
    return { line: { ...line, next: line.next + 1, clips: [...line.clips, { ...clip, id, track, start }] }, id };
  }
  const start = tidy(insertPoint(others, wanted), line.fps);
  const clips = shifted(line.clips, track, start, clip.duration, line.fps);
  return { line: { ...line, next: line.next + 1, clips: [...clips, { ...clip, id, track, start }] }, id };
}

/** Whether two clips on one track overlap anywhere: never, after any edit here. */
export function overlaps(line: Timeline): boolean {
  return line.tracks.some((track) => {
    const clips = onTrack(line, track.id);
    return clips.some((one, i) => i > 0 && one.start < end(clips[i - 1]!) - 1e-6);
  });
}
