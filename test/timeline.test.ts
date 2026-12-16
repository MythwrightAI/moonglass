import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Clip, Span, Timeline } from '../src/core/timeline.ts';
import { clipOf, clipsAt, editPoints, freePlace, insertClip, lengthOf, moveClip, onFrame, overlaps, removeClips, rulerMarks, shownAt, snapPoints, snapTo, spanBeside, splitAt, stretchOf, timecode, timeSaid, trimClip } from '../src/core/timeline.ts';

const clip = (id: string, track: string, start: number, duration: number, extra: Partial<Clip> = {}): Clip => ({ id, track, start, duration, in: 0, length: 20, source: id, name: id, hue: 200, ...extra });
const line = (): Timeline => ({
  fps: 25,
  next: 10,
  tracks: [
    { id: 'V2', kind: 'video', name: 'V2' },
    { id: 'V1', kind: 'video', name: 'V1' },
    { id: 'A1', kind: 'audio', name: 'A1' },
  ],
  clips: [clip('a', 'V1', 0, 4), clip('b', 'V1', 4, 3), clip('c', 'V1', 10, 2), clip('t', 'V2', 1, 2), clip('m', 'A1', 0, 12)],
});
const at = (l: Timeline, id: string) => {
  const one = clipOf(l, id)!;
  return [one.track, one.start, one.duration, one.in];
};

test('a time lands on the nearest frame, and reads as a timecode', () => {
  assert.equal(onFrame(1.013, 25), 1);
  assert.equal(onFrame(1.03, 25), 1.04);
  assert.equal(timecode(3661.48, 25), '01:01:01:12');
});

test('a clip dragged free into a gap it fits stays where it was put', () => {
  assert.deepEqual(at(moveClip(line(), 'c', 7.2, 'V1', 'free'), 'c'), ['V1', 7.2, 2, 0]);
});

test('a clip dragged free over another lands in the nearest place it fits, never over it', () => {
  const moved = moveClip(line(), 'c', 3, 'V1', 'free');
  assert.deepEqual(at(moved, 'c'), ['V1', 7, 2, 0]);
  assert.equal(overlaps(moved), false);
  assert.equal(freePlace([clip('x', 'V1', 0, 4), clip('y', 'V1', 5, 4)], 4.4, 2), 9);
});

test('a clip dragged onto a track of another kind stays where it was', () => {
  const was = line();
  assert.equal(moveClip(was, 'c', 3, 'A1', 'free'), was);
});

test('a clip dragged in ripple mode closes the gap it leaves and makes room where it lands', () => {
  // b (4..7) goes to the start: a moves up behind it, and c, after b's old place, keeps its gap to a.
  const moved = moveClip(line(), 'b', 0, 'V1', 'ripple');
  assert.deepEqual(at(moved, 'b'), ['V1', 0, 3, 0]);
  assert.deepEqual(at(moved, 'a'), ['V1', 3, 4, 0]);
  assert.deepEqual(at(moved, 'c'), ['V1', 10, 2, 0]);
  assert.equal(overlaps(moved), false);
});

test('a ripple drag dropped inside a clip lands on its nearer edge', () => {
  const moved = moveClip(line(), 'c', 1, 'V1', 'ripple');
  assert.deepEqual(at(moved, 'c'), ['V1', 0, 2, 0]);
  assert.deepEqual(at(moved, 'a'), ['V1', 2, 4, 0]);
  assert.deepEqual(at(moved, 'b'), ['V1', 6, 3, 0]);
});

test("a clip's end trimmed free stops at the clip after it and at its source's end", () => {
  assert.deepEqual(at(trimClip(line(), 'a', 'end', 9, 'free'), 'a'), ['V1', 0, 4, 0]);
  assert.deepEqual(at(trimClip(line(), 'b', 'end', 30, 'free'), 'b'), ['V1', 4, 6, 0]);
  assert.deepEqual(at(trimClip(line(), 'c', 'end', 40, 'free'), 'c'), ['V1', 10, 20, 0]);
});

