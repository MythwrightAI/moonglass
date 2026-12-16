// A bubble, and a petal, resting against the composer's field (decision 0022), as in ArgoFab where things drift up to
// the field and sit by it: one is put just outside the room kept round the field, where the lift (or the fall) and the
// flow press it in, and followed every frame for 10 s while the field's box is read a fraction of a pixel off each
// second (±0.4 px, as fonts, a focus shadow or the field's fit make it). Its frame-to-frame direction may turn back only
// a few times over the whole run (no chatter at the edge), it may turn back across the edge by more than 2 px once at
// most (ArgoFab's count), and the place it rests against is never changed by those reads (no nudge once a second).
//
//   node test/resting.mjs [address]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { launch, reporter } from '../src/check/browser.mjs';

const address = (process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791') + '/bubbles/';
const { said, end } = reporter();

/** On one axis, a move one way, then back the other by more than 2 px from the furthest point. */
function turnsBack(values) {
  let turned = 0;
  let way = 0;
  let far = values[0];
  for (const value of values) {
    if (way === 0) {
      if (Math.abs(value - values[0]) > 2) [way, far] = [value > values[0] ? 1 : -1, value];
      continue;
    }
    if ((way > 0 && value > far) || (way < 0 && value < far)) far = value;
    else if (Math.abs(value - far) > 2) [turned, way, far] = [turned + 1, -way, value];
  }
  return turned;
}

/** The times the direction from one frame to the next turns back, both steps moving at more than 6 px a second. */
function reversals(path) {
  let count = 0;
  for (let i = 2; i < path.length; i += 1) {
    const [a, b, c] = [path[i - 2], path[i - 1], path[i]];
    const v1 = [(b.x - a.x) / (b.t - a.t || 1), (b.y - a.y) / (b.t - a.t || 1)];
    const v2 = [(c.x - b.x) / (c.t - b.t || 1), (c.y - b.y) / (c.t - b.t || 1)];
    if (Math.min(Math.hypot(...v1), Math.hypot(...v2)) * 1000 > 6 && v1[0] * v2[0] + v1[1] * v2[1] < 0) count += 1;
  }
  return count;
}

const browser = await launch();
try {
  for (const [scene, x, radius] of [['bubbles', 0.35, 34], ['bubbles', 0.62, 22], ['flowers', 0.45, 9], ['flowers', 0.7, 12]]) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(`${address}?seed=5&gpu=canvas2d&fps=60&passevery=0&scene=${scene}${scene === 'flowers' ? '&wind=0' : ''}`);
    await page.waitForFunction(() => window.moonglassBubbles?.stats()?.drawn > 10, null, { timeout: 30000 });
    await page.waitForTimeout(500);
    const run = await page.evaluate(
      ([scene, fx, radius]) =>
        new Promise((done) => {
          // Under the composer for a bubble (its lift presses it up); on the heading above it for a petal (its fall
          // presses it down), where nothing is above it to be squeezed against.
          const field = document.querySelector(scene === 'bubbles' ? '.glass .mg-composer-row' : '.front h1').getBoundingClientRect();
          const probe = () => window.moonglassBubbles.probe();
          // The place it rests against, among those kept clear (the demo's controls among them).
          const mine = (all) => JSON.stringify(all.find((one) => Math.abs(one.y - field.y) < 2 && Math.abs(one.x - field.x) < 2) ?? null);
          // Just outside the room kept (the margin, 18, and its reach): under the field for a bubble, on it for a petal.
          const reach = scene === 'bubbles' ? 18 + radius * 1.08 : 18 + radius;
          const x = field.x + field.width * fx;
          const id = probe().place(x, scene === 'bubbles' ? field.bottom + reach + 0.5 : field.top - reach - 0.5, radius);
          const clearWas = mine(probe().clear);
          let changed = 0;
          window.moonglassBubbles.jitterClear(true, scene === 'bubbles' ? '.glass .mg-composer-row' : '.front h1');
          const path = [];
          const began = performance.now();
          const look = () => {
            const now = probe();
            const one = (now.bubbles ?? now.things).find((thing) => thing.id === id);
            if (mine(now.clear) !== clearWas) changed += 1;
            if (one && (one.state ? one.state === 'live' : one.live)) path.push({ x: one.x, y: one.y, t: performance.now(), room: one.room });
            if (performance.now() - began < 10_000 && one) requestAnimationFrame(look);
            else {
              window.moonglassBubbles.jitterClear(false);
              done({ id, path, changed, clearWas });
            }
          };
          requestAnimationFrame(look);
        }),
      [scene, x, radius],
    );
    const { path } = run;
    // Across the edge, the axis it would chatter on (a petal sways along it, as petals do).
    const back = turnsBack(path.map((p) => p.y));
    const turned = reversals(path);
    const deepest = Math.min(...path.map((p) => p.room));
    const what = scene === 'bubbles' ? 'a bubble' : 'a petal';
    said(path.length > 300, `${what} put against the field stays there to be followed (${path.length} frames)`);
    said(turned <= 3 && back <= 1, `${what} resting against the field for 10 s never chatters: ${turned} reversals frame to frame, ${back} turns back over 2 px across the edge (it rests ${deepest.toFixed(1)} px from the room kept at the nearest)`);
    // The band's inner edge (the eviction's tolerance, 0.75 px): past it, it would be pushed out again, and could chatter.
    said(deepest >= -0.75, `${what} never sinks into the room kept past the band's inner edge (${deepest.toFixed(2)} px at the deepest)`);
    said(run.changed === 0 && run.clearWas !== 'null', `the field read ±0.4 px off each second changes no place, so nothing is nudged (${run.changed} frames saw a change)`);
    said(errors.length === 0, `the page threw nothing${errors.length ? `: ${errors[0]}` : ''}`);
    await page.close();
  }

  // In a gap between the question and its answers, narrower than itself, there is no way out (moonglass-173): it is let go
  // within a moment, fading where it is.
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  await page.goto(`${address}?seed=5&gpu=canvas2d&fps=60&passevery=0&scene=bubbles`);
  await page.waitForFunction(() => window.moonglassBubbles?.stats()?.drawn > 10, null, { timeout: 30000 });
  const caught = await page.evaluate(
    () =>
      new Promise((done) => {
        const probe = () => window.moonglassBubbles.probe();
        const [over, under] = probe().clear.filter((one) => one.y > 200 && one.y < 600).sort((a, b) => a.y - b.y);
        const gap = under.y - over.y - over.height;
        const id = probe().place(over.x + over.width / 2, over.y + over.height + gap / 2, 64);
        const began = performance.now();
        const [from, jumps] = [{ ...probe().bubbles.find((one) => one.id === id) }, []];
        let was = from;
        const look = () => {
          const one = probe().bubbles.find((thing) => thing.id === id);
          if (one) jumps.push(Math.hypot(one.x - was.x, one.y - was.y));
          was = one ?? was;
          if (one && performance.now() - began < 8000) return requestAnimationFrame(look);
          done({ gap, seconds: (performance.now() - began) / 1000, gone: !one, jump: Math.max(...jumps) });
        };
        requestAnimationFrame(look);
      }),
  );
  said(caught.gone && caught.seconds < 4, `a bubble 128 px across in a gap of ${Math.round(caught.gap)} px is let go, and does not stand on the words (after ${caught.seconds.toFixed(1)} s)`);
  said(caught.jump < 20, `it fades where it is, with no jump (${caught.jump.toFixed(1)} px in a frame at the most)`);
  await page.close();
} finally {
  await browser.close();
}
process.exit(end('resting'));
