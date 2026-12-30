// A bubble beside an answer's next question (decision 0020), as ArgoFab's interview gives one, in many copies at once:
// the bubbles hold 1.5 s (holdClear) while the question comes in, the question's box appears just inside or just
// outside the room a bubble keeps (its size watched with a settle of 120 ms), and as the hold ends the page is busy for
// 80 ms, so the places are read in one long frame. The bubble beside it is followed each frame from just before the
// hold ends for 1.5 s, and the times either axis turns back by more than 2 px are counted, as ArgoFab's check counts
// them: the box pushing it once is one turn; more is jitter. It says the most a bubble moved in one frame besides.
//
// A copy ends one of three ways: judged; too slow to judge, its page drawing 30 frames or fewer in that window; or its
// bubble not live in one of them though the page drew more, which fails by itself. Fewer than three copies in four
// judged is a failure too, so a busy machine never passes for a quiet bubble (moonglass-420).
//
// Then the same box put 28.8 px into a bubble's room on four pages at once whose every frame is drawn 80 to 150 ms late:
// eviction goes by the clock (decision 0025), so the bubble is out within 1.5 s of the box being read.
//
//   node test/answered.mjs [address] [--copies N]   the address defaults to http://127.0.0.1:7791 (./serve first);
//                                                   24 copies by default, three at a time

import { launch, reporter } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';

const args = process.argv.slice(2);
const address = (await ownPage()) + '/bubbles/';
const copies = Number(args[args.indexOf('--copies') + 1]) || 24;
const { said, end } = reporter();
const HOLD = 1500;
// More than this many frames while it is followed, or a copy is not judged.
const FEW = 30;
const AT_ONCE = 3;
const SIDES = ['above', 'below', 'left', 'right'];
const ROOMS = [-3, -1.5, -0.9, 3];

/** ArgoFab's count: on one axis, a move one way, then back the other by more than 2 px from the furthest point. */
function turns(values) {
  let turned = 0;
  let way = 0;
  let far = values[0];
  for (const value of values) {
    if (way === 0) {
      if (Math.abs(value - values[0]) > 2) {
        way = value > values[0] ? 1 : -1;
        far = value;
      }
      continue;
    }
    if ((way > 0 && value > far) || (way < 0 && value < far)) far = value;
    else if (Math.abs(value - far) > 2) {
      turned += 1;
      way = -way;
      far = value;
    }
  }
  return turned;
}

