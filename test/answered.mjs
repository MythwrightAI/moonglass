// A bubble beside an answer's next question (decision 0020), as ArgoFab's interview gives one, in many copies at once:
// the bubbles hold 1.5 s (holdClear) while the question comes in, the question's box appears just inside or just
// outside the room a bubble keeps (its size watched with a settle of 120 ms), and as the hold ends the page is busy for
// 80 ms, so the places are read in one long frame. The bubble beside it is followed each frame from just before the
// hold ends for 1.5 s, and the times either axis turns back by more than 2 px are counted, as ArgoFab's check counts
// them: the box pushing it once is one turn; more is jitter. It says the most a bubble moved in one frame besides.
//
//   node test/answered.mjs [address] [--copies N]   the address defaults to http://127.0.0.1:7791 (./serve first);
//                                                   24 copies by default, six at a time

import { launch, reporter } from '../src/check/browser.mjs';

const args = process.argv.slice(2);
const address = (args.find((one) => !one.startsWith('--') && !/^\d+$/.test(one)) ?? 'http://127.0.0.1:7791') + '/bubbles/';
const copies = Number(args[args.indexOf('--copies') + 1]) || 24;
const { said, end } = reporter();
const HOLD = 1500;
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
  const path = await page.evaluate(
    ([ask, hold]) =>
      new Promise((done) => {
        const out = [];
        const began = performance.now();
        window.moonglassBubbles.answerPanel(ask);
        const look = () => {
          const now = performance.now() - began;
          const one = window.moonglassBubbles.probe().bubbles.find((b) => b.id === ask.id);
          if (one && one.state === 'live' && now > hold - 200) out.push([one.x, one.y, one.room]);
          if (now < hold + 1500 && one) requestAnimationFrame(look);
          else done(out);
        };
        requestAnimationFrame(look);
      }),
    [ask, HOLD],
  );
  await page.close();
  let leap = 0;
  for (let i = 1; i < path.length; i += 1) leap = Math.max(leap, Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
  return { n, ask, samples: path.length, turns: Math.max(turns(path.map((p) => p[0])), turns(path.map((p) => p[1]))), leap, errors, path: path.map((p) => `${p[1].toFixed(1)}/${p[2].toFixed(1)}`).join(' ') };
}

const browser = await launch();
const results = [];
try {
  for (let start = 0; start < copies; start += 6) {
    const batch = Array.from({ length: Math.min(6, copies - start) }, (_, i) => copy(browser, start + i));
    results.push(...(await Promise.all(batch)));
  }
} finally {
  await browser.close();
}
const run = results.filter((one) => !one.skipped && one.samples > 30);
const jittered = run.filter((one) => one.turns > 1);
const worst = [...run].sort((a, b) => b.turns - a.turns || b.leap - a.leap)[0];
said(run.length >= copies * 0.75, `${run.length} of ${copies} copies had a bubble free to put the question beside`);
said(jittered.length === 0, `no bubble beside the question that came in turns back more than once (${jittered.length} of ${run.length} did; the most a bubble moved in a frame, the long one included, ${worst ? worst.leap.toFixed(1) : '-'} px${jittered.length ? `; ${JSON.stringify(jittered[0].ask)}: y/room ${jittered[0].path}` : ''})`);
said(run.every((one) => one.errors.length === 0), 'no page threw');
process.exit(end('answered'));