test("a clip's end trimmed in ripple mode moves what comes after with it", () => {
  const trimmed = trimClip(line(), 'a', 'end', 2, 'ripple');
  assert.deepEqual(at(trimmed, 'a'), ['V1', 0, 2, 0]);
  assert.deepEqual(at(trimmed, 'b'), ['V1', 2, 3, 0]);
  assert.deepEqual(at(trimmed, 'c'), ['V1', 8, 2, 0]);
  assert.deepEqual(at(trimmed, 't'), ['V2', 1, 2, 0], 'another track is left alone');
});

test("a clip's start trimmed free moves its in point with it, and stops at its source's start", () => {
  assert.deepEqual(at(trimClip(line(), 'c', 'start', 11, 'free'), 'c'), ['V1', 11, 1, 1]);
  assert.deepEqual(at(trimClip(line(), 'c', 'start', 8, 'free'), 'c'), ['V1', 10, 2, 0]);
  const late = { ...line(), clips: [clip('c', 'V1', 10, 2, { in: 3 })] };
  assert.deepEqual(at(trimClip(late, 'c', 'start', 5, 'free'), 'c'), ['V1', 7, 5, 0]);
});

test("a clip's start trimmed in ripple mode keeps its place and pulls the rest in", () => {
  const trimmed = trimClip(line(), 'b', 'start', 5, 'ripple');
  assert.deepEqual(at(trimmed, 'b'), ['V1', 4, 2, 1]);
  assert.deepEqual(at(trimmed, 'c'), ['V1', 9, 2, 0]);
});

test('a trim never leaves a clip shorter than a frame', () => {
  assert.deepEqual(at(trimClip(line(), 'a', 'end', -3, 'free'), 'a'), ['V1', 0, 0.04, 0]);
});

test('splitting at the playhead cuts every clip under it in two, the second half a new clip', () => {
  const { line: cut, made } = splitAt(line(), 1.6);
  assert.deepEqual(made, ['c10', 'c11', 'c12']);
  assert.deepEqual(at(cut, 'a'), ['V1', 0, 1.6, 0]);
  assert.deepEqual(at(cut, 'c10'), ['V1', 1.6, 2.4, 1.6]);
  assert.deepEqual(at(cut, 'c12'), ['A1', 1.6, 10.4, 1.6]);
  assert.equal(cut.next, 13);
  assert.equal(lengthOf(cut), lengthOf(line()));
});

test('splitting with a clip named cuts only that clip, and a cut at its edge cuts nothing', () => {
  assert.deepEqual(splitAt(line(), 1.6, ['t']).made, ['c10']);
  assert.deepEqual(splitAt(line(), 4, ['a']).made, []);
});

test('deleting free leaves the gap; ripple delete closes it', () => {
  assert.deepEqual(at(removeClips(line(), ['b'], 'free'), 'c'), ['V1', 10, 2, 0]);
  const rippled = removeClips(line(), ['a', 'b'], 'ripple');
  assert.deepEqual(at(rippled, 'c'), ['V1', 3, 2, 0]);
  assert.equal(clipOf(rippled, 'a'), undefined);
});

test('a locked track is not edited', () => {
  const locked = { ...line(), tracks: line().tracks.map((one) => (one.id === 'V1' ? { ...one, locked: true } : one)) };
  assert.equal(moveClip(locked, 'c', 8, 'V1', 'free'), locked);
  assert.deepEqual(splitAt(locked, 1.6).made, ['c10', 'c11']);
  assert.equal(removeClips(locked, ['a'], 'free').clips.length, 5);
});

test('a media item inserted at the playhead goes free into a gap, or ripples the rest along', () => {
  const free = insertClip(line(), { duration: 2, in: 0, length: 5, source: 's', name: 'S', hue: 0 }, 'V1', 7.6, 'free');
  assert.equal(free.id, 'c10');
  assert.deepEqual(at(free.line, 'c10'), ['V1', 7.6, 2, 0]);
  const rippled = insertClip(line(), { duration: 2, in: 0, length: 5, source: 's', name: 'S', hue: 0 }, 'V1', 4.2, 'ripple');
  assert.deepEqual(at(rippled.line, 'c10'), ['V1', 4, 2, 0]);
  assert.deepEqual(at(rippled.line, 'b'), ['V1', 6, 3, 0]);
  assert.equal(overlaps(rippled.line), false);
});