async function copy(browser, n) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}?seed=${11 + n}&gpu=canvas2d&fps=60&passevery=0`);
  await page.waitForFunction(() => window.moonglassBubbles?.stats()?.drawn > 10, null, { timeout: 30000 });
  await page.waitForTimeout(1500);
  // A bubble free of the edges and well clear of the content, that the box can come beside.
  const bubble = await page.evaluate(() => window.moonglassBubbles.probe().bubbles.filter((one) => one.state === 'live' && one.radius > 18 && one.room > 50 && one.x > 150 && one.x < 1290 && one.y > 120 && one.y < 740).sort((a, b) => b.radius - a.radius)[0] ?? null);
  if (!bubble) {
    await page.close();
    return { n, skipped: true };
  }
  const ask = { id: bubble.id, room: ROOMS[n % ROOMS.length], side: SIDES[Math.floor(n / ROOMS.length) % SIDES.length], hold: HOLD, at: HOLD - 60, stall: 80, stallAt: HOLD + (n % 3) * 20 };
  const { path, frames, away } = await page.evaluate(
    ([ask, hold]) =>
      new Promise((done) => {
        const path = [];
        // The page's own frames in the window, whether the bubble lives or not, and the first of them without it live.
        let frames = 0;
        let away = null;
        let seen = 'never seen';
        const began = performance.now();
        window.moonglassBubbles.answerPanel(ask);
        const look = () => {
          const now = performance.now() - began;
          const one = window.moonglassBubbles.probe().bubbles.find((b) => b.id === ask.id);
          if (one) seen = one.state;
          if (now > hold - 200) {
            frames += 1;
            if (one && one.state === 'live') path.push([one.x, one.y, one.room]);
            else away ??= { seen: one ? seen : `${seen}, then not there`, at: Math.round(now - hold) };
          }
          if (now < hold + 1500) requestAnimationFrame(look);
          else done({ path, frames, away });
        };
        requestAnimationFrame(look);
      }),
    [ask, HOLD],
  );
  await page.close();
  let leap = 0;
  for (let i = 1; i < path.length; i += 1) leap = Math.max(leap, Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
  return { n, ask, frames, away, turns: Math.max(turns(path.map((p) => p[0])), turns(path.map((p) => p[1]))), leap, errors, path: path.map((p) => `${p[1].toFixed(1)}/${p[2].toFixed(1)}`).join(' ') };
}

/** A bubble with a box put 28.8 px into its room, on a page whose every frame is drawn 80 to 150 ms late. */
async function late(browser, n) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  await page.goto(`${address}?seed=${41 + n}&gpu=canvas2d&fps=60&passevery=0`);
  await page.waitForFunction(() => window.moonglassBubbles?.stats()?.drawn > 10, null, { timeout: 30000 });
  await page.waitForTimeout(1500);
  const bubble = await page.evaluate(() => window.moonglassBubbles.probe().bubbles.filter((one) => one.state === 'live' && one.radius > 18 && one.room > 50 && one.x > 150 && one.x < 1290 && one.y > 120 && one.y < 740).sort((a, b) => b.radius - a.radius)[0] ?? null);
  if (!bubble) {
    await page.close();
    return { n, skipped: true };
  }
  const result = await page.evaluate(
    ([id, side]) =>
      new Promise((done) => {
        // Every frame made late: work of 80 to 150 ms in each, as a machine under load draws them.
        let busy = true;
        const lag = () => {
          if (!busy) return;
          const until = performance.now() + 80 + Math.random() * 70;
          while (performance.now() < until);
          requestAnimationFrame(lag);
        };
        requestAnimationFrame(lag);
        const places = () => window.moonglassBubbles.probe().clear.length;
        const was = places();
        window.moonglassBubbles.answerPanel({ id, room: -28.8, side, hold: 0, at: 300, stall: 0 });
        let read = null;
        const deepest = { room: 0 };
        const began = performance.now();
        const look = () => {
          const now = performance.now();
          const one = window.moonglassBubbles.probe().bubbles.find((b) => b.id === id);
          if (read === null && places() > was) read = now;
          if (read !== null && one) deepest.room = Math.min(deepest.room, one.room);
          const out = read !== null && one && one.room >= -1;
          if (out || !one || one.state !== 'live' || now - began > 8000) {
            busy = false;
            done({ read: read !== null, seconds: read === null ? null : (now - read) / 1000, out: Boolean(out), state: one?.state ?? 'gone', deepest: deepest.room });
          } else requestAnimationFrame(look);
        };
        requestAnimationFrame(look);
      }),
    [bubble.id, ['above', 'below', 'left', 'right'][n % 4]],
  );
  await page.close();
  return { n, ...result };
}

const browser = await launch();
const results = [];
const slow = [];
try {
  for (let start = 0; start < copies; start += AT_ONCE) {
    const batch = Array.from({ length: Math.min(AT_ONCE, copies - start) }, (_, i) => copy(browser, start + i));
    results.push(...(await Promise.all(batch)));
  }
  // Then under load: four copies at once, each page drawing every frame late (80 to 150 ms of work in each), and a box
  // put 28.8 px into a bubble's room. Eviction goes by the clock, so it is out within 1.5 s of the box being read.
  slow.push(...(await Promise.all([0, 1, 2, 3].map((n) => late(browser, n)))));
} finally {
  await browser.close();
}
const skipped = results.filter((one) => one.skipped).length;
const followed = results.filter((one) => !one.skipped);
const drew = followed.filter((one) => one.frames > FEW);
const gone = drew.filter((one) => one.away);
const run = drew.filter((one) => !one.away);
const jittered = run.filter((one) => one.turns > 1);
const worst = [...run].sort((a, b) => b.turns - a.turns || b.leap - a.leap)[0];
const counts = `${skipped} found none free, ${followed.length - drew.length} drew ${FEW} frames or fewer while it was followed, ${gone.length} lost their bubble`;
said(run.length >= copies * 0.75, drew.length < copies * 0.75
  ? `could not judge: only ${drew.length} of ${copies} drew enough frames (${counts})`
  : `${run.length} of ${copies} copies had a bubble free to put the question beside and were judged (${counts})`);
said(drew.length > 0 && gone.length === 0, drew.length
  ? `no bubble beside the question goes away while its page draws enough frames (${gone.length} of ${drew.length} did${gone.map((one) => `; copy ${one.n}, seed ${11 + one.n}: last seen ${one.away.seen}, ${one.away.at} ms from the hold's end`).join('')})`
  : `whether a bubble goes away could not be judged: none of ${copies} copies drew enough frames`);
said(run.length > 0 && jittered.length === 0, run.length
  ? `no bubble beside the question that came in turns back more than once (${jittered.length} of ${run.length} judged did, of ${copies} copies; the most a bubble moved in a frame, the long one included, ${worst.leap.toFixed(1)} px${jittered.length ? `; ${JSON.stringify(jittered[0].ask)}: y/room ${jittered[0].path}` : ''})`
  : `whether a bubble turns back could not be judged: none of ${copies} copies was`);
said(followed.every((one) => one.errors.length === 0), 'no page threw');
const lateRun = slow.filter((one) => !one.skipped && one.read);
const tooSlow = lateRun.filter((one) => !one.out || one.seconds > 1.5);
said(lateRun.length >= 3 && tooSlow.length === 0, `under load (four copies, every frame 80 to 150 ms late), a bubble 28.8 px inside the room kept is out within 1.5 s of the clock (${lateRun.map((one) => (one.out ? `${one.seconds.toFixed(2)} s` : `not out, ${one.state}, ${one.deepest.toFixed(1)} px in`)).join(', ')})`);
process.exit(end('answered'));
