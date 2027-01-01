import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Clip, Moment, Span, Timeline } from '../src/core/timeline.ts';
import { addMoment, besideEachOther, clipOf, clipsAt, editPoints, freePlace, insertClip, lengthOf, momentOf, moveClip, moveMoment, onFrame, overlaps, removeClips, removeMoments, rulerMarks, shownAt, snapPoints, snapTo, spanBeside, spanOrMomentBeside, splitAt, stretchOf, timecode, timeSaid, trimClip } from '../src/core/timeline.ts';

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

// ---- Moments: what happens at one time, beside the spans (decision 0235).

const moment = (id: string, track: string, at: number, span?: string): Moment => ({ id, track, at, name: id, ...(span ? { span } : {}) });
/** The line above with moments: two of `b` (4..7), one of `c` (10..12), and free ones before, under and after them. */
const marked = (moments: Moment[] = [moment('in', 'V1', 4.4, 'b'), moment('out', 'V1', 6, 'b'), moment('c1', 'V1', 11, 'c'), moment('f1', 'V1', 2), moment('f2', 'V1', 5), moment('f3', 'V1', 9), moment('f4', 'V1', 13), moment('far', 'A1', 9)]): Timeline => ({ ...line(), moments });
const where = (l: Timeline<Span>, ...ids: string[]) => ids.map((id) => momentOf(l, id)?.at);
const lock = (l: Timeline, id: string): Timeline => ({ ...l, tracks: l.tracks.map((one) => (one.id === id ? { ...one, locked: true } : one)) });

test('a line without moments comes out of every edit with no moments', () => {
  for (const mode of ['free', 'ripple'] as const) {
    const made = [moveClip(line(), 'b', 0, 'V1', mode), trimClip(line(), 'b', 'start', 5, mode), splitAt(line(), 5).line, removeClips(line(), ['b'], mode), insertClip(line(), { duration: 1, in: 0, length: 5, source: 's', name: 'S', hue: 0 }, 'V1', 2, mode).line, removeMoments(line(), ['x']), moveMoment(line(), 'x', 1, 'V1')];
    for (const one of made) assert.equal('moments' in one, false);
  }
});

test('a moment is added on a step, never before nought, several at one time, and under an id no span has', () => {
  const first = addMoment(line(), { name: 'Cue' }, 'V1', 1.013);
  const second = addMoment(first.line, { name: 'Flash', tone: 3 }, 'V1', 1);
  assert.deepEqual(second.line.moments, [{ id: first.id, track: 'V1', at: 1, name: 'Cue' }, { id: second.id, track: 'V1', at: 1, name: 'Flash', tone: 3 }]);
  assert.notEqual(first.id, second.id);
  assert.equal(second.line.next, 12);
  assert.equal(addMoment(line(), { name: 'Early' }, 'V1', -3).line.moments![0]!.at, 0);
  const taken = { ...line(), clips: [...line().clips, clip('m10', 'V2', 5, 1)] };
  assert.equal(addMoment(taken, { name: 'Cue' }, 'V1', 1).id, 'm11');
});

test('a span made by a split or an insert never takes the id of a moment, or one a moment names', () => {
  const held = marked([moment('c10', 'V1', 2), moment('x', 'V1', 3, 'c11')]);
  assert.deepEqual(splitAt(held, 1.6, ['t']).made, ['c12']);
  assert.equal(insertClip(held, { duration: 1, in: 0, length: 5, source: 's', name: 'S', hue: 0 }, 'V2', 8, 'free').id, 'c12');
});

test('a moment that belongs to a span is held from its start to its end, both included, on its track', () => {
  const add = (at: number) => addMoment(line(), { name: 'Cue', span: 'b' }, 'V2', at).line.moments![0]!;
  assert.deepEqual([add(1).at, add(4).at, add(7).at, add(30).at, add(5).track], [4, 4, 7, 7, 'V1']);
  assert.deepEqual(where(moveMoment(marked(), 'in', 0, 'V2'), 'in'), [4]);
  assert.equal(momentOf(moveMoment(marked(), 'in', 5, 'V2'), 'in')!.track, 'V1');
});

test('a moment moves in time and to another track of its kind only', () => {
  const moved = moveMoment(marked(), 'f1', 3.013, 'V2');
  assert.deepEqual([momentOf(moved, 'f1')!.at, momentOf(moved, 'f1')!.track], [3, 'V2']);
  const was = marked();
  assert.equal(moveMoment(was, 'f1', 3, 'A1'), was);
  assert.equal(moveMoment(was, 'f1', 2, 'V1'), was);
  assert.equal(moveMoment(was, 'nobody', 2, 'V1'), was);
});

