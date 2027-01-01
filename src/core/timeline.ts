// A timeline as plain data and pure functions: tracks, what stands on them (a span, or a clip cut from a source), and the
// edits people make with them (drag, trim at either edge, split at the playhead, delete), each in two modes: free (a clip goes
// where it is put, and never over another) and ripple (what comes after on the track moves up or down to close the
// gap or make room). Times are in seconds and land on frames.
//
// Beside the spans a line may hold moments (decision 0235): what happens at one time, on a track, on its own or belonging
// to a span. One that belongs goes with its span and is held inside it, and no edit but taking away loses one.
//
// Each edit takes a timeline and gives a new one; a drag calls it again with the timeline from before the drag, so
// calling it off is giving that one back. `TimelineView` draws it; the video template is one over clips of media.

/** What a track holds, by the app's own word (`video`, `audio`): a span goes only to tracks of its own kind. */
export type TrackKind = string;
export type EditMode = 'free' | 'ripple';

export interface Track {
  id: string;
  kind?: TrackKind;
  name: string;
  muted?: boolean;
  locked?: boolean;
}

/** Something that lasts, on a track. */
export interface Span {
  id: string;
  track: string;
  /** Where it starts on the timeline. */
  start: number;
  duration: number;
  name: string;
  /** One of the look's eight colours, 1 to 8; the track's own where none is said. */
  tone?: number;
  /** Where in its source it starts, and how long that is: a trim cannot reach past either end. None is cut from nothing. */
  in?: number;
  length?: number;
}