test('the clip shown at a time is the one on the highest video track', () => {
  assert.deepEqual(shownAt(line(), 1.5).map((one) => one.id), ['t', 'a']);
  assert.deepEqual(clipsAt(line(), 4).map((one) => one.id).sort(), ['b', 'm']);
});

test('a drag sticks to the playhead and to the edges of other clips', () => {
  const points = snapPoints(line(), 5.5, ['b']);
  assert.ok(points.includes(5.5) && points.includes(4) && !points.includes(7));
  assert.equal(snapTo(5.42, points, 0.2), 5.5);
  assert.equal(snapTo(8.5, points, 0.2), 8.5);
  assert.deepEqual(editPoints(line()), [0, 1, 3, 4, 7, 10, 12]);
});

/** Spans cut from nothing: a day's jobs, a quarter of an hour the least. */
const day = (): Timeline<Span> => ({
  fps: 4,
  next: 1,
  tracks: [{ id: 'p', name: 'Press' }, { id: 'q', name: 'Oven' }],
  clips: [{ id: 'a', track: 'p', start: 1, duration: 1, name: 'Doors' }, { id: 'b', track: 'p', start: 4, duration: 2, name: 'Roofs' }, { id: 'c', track: 'q', start: 0, duration: 1, name: 'Base coat' }],
});

test('a span cut from no source is as long as it is made, up to the one beside it, and says nothing of a source', () => {
  const longer = clipOf(trimClip(day(), 'a', 'end', 9, 'free'), 'a')!;
  assert.deepEqual(longer, { id: 'a', track: 'p', start: 1, duration: 3, name: 'Doors' });
  assert.equal(clipOf(trimClip(day(), 'a', 'start', -2, 'free'), 'a')!.start, 0);
  const halves = splitAt(day(), 5, ['b']).line.clips.filter((one) => one.name === 'Roofs');
  assert.deepEqual(halves.map((one) => [one.start, one.duration, 'in' in one]), [[4, 1, false], [5, 1, false]]);
});

test('a track with no kind takes the spans of any other with none', () => {
  assert.equal(clipOf(moveClip(day(), 'a', 2, 'q', 'free'), 'a')!.track, 'q');
});

test('a ruler is marked at round times, its words at least 80 pixels apart', () => {
  const marks = rulerMarks(0, 800, 46, 25);
  const big = marks.filter((one) => one.big).map((one) => one.at);
  assert.deepEqual(big, [0, 2, 4, 6, 8, 10, 12, 14, 16]);
  assert.ok(rulerMarks(0, 800, 0.004, 25).filter((one) => one.big).every((one) => one.at % 3600 === 0), 'hours, far out');
  for (const scale of [0.0005, 0.3, 7, 90, 600]) {
    const words = rulerMarks(50, 1000, scale, 25).filter((one) => one.big);
    assert.ok(words.every((one, i) => i === 0 || (one.at - words[i - 1]!.at) * scale >= 79.9), String(scale));
  }
});

test('where steps are whole, no mark stands between two of them', () => {
  for (const scale of [0.01, 2, 30, 300]) assert.ok(rulerMarks(0, 900, scale, 1).every((one) => Number.isInteger(one.at)), String(scale));
});

test('a stretch is the same whichever end it was begun from, and none where it is shorter than a step', () => {
  assert.deepEqual(stretchOf(5.1, 2, 4), { from: 2, to: 5 });
  assert.equal(stretchOf(2, 2.05, 4), null);
  assert.deepEqual(stretchOf(-3, 1, 4), { from: 0, to: 1 });
});

test('from span to span goes by when they start, and begins at the playhead where none is chosen', () => {
  assert.equal(spanBeside(day(), null, 1, 3)?.id, 'b');
  assert.equal(spanBeside(day(), 'c', 1)?.id, 'a');
  assert.equal(spanBeside(day(), 'c', -1), null);
});

test('a time is said as a clock says it', () => {
  assert.deepEqual([timeSaid(7.5, true), timeSaid(750), timeSaid(3750), timeSaid(59.96, true)], ['0:07.5', '12:30', '1:02:30', '1:00.0']);
});