test('a span that is named and not there counts as none', () => {
  const lost = marked([moment('x', 'V1', 5, 'gone')]);
  assert.deepEqual(where(moveMoment(lost, 'x', 20, 'V2'), 'x'), [20]);
  assert.deepEqual(where(removeClips(lost, ['b'], 'ripple'), 'x'), [4]);
});

test('a locked track takes and gives no moment', () => {
  const was = lock(marked(), 'V1');
  assert.equal(moveMoment(was, 'f1', 3, 'V2'), was);
  assert.equal(removeMoments(was, ['f1']), was);
  assert.deepEqual(addMoment(was, { name: 'Cue' }, 'V1', 1), { line: was, id: '' });
  assert.deepEqual(addMoment(was, { name: 'Cue', span: 'b' }, 'V2', 5), { line: was, id: '' });
  const shut = lock(marked(), 'V2');
  assert.equal(moveMoment(shut, 'f1', 3, 'V2'), shut);
});

test('moments are taken away by name', () => {
  assert.deepEqual(removeMoments(marked(), ['in', 'f1', 'b']).moments!.map((one) => one.id), ['out', 'c1', 'f2', 'f3', 'f4', 'far']);
});

test('a span moved takes its moments along, to another track too', () => {
  const free = moveClip(marked(), 'b', 7, 'V1', 'free');
  assert.deepEqual(where(free, 'in', 'out', 'c1', 'f2', 'f3'), [7.4, 9, 11, 5, 9]);
  const up = moveClip(marked(), 'b', 4, 'V2', 'free');
  assert.deepEqual([momentOf(up, 'in')!.track, momentOf(up, 'f2')!.track], ['V2', 'V1']);
});

test('a ripple move closes and opens room for free moments as it does for the spans', () => {
  // b (4..7) leaves for the start: what was in its place goes to 4, then all of V1 makes room at 0.
  const moved = moveClip(marked(), 'b', 0, 'V1', 'ripple');
  assert.deepEqual(where(moved, 'in', 'out'), [0.4, 2]);
  assert.deepEqual(where(moved, 'f1', 'f2', 'f3', 'f4', 'c1', 'far'), [5, 7, 9, 13, 11, 9]);
  const was = marked();
  assert.deepEqual(moveClip(was, 'b', 4, 'V1', 'ripple').moments, was.moments, 'a span put back where it was moves nothing');
});

test('a ripple move on its own track that moves no other span moves no free moment', () => {
  const was: Timeline = { ...line(), clips: [clip('a', 'V1', 0, 2), clip('b', 'V1', 4, 3), clip('c', 'V1', 10, 2)], moments: [moment('in', 'V1', 4.4, 'b'), moment('out', 'V1', 6, 'b'), moment('f3', 'V1', 3), moment('f6', 'V1', 6), moment('f7', 'V1', 7.04), moment('f9', 'V1', 9)] };
  for (const to of [4.08, 5, 3.96, 3]) {
    const moved = moveClip(was, 'b', to, 'V1', 'ripple');
    assert.deepEqual([at(moved, 'a')[1], at(moved, 'b')[1], at(moved, 'c')[1]], [0, to, 10], String(to));
    assert.deepEqual(where(moved, 'f3', 'f6', 'f7', 'f9'), [3, 6, 7.04, 9], String(to));
    assert.deepEqual(where(moved, 'in', 'out'), [to + 0.4, to + 2].map((time) => onFrame(time, 25)), String(to));
  }
});

test('a span on a locked track cannot leave it', () => {
  const was = lock(marked(), 'V1');
  for (const mode of ['free', 'ripple'] as const) assert.equal(moveClip(was, 'b', 4, 'V2', mode), was);
});

test('a free trim leaves moments at their time, and takes along those the edge passes over', () => {
  const was = marked();
  assert.deepEqual(where(trimClip(was, 'b', 'start', 5, 'free'), 'in', 'out', 'f2'), [5, 6, 5]);
  assert.deepEqual(where(trimClip(was, 'b', 'end', 5, 'free'), 'in', 'out'), [4.4, 5]);
  assert.deepEqual(where(trimClip(was, 'b', 'end', 9, 'free'), 'in', 'out', 'f3'), [4.4, 6, 9]);
  assert.deepEqual(trimClip(was, 'b', 'start', 4, 'free').moments, was.moments, 'dragged back, they are given back');
});