/** A span cut from a source, as a video editor's. */
export interface Clip extends Span {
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

/** Something that happens at one time, on a track. Its id is no span's. */
export interface Moment {
  id: string;
  track: string;
  /** When it is on the timeline. */
  at: number;
  name: string;
  /** One of the look's eight colours, 1 to 8. */
  tone?: number;
  /** The span it belongs to, by its id: it goes with that span and stays inside it. One that is not there counts as none. */
  span?: string;
}

export interface Timeline<S extends Span = Clip> {
  /** Top to bottom as drawn: the video tracks (the top one over the others), then the audio. */
  tracks: Track[];
  clips: S[];
  /** What happens at one time, beside what lasts; none where the key is left out. */
  moments?: Moment[];
  /** How many steps a second has: every time lands on one. 1 where what is counted is whole (steps, days). */
  fps: number;
  /** The number the next clip made by a split or an insert, or the next moment added, is given. */
  next: number;
}

/** A time put on the nearest frame. */
export function onFrame(time: number, fps: number): number {
  return Math.round(time * fps) / fps;
}

/** The shortest a clip may be: one frame. */
export const least = (line: Pick<Timeline<Span>, 'fps'>) => 1 / line.fps;

const end = (clip: Span) => clip.start + clip.duration;
const tidy = (n: number, fps: number) => Number(onFrame(n, fps).toFixed(6));

/** A time as a timecode, `HH:MM:SS:FF`. */
export function timecode(time: number, fps: number): string {
  const frames = Math.max(0, Math.round(time * fps));
  const f = frames % fps;
  const s = Math.floor(frames / fps);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${two(Math.floor(s / 3600))}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}:${two(f)}`;
}

export const trackOf = (line: Timeline<Span>, id: string) => line.tracks.find((one) => one.id === id);
export const clipOf = <S extends Span>(line: Timeline<S>, id: string) => line.clips.find((one) => one.id === id);

/** The clips on a track, earliest first, leaving out `except`. */
export function onTrack<S extends Span>(line: Timeline<S>, track: string, except?: string): S[] {
  return line.clips.filter((one) => one.track === track && one.id !== except).sort((a, b) => a.start - b.start);
}

export const momentOf = (line: Timeline<Span>, id: string) => line.moments?.find((one) => one.id === id);

/** The span a moment belongs to, where it names one that is there. */
const ownerOf = <S extends Span>(line: Timeline<S>, moment: Pick<Moment, 'span'>) => (moment.span === undefined ? undefined : clipOf(line, moment.span));

/** A time for a moment: on a step, never before 0, and inside the span it belongs to. */
const held = (at: number, owner: Span | undefined, fps: number) => tidy(owner ? Math.min(end(owner), Math.max(owner.start, at)) : Math.max(0, at), fps);

/**
 * The number of the next id made with `prefix`, from `line.next` on, passing over what a moment is called or names as its
 * span, and over `taken`.
 */
function freeNumber(line: Timeline<Span>, prefix: string, from: number, taken: readonly Span[] = []): number {
  const used = new Set([...taken.map((one) => one.id), ...(line.moments ?? []).flatMap((one) => [one.id, one.span])]);
  let n = from;
  while (used.has(`${prefix}${n}`)) n += 1;
  return n;
}

/** Where a time goes as room `by` long opens at `from`, or, less than 0, as the stretch that long from `from` is closed. */
function roomAt(at: number, from: number, by: number): number {
  if (by >= 0) return at >= from - 1e-9 ? at + by : at;
  return at >= from - by - 1e-9 ? at + by : Math.min(at, from);
}

/**
 * `next`, an edit of the spans of `before`, with the moments brought after it. One that belongs to a span goes by as far as
 * the span's start went (what is in the span `trimmed` names goes as far as that says), held in the span and on its track;
 * a free one goes where `free` says for its track.
 */
function withMoments<S extends Span>(before: Timeline<S>, next: Timeline<S>, free?: (at: number, track: string) => number, trimmed?: { id: string; by: number }): Timeline<S> {
  if (!before.moments) return next;
  // Looked up once: a drag asks this of every moment each time the pointer moves.
  const [olds, news] = [before, next].map((line) => new Map(line.clips.map((one) => [one.id, one])));
  const moments = before.moments.map((one) => {
    const was = one.span === undefined ? undefined : olds!.get(one.span);
    const now = was && news!.get(was.id);
    const at = now ? held(one.at + (trimmed?.id === now.id ? trimmed.by : now.start - was.start), now, next.fps) : free ? tidy(free(one.at, one.track), next.fps) : one.at;
    const track = now ? now.track : one.track;
    return at === one.at && track === one.track ? one : { ...one, at, track };
  });
  return { ...next, moments };
}

/**
 * A moment put on `track` at `at`, and given the next id. One that belongs to a span stands on that span's track, held
 * from its start to its end. A locked track takes none: the line is given back, and no id.
 */
export function addMoment<S extends Span>(line: Timeline<S>, moment: Omit<Moment, 'id' | 'track' | 'at'>, track: string, at: number): { line: Timeline<S>; id: string } {
  const owner = ownerOf(line, moment);
  const into = trackOf(line, owner?.track ?? track);
  if (!into || into.locked) return { line, id: '' };
  const n = freeNumber(line, 'm', line.next, line.clips);
  const made: Moment = { ...moment, id: `m${n}`, track: into.id, at: held(onFrame(at, line.fps), owner, line.fps) };
  return { line: { ...line, next: n + 1, moments: [...(line.moments ?? []), made] }, id: made.id };
}

/**
 * A moment moved to `at` on `track`, a track of its own kind. One that belongs to a span stays on the span's track and
 * inside the span, whatever is asked. A locked track gives none and takes none.
 */
export function moveMoment<S extends Span>(line: Timeline<S>, id: string, at: number, track: string): Timeline<S> {
  const moment = momentOf(line, id);
  if (!moment) return line;
  const owner = ownerOf(line, moment);
  const from = trackOf(line, owner?.track ?? moment.track);
  const to = owner ? from : trackOf(line, track);
  if (!from || !to || from.locked || to.locked || from.kind !== to.kind) return line;
  const time = held(onFrame(at, line.fps), owner, line.fps);
  if (time === moment.at && to.id === moment.track) return line;
  return { ...line, moments: line.moments!.map((one) => (one.id === id ? { ...one, at: time, track: to.id } : one)) };
}

/** Moments taken away, but for those on a locked track. */
export function removeMoments<S extends Span>(line: Timeline<S>, ids: readonly string[]): Timeline<S> {
  const left = line.moments?.filter((one) => !ids.includes(one.id) || trackOf(line, one.track)?.locked);
  return !left || left.length === line.moments!.length ? line : { ...line, moments: left };
}

/** Where the last clip ends, or the last moment is. */
export function lengthOf(line: Timeline<Span>): number {
  const clips = line.clips.reduce((most, one) => Math.max(most, end(one)), 0);
  return (line.moments ?? []).reduce((most, one) => Math.max(most, one.at), clips);
}

/** The clips under a time. */
export function clipsAt<S extends Span>(line: Timeline<S>, time: number): S[] {
  return line.clips.filter((one) => one.start <= time + 1e-9 && time < end(one) - 1e-9);
}

/** The clip shown at a time: the one on the highest video track there. */
export function shownAt<S extends Span>(line: Timeline<S>, time: number): S[] {
  const at = clipsAt(line, time);
  return line.tracks.filter((one) => one.kind === 'video').flatMap((track) => at.filter((clip) => clip.track === track.id));
}

/**
 * The times a drag sticks to: the start, the playhead, each clip's edges and each moment, but those of `except` and the
 * moments that belong to a span named there.
 */
export function snapPoints(line: Timeline<Span>, playhead: number, except: readonly string[] = []): number[] {
  const points = new Set([0, playhead]);
  for (const one of line.clips) if (!except.includes(one.id)) points.add(one.start).add(end(one));
  for (const one of line.moments ?? []) if (!except.includes(one.id) && !(one.span !== undefined && except.includes(one.span))) points.add(one.at);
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
export function editPoints(line: Timeline<Span>): number[] {
  return snapPoints({ ...line, moments: [] }, 0).filter((one, i, all) => i === 0 || one - all[i - 1]! > 1e-9);
}

/** The start nearest `start` where a clip `duration` long fits among `others` (on one track, earliest first). */
export function freePlace(others: readonly Span[], start: number, duration: number): number {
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
function shifted<S extends Span>(clips: readonly S[], track: string, from: number, by: number, fps: number, except?: string): S[] {
  if (!by) return [...clips];
  return clips.map((one) => (one.track === track && one.id !== except && one.start >= from - 1e-9 ? { ...one, start: tidy(one.start + by, fps) } : one));
}

/** Where a ripple insert at `at` lands on a track: on the nearer edge of a clip it falls inside. */
function insertPoint(others: readonly Span[], at: number): number {
  const inside = others.find((one) => one.start < at - 1e-9 && at < end(one) - 1e-9);
  if (!inside) return Math.max(0, at);
  return at - inside.start < end(inside) - at ? inside.start : end(inside);
}

/**
 * A clip moved to start at `start` on `track` (a track of its own kind; another is refused). Free: it lands in the
 * nearest place it fits. Ripple: the gap it leaves closes, and what comes after where it lands moves up to make room.
 */
export function moveClip<S extends Span>(line: Timeline<S>, id: string, start: number, track: string, mode: EditMode): Timeline<S> {
  const clip = clipOf(line, id);
  const from = clip && trackOf(line, clip.track);
  const to = trackOf(line, track);
  if (!clip || !from || !to || from.kind !== to.kind || from.locked || to.locked) return line;
  const wanted = Math.max(0, onFrame(start, line.fps));
  if (mode === 'free') {
    const at = tidy(freePlace(onTrack(line, track, id), wanted, clip.duration), line.fps);
    return withMoments(line, { ...line, clips: line.clips.map((one) => (one.id === id ? { ...one, start: at, track } : one)) });
  }
  // Ripple: close the gap where it was, then open one where it goes.
  const closed = shifted(line.clips, clip.track, end(clip), -clip.duration, line.fps, id);
  const others = closed.filter((one) => one.track === track && one.id !== id).sort((a, b) => a.start - b.start);
  const at = tidy(insertPoint(others, wanted), line.fps);
  const opened = shifted(closed, track, at, clip.duration, line.fps, id);
  const next = { ...line, clips: opened.map((one) => (one.id === id ? { ...one, start: at, track } : one)) };
  // On its own track with every other span where it was, it has closed no room and opened none: the free moments stay.
  if (track === clip.track && next.clips.every((one) => one.id === id || Math.abs(one.start - clipOf(line, one.id)!.start) < 1e-9)) return withMoments(line, next);
  return withMoments(line, next, (time, on) => {
    const left = on === clip.track ? roomAt(time, clip.start, -clip.duration) : time;
    return on === track ? roomAt(left, at, clip.duration) : left;
  });
}

/**
 * A clip's edge moved to `to` (a time on the timeline), held to its source and to a frame at the least. Free: an edge
 * stops at the clip beside it. Ripple: the clip's start stays where it is and what comes after moves with the change.
 */
export function trimClip<S extends Span>(line: Timeline<S>, id: string, edge: 'start' | 'end', to: number, mode: EditMode): Timeline<S> {
  const clip = clipOf(line, id);
  if (!clip || trackOf(line, clip.track)?.locked) return line;
  const min = least(line);
  const others = onTrack(line, clip.track, id);
  const time = onFrame(to, line.fps);
  let changed: S;
  const [cut, whole] = [clip.in ?? 0, clip.length ?? Infinity];
  /** Where in its source it starts, moved by `by`; nothing for one cut from nothing. */
  const cutBy = (by: number) => (clip.in === undefined ? {} : { in: tidy(cut + by, line.fps) });
  let shift = 0;
  /** In ripple mode: the time from which room opens or closes on the track, and how far what is in the span moves up. */
  let [from, up] = [end(clip), 0];
  if (edge === 'end') {
    let most = clip.start + whole - cut;
    if (mode === 'free') most = Math.min(most, others.find((one) => one.start >= end(clip) - 1e-9)?.start ?? Infinity);
    const now = Math.min(most, Math.max(clip.start + min, time));
    changed = { ...clip, duration: tidy(now - clip.start, line.fps) };
    shift = mode === 'ripple' ? changed.duration - clip.duration : 0;
    from = Math.min(end(clip), end(changed));
  } else if (mode === 'free') {
    const before = [...others].reverse().find((one) => end(one) <= clip.start + 1e-9);
    const lowest = Math.max(before ? end(before) : 0, clip.in === undefined ? 0 : clip.start - cut);
    const now = Math.max(lowest, Math.min(end(clip) - min, time));
    const by = now - clip.start;
    changed = { ...clip, start: tidy(now, line.fps), ...cutBy(by), duration: tidy(clip.duration - by, line.fps) };
  } else {
    // The content's start is trimmed; the clip keeps its place and the rest closes up behind it.
    const by = Math.max(clip.in === undefined ? -Infinity : -cut, Math.min(clip.duration - min, time - clip.start));
    changed = { ...clip, ...cutBy(by), duration: tidy(clip.duration - by, line.fps) };
    shift = -by;
    [from, up] = [clip.start, by];
  }
  const clips = shifted(line.clips, clip.track, end(clip), shift, line.fps, id).map((one) => (one.id === id ? changed : one));
  return withMoments(line, { ...line, clips }, (time, on) => (on === clip.track && shift ? roomAt(time, from, shift) : time), { id, by: -up });
}

/**
 * The clips under `time` cut in two there: those named in `only` where any are named, else every clip there on a
 * track that is not locked. Each second half is a new clip; both halves keep at least a frame.
 */
export function splitAt<S extends Span>(line: Timeline<S>, time: number, only: readonly string[] = []): { line: Timeline<S>; made: string[] } {
  const at = onFrame(time, line.fps);
  const min = least(line);
  let next = line.next;
  const made: string[] = [];
  /** The second half's id, by the first's. */
  const halves = new Map<string, string>();
  const clips: S[] = [];
  for (const one of line.clips) {
    const cut = (!only.length || only.includes(one.id)) && !trackOf(line, one.track)?.locked && at - one.start >= min - 1e-9 && end(one) - at >= min - 1e-9;
    if (!cut) {
      clips.push(one);
      continue;
    }
    const first = tidy(at - one.start, line.fps);
    next = freeNumber(line, 'c', next);
    const id = `c${next}`;
    next += 1;
    made.push(id);
    halves.set(one.id, id);
    clips.push({ ...one, duration: first }, { ...one, id, start: tidy(at, line.fps), ...(one.in === undefined ? {} : { in: tidy(one.in + first, line.fps) }), duration: tidy(one.duration - first, line.fps) });
  }
  const moments = line.moments?.map((one) => {
    const second = one.span === undefined || one.at < tidy(at, line.fps) - 1e-9 ? undefined : halves.get(one.span);
    return second ? { ...one, span: second } : one;
  });
  return { line: { ...line, clips, next, ...(moments ? { moments } : {}) }, made };
}

/**
 * Clips taken away, and the moments that belong to them. Free: their places stay empty. Ripple: what came after each moves
 * up to close its gap.
 */
export function removeClips<S extends Span>(line: Timeline<S>, ids: readonly string[], mode: EditMode): Timeline<S> {
  const going = line.clips.filter((one) => ids.includes(one.id) && !trackOf(line, one.track)?.locked).sort((a, b) => b.start - a.start);
  let clips = line.clips.filter((one) => !going.includes(one));
  if (mode === 'ripple') for (const one of going) clips = shifted(clips, one.track, end(one), -one.duration, line.fps);
  const moments = line.moments?.filter((one) => !going.some((clip) => clip.id === one.span));
  const before = moments ? { ...line, moments } : line;
  // The latest first, as the spans close up.
  const free = (time: number, on: string) => (mode === 'ripple' ? going.reduce((at, one) => (one.track === on ? roomAt(at, one.start, -one.duration) : at), time) : time);
  return withMoments(before, { ...before, clips }, free);
}

/** A new clip put on `track` at `at`, free or rippling what comes after; it is given the next id. */
export function insertClip<S extends Span>(line: Timeline<S>, clip: Omit<S, 'id' | 'track' | 'start'>, track: string, at: number, mode: EditMode): { line: Timeline<S>; id: string } {
  const n = freeNumber(line, 'c', line.next);
  const id = `c${n}`;
  const into = trackOf(line, track);
  if (!into || into.locked) return { line, id: '' };
  const others = onTrack(line, track);
  const wanted = Math.max(0, onFrame(at, line.fps));
  if (mode === 'free') {
    const start = tidy(freePlace(others, wanted, clip.duration), line.fps);
    return { line: { ...line, next: n + 1, clips: [...line.clips, { ...clip, id, track, start } as unknown as S] }, id };
  }
  const start = tidy(insertPoint(others, wanted), line.fps);
  const clips = shifted(line.clips, track, start, clip.duration, line.fps);
  const next = { ...line, next: n + 1, clips: [...clips, { ...clip, id, track, start } as unknown as S] };
  return { line: withMoments(line, next, (time, on) => (on === track ? roomAt(time, start, clip.duration) : time)), id };
}

/** Whether two clips on one track overlap anywhere: never, after any edit here. */
export function overlaps(line: Timeline<Span>): boolean {
  return line.tracks.some((track) => {
    const clips = onTrack(line, track.id);
    return clips.some((one, i) => i > 0 && one.start < end(clips[i - 1]!) - 1e-6);
  });
}

// ---- What is drawn of it: the ruler, a stretch marked, who is next.

/** The steps a ruler is marked by, in seconds: round ones, then hours. */
const STEPS = [0.1, 0.2, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 1800, 3600, 7200, 14400, 43200, 86400];

/** The marks of a ruler from `from` over `width` pixels at `scale` pixels a second: those with words at least 80 px apart. */
export function rulerMarks(from: number, width: number, scale: number, fps: number): { at: number; big: boolean }[] {
  // Where what is counted is whole (steps, days), no mark stands between two of them, and tens are rounder than minutes.
  const steps = fps === 1 ? [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000, 100000] : [1 / fps, ...STEPS.filter((one) => one > 1 / fps)];
  const major = steps.find((one) => one * scale >= 80) ?? Math.ceil(80 / scale / steps.at(-1)!) * steps.at(-1)!;
  const parts = major >= 1 ? 5 : 4;
  const minor = fps === 1 && major / parts < 1 ? major : major / parts;
  const marks: { at: number; big: boolean }[] = [];
  for (let n = Math.max(0, Math.floor(from / minor)); n * minor < from + width / scale; n += 1) {
    const at = Number((n * minor).toFixed(6));
    marks.push({ at, big: Math.abs(at / major - Math.round(at / major)) < 1e-6 });
  }
  return marks;
}

/** A stretch of time marked: an export's, a loop's, what is asked about. */
export interface Stretch {
  from: number;
  to: number;
}

/** The stretch between two times, the earlier first, on steps and no less than one; null where they are the same. */
export function stretchOf(a: number, b: number, fps: number): Stretch | null {
  const [from, to] = [Math.max(0, tidy(Math.min(a, b), fps)), Math.max(0, tidy(Math.max(a, b), fps))];
  return to - from >= 1 / fps - 1e-9 ? { from, to } : null;
}

/** The span before or after one, by when it starts and then by its track; the first at or after `at` where none is chosen. */
export function spanBeside<S extends Span>(line: Timeline<S>, id: string | null, way: -1 | 1, at = 0): S | null {
  const place = (one: S) => line.tracks.findIndex((track) => track.id === one.track);
  const all = [...line.clips].sort((a, b) => a.start - b.start || place(a) - place(b));
  const now = all.findIndex((one) => one.id === id);
  if (now < 0) return (way > 0 ? all.find((one) => end(one) > at) : [...all].reverse().find((one) => one.start <= at)) ?? all[0] ?? null;
  return all[now + way] ?? null;
}

/**
 * The span or moment before or after one, by time, then by track, a span before a moment; the first at or after `at` where
 * none is chosen.
 */
export function spanOrMomentBeside<S extends Span>(line: Timeline<S>, id: string | null, way: -1 | 1, at = 0): S | Moment | null {
  const place = (track: string) => line.tracks.findIndex((one) => one.id === track);
  const all = [...line.clips.map((one) => ({ one: one as S | Moment, from: one.start, to: end(one) })), ...(line.moments ?? []).map((one) => ({ one: one as S | Moment, from: one.at, to: one.at }))].sort(
    (a, b) => a.from - b.from || place(a.one.track) - place(b.one.track),
  );
  const now = all.findIndex((each) => each.one.id === id);
  if (now >= 0) return all[now + way]?.one ?? null;
  // A span is still to come while it has not ended; a moment, while it is not past.
  const near = way > 0 ? all.find((each) => (each.to > each.from ? each.to > at : each.from >= at)) : [...all].reverse().find((each) => each.from <= at);
  return (near ?? all[0])?.one ?? null;
}

/** Moments of a track this near the first of them, in pixels, would cover it; how far apart they stand, and over how much at most. */
const NEAR = 8;
const STEP = 9;
const WIDEST = 36;

/**
 * How far from their times, in pixels, the moments that would cover each other are drawn at `scale` pixels a second, side
 * by side about the middle of their times; those that stand clear have none. In a crowd too thick to part, only those at
 * one time are, by as much at every scale.
 */
export function besideEachOther(line: Timeline<Span>, scale: number, crowd = false): Map<string, number> {
  const covers = (apart: number) => apart === 0 || (!crowd && apart * scale < NEAR);
  const off = new Map<string, number>();
  const sorted = [...(line.moments ?? [])].sort((a, b) => (a.track === b.track ? a.at - b.at : a.track < b.track ? -1 : 1));
  for (let first = 0, next = 0; first < sorted.length; first = next) {
    const head = sorted[first]!;
    for (next = first + 1; next < sorted.length && sorted[next]!.track === head.track && covers(sorted[next]!.at - head.at); ) next += 1;
    const near = sorted.slice(first, next);
    if (near.length < 2) continue;
    const middle = near.reduce((sum, one) => sum + one.at * scale, 0) / near.length;
    const step = Math.min(STEP, WIDEST / (near.length - 1));
    near.forEach((one, i) => off.set(one.id, middle + (i - (near.length - 1) / 2) * step - one.at * scale));
  }
  return off;
}

/** A time in a person's words: `0:07.5`, `12:30`, `1:02:30`, its parts of a second only where `fps` has them and `fine` asks. */
export function timeSaid(time: number, fine = false): string {
  const whole = Math.max(0, fine ? Math.round(time * 10) / 10 : Math.round(time));
  const [hours, minutes] = [Math.floor(whole / 3600), Math.floor(whole / 60) % 60];
  const seconds = whole - hours * 3600 - minutes * 60;
  const said = `${fine ? seconds.toFixed(1).padStart(4, '0') : String(seconds).padStart(2, '0')}`;
  return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${said}` : `${minutes}:${said}`;
}
