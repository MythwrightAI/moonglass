import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clock, clocked, partsHeard } from '../src/core/simclock.ts';

/** A page with a clock of the test's own: nothing happens in it but by `on`. */
function page(name = '') {
  let time = 1000;
  let n = 0;
  const due = new Map<number, { at: number; run: (at: number) => void }>();
  const heard: ((event: { source: unknown; data: unknown }) => void)[] = [];
  const resized: (typeof heard)[number][] = [];
  const said: { state: { playing: boolean; speed: number }; moves: boolean; params: unknown[]; values: Record<string, unknown> }[] = [];
  const parent = { postMessage: (one: (typeof said)[number]) => void said.push(one) };
  const put = (at: number, run: (at: number) => void) => (due.set((n += 1), { at, run }), n);
  const w = {
    parent, name, Date, reloads: 0,
    location: { reload: () => void (w.reloads += 1) },
    performance: { now: () => time },
    document: { getAnimations: () => [] },
    requestAnimationFrame: (run: (at: number) => void) => put(Math.floor(time / 16 + 1) * 16, run),
    cancelAnimationFrame: (id: number) => void due.delete(id),
    setTimeout: (run: () => void, ms = 0) => put(time + ms, run),
    setInterval: () => 0,
    clearTimeout: (id: number) => void due.delete(id),
    clearInterval: () => {},
    addEventListener: (what: string, run: (typeof heard)[number]) => void ((what === 'message' ? heard : what === 'resize' ? resized : []).push(run)),
  };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const its = w as any;
  clock(its, 'sim-word');
  const ask = (asked: Record<string, unknown>) => heard.forEach((one) => one({ source: parent, data: { 'sim-word': 'sim', ...asked } }));
  const on = (ms: number) => {
    const end = time + ms;
    for (;;) {
      const next = [...due].filter(([, one]) => one.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
      if (!next) break;
      due.delete(next[0]);
      time = Math.max(time, next[1].at);
      next[1].run(time);
    }
    time = end;
  };
  const stranger = () => heard.forEach(one => one({ source: {}, data: { 'sim-word': 'sim', do: 'pause' } }));
  const resize = () => resized.forEach((one) => one({ source: null, data: null }));
  return { its, ask, on, resize, said, stranger, pending: () => due.size };
}

/** A page that counts its frames and reads the time, as most do. */
function game(name = '') {
  const one = page(name);
  const count = { frames: 0, beats: 0, at: 0 };
  const loop = (at: number) => {
    count.frames += 1;
    count.at = at;
    one.its.requestAnimationFrame(loop);
  };
  one.its.requestAnimationFrame(loop);
  one.its.setInterval(() => (count.beats += 1), 50);
  return { ...one, count };
}

test('left alone, a page goes as it would have', () => {
  const { count, on } = game();
  on(1600);
  assert.ok(count.frames >= 98 && count.frames <= 101, String(count.frames));
  assert.ok(count.beats >= 30 && count.beats <= 32, String(count.beats));
});

test('held, nothing of it goes on and its clock stands; let go, it goes on from there and not from now', () => {
  const { its, ask, on, count, pending } = game();
  on(320);
  ask({ do: 'pause' });
  const was = { ...count };
  const then = its.performance.now();
  const date = its.Date.now();
  on(60_000);
  assert.deepEqual(count, was);
  assert.equal(its.performance.now(), then);
  assert.equal(new its.Date().getTime(), date);
  assert.equal(pending(), 0, 'a held page asks for nothing');
  ask({ do: 'play' });
  on(160);
  assert.ok(count.at - was.at < 200, `${count.at - was.at} ms went by for it`);
  assert.ok(count.frames - was.frames >= 9);
});

test('a step is one frame, sixty to a second, and what plays is held by it', () => {
  const { ask, count, said } = game();
  ask({ do: 'step' });
  ask({ do: 'step' });
  ask({ do: 'step' });
  assert.equal(count.frames, 3);
  assert.equal(said.at(-1)!.state.playing, false);
  for (let n = 0; n < 57; n += 1) ask({ do: 'step' });
  assert.ok(count.beats >= 19 && count.beats <= 20, String(count.beats));
});

test('held between two frames, the next step is still a whole one from the last', () => {
  const { ask, on, count } = game();
  on(325);
  const was = count.at;
  ask({ do: 'step' });
  assert.ok(Math.abs(count.at - was - 1000 / 60) < 0.01, String(count.at - was));
});

test('a page with timers alone goes a timer at a step', () => {
  const { its, ask } = page();
  let beats = 0;
  its.setInterval(() => (beats += 1), 500);
  ask({ do: 'step' });
  ask({ do: 'step' });
  assert.equal(beats, 2);
});

test('faster and slower are so both by its frames and by its clock', () => {
  for (const [speed, times] of [[4, 4], [0.25, 0.25]] as const) {
    const { ask, on, count } = game();
    on(160);
    const was = { ...count };
    ask({ do: 'speed', value: speed });
    on(3200);
    assert.ok(Math.abs((count.frames - was.frames) / 200 / times - 1) < 0.06, `${count.frames - was.frames} frames at ${speed}`);
    assert.ok(Math.abs((count.at - was.at) / 3200 / times - 1) < 0.06, `${count.at - was.at} ms at ${speed}`);
    assert.ok(Math.abs((count.beats - was.beats) / 64 / times - 1) < 0.1, `${count.beats - was.beats} beats at ${speed}`);
  }
});

test('waiting on a clock that is held comes to an end', () => {
  const { its, ask } = page();
  ask({ do: 'pause' });
  const from = its.performance.now();
  let turns = 0;
  while (its.performance.now() - from < 5) turns += 1;
  assert.ok(turns < 20_000);
});

test('a page names what can be changed in it, reads it as it runs, and has it still when it begins again', () => {
  const list = [{ name: 'heroes', kind: 'number', default: 5, range: [1, 20, 1] }, { name: 'towers', kind: 'flag', default: true }, { name: 'map', kind: 'choice', options: ['lanes', 'open'], default: 'lanes' }];
  const { its, ask, said } = page();
  const told: unknown[] = [];
  const now = its.simControls(list, (...one: unknown[]) => told.push(one));
  assert.deepEqual(now, { heroes: 5, towers: true, map: 'lanes' });
  ask({ do: 'set', name: 'heroes', to: 99 });
  ask({ do: 'set', name: 'towers', to: 'no' });
  ask({ do: 'set', name: 'map', to: 'open' });
  ask({ do: 'set', name: 'nothing', to: 1 });
  assert.deepEqual(now, { heroes: 20, towers: true, map: 'open' });
  assert.deepEqual(told, [['heroes', 20], ['map', 'open']]);
  assert.deepEqual(partsHeard(said.at(-1)).values, now);
  ask({ do: 'speed', value: 2 });
  ask({ do: 'restart' });
  assert.equal(its.reloads, 1);
  const next = page(its.name);
  assert.deepEqual(next.its.simControls(list), { heroes: 20, towers: true, map: 'open' });
  assert.equal(next.said.at(-1)!.state.speed, 2);
});

test('whether it moves at all is said', () => {
  const { its, ask, said } = page();
  ask({});
  assert.equal(said.at(-1)!.moves, false);
  its.setTimeout(() => {}, 10);
  assert.equal(said.at(-1)!.moves, true);
});

test('only whoever is round it is heard', () => {
  const { stranger, on, count } = game();
  stranger();
  on(160);
  assert.ok(count.frames > 8);
});

test('what a page says of its controls is looked at before it is drawn', () => {
  assert.deepEqual(partsHeard(null), { moves: false, params: [], values: {} });
  const odd = partsHeard({ moves: 'yes', params: [null, { name: 'a', kind: 'number', range: [2, 1] }, { name: 'b', kind: 'choice', options: [] }, { name: 'c', kind: 'script' }, { name: 'd', kind: 'number', range: [0, 4], default: 'x' }], values: { d: Number.NaN } });
  assert.deepEqual(odd.params.map((one) => one.name), ['d']);
  assert.deepEqual(odd.values, { d: 0 });
});

test('it is put after the doctype and before the rest of the page', () => {
  const made = clocked('<!DOCTYPE html>\n<html lang="en"><p>$1 $& a', 'word');
  assert.match(made, /^<!DOCTYPE html><meta charset="utf-8"><script>\(function clock/);
  assert.ok(made.endsWith('</script>\n<html lang="en"><p>$1 $& a'));
  assert.equal(made.match(/<\/script>/g)!.length, 1);
  assert.match(clocked('<p>a', 'word'), /^<meta charset="utf-8"><script>/);
});

test('the app word stays inside the script even when it contains markup', () => {
  const made = clocked('', '</script><script>alert(1)</script>');
  assert.equal(made.match(/<script>/g)?.length, 1);
  assert.equal(made.match(/<\/script>/g)?.length, 1);
});

test('held, a page given another size draws again, with no time gone by', () => {
  const { ask, on, resize, count } = game();
  on(320);
  ask({ do: 'pause' });
  ask({ do: 'step' });
  const was = { ...count };
  on(500);
  assert.equal(count.frames, was.frames);
  resize();
  on(100);
  assert.equal(count.frames, was.frames + 1);
  assert.equal(count.at, was.at);
  on(500);
  assert.equal(count.frames, was.frames + 1, 'and rests again');
});

test('each named press calls the handler once and stores no setting', () => {
  const { its, ask } = page();
  const told: unknown[] = [];
  const values = its.simControls([{ name: 'Boost', kind: 'press' }], (...one: unknown[]) => told.push(one));
  ask({ do: 'press', name: 'Other' });
  ask({ do: 'set', name: 'Boost', to: 3 });
  ask({ do: 'press', name: 'Boost' });
  ask({ do: 'press', name: 'Boost' });
  assert.deepEqual(told, [['Boost', true], ['Boost', true]]);
  assert.deepEqual(values, {});
});