test('a ripple trim at the end moves the free moments after it, and brings those in what closed to the new end', () => {
  const shorter = trimClip(marked(), 'b', 'end', 5, 'ripple');
  assert.deepEqual(where(shorter, 'in', 'out', 'f2', 'f3', 'f4', 'c1', 'far'), [4.4, 5, 5, 7, 11, 9, 9]);
  const longer = trimClip(marked(), 'b', 'end', 8, 'ripple');
  assert.deepEqual(where(longer, 'out', 'f2', 'f3', 'c1'), [6, 5, 10, 12]);
});

test('a ripple trim at the start moves up what is in the span, held at its start', () => {
  const shorter = trimClip(marked(), 'b', 'start', 5, 'ripple');
  assert.deepEqual(where(shorter, 'in', 'out', 'c1'), [4, 5, 10]);
  assert.deepEqual(where(shorter, 'f1', 'f2', 'f3', 'f4'), [2, 4, 8, 12]);
  // One with something of its source before it, so that there is more to show.
  const cut = { ...marked(), clips: line().clips.map((one) => (one.id === 'b' ? { ...one, in: 2 } : one)) };
  const longer = trimClip(cut, 'b', 'start', 3, 'ripple');
  assert.deepEqual(where(longer, 'in', 'out', 'f1', 'f2', 'f3'), [5.4, 7, 2, 6, 10]);
});

test('a split gives each moment to the half it lies in, one at the cut to the second', () => {
  const { line: cut, made } = splitAt(marked([moment('early', 'V1', 4.4, 'b'), moment('cut', 'V1', 5, 'b'), moment('late', 'V1', 6, 'b'), moment('free', 'V1', 5)]), 5, ['b']);
  assert.deepEqual(cut.moments!.map((one) => one.span), ['b', made[0], made[0], undefined]);
  assert.deepEqual(where(cut, 'early', 'cut', 'late', 'free'), [4.4, 5, 6, 5]);
});

test('a span taken away takes its moments with it, and a ripple closes up the free ones', () => {
  const left = removeClips(marked(), ['b'], 'free');
  assert.deepEqual(left.moments!.map((one) => one.id), ['c1', 'f1', 'f2', 'f3', 'f4', 'far']);
  assert.deepEqual(where(left, 'f2', 'f3'), [5, 9]);
  const closed = removeClips(marked(), ['b'], 'ripple');
  assert.deepEqual(where(closed, 'c1', 'f1', 'f2', 'f3', 'f4', 'far'), [8, 2, 4, 6, 10, 9]);
});

test('a span put in by a ripple makes room for the moments after it', () => {
  const made = insertClip(marked(), { duration: 2, in: 0, length: 5, source: 's', name: 'S', hue: 0 }, 'V1', 4, 'ripple').line;
  assert.deepEqual(where(made, 'in', 'out', 'f1', 'f2', 'f3', 'c1'), [6.4, 8, 2, 7, 11, 13]);
});

test('moments are snap points, but not those that go with what is dragged', () => {
  const points = snapPoints(marked(), 0, ['b']);
  assert.ok(points.includes(5) && points.includes(11) && !points.includes(4.4) && !points.includes(6));
  assert.ok(!snapPoints(marked(), 0, ['f2']).includes(5));
  assert.deepEqual(editPoints(marked()), editPoints(line()), 'edit points are the edges of spans');
});

test('a line is as long as its last moment', () => {
  assert.equal(lengthOf(marked([moment('late', 'V1', 30)])), 30);
});

test('from one thing to the next goes through spans and moments by time, then track, a span first', () => {
  const small = { ...day(), moments: [moment('y', 'q', 1), moment('x', 'p', 1), moment('z', 'p', 5)] };
  const ids: string[] = [];
  let id: string | null = null;
  for (let one = spanOrMomentBeside(small, id, 1); one; one = spanOrMomentBeside(small, id, 1)) ids.push((id = one.id));
  assert.deepEqual(ids, ['c', 'a', 'x', 'y', 'b', 'z']);
  assert.equal(spanOrMomentBeside(small, 'x', -1)?.id, 'a');
  assert.equal(spanOrMomentBeside(small, null, 1, 4.5)?.id, 'b');
  assert.equal(spanOrMomentBeside(small, null, -1, 4.5)?.id, 'b');
  assert.equal(spanOrMomentBeside(small, null, 1, 6)?.id, 'c', 'past the last, the first');
  assert.equal(spanBeside(small, 'a', 1)?.id, 'b', 'spans alone stay as they were');
});

test('moments within a few pixels of each other are drawn side by side, and part as the line is zoomed in', () => {
  const held = { ...day(), moments: [moment('x', 'p', 1), moment('y', 'p', 1), moment('z', 'p', 1.25), moment('far', 'p', 5), moment('other', 'q', 1)] };
  const near = besideEachOther(held, 12);
  assert.deepEqual(['x', 'y', 'z', 'far', 'other'].map((id) => near.get(id) ?? 0), [-8, 1, 7, 0, 0]);
  const zoomed = besideEachOther(held, 100);
  assert.deepEqual(['x', 'y', 'z'].map((id) => zoomed.get(id) ?? 0), [-4.5, 4.5, 0]);
  const only = besideEachOther(held, 12, true);
  assert.deepEqual(['x', 'y', 'z'].map((id) => only.get(id) ?? 0), [-4.5, 4.5, 0], 'in a crowd, only those at one time, by as much at any zoom');
  const crowd = { ...day(), moments: Array.from({ length: 20 }, (_, i) => moment(`n${i}`, 'p', 1)) };
  const spread = [...besideEachOther(crowd, 10).values()];
  assert.equal(Math.round(Math.max(...spread) - Math.min(...spread)), 36,'never far from their time');
});

test('through many edits in a row no moment is lost, none stands outside its span and none off a step', () => {
  for (let seed = 1; seed <= 40; seed += 1) {
    let state = seed;
    const roll = (n: number) => ((state = (state * 48271) % 2147483647), state % n);
    const pick = <T>(all: readonly T[]): T | undefined => all[roll(Math.max(1, all.length))];
    let now = marked();
    for (let step = 0; step < 300; step += 1) {
      const mode = roll(2) ? 'ripple' : 'free';
      const span = pick(now.clips)?.id ?? '';
      const one = pick(now.moments!)?.id ?? '';
      const track = pick(now.tracks)!.id;
      const time = roll(600) / 25 - 2 + (roll(3) ? 0 : 0.013);
      const ids = now.moments!.map((m) => m.id);
      let gone: string[] = [];
      let added: string[] = [];
      const edit = roll(8);
      if (edit === 0) {
        const was = now;
        now = moveClip(now, span, time, track, mode);
        const own = clipOf(was, span)?.track;
        if (mode === 'ripple' && now !== was && clipOf(now, span)!.track === own && now.clips.every((c) => c.id === span || c.track !== own || Math.abs(c.start - clipOf(was, c.id)!.start) < 1e-6)) {
          assert.deepEqual(now.moments!.filter((m) => !m.span), was.moments!.filter((m) => !m.span), `seed ${seed}, step ${step}: a free moment moved`);
        }
      }
      else if (edit === 1) now = trimClip(now, span, roll(2) ? 'start' : 'end', time, mode);
      else if (edit === 2) now = splitAt(now, time).line;
      else if (edit === 3) {
        const after = removeClips(now, [span], mode);
        if (clipOf(now, span) && !clipOf(after, span)) gone = now.moments!.filter((m) => m.span === span).map((m) => m.id);
        now = after;
      } else if (edit === 4) now = insertClip(now, { duration: (1 + roll(100)) / 25, in: 0, length: 20, source: 's', name: 's', hue: 0 }, track, time, mode).line;
      else if (edit === 5) {
        const made = addMoment(now, { name: 'new', ...(roll(2) ? { span } : {}) }, track, time);
        if (made.id) added = [made.id];
        now = made.line;
      } else if (edit === 6) now = moveMoment(now, one, time, track);
      else if (!roll(4)) {
        gone = [one];
        now = removeMoments(now, [one]);
      }
      const said = `seed ${seed}, step ${step}, edit ${edit}, ${mode}`;
      assert.deepEqual(now.moments!.map((m) => m.id), [...ids.filter((id) => !gone.includes(id)), ...added], said);
      assert.equal(new Set([...now.moments!, ...now.clips].map((m) => m.id)).size, now.moments!.length + now.clips.length, said);
      for (const m of now.moments!) {
        assert.ok(m.at >= 0 && Math.abs(m.at * 25 - Math.round(m.at * 25)) < 1e-4, `${said}: ${m.id} at ${m.at}`);
        if (!m.span) continue;
        const owner = clipOf(now, m.span);
        assert.ok(owner && m.track === owner.track && m.at >= owner.start - 1e-6 && m.at <= owner.start + owner.duration + 1e-6, `${said}: ${m.id} is outside ${m.span}`);
      }
    }
  }
});
